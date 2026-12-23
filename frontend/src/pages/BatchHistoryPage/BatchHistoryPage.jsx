import { useState, useEffect, useRef } from 'react'
import { batchesApi, inventoryApi } from '../../utils/api'
import { useActiveProject } from '../../hooks/useActiveProject'
import {
  Calendar,
  Layers,
  TrendingUp,
  ChevronDown,
  ChevronUp,
  Printer,
  FileDown,
  FileSpreadsheet,
  Pencil,
  Trash2,
  Save,
  X,
  Scale,
  Scissors,
  FileText,
  BarChart3,
  RotateCcw,
  AlertCircle
} from 'lucide-react'
import LoadingSpinner from '../../components/LoadingSpinner/LoadingSpinner'
import { PageHeader, EmptyState } from '../../components/ui'
import BatchReportView from '../../components/BatchReport/BatchReportView'
import {
  getTextStyle,
  buildBatchReportMetrics,
  exportBatchReportToExcel,
  downloadBatchReportPdf
} from '../../utils/batchReport'
import './BatchHistoryPage.css'

export default function BatchHistoryPage({ onEditBatch }) {
  const [history, setHistory] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [expandedBatchId, setExpandedBatchId] = useState(null)

  // Edit & Delete states
  const [editingBatchId, setEditingBatchId] = useState(null)
  const [editBatchName, setEditBatchName] = useState('')
  const [confirmDeleteBatchId, setConfirmDeleteBatchId] = useState(null)
  const [actionLoading, setActionLoading] = useState(false)

  // Print & Export states
  const [printMenuBatchId, setPrintMenuBatchId] = useState(null)
  const [printOption, setPrintOption] = useState('full')
  const [activePrintBatch, setActivePrintBatch] = useState(null)
  const [scrapRulesMap, setScrapRulesMap] = useState({})
  const [pdfExporting, setPdfExporting] = useState(false)
  const pdfPortalRef = useRef(null)

  const triggerBatchPrint = (batch, mode) => {
    setPrintOption(mode)
    setActivePrintBatch(batch)
    setPrintMenuBatchId(null)
    setTimeout(() => {
      window.print()
    }, 120)
  }

  const { projectId, projectEpoch, isStale, selectedProject } = useActiveProject()

  useEffect(() => {
    inventoryApi.getScrapRules()
      .then((rules) => {
        const map = {}
        ;(rules || []).forEach((r) => {
          map[Number(r.diameter)] = Number(r.scrapLengthThreshold)
        })
        setScrapRulesMap(map)
      })
      .catch(() => {})
  }, [projectId])

  useEffect(() => {
    if (!projectId) return
    const epochAtStart = projectEpoch
    async function loadHistory() {
      try {
        setLoading(true)
        const data = await batchesApi.getHistory(projectId)
        if (isStale(epochAtStart)) return
        setHistory(data)
      } catch (err) {
        if (isStale(epochAtStart)) return
        setError(err.message || 'Failed to load batch history.')
      } finally {
        if (!isStale(epochAtStart)) setLoading(false)
      }
    }
    loadHistory()
  }, [projectId, projectEpoch])

  const toggleExpand = (id) => {
    setExpandedBatchId(prev => (prev === id ? null : id))
  }

  const handleEditBatch = (e, batch) => {
    e.stopPropagation() // Prevent toggling accordion expand
    setEditingBatchId(batch._id)
    setEditBatchName(batch.batchName)
  }

  const handleCancelBatchEdit = (e) => {
    if (e) e.stopPropagation()
    setEditingBatchId(null)
    setEditBatchName('')
  }

  const handleSaveBatchEdit = async (e, id) => {
    if (e) e.stopPropagation()
    setError('')
    setSuccess('')
    if (!editBatchName.trim()) {
      setError('Batch name cannot be empty.')
      return
    }

    try {
      setActionLoading(true)
      const updated = await batchesApi.updateBatch(id, editBatchName)
      setHistory(prev => prev.map(b => b._id === id ? { ...b, batchName: updated.batchName } : b))
      setEditingBatchId(null)
      setEditBatchName('')
      setSuccess('Batch name updated successfully!')
      setTimeout(() => setSuccess(''), 2000)
    } catch (err) {
      setError(err.message || 'Failed to update batch name.')
    } finally {
      setActionLoading(false)
    }
  }

  const handleDeleteBatch = (e, id) => {
    e.stopPropagation()
    setConfirmDeleteBatchId(id)
  }

  const handleCancelDeleteBatch = (e) => {
    if (e) e.stopPropagation()
    setConfirmDeleteBatchId(null)
  }

  const handleConfirmDeleteBatch = async (e, id, restoreStock = false) => {
    if (e) e.stopPropagation()
    setError('')
    setSuccess('')
    try {
      setActionLoading(true)
      await batchesApi.deleteBatch(id, restoreStock)
      setHistory(prev => prev.filter(b => b._id !== id))
      setConfirmDeleteBatchId(null)
      if (restoreStock) {
        setSuccess('Batch deleted and consumed steel stock successfully restored to inventory!')
      } else {
        setSuccess('Batch optimization history log deleted successfully!')
      }
      setTimeout(() => setSuccess(''), 3000)
    } catch (err) {
      setError(err.message || 'Failed to delete batch entry.')
    } finally {
      setActionLoading(false)
    }
  }

  const handleDownloadPdf = async (e, batch) => {
    e.stopPropagation()
    if (pdfExporting) return
    setPrintMenuBatchId(null)
    setPrintOption('full')
    setActivePrintBatch(batch)
    setPdfExporting(true)

    try {
      await new Promise((resolve) => setTimeout(resolve, 120))
      if (!pdfPortalRef.current) return
      await downloadBatchReportPdf(pdfPortalRef.current, 'rebar_optima_report.pdf')
    } catch (err) {
      console.error('PDF Generation Error:', err)
      setError('Failed to generate PDF report.')
    } finally {
      setPdfExporting(false)
    }
  }

  const handleDownloadExcel = (e, batch) => {
    e.stopPropagation()
    setPrintMenuBatchId(null)
    exportBatchReportToExcel(
      {
        ...batch,
        projectName: batch.projectName || selectedProject?.name
      },
      scrapRulesMap
    )
  }

  if (loading) {
    return <LoadingSpinner message="Loading batch history..." minHeight="65vh" />
  }

  return (
    <div className="history-page">
      <PageHeader
        title="Batch History"
        subtitle="View and audit all previously committed cutting stock optimizations."
        projectName={selectedProject?.name}
      />

      {error && (
        <div className="alert alert-error">
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="alert alert-success">
          <span>{success}</span>
        </div>
      )}

      {history.length === 0 ? (
        <EmptyState
          icon={<Layers size={24} />}
          title="No History Found"
          description="You haven't saved or committed any optimization batches yet."
        />
      ) : (
        <div className="history-list">
          {history.map((batch) => {
            const isExpanded = expandedBatchId === batch._id
            const date = `${new Date(batch.createdAt).toLocaleDateString('en-GB', {
              day: '2-digit',
              month: '2-digit',
              year: 'numeric'
            })}, ${new Date(batch.createdAt).toLocaleTimeString(undefined, {
              hour: '2-digit',
              minute: '2-digit'
            })}`;

            const totalBars = batch.layouts?.reduce((sum, l) => sum + Number(l.repetition), 0) || 0
            const totalParts = batch.layouts?.reduce((sum, l) => {
              const partsCount = l.parts?.length || (l.stockLength > l.waste ? 1 : 0);
              return sum + (partsCount * Number(l.repetition));
            }, 0) || 0

            return (
              <div key={batch._id} className={`card batch-history-card ${isExpanded ? 'expanded' : ''} ${printMenuBatchId === batch._id ? 'has-open-menu' : ''}`}>
                {/* Header block (Click to toggle) */}
                <div className="batch-card-header" onClick={() => toggleExpand(batch._id)}>
                  <div className="batch-meta-left" onClick={(e) => e.stopPropagation()}>
                    {editingBatchId === batch._id ? (
                      <div className="batch-rename-form">
                        <input
                          type="text"
                          value={editBatchName}
                          onChange={(e) => setEditBatchName(e.target.value)}
                          className="batch-rename-input"
                          autoFocus
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') handleSaveBatchEdit(e, batch._id)
                            else if (e.key === 'Escape') handleCancelBatchEdit(e)
                          }}
                        />
                        <button
                          className="batch-rename-save-btn"
                          onClick={(e) => handleSaveBatchEdit(e, batch._id)}
                          disabled={actionLoading}
                          title="Save"
                        >
                          <Save size={13} />
                        </button>
                        <button
                          className="batch-rename-cancel-btn"
                          onClick={handleCancelBatchEdit}
                          title="Cancel"
                        >
                          <X size={13} />
                        </button>
                      </div>
                    ) : (
                      <>
                        <span className="batch-name" onDoubleClick={(e) => handleEditBatch(e, batch)} title="Click edit icon or double click to rename">
                          {batch.batchName}
                          <button
                            className="btn-icon-rename"
                            onClick={(e) => handleEditBatch(e, batch)}
                            title="Rename Batch"
                            style={{ background: 'none', border: 'none', color: 'var(--text-label)', padding: '2px 4px', cursor: 'pointer', marginLeft: '6px', opacity: 0.7 }}
                          >
                            <Pencil size={12} />
                          </button>
                        </span>
                        <span className="batch-date">
                          <Calendar size={13} style={{ marginRight: '4px' }} /> {date}
                        </span>
                      </>
                    )}

                  </div>

                  <div className="batch-meta-right">
                    {/* Print Options Dropdown */}
                    <div className="print-menu-wrapper" style={{ position: 'relative' }} onClick={(e) => e.stopPropagation()}>
                      <button 
                        className="btn-print-batch animate-hover" 
                        onClick={() => setPrintMenuBatchId(prev => prev === batch._id ? null : batch._id)}
                        title="Choose Print Mode & Report Layout"
                      >
                        <Printer size={13} style={{ marginRight: '4px' }} /> Print Options <ChevronDown size={11} style={{ marginLeft: '2px' }} />
                      </button>

                      {printMenuBatchId === batch._id && (
                        <div className="print-dropdown-menu">
                          <button
                            className="print-opt-item"
                            onClick={() => triggerBatchPrint(batch, 'foreman')}
                          >
                            <div className="print-opt-icon-box icon-foreman">
                              <Scissors size={15} />
                            </div>
                            <div className="print-opt-text">
                              <div className="print-opt-title">Steel Foreman Cut-Sheet</div>
                              <div className="print-opt-desc">Layouts + Stock & Wastage (Site Cutting)</div>
                            </div>
                          </button>

                          <button
                            className="print-opt-item"
                            onClick={() => triggerBatchPrint(batch, 'full')}
                          >
                            <div className="print-opt-icon-box icon-full">
                              <FileText size={15} />
                            </div>
                            <div className="print-opt-text">
                              <div className="print-opt-title">Complete Executive Report</div>
                              <div className="print-opt-desc">All KPIs, layouts, wastage & summary</div>
                            </div>
                          </button>

                          <button
                            className="print-opt-item"
                            onClick={() => triggerBatchPrint(batch, 'summary')}
                          >
                            <div className="print-opt-icon-box icon-summary">
                              <BarChart3 size={15} />
                            </div>
                            <div className="print-opt-text">
                              <div className="print-opt-title">1-Page Summary Sheet</div>
                              <div className="print-opt-desc">Yield, scrap loss & savings overview</div>
                            </div>
                          </button>
                        </div>
                      )}
                    </div>

                    <button
                      className="btn-download-pdf-sm animate-hover"
                      onClick={(e) => handleDownloadPdf(e, batch)}
                      disabled={pdfExporting}
                      title="Download PDF Report"
                    >
                      <FileDown size={13} /> Download PDF
                    </button>

                    <button
                      className="btn-download-excel-sm animate-hover"
                      onClick={(e) => handleDownloadExcel(e, batch)}
                      title="Download Cut-List CSV / Excel"
                    >
                      <FileSpreadsheet size={13} /> Download Excel
                    </button>

                    {confirmDeleteBatchId === batch._id ? (
                      <div className="batch-delete-confirm-popover" onClick={(e) => e.stopPropagation()}>
                        <div className="delete-popover-header">
                          <AlertCircle size={14} className="text-rose" />
                          <span>Delete Batch?</span>
                        </div>
                        <div className="delete-popover-options">
                          <button
                            className="delete-opt-btn btn-delete-log-only"
                            onClick={(e) => handleConfirmDeleteBatch(e, batch._id, false)}
                            disabled={actionLoading}
                            title="Deletes the report log without modifying physical yard stock"
                          >
                            <Trash2 size={12} /> Delete Report Only
                          </button>
                          <button
                            className="delete-opt-btn btn-delete-restore-stock"
                            onClick={(e) => handleConfirmDeleteBatch(e, batch._id, true)}
                            disabled={actionLoading}
                            title="Restores consumed steel bars to stock and removes generated remnants"
                          >
                            <RotateCcw size={12} /> Delete & Restore Stock
                          </button>
                          <button
                            className="delete-opt-btn btn-cancel-delete"
                            onClick={handleCancelDeleteBatch}
                          >
                            <X size={12} /> Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <button 
                          className="btn-edit-batch animate-hover"
                          onClick={(e) => { e.stopPropagation(); onEditBatch(batch); }}
                          title="Edit Batch optimization input parameters"
                        >
                          <Pencil size={13} style={{ marginRight: '4px' }} /> Edit Batch
                        </button>
                        <button 
                          className="btn-delete-batch animate-hover"
                          onClick={(e) => handleDeleteBatch(e, batch._id)}
                          title="Delete Batch Record"
                        >
                          <Trash2 size={13} style={{ marginRight: '4px' }} /> Delete
                        </button>
                      </>
                    )}
                    <div className="meta-pill text-green">
                      <TrendingUp size={13} /> {batch.summary?.avgUtilization?.toFixed(2)}% Util.
                    </div>
                    <div className="meta-pill text-cyan">
                      <Layers size={13} /> {totalBars} Bars Used
                    </div>
                    <div className="meta-pill text-red-scrap" title="Datewise Batch Scrap Record">
                      <Scale size={13} /> Scrap: {batch.summary?.totalScrapKg ? batch.summary.totalScrapKg.toFixed(2) : '0.00'} kg
                    </div>
                    <div className="expand-chevron">
                      {isExpanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                    </div>
                  </div>
                </div>

                {/* Expanded Details section */}
                {isExpanded && (
                  <div className="batch-card-body">
                    {/* Metrics Dashboard */}
                    <div className="batch-metrics-subgrid">
                      <div className="sub-metric-box">
                        <span className="sub-lbl">Total Parts (Qty)</span>
                        <span className="sub-val">
                          {(batch.summary.totalPartsLength / 1000).toLocaleString(undefined, { maximumFractionDigits: 1 })} m <span className="sub-unit">({totalParts})</span>
                        </span>
                      </div>
                      <div className="sub-metric-box">
                        <span className="sub-lbl">Total Stock Used</span>
                        <span className="sub-val">
                          {(batch.summary.totalUsedStockLength / 1000).toLocaleString(undefined, { maximumFractionDigits: 1 })} m
                        </span>
                      </div>
                      <div className="sub-metric-box">
                        <span className="sub-lbl">Scrap (Wastage)</span>
                        <span className="sub-val text-red">
                          {batch.summary.totalScrapKg?.toFixed(2)} kg
                        </span>
                      </div>
                      <div className="sub-metric-box">
                        <span className="sub-lbl">Reusable Remnants</span>
                        <span className="sub-val text-cyan">
                          {batch.summary.totalRemnantKg?.toFixed(2)} kg
                        </span>
                      </div>
                    </div>

                    {/* Layouts visualization */}
                    <div className="history-layouts-section" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                      <h4 className="section-subtitle-small">Optimized Cutting Layouts</h4>
                      {batch.layouts?.map((rawLayout, lIdx) => {
                        const layout = {
                          ...rawLayout,
                          parts: rawLayout.parts && rawLayout.parts.length > 0
                            ? rawLayout.parts
                            : (rawLayout.stockLength > rawLayout.waste
                              ? [{ length: rawLayout.stockLength - rawLayout.waste, color: '#71797E', label: 'Utilized' }]
                              : [])
                        };
                        const cutsCount = layout.cutsCount ?? (layout.parts?.length > 0 ? (layout.waste > 0.1 ? layout.parts.length : layout.parts.length - 1) : 0);
                        const utilization = layout.utilization ?? (layout.parts?.length > 0 ? (layout.parts.reduce((s, p) => s + p.length, 0) / layout.stockLength) * 100 : 0);
                        
                        return (
                          <div
                            key={lIdx}
                            className={`card layout-card-new ${layout.isVirtual ? 'layout-virtual-card layout-virtual' : ''}`}
                            style={{ margin: 0 }}
                          >
                            <div className="layout-grid-new">

                              {/* Left Panel */}
                              <div className="layout-left-panel">
                                <div className={`layout-avatar-id ${layout.isVirtual ? 'badge-virtual' : ''}`}>{lIdx + 1}</div>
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
                                      <span className="detail-lbl">{layout.isVirtual ? 'Stock (Unavailable)' : 'Stock Length'}</span>
                                      <span className={`detail-val ${layout.isVirtual ? 'text-virtual' : ''}`}>
                                        {layout.stockLength.toLocaleString()} mm
                                      </span>
                                    </div>
                                  </div>
                                </div>
                              </div>

                              {/* Middle Panel with ruler */}
                              <div className="layout-middle-panel">
                                <div className="layout-middle-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                  <div className="colors-indicator-legend">
                                    {layout.parts && Array.from(new Set(layout.parts.map(p => p.length))).map((len, idx) => {
                                      const part = layout.parts.find(p => p.length === len);
                                      return (
                                        <span key={idx} className="legend-item" style={{ marginRight: '8px', display: 'inline-flex', alignItems: 'center' }}>
                                          <span className="legend-dot" style={{ backgroundColor: part.color, width: '8px', height: '8px', borderRadius: '50%', display: 'inline-block', marginRight: '4px' }} />
                                          {len.toLocaleString()}
                                        </span>
                                      );
                                    })}
                                  </div>
                                  {layout.isVirtual && (
                                    <span className="badge-optimal" style={{ background: '#fce8e6', color: '#a51d24', border: '1px solid #f5c2c7', fontSize: '10px', padding: '2px 8px', borderRadius: '4px', fontWeight: 'bold' }}>
                                      ⚠️ STOCK UNAVAILABLE (NEEDS PURCHASE)
                                    </span>
                                  )}
                                </div>

                                <div className="visual-bar-wrapper">
                                  <div className="visual-bar-ruler">
                                    {layout.parts?.map((p, idx) => {
                                      const percent = (p.length / layout.stockLength) * 100;
                                      return (
                                        <div
                                          key={idx}
                                          className="bar-segment"
                                          style={{
                                            width: `${percent}%`,
                                            backgroundColor: p.color,
                                            ...getTextStyle(p.color)
                                          }}
                                          title={`${p.length.toLocaleString()} mm`}
                                        >
                                          {percent >= 5.5 ? p.length.toLocaleString() : ''}
                                        </div>
                                      );
                                    })}
                                    {/* Waste / Remnant Segment */}
                                    {(() => {
                                      const partsLen = layout.parts?.reduce((sum, p) => sum + p.length, 0) || 0;
                                      const remnantLen = layout.stockLength - partsLen;
                                      const wastePercent = (remnantLen / layout.stockLength) * 100;
                                      if (wastePercent > 0.1) {
                                        const getRemnantText = (rLen, wPercent) => {
                                          if (wPercent >= 22) return `Waste / Remnant: ${rLen.toLocaleString()} mm`;
                                          if (wPercent >= 12) return `Remnant: ${rLen.toLocaleString()} mm`;
                                          if (wPercent >= 6) return rLen.toLocaleString();
                                          return '';
                                        };
                                        return (
                                          <div
                                            className="bar-segment remnant-segment"
                                            style={{ width: `${wastePercent}%` }}
                                            title={`Waste / Remnant: ${remnantLen.toLocaleString()} mm`}
                                          >
                                            {getRemnantText(remnantLen, wastePercent)}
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
                                  <span className="right-stat-val">{cutsCount}</span>
                                </div>

                                <div className="right-stat-box">
                                  <span className="right-stat-lbl">Waste</span>
                                  <span className="right-stat-val text-dark">{layout.waste.toLocaleString()} mm</span>
                                </div>

                                <div className="right-stat-box">
                                  <span className="right-stat-lbl">Utilization</span>
                                  <span className="right-stat-val text-green">{utilization.toFixed(2)}%</span>
                                </div>

                              </div>

                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {/* ── Unified A4 Print & PDF Export Engine (Matches Optimization Results) ── */}
      <div
        ref={pdfPortalRef}
        className={`batch-print-portal results-page ${pdfExporting ? 'is-pdf-exporting' : ''}`}
      >
        {activePrintBatch && (
          <BatchReportView
            printOption={printOption}
            data={{
              ...activePrintBatch,
              projectName: activePrintBatch.projectName || selectedProject?.name
            }}
            metrics={buildBatchReportMetrics(activePrintBatch, scrapRulesMap)}
            scrapRulesMap={scrapRulesMap}
          />
        )}
      </div>
    </div>
  )
}
