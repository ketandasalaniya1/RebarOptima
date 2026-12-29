import React, { useState, useEffect, useRef } from 'react';
import './ResultsPage.css';
import { batchesApi, inventoryApi } from '../../utils/api';
import { useActiveProject } from '../../hooks/useActiveProject';
import BatchReportView from '../../components/BatchReport/BatchReportView';
import {
  buildBatchReportMetrics,
  exportBatchReportToExcel,
  downloadBatchReportPdf,
} from '../../utils/batchReport';
import {
  ArrowLeft,
  Printer,
  CheckCircle2,
  Scissors,
  BarChart3,
  FileDown,
  FileSpreadsheet,
  Tag,
  X,
  Sparkles,
  ChevronDown,
  FileText,
  Loader2,
  Database,
  Check,
} from 'lucide-react';

const mockLayouts = [
  {
    id: 'A',
    repetition: 8,
    stockLength: 12000,
    parts: [
      { length: 4500, color: '#36454F' },
      { length: 1200, color: '#71797E' },
      { length: 950, color: '#708090' },
      { length: 760, color: '#808080' },
      { length: 760, color: '#808080' },
      { length: 760, color: '#808080' },
      { length: 760, color: '#808080' },
      { length: 760, color: '#808080' },
      { length: 760, color: '#808080' },
      { length: 760, color: '#808080' },
    ],
    cutsCount: 10,
    waste: '30 mm (0.25%)',
    utilization: 99.75,
  },
  {
    id: 'B',
    repetition: 2,
    stockLength: 12000,
    parts: [
      { length: 4500, color: '#36454F' },
      { length: 1200, color: '#71797E' },
      { length: 950, color: '#708090' },
      { length: 950, color: '#708090' },
      { length: 950, color: '#708090' },
      { length: 950, color: '#708090' },
      { length: 950, color: '#708090' },
      { length: 760, color: '#808080' },
      { length: 760, color: '#808080' },
    ],
    cutsCount: 9,
    waste: '30 mm (0.25%)',
    utilization: 99.75,
  },
  {
    id: 'C',
    repetition: 15,
    stockLength: 12000,
    parts: [
      { length: 4500, color: '#36454F' },
      { length: 4500, color: '#36454F' },
      { length: 1200, color: '#71797E' },
      { length: 950, color: '#708090' },
      { length: 760, color: '#808080' },
    ],
    cutsCount: 5,
    waste: '90 mm (0.75%)',
    utilization: 99.25,
  },
  {
    id: 'D',
    repetition: 3,
    stockLength: 12000,
    parts: [
      { length: 4500, color: '#36454F' },
      { length: 1200, color: '#71797E' },
      { length: 1200, color: '#71797E' },
      { length: 1200, color: '#71797E' },
      { length: 1200, color: '#71797E' },
      { length: 950, color: '#708090' },
      { length: 950, color: '#708090' },
      { length: 760, color: '#808080' },
    ],
    cutsCount: 8,
    waste: '40 mm (0.33%)',
    utilization: 99.67,
  },
  {
    id: 'E',
    repetition: 17,
    stockLength: 12000,
    parts: [
      { length: 4500, color: '#36454F' },
      { length: 4500, color: '#36454F' },
      { length: 1200, color: '#71797E' },
      { length: 950, color: '#708090' },
      { length: 760, color: '#808080' },
    ],
    cutsCount: 5,
    waste: '90 mm (0.75%)',
    utilization: 99.25,
  },
  {
    id: 'F',
    repetition: 1,
    stockLength: 12000,
    parts: [
      { length: 4500, color: '#36454F' },
      { length: 1200, color: '#71797E' },
      { length: 1200, color: '#71797E' },
      { length: 1200, color: '#71797E' },
      { length: 950, color: '#708090' },
      { length: 950, color: '#708090' },
      { length: 950, color: '#708090' },
      { length: 950, color: '#708090' },
    ],
    cutsCount: 8,
    waste: '100 mm (0.83%)',
    utilization: 99.17,
  },
  {
    id: 'G',
    repetition: 1,
    stockLength: 12000,
    parts: [
      { length: 950, color: '#708090' },
      { length: 950, color: '#708090' },
      { length: 950, color: '#708090' },
      { length: 760, color: '#808080' },
      { length: 760, color: '#808080' },
      { length: 760, color: '#808080' },
    ],
    cutsCount: 6,
    waste: '6,870 mm (57.25%)',
    utilization: 42.75,
  },
];

