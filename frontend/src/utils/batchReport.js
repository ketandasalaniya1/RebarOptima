import html2pdf from 'html2pdf.js';

export const getTextStyle = (hex) => {
  if (!hex || hex.startsWith('var')) return {};
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return lum < 135 ? { color: '#ffffff' } : { color: '#111827' };
};

export function buildBatchReportMetrics(data, scrapRulesMap = {}, fallbackLayouts = [], fallbackSummary = null) {
  const rawLayouts = data ? data.layouts || [] : fallbackLayouts;

  const layouts = rawLayouts
    .map((l, idx) => {
      const stockLength = Number(l.stockLength) || 0;
      const wasteNum = parseFloat(l.waste);
      const parts =
        Array.isArray(l.parts) && l.parts.length > 0
          ? l.parts
          : stockLength > (isNaN(wasteNum) ? 0 : wasteNum)
            ? [{ length: stockLength - (isNaN(wasteNum) ? 0 : wasteNum), color: '#71797E', label: 'Utilized' }]
            : [];
      const partsLen = parts.reduce((sum, p) => sum + (Number(p.length) || 0), 0);
      const resolvedWaste = isNaN(wasteNum) ? Math.max(0, stockLength - partsLen) : wasteNum;
      const cutsCount =
        l.cutsCount !== undefined && l.cutsCount !== null
          ? Number(l.cutsCount)
          : parts.length > 0
            ? resolvedWaste > 0.1
              ? parts.length
              : Math.max(0, parts.length - 1)
            : 0;
      const utilization =
        l.utilization !== undefined && l.utilization !== null
          ? Number(l.utilization)
          : stockLength > 0 && parts.length > 0
            ? Math.min(100, Math.round((partsLen / stockLength) * 10000) / 100)
            : 0;

      return {
        ...l,
        id: l.id || String(idx + 1),
        repetition: Number(l.repetition) || 1,
        diameter: l.diameter || '12',
        stockLength,
        parts,
        cutsCount,
        waste: l.waste !== undefined && l.waste !== null ? l.waste : resolvedWaste,
        utilization,
      };
    })
    .sort((a, b) => parseFloat(a.diameter) - parseFloat(b.diameter));

  const computedTotalPartsLength = layouts.reduce(
    (sum, l) => sum + l.parts.reduce((s, p) => s + (Number(p.length) || 0), 0) * l.repetition,
    0,
  );
  const computedTotalUsedStockLength = layouts.reduce((sum, l) => sum + l.stockLength * l.repetition, 0);
  const computedTotalCutsCount = layouts.reduce((sum, l) => sum + l.cutsCount * l.repetition, 0);
  const computedTotalRemnant = layouts.reduce((sum, l) => {
    const w = parseFloat(l.waste);
    const partsLen = l.parts.reduce((s, p) => s + (Number(p.length) || 0), 0);
    const wLen = isNaN(w) ? Math.max(0, l.stockLength - partsLen) : w;
    return sum + wLen * l.repetition;
  }, 0);
  const computedAvgUtil =
    computedTotalUsedStockLength > 0 ? (computedTotalPartsLength / computedTotalUsedStockLength) * 100 : 0;

  const rawSummary = data?.summary || fallbackSummary;
  const summary = {
    totalPartsLength: rawSummary?.totalPartsLength ?? computedTotalPartsLength,
    totalUsedStockLength: rawSummary?.totalUsedStockLength ?? computedTotalUsedStockLength,
    totalCutsCount: rawSummary?.totalCutsCount ?? computedTotalCutsCount,
    totalRemnant: rawSummary?.totalRemnant ?? computedTotalRemnant,
    avgUtilization: rawSummary?.avgUtilization ?? computedAvgUtil,
  };

  const totalPartsQty = layouts.reduce((sum, l) => sum + l.parts.length * l.repetition, 0);
  const totalBarsUsed = layouts.reduce((sum, l) => sum + l.repetition, 0);

  // Required stocks grouped by diameter + length + type
  const requiredStocksMap = {};
  layouts.forEach((l) => {
    const key = `${l.diameter}-${l.stockLength}-${l.isVirtual ? 'v' : l.isRemnant ? 'rem' : 'std'}`;
    const diaNum = parseFloat(l.diameter || '12');
    const singleWeight = (l.stockLength / 1000) * ((diaNum * diaNum) / 162);
    const totalWeight = singleWeight * l.repetition;

    if (!requiredStocksMap[key]) {
      requiredStocksMap[key] = {
        diameter: l.diameter || '12',
        length: l.stockLength,
        quantity: 0,
        totalLength: 0,
        weightInKgs: 0,
        isVirtual: !!l.isVirtual,
        isRemnant: !!l.isRemnant,
      };
    }
    requiredStocksMap[key].quantity += l.repetition;
    requiredStocksMap[key].totalLength += (l.stockLength * l.repetition) / 1000;
    requiredStocksMap[key].weightInKgs += totalWeight;
  });
  const requiredStocks = Object.values(requiredStocksMap).sort(
    (a, b) => parseFloat(a.diameter) - parseFloat(b.diameter),
  );
  const totalRequiredStockWeight = requiredStocks.reduce((sum, s) => sum + (s.weightInKgs || 0), 0);

  // Diameter-wise wastage & utilization summary
  const diaWeightSummaryMap = {};
  layouts.forEach((l) => {
    const dia = l.diameter || '12';
    const diaNum = parseFloat(dia);
    if (!diaWeightSummaryMap[dia]) {
      diaWeightSummaryMap[dia] = {
        diameter: dia,
        totalStockLength: 0,
        totalPartsLength: 0,
        remnantKg: 0,
        scrapKg: 0,
        threshold: scrapRulesMap[diaNum] ?? 1000,
      };
    }
    diaWeightSummaryMap[dia].threshold = scrapRulesMap[diaNum] ?? 1000;
    diaWeightSummaryMap[dia].totalStockLength += l.stockLength * l.repetition;

    const layoutPartsLength = l.parts.reduce((sum, p) => sum + p.length, 0);
    diaWeightSummaryMap[dia].totalPartsLength += layoutPartsLength * l.repetition;

    let wasteLen = parseFloat(l.waste);
    if (isNaN(wasteLen)) {
      wasteLen = Math.max(0, l.stockLength - layoutPartsLength);
    }

    if (wasteLen > 0) {
      const weightPerMeter = (diaNum * diaNum) / 162;
      const wasteWeightKg = (wasteLen / 1000) * weightPerMeter * l.repetition;
      const threshold = diaWeightSummaryMap[dia].threshold;

      if (wasteLen >= threshold) {
        diaWeightSummaryMap[dia].remnantKg += wasteWeightKg;
      } else {
        diaWeightSummaryMap[dia].scrapKg += wasteWeightKg;
      }
    }
  });

  const diaWeightSummary = Object.values(diaWeightSummaryMap)
    .map((d) => {
      const diaNum = parseFloat(d.diameter);
      const weightPerMeter = Math.round(((diaNum * diaNum) / 162) * 100) / 100;
      const totalStockKg = (d.totalStockLength / 1000) * weightPerMeter;
      const utilisationKg = (d.totalPartsLength / 1000) * weightPerMeter;
      const remnantKg = d.remnantKg;
      const scrapKg = d.scrapKg;
      const totalWastageKg = remnantKg + scrapKg;
      const wastagePercent = totalStockKg > 0 ? (totalWastageKg / totalStockKg) * 100 : 0;
      const remnantPercent = totalStockKg > 0 ? (remnantKg / totalStockKg) * 100 : 0;
      const scrapPercent = totalStockKg > 0 ? (scrapKg / totalStockKg) * 100 : 0;
      const utilisationPercent = totalStockKg > 0 ? (utilisationKg / totalStockKg) * 100 : 0;
      return {
        diameter: d.diameter,
        threshold: d.threshold,
        totalStockKg,
        utilisationKg,
        remnantKg,
        scrapKg,
        totalWastageKg,
        wastagePercent,
        remnantPercent,
        scrapPercent,
        utilisationPercent,
      };
    })
    .sort((a, b) => parseFloat(a.diameter) - parseFloat(b.diameter));

  const totalStockKgSum = diaWeightSummary.reduce((sum, d) => sum + d.totalStockKg, 0);
  const totalUtilisationKgSum = diaWeightSummary.reduce((sum, d) => sum + d.utilisationKg, 0);
  const totalRemnantKgSum = diaWeightSummary.reduce((sum, d) => sum + d.remnantKg, 0);
  const totalScrapKgSum = diaWeightSummary.reduce((sum, d) => sum + d.scrapKg, 0);
  const totalWastageKgSum = totalRemnantKgSum + totalScrapKgSum;
  const totalWastagePercent = totalStockKgSum > 0 ? (totalWastageKgSum / totalStockKgSum) * 100 : 0;

  // Per-layout waste tracker
  const wasteTracker = layouts.map((l) => {
    const diaNum = parseFloat(l.diameter || '12');
    const threshold = scrapRulesMap[diaNum] ?? 1000;
    const partsLen = l.parts.reduce((sum, p) => sum + p.length, 0);
    let wasteLen = parseFloat(l.waste);
    if (isNaN(wasteLen)) wasteLen = Math.max(0, l.stockLength - partsLen);
    const isRemnant = wasteLen >= threshold && wasteLen > 0;
    const weightPerMeter = (diaNum * diaNum) / 162;
    const wasteWeightKg = (wasteLen / 1000) * weightPerMeter * l.repetition;
    return {
      layoutId: l.id,
      diameter: diaNum,
      repetition: l.repetition,
      cutsCount: l.cutsCount,
      stockLength: l.stockLength,
      wasteLenPerBar: wasteLen,
      totalWasteLen: wasteLen * l.repetition,
      wasteWeightKg,
      type: wasteLen === 0 ? 'none' : isRemnant ? 'remnant' : 'scrap',
      threshold,
      isVirtual: !!l.isVirtual,
    };
  });

  const wasteTrackerByDia = {};
  wasteTracker.forEach((row) => {
    const key = String(row.diameter);
    if (!wasteTrackerByDia[key]) wasteTrackerByDia[key] = [];
    wasteTrackerByDia[key].push(row);
  });
  const wasteTrackerDias = Object.keys(wasteTrackerByDia).sort((a, b) => parseFloat(a) - parseFloat(b));

  const getCostPerKgForDia = (diameter) => {
    const stockItem = data?.inputStock?.find((s) => String(s.diameter) === String(diameter));
    return stockItem?.costPerKg ? parseFloat(stockItem.costPerKg) : 60;
  };

  const totalRemnantsSavings = diaWeightSummary.reduce(
    (sum, d) => sum + d.remnantKg * getCostPerKgForDia(d.diameter),
    0,
  );
  const totalScrapLossCost = diaWeightSummary.reduce(
    (sum, d) => sum + d.scrapKg * getCostPerKgForDia(d.diameter),
    0,
  );
  const totalYieldValue = diaWeightSummary.reduce(
    (sum, d) => sum + d.utilisationKg * getCostPerKgForDia(d.diameter),
    0,
  );

  return {
    layouts,
    summary,
    totalPartsQty,
    totalBarsUsed,
    requiredStocks,
    totalRequiredStockWeight,
    diaWeightSummary,
    totalStockKgSum,
    totalUtilisationKgSum,
    totalRemnantKgSum,
    totalScrapKgSum,
    totalWastageKgSum,
    totalWastagePercent,
    wasteTracker,
    wasteTrackerByDia,
    wasteTrackerDias,
    totalRemnantsSavings,
    totalScrapLossCost,
    totalYieldValue,
  };
}

