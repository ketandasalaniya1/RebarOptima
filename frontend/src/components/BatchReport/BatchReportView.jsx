import React from 'react';
import {
  CheckCircle2,
  Package,
  TrendingUp,
  ClipboardList,
  Scissors,
  PieChart,
  Trash2,
  BarChart3,
  Recycle,
  Sparkles,
} from 'lucide-react';
import { getTextStyle } from '../../utils/batchReport';
import '../../pages/ResultsPage/ResultsPage.css';

export default function BatchReportView({
  reportRef,
  printOption = 'full',
  data,
  metrics,
  scrapRulesMap = {},
}) {
  const {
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
  } = metrics;

  const dateObj = data?.createdAt ? new Date(data.createdAt) : new Date();
  const reportDate = dateObj.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });

  return (
    <div ref={reportRef} className={`print-content-root print-mode-${printOption}`}>
      {/* ── Professional Print Header (hidden on screen) ── */}
      <div className="print-report-header print-only">
        <div className="prh-brand">
          <div className="prh-logo">RO</div>
          <div>
            <div className="prh-title">RebarOptima</div>
            <div className="prh-subtitle">
              {data?.batchName ? `${data.batchName} — Cutting Optimization Report` : 'Steel Cutting Optimization Report'}
            </div>
          </div>
        </div>
        <div className="prh-meta">
          <div className="prh-meta-row">
            <strong>Generated:</strong> {reportDate}
          </div>
          <div className="prh-meta-row">
            <strong>Total Bars:</strong> {totalBarsUsed} bars &nbsp;|&nbsp; <strong>Layouts:</strong> {layouts.length}
          </div>
          <div className="prh-meta-row">
            <strong>Utilization:</strong> {summary.avgUtilization.toFixed(2)}% &nbsp;|&nbsp; <strong>Total Cuts:</strong>{' '}
            {summary.totalCutsCount}
          </div>
        </div>
      </div>

      {/* Main Title & Optimal Badge */}
      <div className="results-title-section">
        <h1 className="results-title">{data?.batchName || 'Optimization Result'}</h1>
        <span className="badge-optimal">
          <CheckCircle2 size={14} style={{ marginRight: '4px', verticalAlign: 'middle' }} />
          Optimal
        </span>
      </div>

      {/* Metadata Row */}
      <div className="results-metadata-grid">
        <div>
          <span className="meta-lbl">Date</span>
          <span className="meta-v">{dateObj.toLocaleString('en-GB')}</span>
        </div>
        <div>
          <span className="meta-lbl">Total Parts Length</span>
          <span className="meta-v">
            {(summary.totalPartsLength / 1000).toLocaleString(undefined, { maximumFractionDigits: 0 })} m
          </span>
        </div>
        <div>
          <span className="meta-lbl">Units</span>
          <span className="meta-v">Metric (m)</span>
        </div>
      </div>

      {/* Top Summary Cards (4 Cards) */}
      <div className="top-cards-grid">
        <div className="card summary-icon-card">
          <div className="card-info">
            <span className="stat-label">Total Parts Length (Qty)</span>
            <span className="stat-value">
              {(summary.totalPartsLength / 1000).toLocaleString(undefined, { maximumFractionDigits: 0 })}{' '}
              <span className="stat-unit">m</span> <span className="stat-sub">({totalPartsQty})</span>
            </span>
          </div>
          <div className="card-icon">
            <Package size={20} color="var(--accent-text)" />
          </div>
        </div>

        <div className="card summary-icon-card">
          <div className="card-info">
            <span className="stat-label">Used Stock Length</span>
            <span className="stat-value">
              {(summary.totalUsedStockLength / 1000).toLocaleString(undefined, { maximumFractionDigits: 0 })}{' '}
              <span className="stat-unit">m</span>
            </span>
            <span className="stat-percentage">({summary.avgUtilization.toFixed(3)}%)</span>
          </div>
          <div className="card-icon">
            <TrendingUp size={20} color="var(--accent-text)" />
          </div>
        </div>

        <div className="card summary-icon-card">
          <div className="card-info">
            <span className="stat-label">Total Cutting Layouts</span>
            <span className="stat-value">{layouts.length}</span>
          </div>
          <div className="card-icon">
            <ClipboardList size={20} color="var(--accent-text)" />
          </div>
        </div>

        <div className="card summary-icon-card">
          <div className="card-info">
            <span className="stat-label">Total Cuts</span>
            <span className="stat-value">{summary.totalCutsCount}</span>
          </div>
          <div className="card-icon">
            <Scissors size={20} color="var(--accent-text)" />
          </div>
        </div>
      </div>

      {/* Financial Summary (₹) Section */}
      <div className="card financial-summary-card">
        <h3 className="financial-card-heading">Financial Summary (₹)</h3>
        <div className="financial-grid">
          <div className="financial-stat">
            <span className="fin-lbl">Total Scrap Loss Cost</span>
            <span className="fin-val text-red">
              ₹{totalScrapLossCost.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
            </span>
            <span className="fin-hint">(Steel purchased material wasted)</span>
          </div>
          <div className="financial-stat">
            <span className="fin-lbl">Reused Remnants Savings</span>
            <span className="fin-val text-green">
              ₹{totalRemnantsSavings.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
            </span>
            <span className="fin-hint">(Recovered value of remnant inventory)</span>
          </div>
          <div className="financial-stat">
            <span className="fin-lbl">Est. Batch Yield Value</span>
            <span className="fin-val">
              ₹{totalYieldValue.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
            </span>
            <span className="fin-hint">(Value of cut pieces in structure)</span>
          </div>
        </div>
      </div>

      {/* Tables Row: Required Stocks & Summary */}
      <div className="tables-grid">
        <div className="tables-left-col">
          {/* Required Stocks */}
          <div className="card table-card table-card-required-stocks">
            <h3 className="table-card-heading">Required Stocks</h3>
            <table className="summary-table">
              <thead>
                <tr>
                  <th>Diameter (mm)</th>
                  <th>Stock Length (m)</th>
                  <th>Quantity (Bars)</th>
                  <th>Total Length (m)</th>
                  <th>Total Weight</th>
                </tr>
              </thead>
              <tbody>
                {requiredStocks.map((s, idx) => (
                  <tr
                    key={idx}
                    className={s.isVirtual ? 'tr-virtual' : s.isRemnant ? 'tr-remnant-stock' : ''}
                  >
                    <td>
                      {s.diameter} mm
                      {s.isVirtual && (
                        <span
                          className="text-virtual"
                          style={{ fontSize: '10px', marginLeft: '6px', fontWeight: 'bold' }}
                        >
                          (Unavailable)
                        </span>
                      )}
                      {s.isRemnant && (
                        <span className="badge-remnant-pill">
                          <Sparkles size={11} /> (Reused Remnant)
                        </span>
                      )}
                    </td>
                    <td>{(s.length / 1000).toLocaleString(undefined, { maximumFractionDigits: 2 })} m</td>
                    <td
                      className={s.isVirtual ? 'text-virtual' : s.isRemnant ? 'text-cyan' : ''}
                      style={s.isVirtual || s.isRemnant ? { fontWeight: 'bold' } : {}}
                    >
                      {s.quantity}
                    </td>
                    <td>
                      {((s.length * s.quantity) / 1000).toLocaleString(undefined, { maximumFractionDigits: 2 })}
                    </td>
                    <td className="font-bold">
                      {Math.round(s.weightInKgs).toLocaleString()} kg
                      {s.weightInKgs >= 1000 && (
                        <span
                          style={{
                            fontSize: '10px',
                            color: 'var(--text-secondary)',
                            display: 'block',
                            fontWeight: 'normal',
                          }}
                        >
                          ({(s.weightInKgs / 1000).toFixed(2)} MT)
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
                <tr className="total-row">
                  <td colSpan={2}>TOTAL</td>
                  <td>{totalBarsUsed}</td>
                  <td>
                    {(summary.totalUsedStockLength / 1000).toLocaleString(undefined, {
                      maximumFractionDigits: 0,
                    })}
                  </td>
                  <td>
                    {Math.round(totalRequiredStockWeight).toLocaleString()} kg
                    {totalRequiredStockWeight >= 1000 && (
                      <span style={{ fontSize: '10px', display: 'block', opacity: 0.85 }}>
                        ({(totalRequiredStockWeight / 1000).toFixed(2)} MT)
                      </span>
                    )}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Wastage & Utilisation (dia-wise) */}
          <div className="card table-card table-card-wastage">
            <h3 className="table-card-heading">Wastage &amp; Utilisation (dia-wise)</h3>
            <table className="summary-table">
              <thead>
                <tr>
                  <th>Diameter (mm)</th>
                  <th>Total Stock (kg)</th>
                  <th>Utilisation (kg)</th>
                  <th>Remnant (kg)</th>
                  <th>Scrap (kg)</th>
                  <th>Total Waste (kg)</th>
                  <th>Wastage (%)</th>
                </tr>
              </thead>
              <tbody>
                {diaWeightSummary.map((s, idx) => (
                  <tr key={idx}>
                    <td>
                      {s.diameter} mm
                      <span style={{ fontSize: '10px', color: 'var(--text-secondary)', display: 'block' }}>
                        Rule: ≥{s.threshold}mm
                      </span>
                    </td>
                    <td>{s.totalStockKg.toFixed(2)}</td>
                    <td>{s.utilisationKg.toFixed(2)}</td>
                    <td className="text-cyan font-bold">{s.remnantKg.toFixed(2)}</td>
                    <td className="text-red font-bold">{s.scrapKg.toFixed(2)}</td>
                    <td className="text-orange font-bold">{s.totalWastageKg.toFixed(2)}</td>
                    <td>{s.wastagePercent.toFixed(2)}%</td>
                  </tr>
                ))}
                <tr className="total-row">
                  <td>TOTAL</td>
                  <td>{totalStockKgSum.toFixed(2)}</td>
                  <td>{totalUtilisationKgSum.toFixed(2)}</td>
                  <td className="text-cyan">{totalRemnantKgSum.toFixed(2)}</td>
                  <td className="text-red">{totalScrapKgSum.toFixed(2)}</td>
                  <td className="text-orange">{totalWastageKgSum.toFixed(2)}</td>
                  <td>{totalWastagePercent.toFixed(2)}%</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Summary Table */}
        <div className="card table-card table-card-summary">
          <h3 className="table-card-heading">Summary</h3>
          <table className="info-summary-table">
            <tbody>
              <tr>
                <td>Total parts length (Quantity)</td>
                <td className="text-right font-bold">
                  {(summary.totalPartsLength / 1000).toLocaleString(undefined, { maximumFractionDigits: 0 })} m (
                  {totalPartsQty})
                </td>
              </tr>
              <tr>
                <td>Used stocks total length (Yield)</td>
                <td className="text-right font-bold text-green">
                  {(summary.totalUsedStockLength / 1000).toLocaleString(undefined, { maximumFractionDigits: 0 })} m (
                  {summary.avgUtilization.toFixed(3)}%)
                </td>
              </tr>
              <tr>
                <td>Total cutting layouts</td>
                <td className="text-right font-bold">{layouts.length}</td>
              </tr>
              <tr>
                <td>Total number of cuts</td>
                <td className="text-right font-bold">{summary.totalCutsCount}</td>
              </tr>
              <tr>
                <td>Total material remnant</td>
                <td className="text-right font-bold text-orange">
                  {(summary.totalRemnant / 1000).toLocaleString(undefined, { maximumFractionDigits: 0 })} m (
                  {(100 - summary.avgUtilization).toFixed(3)}%)
                </td>
              </tr>
              <tr className="progress-row">
                <td>Average utilization</td>
                <td className="text-right">
                  <div className="util-progress-container">
                    <div className="util-progress-bar" style={{ width: `${summary.avgUtilization}%` }} />
                    <span className="util-progress-text">{summary.avgUtilization.toFixed(2)}%</span>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Cutting Layouts Section */}
      <div className="layouts-section">
        <h2 className="layouts-heading-title">Cutting Layouts</h2>

        {layouts.map((layout) => (
          <div
            key={layout.id}
            className={`card layout-card-new ${layout.isVirtual ? 'layout-virtual-card layout-virtual' : ''} ${
              layout.isRemnant ? 'layout-reused-remnant-card' : ''
            }`}
          >
            <div className="layout-grid-new">
              {/* Left Panel */}
              <div className="layout-left-panel">
                <div
                  className={`layout-avatar-id ${layout.isVirtual ? 'badge-virtual' : ''} ${
                    layout.isRemnant ? 'badge-remnant-avatar' : ''
                  }`}
                >
                  {layout.id}
                </div>
                <div className="layout-info-stack">
                  <div className="layout-rep-info">
                    <span className="layout-rep-val">{layout.repetition}x</span>
                    <span className="layout-rep-label">Repetition</span>
                  </div>
                  <div className="layout-details-grid">
                    <div className="detail-item">
                      <span className="detail-lbl">Diameter</span>
                      <span className="detail-val">{layout.diameter || '12'} mm</span>
                    </div>
                    <div className="detail-item">
                      <span className="detail-lbl">
                        {layout.isVirtual
                          ? 'Stock (Unavailable)'
                          : layout.isRemnant
                            ? 'Stock (Remnant)'
                            : 'Stock Length'}
                      </span>
                      <span
                        className={`detail-val ${
                          layout.isVirtual ? 'text-virtual' : layout.isRemnant ? 'text-cyan font-bold' : ''
                        }`}
                      >
                        {layout.stockLength.toLocaleString()} mm
                        {layout.isRemnant && (
                          <span className="reused-remnant-inline-badge">
                            <Sparkles size={10} /> Reused
                          </span>
                        )}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Middle Panel with ruler */}
              <div className="layout-middle-panel">
                <div
                  className="layout-middle-header"
                  style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
                >
                  <div className="colors-indicator-legend">
                    {Array.from(new Set(layout.parts.map((p) => p.length))).map((len, idx) => {
                      const part = layout.parts.find((p) => p.length === len);
                      return (
                        <span
                          key={idx}
                          className="legend-item"
                          style={{ marginRight: '8px', display: 'inline-flex', alignItems: 'center' }}
                        >
                          <span
                            className="legend-dot"
                            style={{
                              backgroundColor: part.color,
                              width: '8px',
                              height: '8px',
                              borderRadius: '50%',
                              display: 'inline-block',
                              marginRight: '4px',
                            }}
                          />
                          {len.toLocaleString()}
                        </span>
                      );
                    })}
                  </div>
                  <div
                    className="layout-header-status-badges"
                    style={{ display: 'flex', gap: '6px', alignItems: 'center' }}
                  >
                    {layout.isRemnant && (
                      <span className="badge-used-remnant">
                        <Sparkles size={12} /> REUSED REMNANT BAR ({layout.stockLength.toLocaleString()} mm)
                      </span>
                    )}
                    {layout.isVirtual && (
                      <span
                        className="badge-optimal"
                        style={{
                          background: '#fce8e6',
                          color: '#a51d24',
                          border: '1px solid #f5c2c7',
                          fontSize: '10px',
                          padding: '2px 8px',
                          borderRadius: '4px',
                          fontWeight: 'bold',
                        }}
                      >
                        ⚠️ STOCK UNAVAILABLE (NEEDS PURCHASE)
                      </span>
                    )}
                  </div>
                </div>

                <div className="visual-bar-wrapper">
                  <div className="visual-bar-ruler">
                    {layout.parts.map((p, idx) => {
                      const percent = (p.length / layout.stockLength) * 100;
                      return (
                        <div
                          key={idx}
                          className="bar-segment"
                          style={{
                            width: `${percent}%`,
                            backgroundColor: p.color,
                            ...getTextStyle(p.color),
                          }}
                          title={`${p.length.toLocaleString()} mm`}
                        >
                          {percent >= 5.5 ? p.length.toLocaleString() : ''}
                        </div>
                      );
                    })}
                    {/* Waste / Remnant Segment */}
                    {(() => {
                      const diaNum = parseFloat(layout.diameter || '12');
                      const threshold = scrapRulesMap[diaNum] ?? 1000;
                      const partsLen = layout.parts.reduce((sum, p) => sum + p.length, 0);
                      const remnantLen = layout.stockLength - partsLen;
                      const wastePercent = (remnantLen / layout.stockLength) * 100;
                      const isRemnant = remnantLen >= threshold;
                      if (wastePercent > 0.1) {
                        const getRemnantText = (rLen, wPercent, isRem) => {
                          const label = isRem ? 'Remnant' : 'Scrap';
                          if (wPercent >= 22) return `${label}: ${rLen.toLocaleString()} mm`;
                          if (wPercent >= 10) return `${rLen.toLocaleString()} mm`;
                          if (wPercent >= 5.5) return rLen.toLocaleString();
                          return '';
                        };
                        return (
                          <div
                            className={`bar-segment remnant-segment ${isRemnant ? 'is-remnant-bar' : 'is-scrap-bar'}`}
                            style={{
                              width: `${wastePercent}%`,
                              backgroundColor: isRemnant ? '#0891b2' : '#dc2626',
                            }}
                            title={`${isRemnant ? 'Reusable Remnant' : 'Scrap Waste'}: ${remnantLen.toLocaleString()} mm (Rule: ≥${threshold}mm)`}
                          >
                            {getRemnantText(remnantLen, wastePercent, isRemnant)}
                          </div>
                        );
                      }
                      return null;
                    })()}
                  </div>
                </div>
              </div>

              {/* Right Panel */}
              <div className="layout-right-panel">
                <div className="right-stat-box">
                  <span className="right-stat-lbl">Cuts</span>
                  <span className="right-stat-val">{layout.cutsCount}</span>
                </div>

                <div className="right-stat-box">
                  <span className="right-stat-lbl">Waste</span>
                  {(() => {
                    const diaNum = parseFloat(layout.diameter || '12');
                    const threshold = scrapRulesMap[diaNum] ?? 1000;
                    let wasteLen = parseFloat(layout.waste);
                    if (isNaN(wasteLen)) {
                      const partsLen = layout.parts.reduce((sum, p) => sum + p.length, 0);
                      wasteLen = Math.max(0, layout.stockLength - partsLen);
                    }
                    const isRemnant = wasteLen >= threshold;
                    return (
                      <span className={`right-stat-val ${isRemnant ? 'text-cyan' : 'text-red'}`}>
                        {wasteLen.toLocaleString()} mm
                        <span
                          style={{
                            fontSize: '10px',
                            display: 'block',
                            fontWeight: 'bold',
                            color: isRemnant ? '#0891b2' : '#dc2626',
                          }}
                        >
                          ({isRemnant ? 'Remnant' : 'Scrap'})
                        </span>
                      </span>
                    );
                  })()}
                </div>

                <div className="right-stat-box">
                  <span className="right-stat-lbl">Utilization</span>
                  <span className="right-stat-val text-green">{Number(layout.utilization || 0).toFixed(2)}%</span>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Bottom Summary Indicators (4 cards) */}
      <div className="bottom-summary-grid">
        <div className="card bottom-card">
          <div className="bottom-icon circle-chart">
            <PieChart size={18} color="#2da44e" />
          </div>
          <div>
            <div className="bottom-lbl">OVERALL UTILIZATION</div>
            <div className="bottom-v text-green">{summary.avgUtilization.toFixed(2)}%</div>
          </div>
        </div>

        <div className="card bottom-card">
          <div className="bottom-icon">
            <Trash2 size={18} color="var(--accent-text)" />
          </div>
          <div>
            <div className="bottom-lbl">TOTAL WASTE</div>
            <div className="bottom-v text-orange">
              {summary.totalRemnant.toLocaleString()} mm{' '}
              <span className="bottom-v-sub">({(100 - summary.avgUtilization).toFixed(3)}%)</span>
            </div>
          </div>
        </div>

        <div className="card bottom-card">
          <div className="bottom-icon">
            <BarChart3 size={18} color="var(--text-primary)" />
          </div>
          <div>
            <div className="bottom-lbl">TOTAL BARS USED</div>
            <div className="bottom-v">{totalBarsUsed}</div>
          </div>
        </div>

        <div className="card bottom-card">
          <div className="bottom-icon">
            <Scissors size={18} color="var(--text-primary)" />
          </div>
          <div>
            <div className="bottom-lbl">TOTAL CUTS</div>
            <div className="bottom-v">{summary.totalCutsCount}</div>
          </div>
        </div>
      </div>

      {/* Remnant & Scrap Tracker Table */}
      <div className="wt-card">
        {/* Card Header */}
        <div className="wt-card-header">
          <div className="wt-card-title-group">
            <div className="wt-card-icon-wrap">
              <Recycle size={20} />
            </div>
            <div>
              <h3 className="wt-card-title">Remnant &amp; Scrap Steel Tracker</h3>
              <p className="wt-card-desc">
                Per-layout waste breakdown — cross-reference with Layout IDs in Cutting Layouts above.
              </p>
            </div>
          </div>
          <div className="wt-legend-pills">
            <span className="wt-pill wt-pill-remnant">
              <span className="wt-pill-dot wt-dot-remnant" />
              Reusable Remnant
            </span>
            <span className="wt-pill wt-pill-scrap">
              <span className="wt-pill-dot wt-dot-scrap" />
              Scrap
            </span>
          </div>
        </div>

        {/* Summary stat cards */}
        <div className="wt-summary-strip">
          <div className="wt-stat-card wt-stat-remnant">
            <span className="wt-stat-val">
              {totalRemnantKgSum.toFixed(2)} <span className="wt-stat-unit">kg</span>
            </span>
            <span className="wt-stat-lbl">Total Reusable Remnant</span>
          </div>
          <div className="wt-stat-card wt-stat-scrap">
            <span className="wt-stat-val">
              {totalScrapKgSum.toFixed(2)} <span className="wt-stat-unit">kg</span>
            </span>
            <span className="wt-stat-lbl">Total Scrap</span>
          </div>
          <div className="wt-stat-card wt-stat-total">
            <span className="wt-stat-val">
              {(totalRemnantKgSum + totalScrapKgSum).toFixed(2)} <span className="wt-stat-unit">kg</span>
            </span>
            <span className="wt-stat-lbl">Total Waste Material</span>
          </div>
          <div className="wt-stat-card wt-stat-pct">
            <span className="wt-stat-val">
              {totalStockKgSum > 0 && totalRemnantKgSum + totalScrapKgSum > 0
                ? ((totalRemnantKgSum / (totalRemnantKgSum + totalScrapKgSum)) * 100).toFixed(0)
                : 0}
              <span className="wt-stat-unit">%</span>
            </span>
            <span className="wt-stat-lbl">Waste Recovered as Remnant</span>
          </div>
        </div>

        {/* Table */}
        <div className="wt-table-wrap">
          <table className="wt-table">
            <thead>
              <tr>
                <th className="wt-th-type">Type</th>
                <th>Layout</th>
                <th>Dia</th>
                <th>Stock Length</th>
                <th>Reps</th>
                <th>Cuts</th>
                <th>Waste / Bar</th>
                <th>Total Waste Length</th>
                <th>Weight (kg)</th>
              </tr>
            </thead>
            <tbody>
              {wasteTrackerDias.map((dia) => {
                const rows = wasteTrackerByDia[dia];
                const subRemnantKg = rows
                  .filter((r) => r.type === 'remnant')
                  .reduce((s, r) => s + r.wasteWeightKg, 0);
                const subScrapKg = rows
                  .filter((r) => r.type === 'scrap')
                  .reduce((s, r) => s + r.wasteWeightKg, 0);
                const subRemnantLen = rows
                  .filter((r) => r.type === 'remnant')
                  .reduce((s, r) => s + r.totalWasteLen, 0);
                const subScrapLen = rows
                  .filter((r) => r.type === 'scrap')
                  .reduce((s, r) => s + r.totalWasteLen, 0);
                return (
                  <React.Fragment key={dia}>
                    {/* Diameter group header */}
                    <tr className="wt-group-row">
                      <td colSpan={9}>
                        <div className="wt-group-inner">
                          <span className="wt-group-dia">{dia} mm</span>
                          <span className="wt-group-threshold">Remnant threshold ≥ {rows[0].threshold} mm</span>
                          {subRemnantKg > 0 && (
                            <span className="wt-group-chip wt-chip-remnant">
                              ↩ {subRemnantKg.toFixed(2)} kg remnant
                            </span>
                          )}
                          {subScrapKg > 0 && (
                            <span className="wt-group-chip wt-chip-scrap">✕ {subScrapKg.toFixed(2)} kg scrap</span>
                          )}
                        </div>
                      </td>
                    </tr>

                    {/* Per-layout rows */}
                    {rows.map((row, i) => (
                      <tr
                        key={`${dia}-${i}`}
                        className={`wt-data-row wt-type-${row.type}${row.isVirtual ? ' wt-virtual' : ''}`}
                      >
                        <td className="wt-type-cell">
                          <span className={`wt-type-pip wt-pip-${row.type}`} />
                          {row.type === 'remnant' && <span className="wt-type-label wt-type-remnant">Remnant</span>}
                          {row.type === 'scrap' && <span className="wt-type-label wt-type-scrap">Scrap</span>}
                          {row.type === 'none' && <span className="wt-type-label wt-type-none">—</span>}
                        </td>
                        <td>
                          <span className={`wt-layout-chip wt-layout-chip-${row.type}`}>{row.layoutId}</span>
                          {row.isVirtual && <span className="wt-unavail-tag">Unavail.</span>}
                        </td>
                        <td className="wt-cell-bold">{row.diameter} mm</td>
                        <td className="wt-cell-muted">{row.stockLength.toLocaleString()} mm</td>
                        <td className="wt-cell-center">{row.repetition}</td>
                        <td className="wt-cell-center">{row.cutsCount}</td>
                        <td>
                          {row.wasteLenPerBar > 0 ? (
                            <span
                              className={
                                row.type === 'remnant'
                                  ? 'wt-val-remnant'
                                  : row.type === 'scrap'
                                    ? 'wt-val-scrap'
                                    : ''
                              }
                            >
                              {row.wasteLenPerBar.toLocaleString()} <span className="wt-unit">mm</span>
                            </span>
                          ) : (
                            <span className="wt-zero">—</span>
                          )}
                        </td>
                        <td>
                          {row.totalWasteLen > 0 ? (
                            <span
                              className={
                                row.type === 'remnant'
                                  ? 'wt-val-remnant'
                                  : row.type === 'scrap'
                                    ? 'wt-val-scrap'
                                    : ''
                              }
                            >
                              {row.totalWasteLen.toLocaleString()} <span className="wt-unit">mm</span>
                            </span>
                          ) : (
                            <span className="wt-zero">—</span>
                          )}
                        </td>
                        <td>
                          {row.wasteWeightKg > 0 ? (
                            <span
                              className={`wt-weight ${
                                row.type === 'remnant'
                                  ? 'wt-val-remnant'
                                  : row.type === 'scrap'
                                    ? 'wt-val-scrap'
                                    : ''
                              }`}
                            >
                              {row.wasteWeightKg.toFixed(3)}
                            </span>
                          ) : (
                            <span className="wt-zero">—</span>
                          )}
                        </td>
                      </tr>
                    ))}

                    {/* Diameter subtotal */}
                    <tr className="wt-subtotal-row">
                      <td colSpan={6} className="wt-subtotal-label">
                        Subtotal — {dia} mm
                      </td>
                      <td colSpan={2}>
                        <div className="wt-subtotal-lens">
                          {subRemnantLen > 0 && (
                            <span className="wt-sub-chip wt-sub-remnant">
                              {subRemnantLen.toLocaleString()} mm remnant
                            </span>
                          )}
                          {subScrapLen > 0 && (
                            <span className="wt-sub-chip wt-sub-scrap">{subScrapLen.toLocaleString()} mm scrap</span>
                          )}
                        </div>
                      </td>
                      <td>
                        <div className="wt-subtotal-lens">
                          {subRemnantKg > 0 && (
                            <span className="wt-sub-chip wt-sub-remnant">{subRemnantKg.toFixed(3)} kg</span>
                          )}
                          {subScrapKg > 0 && (
                            <span className="wt-sub-chip wt-sub-scrap">{subScrapKg.toFixed(3)} kg</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Grand Total Banner */}
        <div className="wt-grand-banner">
          <div className="wt-grand-label">
            <Recycle size={16} style={{ marginRight: '6px', opacity: 0.7 }} />
            Grand Total
          </div>
          <div className="wt-grand-stats">
            <div className="wt-grand-stat">
              <span className="wt-grand-stat-val wt-grand-remnant">
                {wasteTracker
                  .filter((r) => r.type === 'remnant')
                  .reduce((s, r) => s + r.totalWasteLen, 0)
                  .toLocaleString()}{' '}
                mm
              </span>
              <span className="wt-grand-stat-sub">{totalRemnantKgSum.toFixed(2)} kg Remnant</span>
            </div>
            <div className="wt-grand-divider" />
            <div className="wt-grand-stat">
              <span className="wt-grand-stat-val wt-grand-scrap">
                {wasteTracker
                  .filter((r) => r.type === 'scrap')
                  .reduce((s, r) => s + r.totalWasteLen, 0)
                  .toLocaleString()}{' '}
                mm
              </span>
              <span className="wt-grand-stat-sub">{totalScrapKgSum.toFixed(2)} kg Scrap</span>
            </div>
            <div className="wt-grand-divider" />
            <div className="wt-grand-stat">
              <span className="wt-grand-stat-val">{(totalRemnantKgSum + totalScrapKgSum).toFixed(2)} kg</span>
              <span className="wt-grand-stat-sub">Total Waste</span>
            </div>
          </div>
        </div>
      </div>

      {/* Brand signature (visible on print only) */}
      <div className="print-footer print-only">
        <span>© 2026-2027 RebarOptima. All rights reserved.</span>
        <span>Generated: {reportDate} &nbsp;·&nbsp; RebarOptima Cut Optimizer &nbsp;·&nbsp; Confidential</span>
      </div>
    </div>
  );
}