const mockSummary = {
  totalPartsLength: 554480,
  totalUsedStockLength: 564000,
  totalCutsCount: 296,
  totalRemnant: 6870,
  avgUtilization: 98.312,
};

export default function ResultsPage({ data, onBack, onSaveSuccess }) {
  const { projectId } = useActiveProject();
  const [saveLoading, setSaveLoading] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [saveStep, setSaveStep] = useState(1);
  const [saveError, setSaveError] = useState('');
  const [scrapRulesMap, setScrapRulesMap] = useState({});
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [batchNameInput, setBatchNameInput] = useState(
    () =>
      data?.batchName ||
      `Batch #${new Date().toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' })}`,
  );

  const pageRef = useRef(null);
  const reportPrintRef = useRef(null);
  const [printOption, setPrintOption] = useState('full'); // 'full' | 'foreman' | 'summary'
  const [showPrintMenu, setShowPrintMenu] = useState(false);

  const triggerCustomPrint = (option) => {
    setPrintOption(option);
    setShowPrintMenu(false);
    setTimeout(() => {
      window.print();
    }, 150);
  };

  useEffect(() => {
    if (data?.batchName) {
      setBatchNameInput(data.batchName);
    }
  }, [data?.batchName]);

  useEffect(() => {
    async function loadScrapRules() {
      try {
        const rules = await inventoryApi.getScrapRules();
        if (Array.isArray(rules)) {
          const map = {};
          rules.forEach((r) => {
            map[Number(r.diameter)] = Number(r.scrapLengthThreshold);
          });
          setScrapRulesMap(map);
        }
      } catch (err) {
        console.warn('Failed to load scrap rules, defaulting to 1000mm threshold', err);
      }
    }
    loadScrapRules();
  }, []);

  const metrics = buildBatchReportMetrics(data, scrapRulesMap, mockLayouts, mockSummary);
  const { layouts, summary } = metrics;

  const handleOpenSaveModal = () => {
    setSaveError('');
    setSaveSuccess(false);
    setSaveStep(1);
    setShowSaveModal(true);
  };

  const handleConfirmSaveBatch = async () => {
    const nameToSave =
      batchNameInput.trim() ||
      `Batch #${new Date().toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' })}`;
    setSaveLoading(true);
    setSaveSuccess(false);
    setSaveStep(1);
    setSaveError('');

    const step2Timer = setTimeout(() => setSaveStep(2), 350);
    const step3Timer = setTimeout(() => setSaveStep(3), 800);

    try {
      if (!projectId) {
        throw new Error('Please select an active project before committing this batch.');
      }
      await batchesApi.commitBatch({
        projectId,
        batchName: nameToSave,
        inputStock: data?.inputStock || [],
        requiredParts: data?.requiredParts || [],
        layouts: layouts.map((l) => ({
          id: l.id,
          repetition: l.repetition,
          diameter: l.diameter,
          stockLength: l.stockLength,
          isVirtual: !!l.isVirtual,
          dbId: l.dbId,
          cutsCount: l.cutsCount,
          waste: l.waste,
          utilization: l.utilization,
          isRemnant: !!l.isRemnant,
          parts: l.parts,
        })),
        summary: {
          totalPartsLength: summary.totalPartsLength,
          totalUsedStockLength: summary.totalUsedStockLength,
          totalCutsCount: summary.totalCutsCount,
          totalRemnant: summary.totalRemnant,
          avgUtilization: summary.avgUtilization,
        },
      });

      clearTimeout(step2Timer);
      clearTimeout(step3Timer);
      setSaveStep(3);
      setSaveSuccess(true);

      setTimeout(() => {
        setShowSaveModal(false);
        setSaveLoading(false);
        setSaveSuccess(false);
        if (onSaveSuccess) {
          onSaveSuccess();
        }
      }, 950);
    } catch (err) {
      clearTimeout(step2Timer);
      clearTimeout(step3Timer);
      setSaveLoading(false);
      setSaveSuccess(false);
      setSaveError(err.message || 'Failed to save batch.');
    }
  };

  const exportToExcel = () => {
    exportBatchReportToExcel(data, scrapRulesMap, mockLayouts, mockSummary);
  };

  const downloadPDF = async () => {
    try {
      if (printOption !== 'full') {
        setPrintOption('full');
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
      await downloadBatchReportPdf(pageRef.current, 'rebar_optima_report.pdf');
    } catch (err) {
      console.error('PDF Generation Error:', err);
    }
  };

  return (
    <div ref={pageRef} className="results-page">
      {/* Top action header (hidden on print) */}
      <div className="results-actions no-print">
        <div className="actions-left">
          <button className="btn-edit-new" onClick={onBack}>
            <ArrowLeft size={16} /> Back to Optimizations
          </button>
        </div>
        <div className="actions-right">
          {!data?._id && (
            <button className="btn-commit-batch" onClick={handleOpenSaveModal} disabled={saveLoading}>
              {saveLoading ? (
                <>
                  <Loader2 size={16} className="btn-spinner animate-spin" />
                  <span>{saveSuccess ? 'Committed!' : 'Committing Batch...'}</span>
                </>
              ) : (
                <>
                  <CheckCircle2 size={16} />
                  <span>Save &amp; Commit Batch</span>
                </>
              )}
            </button>
          )}

          {/* Print Options Dropdown */}
          <div className="print-menu-wrapper">
            <button
              className="btn-print-report"
              onClick={() => setShowPrintMenu(!showPrintMenu)}
              title="Print options"
            >
              <Printer size={16} /> Print Options <ChevronDown size={14} />
            </button>

            {showPrintMenu && (
              <div className="print-dropdown-menu">
                <button className="print-opt-item" onClick={() => triggerCustomPrint('foreman')}>
                  <div className="print-opt-icon-box icon-foreman">
                    <Scissors size={17} />
                  </div>
                  <div className="print-opt-text">
                    <div className="print-opt-title">Steel Foreman Cut-Sheet</div>
                    <div className="print-opt-desc">Layouts + Stocks &amp; Wastage (No finances)</div>
                  </div>
                </button>

                <button className="print-opt-item" onClick={() => triggerCustomPrint('full')}>
                  <div className="print-opt-icon-box icon-full">
                    <FileText size={17} />
                  </div>
                  <div className="print-opt-text">
                    <div className="print-opt-title">Complete Executive Report</div>
                    <div className="print-opt-desc">All KPIs, layouts, wastage &amp; financials</div>
                  </div>
                </button>

                <button className="print-opt-item" onClick={() => triggerCustomPrint('summary')}>
                  <div className="print-opt-icon-box icon-summary">
                    <BarChart3 size={17} />
                  </div>
                  <div className="print-opt-text">
                    <div className="print-opt-title">1-Page Summary Sheet</div>
                    <div className="print-opt-desc">Yield, scrap loss &amp; remnant savings overview</div>
                  </div>
                </button>
              </div>
            )}
          </div>

          <button className="btn-download-pdf" onClick={downloadPDF}>
            <FileDown size={16} /> Download PDF
          </button>
          <button className="btn-download-excel" onClick={exportToExcel}>
            <FileSpreadsheet size={16} /> Download Excel
          </button>
        </div>
      </div>

      {saveError && (
        <div
          className="error-alert-banner no-print"
          style={{
            margin: '16px 0',
            background: 'rgba(232, 90, 58, 0.1)',
            border: '1px solid var(--danger)',
            color: 'var(--danger)',
            padding: '12px 16px',
            borderRadius: '6px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          <span>⚠️ {saveError}</span>
        </div>
      )}

      <BatchReportView
        reportRef={reportPrintRef}
        printOption={printOption}
        data={data}
        metrics={metrics}
        scrapRulesMap={scrapRulesMap}
      />

      {/* Save & Commit Batch Modal */}
      {showSaveModal && (
        <div className="modal-backdrop no-print save-commit-modal-backdrop">
          <div
            className={`modal-content card save-commit-modal-card ${saveLoading ? 'is-loading' : ''} ${
              saveSuccess ? 'is-success' : ''
            }`}
          >
            {!saveLoading && !saveSuccess ? (
              <>
                <div
                  className="modal-header"
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    borderBottom: '1px solid var(--card-border)',
                    paddingBottom: '12px',
                    marginBottom: '16px',
                  }}
                >
                  <h3
                    className="modal-title"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      fontSize: '16px',
                      fontWeight: '700',
                      margin: 0,
                      color: 'var(--text-primary)',
                    }}
                  >
                    <Tag size={18} color="var(--accent-text)" /> Save &amp; Commit Cutting Batch
                  </h3>
                  <button
                    className="modal-close-btn"
                    onClick={() => setShowSaveModal(false)}
                    style={{
                      background: 'transparent',
                      border: 'none',
                      color: 'var(--text-secondary)',
                      cursor: 'pointer',
                    }}
                  >
                    <X size={18} />
                  </button>
                </div>
                <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  <p className="modal-desc" style={{ fontSize: '13px', color: 'var(--text-secondary)', margin: 0 }}>
                    Specify a reference batch name to commit this optimization into inventory, deduct used stock, and
                    log remnants in batch history.
                  </p>
                  <div className="form-group" style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <label style={{ fontSize: '12px', fontWeight: '600', color: 'var(--text-secondary)' }}>
                      Batch Name
                    </label>
                    <input
                      type="text"
                      className="form-input"
                      value={batchNameInput}
                      onChange={(e) => setBatchNameInput(e.target.value)}
                      placeholder="e.g. Batch #13/08/26 - Ground Floor"
                      autoFocus
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleConfirmSaveBatch();
                      }}
                      style={{ width: '100%', fontSize: '14px', padding: '10px 14px', borderRadius: '6px' }}
                    />
                  </div>
                  {saveError && (
                    <div className="modal-error-badge">
                      <span>⚠️ {saveError}</span>
                    </div>
                  )}
                </div>
                <div
                  className="modal-footer"
                  style={{ marginTop: '20px', display: 'flex', justifyContent: 'flex-end', gap: '10px' }}
                >
                  <button
                    className="btn-secondary"
                    onClick={() => setShowSaveModal(false)}
                    style={{ padding: '8px 16px', borderRadius: '6px', cursor: 'pointer' }}
                  >
                    Cancel
                  </button>
                  <button
                    className="btn-primary btn-save-commit-submit"
                    onClick={handleConfirmSaveBatch}
                    disabled={!batchNameInput.trim()}
                  >
                    <CheckCircle2 size={16} /> Save &amp; Commit
                  </button>
                </div>
              </>
            ) : (
              <div className="save-commit-progress-view">
                <div className="save-commit-loader-anim-wrap">
                  <div className="save-loader-halo"></div>
                  <div className="save-loader-ring-outer"></div>
                  <div className="save-loader-ring-inner"></div>
                  <div className="save-loader-center-icon">
                    {saveSuccess ? (
                      <Check size={28} className="save-icon-success" />
                    ) : (
                      <Database size={24} className="save-icon-pulsing" />
                    )}
                  </div>
                </div>

                <h3 className="save-progress-title">
                  {saveSuccess ? 'Batch Committed Successfully!' : 'Saving & Committing Batch...'}
                </h3>

                <p className="save-progress-subtitle">
                  {saveSuccess
                    ? 'Inventory updated and history record created. Redirecting...'
                    : saveStep === 1
                      ? 'Verifying cut layouts and material allocation...'
                      : saveStep === 2
                        ? 'Deducting stock bars & creating remnant inventory...'
                        : 'Committing transaction to audit ledger and batch history...'}
                </p>

                <div className="save-progress-bar-track">
                  <div
                    className={`save-progress-bar-fill step-${saveStep} ${saveSuccess ? 'complete' : ''}`}
                    style={{
                      width: saveSuccess ? '100%' : saveStep === 1 ? '30%' : saveStep === 2 ? '65%' : '90%',
                    }}
                  >
                    <div className="save-progress-bar-shimmer"></div>
                  </div>
                </div>

                <div className="save-step-badges">
                  <div
                    className={`save-step-item ${saveStep >= 1 ? 'active' : ''} ${
                      saveStep > 1 || saveSuccess ? 'done' : ''
                    }`}
                  >
                    <div className="step-dot">{saveStep > 1 || saveSuccess ? <Check size={11} /> : '1'}</div>
                    <span>Verify</span>
                  </div>
                  <div
                    className={`save-step-item ${saveStep >= 2 ? 'active' : ''} ${
                      saveStep > 2 || saveSuccess ? 'done' : ''
                    }`}
                  >
                    <div className="step-dot">{saveStep > 2 || saveSuccess ? <Check size={11} /> : '2'}</div>
                    <span>Stock Deduction</span>
                  </div>
                  <div className={`save-step-item ${saveStep >= 3 ? 'active' : ''} ${saveSuccess ? 'done' : ''}`}>
                    <div className="step-dot">{saveSuccess ? <Check size={11} /> : '3'}</div>
                    <span>Ledger Commit</span>
                  </div>
                </div>

                <div className="save-loader-note">
                  <Sparkles size={13} color="#10b981" />
                  <span>RebarOptima inventory &amp; wastage engine is synchronizing data</span>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