export function exportBatchReportToExcel(data, scrapRulesMap = {}, fallbackLayouts = [], fallbackSummary = null) {
  const { layouts } = buildBatchReportMetrics(data, scrapRulesMap, fallbackLayouts, fallbackSummary);
  let csvContent =
    'Layout,Repetition,Diameter (mm),Stock Length (mm),Cuts,Waste (mm),Utilization (%),Status,Cut Details\n';

  layouts.forEach((layout) => {
    const partsStr = layout.parts.map((p) => `${p.length}mm`).join(' | ');
    const status = layout.isVirtual ? 'Unavailable' : 'Available';
    const utilStr = Number(layout.utilization || 0).toFixed(2);
    const row = `${layout.id},${layout.repetition},${layout.diameter || '12'},${layout.stockLength},${layout.cutsCount},${layout.waste},${utilStr}%,${status},"${partsStr}"`;
    csvContent += row + '\n';
  });

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', 'rebar_optima_cut_list.csv');
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export async function downloadBatchReportPdf(element, filename = 'rebar_optima_report.pdf') {
  if (!element) return;
  element.classList.add('print-mode');
  const opt = {
    margin: [7, 6, 8, 6],
    filename,
    image: { type: 'jpeg', quality: 0.99 },
    html2canvas: {
      scale: 3,
      useCORS: true,
      logging: false,
      windowWidth: 1000,
      allowTaint: true,
      onclone: (clonedDoc) => {
        const portal = clonedDoc.querySelector('.is-pdf-exporting');
        if (portal) {
          portal.style.position = 'static';
          portal.style.left = '0';
          portal.style.top = '0';
          portal.style.width = '100%';
        }
      },
    },
    pagebreak: { mode: ['css', 'legacy'], after: '.pdf-page-break' },
    jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
    ignoreElements: (el) => el.classList.contains('no-print'),
  };

  try {
    await html2pdf().set(opt).from(element).save();
  } finally {
    element.classList.remove('print-mode');
  }
}
