import { useState, useRef, useEffect } from 'react'
import { useSelector } from 'react-redux'
import './NewBatchPage.css'
import { inventoryApi, batchesApi } from '../../utils/api'
import { useActiveProject } from '../../hooks/useActiveProject'
import { PageHeader } from '../../components/ui'
import {
  X,
  AlertCircle,
  Upload,
  ChevronDown,
  ChevronUp,
  Settings,
  Plus,
  Eye,
  EyeOff,
  History,
  TrendingUp,
  Tag
} from 'lucide-react'


const initialStock = [
  { id: 1, diameter: '12', length: '12000', quantity: '10' },
]

const initialParts = [
  { id: 1, diameter: '12', length: '', quantity: '', label: '' },
]

// shared hook for add-row-on-Tab logic across both tables
function useTableRows(initial, defaults) {
  const [rows, setRows] = useState(initial)
  const focusNew = useRef(false)

  const addRow = (overrides = {}) => {
    focusNew.current = true
    setRows(prev => {
      const maxId = prev.reduce((max, r) => (r.id > max ? r.id : max), 0)
      return [...prev, { id: maxId + 1, ...defaults(prev), ...overrides }]
    })
  }

  const deleteRow = (id) => setRows(prev => prev.filter(r => r.id !== id))

  const updateRow = (id, field, value) =>
    setRows(prev => prev.map(r => (r.id === id ? { ...r, [field]: value } : r)))

  const handleLastFieldKeyDown = (e, isLastRow) => {
    if ((e.key === 'Tab' && !e.shiftKey && isLastRow) || e.key === 'Enter') {
      e.preventDefault()
      addRow()
    }
  }

  // callback ref for first field of last row
  const firstFieldRef = (el) => {
    if (el && focusNew.current) {
      el.focus()
      focusNew.current = false
    }
  }

  return { rows, setRows, addRow, deleteRow, updateRow, handleLastFieldKeyDown, firstFieldRef }
}

export default function NewBatchPage({ onOptimize, editParams, clearEditParams }) {
  const settingsState = useSelector((state) => state.settings)
  
  const stock = useTableRows(initialStock, (prev) => ({
    diameter: prev.length ? prev[prev.length - 1].diameter : '12',
    length: '12000',
    quantity: '',
  }))
  const parts = useTableRows(initialParts, (prev) => ({
    diameter: prev.length ? prev[prev.length - 1].diameter : '12',
    length: '',
    quantity: '',
    label: '',
  }))

  const [batchName, setBatchName] = useState(() => `Batch #${new Date().toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' })}`)
  const [error, setError] = useState(null)
  const [optimizing, setOptimizing] = useState(false)
  const [isStockExpanded, setIsStockExpanded] = useState(false)
  const [showSettings, setShowSettings] = useState(false)
  const [recentBatches, setRecentBatches] = useState([])
  
  const [kerf, setKerf] = useState(settingsState.defaultKerf)
  const [trimMargin, setTrimMargin] = useState(settingsState.defaultTrimMargin)

  // Sync state if settings change
  useEffect(() => {
    setKerf(settingsState.defaultKerf)
    setTrimMargin(settingsState.defaultTrimMargin)
  }, [settingsState])

  // Clear error when rows change
  useEffect(() => {
    setError(null)
  }, [stock.rows, parts.rows])

  // Load parameters for editing batch or pushing from BBS
  useEffect(() => {
    let payload = null;
    if (editParams) {
      payload = editParams;
      clearEditParams();
    } else {
      const storedPayload = sessionStorage.getItem('bbs_optimizer_payload');
      if (storedPayload) {
        payload = JSON.parse(storedPayload);
        sessionStorage.removeItem('bbs_optimizer_payload'); // consume it
      }
    }

    if (payload) {
      if (payload.batchName) {
        setBatchName(payload.batchName)
      }
      if (payload.inputStock && payload.inputStock.length > 0) {
        stock.setRows(payload.inputStock)
        setIsStockExpanded(true)
      }
      if (payload.requiredParts && payload.requiredParts.length > 0) {
        parts.setRows(payload.requiredParts)
      }
      if (payload.settings) {
        if (payload.settings.kerf !== undefined) setKerf(payload.settings.kerf)
        if (payload.settings.trimMargin !== undefined) setTrimMargin(payload.settings.trimMargin)
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editParams])


  const { projectId, projectEpoch, isStale, selectedProject } = useActiveProject()

  // Load stock items and remnants, plus batches history for active project
  useEffect(() => {
    if (!projectId) return
    const epochAtStart = projectEpoch
    async function loadStockAndBatches() {
      try {
        const [stockData, batchesData] = await Promise.all([
          inventoryApi.getInventory(projectId),
          batchesApi.getHistory(projectId)
        ])
        if (isStale(epochAtStart)) return
        
        const combined = []
        let index = 1

        const sortedStandard = [...(stockData.standardStock || [])].sort((a, b) => Number(b.length) - Number(a.length))
        const sortedRemnants = [...(stockData.remnantsStock || [])].sort((a, b) => Number(a.length) - Number(b.length))

        sortedStandard.forEach(s => {
          combined.push({
            id: index++,
            dbId: s._id,
            diameter: String(s.diameter),
            length: String(s.length),
            quantity: String(s.quantity),
            isRemnant: false,
            costPerKg: s.costPerKg || 0
          })
        })

        sortedRemnants.forEach(s => {
          combined.push({
            id: index++,
            dbId: s._id,
            diameter: String(s.diameter),
            length: String(s.length),
            quantity: String(s.quantity),
            isRemnant: true,
            costPerKg: s.costPerKg || 0
          })
        })

        if (combined.length > 0) {
          stock.setRows(combined)
        }

        setRecentBatches(batchesData.slice(0, 5))
      } catch (err) {
        console.error('Failed to load stock or batch history:', err)
      }
    }
    loadStockAndBatches()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId, projectEpoch])

  // CSV Import Modal states
  const [showImportModal, setShowImportModal] = useState(false)
  const [csvText, setCsvText] = useState('')

  const handleImportCSV = () => {
    if (!csvText.trim()) return

    const lines = csvText.split('\n')
    const newParts = []
    const currentMaxId = parts.rows.reduce((max, r) => (r.id > max ? r.id : max), 0)
    let tempId = currentMaxId + 1

    lines.forEach(line => {
      const cols = line.split(/[,\t;]/).map(c => c.trim())
      if (cols.length >= 2) {
        const diameter = cols[0] || '12'
        const length = cols[1] || ''
        const quantity = cols[2] || ''
        const label = cols[3] || ''

        if (isNaN(Number(length)) || length === '') return

        newParts.push({
          id: tempId++,
          diameter,
          length,
          quantity,
          label
        })
      }
    })

    if (newParts.length > 0) {
      parts.setRows(prev => {
        if (prev.length > 0 && prev[0].length === '' && prev[0].quantity === '') {
          return [...prev.slice(1), ...newParts]
        }
        return [...prev, ...newParts]
      })
    }

    setCsvText('')
    setShowImportModal(false)
  }

  const handleRunOptimization = async () => {
    setError(null)
    setOptimizing(true)
    try {
      const data = await batchesApi.optimize({
        stockRows: stock.rows,
        partsRows: parts.rows,
        options: { kerf, trimMargin }
      })
      data.batchName = batchName
      data.inputStock = stock.rows
      data.requiredParts = parts.rows
      data.settings = { kerf, trimMargin }
      onOptimize(data)
    } catch (err) {
      setError(err.message || 'Failed to run optimization on server.')
    } finally {
      setOptimizing(false)
    }
  }

  return (
    <div className="optimizer-container-grid">
      <PageHeader
        title="Run Optimization"
        subtitle="Define stock, cut parts, and batch parameters for cutting optimization."
        projectName={selectedProject?.name}
      />
      {/* Left Column: Optimization input form */}
      <div className="optimizer-left-main">
        <div className="optimizer-page">
          {/* Batch Details Card */}
          <section className="card batch-name-card">
            <div className="section-header">
              <div className="title-with-toggle">
                <h2 className="section-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Tag size={16} color="var(--accent-text)" /> Batch Identification & Parameters
                </h2>
              </div>
              <button
                type="button"
                className="toggle-stock-btn"
                onClick={() => setShowSettings(!showSettings)}
                style={{ fontSize: '12px', padding: '5px 12px' }}
                title="Configure kerf cut loss and trim margin"
              >
                <Settings size={13} />
                <span>Cutting Margins (Kerf: {kerf}mm, Trim: {trimMargin}mm)</span>
              </button>
            </div>
            <div className="batch-name-input-group" style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <label className="adv-lbl" style={{ fontSize: '12.5px', fontWeight: '600', color: 'var(--text-secondary)' }}>Batch Name / Job Reference</label>
              <input
                type="text"
                className="form-input"
                value={batchName}
                onChange={(e) => setBatchName(e.target.value)}
                placeholder="e.g. Slab A - Ground Floor"
              />
            </div>
            {showSettings && (
              <div className="cutting-params-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px', marginTop: '16px', paddingTop: '16px', borderTop: '1px solid var(--card-border)' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <label style={{ fontSize: '12px', fontWeight: '600', color: 'var(--text-secondary)' }}>Kerf / Blade Cut Loss (mm)</label>
                  <input
                    type="number"
                    className="form-input"
                    value={kerf}
                    onChange={(e) => setKerf(Math.max(0, Number(e.target.value)))}
                    min="0"
                    placeholder="e.g. 5"
                  />
                  <span style={{ fontSize: '11px', color: 'var(--text-label)' }}>Deducted from stock for every saw cut.</span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <label style={{ fontSize: '12px', fontWeight: '600', color: 'var(--text-secondary)' }}>End Trim Margin (mm)</label>
                  <input
                    type="number"
                    className="form-input"
                    value={trimMargin}
                    onChange={(e) => setTrimMargin(Math.max(0, Number(e.target.value)))}
                    min="0"
                    placeholder="e.g. 25"
                  />
                  <span style={{ fontSize: '11px', color: 'var(--text-label)' }}>Discarded from stock ends (damaged/clamped ends).</span>
                </div>
              </div>
            )}
          </section>

          {/* Collapsible Manual Stock Override section */}
          <section className="card stock-section-card">

            <div className="section-header">
              <div className="title-with-toggle">
                <h2 className="section-title">Manual Stock Inventory Override</h2>
              </div>
              <div className="header-actions">
                <button 
                  className="toggle-stock-btn" 
                  onClick={() => setIsStockExpanded(!isStockExpanded)}
                >
                  {isStockExpanded ? (
                    <>Hide Override Stock <ChevronUp size={15} /></>
                  ) : (
                    <>Show Stock Inputs <ChevronDown size={15} /></>
                  )}
                </button>
                {isStockExpanded && (
                  <button className="add-row-btn" onClick={() => stock.addRow()}>
                    <Plus size={14} /> Add Stock Row
                  </button>
                )}
              </div>
            </div>

            {isStockExpanded ? (
              <div className="table-responsive">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th className="col-num">#</th>
                      <th>Diameter (mm)</th>
                      <th>Available Length (mm)</th>
                      <th>Stock Quantity</th>
                      <th className="col-actions">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stock.rows.map((row, i) => (
                      <tr key={row.id}>
                        <td className="col-num">{i + 1}</td>
                        <td>
                          <select
                            ref={i === stock.rows.length - 1 ? stock.firstFieldRef : null}
                            className="form-select"
                            value={row.diameter}
                            onChange={(e) => stock.updateRow(row.id, 'diameter', e.target.value)}
                          >
                            {[8, 10, 12, 16, 20, 25, 32].map(d => (
                              <option key={d} value={d}>{d} mm</option>
                            ))}
                          </select>
                        </td>
                        <td>
                          <input
                            className="form-input"
                            type="number"
                            value={row.length}
                            onChange={(e) => stock.updateRow(row.id, 'length', e.target.value)}
                            placeholder="Length (mm)"
                          />
                        </td>
                        <td>
                          <input
                            className="form-input"
                            type="number"
                            value={row.quantity}
                            onChange={(e) => stock.updateRow(row.id, 'quantity', e.target.value)}
                            placeholder="Quantity"
                            onKeyDown={(e) => stock.handleLastFieldKeyDown(e, i === stock.rows.length - 1)}
                          />
                        </td>
                        <td className="col-actions">
                          <button className="delete-btn" onClick={() => stock.deleteRow(row.id)} title="Delete row">
                            <X size={14} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="stock-collapsed-hint" style={{ fontSize: '12.5px', color: 'var(--text-secondary)', padding: '4px 0' }}>
                Stock bars and reusable remnants are automatically loaded from your live database inventory. (Click "Show Stock Inputs" to simulate custom outside stock lengths).
              </div>
            )}
          </section>

          {/* Required Parts */}
          <section className="card parts-section-card">
            <div className="section-header">
              <div style={{ display: 'flex', alignItems: 'baseline', gap: '10px' }}>
                <h2 className="section-title">Required Cut Parts</h2>
                <span style={{ fontSize: '12px', color: 'var(--text-label)' }}>
                  ({parts.rows.filter(r => r.length && r.quantity).length} specified)
                </span>
              </div>
              <div className="actions-header-row">
                <button className="import-row-btn" onClick={() => setShowImportModal(true)}>
                  <Upload size={14} /> Import CSV
                </button>
                <button className="add-row-btn" onClick={() => parts.addRow()}>
                  <Plus size={14} /> Add Row
                </button>
                <button
                  className="btn-optimize btn-optimize-inline"
                  disabled={optimizing}
                  onClick={handleRunOptimization}
                >
                  {optimizing ? 'Calculating...' : 'Run Optimization'}
                </button>
              </div>
            </div>

            <div className="table-responsive">
              <table className="data-table">
                <thead>
                  <tr>
                    <th className="col-num">#</th>
                    <th>Diameter (mm)</th>
                    <th>Required Cut Length (mm)</th>
                    <th>Quantity (pcs)</th>
                    <th>Member / Part Label (Optional)</th>
                    <th className="col-actions">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {parts.rows.map((row, i) => (
                    <tr key={row.id}>
                      <td className="col-num">{i + 1}</td>
                      <td>
                        <select
                          ref={i === parts.rows.length - 1 ? parts.firstFieldRef : null}
                          className="form-select"
                          value={row.diameter}
                          onChange={(e) => parts.updateRow(row.id, 'diameter', e.target.value)}
                        >
                          {[8, 10, 12, 16, 20, 25, 32].map(d => (
                            <option key={d} value={d}>{d} mm</option>
                          ))}
                        </select>
                      </td>
                      <td>
                        <input
                          className="form-input"
                          type="number"
                          value={row.length}
                          onChange={(e) => parts.updateRow(row.id, 'length', e.target.value)}
                          placeholder="e.g. 3500"
                        />
                      </td>
                      <td>
                        <input
                          className="form-input"
                          type="number"
                          value={row.quantity}
                          onChange={(e) => parts.updateRow(row.id, 'quantity', e.target.value)}
                          placeholder="e.g. 5"
                        />
                      </td>
                      <td>
                        <input
                          className="form-input"
                          type="text"
                          value={row.label}
                          onChange={(e) => parts.updateRow(row.id, 'label', e.target.value)}
                          placeholder="e.g. Beam-B1"
                          onKeyDown={(e) => parts.handleLastFieldKeyDown(e, i === parts.rows.length - 1)}
                        />
                      </td>
                      <td className="col-actions">
                        <button className="delete-btn" onClick={() => parts.deleteRow(row.id)} title="Delete row">
                          <X size={14} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '12px', fontSize: '11.5px', color: 'var(--text-label)' }}>
              <span>Keyboard tip: Press <kbd style={{ padding: '1px 5px', background: 'var(--main-bg)', border: '1px solid var(--card-border)', borderRadius: '3px', fontSize: '11px', fontFamily: 'inherit' }}>Tab</kbd> or <kbd style={{ padding: '1px 5px', background: 'var(--main-bg)', border: '1px solid var(--card-border)', borderRadius: '3px', fontSize: '11px', fontFamily: 'inherit' }}>Enter</kbd> in the label input to instantly append a new cut row.</span>
            </div>
          </section>

          {error && (
            <div className="error-alert-banner">
              <AlertCircle size={20} className="error-alert-icon" />
              <div className="error-alert-text">{error}</div>
            </div>
          )}

          {/* Optimize Button */}
          <div className="optimize-section">
            <button
              className="btn-optimize"
              disabled={optimizing}
              onClick={handleRunOptimization}
            >
              {optimizing ? 'Calculating Cutting Plan...' : 'Calculate Cutting Plan'}
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Section: Recent Optimizations */}
      <div className="recent-optimizations-section">
        <div className="card recent-batches-card">
          <div className="card-header-row">
            <div className="header-title-group">
              <History size={18} className="section-header-icon" />
              <h3 className="section-main-title">Recent Optimizations</h3>
            </div>
            <p className="section-main-desc">Quick look at previously committed batch runs. Click to restore parameters.</p>
          </div>

          {recentBatches.length === 0 ? (
            <div className="sidebar-empty-state">
              <p>No recent batches found.</p>
            </div>
          ) : (
            <div className="recent-batches-grid">
              {recentBatches.map((b) => {
                const totalBars = b.layouts?.reduce((sum, l) => sum + Number(l.repetition), 0) || 0;
                return (
                  <div key={b._id} className="batch-grid-item" onClick={() => onOptimize(b)}>
                    <div className="batch-item-header">
                      <span className="batch-item-name">{b.batchName}</span>
                      <span className="batch-item-date">
                        {new Date(b.createdAt).toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' })}
                      </span>
                    </div>
                    <div className="batch-item-body">
                      <div className="batch-metric">
                        <span className="metric-val">{b.summary?.avgUtilization?.toFixed(1)}%</span>
                        <span className="metric-lbl">Avg Utilization</span>
                      </div>
                      <div className="batch-vertical-divider"></div>
                      <div className="batch-metric">
                        <span className="metric-val">{totalBars}</span>
                        <span className="metric-lbl">Bars Used</span>
                      </div>
                    </div>
                    <div className="batch-item-footer">
                      <span className="restore-hint-btn">Restore Optimization</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* CSV Import Modal */}
      {showImportModal && (
        <div className="modal-backdrop">
          <div className="modal-content card">
            <div className="modal-header">
              <h3 className="modal-title">Import Parts from CSV Text</h3>
              <button className="modal-close-btn" onClick={() => setShowImportModal(false)}>
                <X size={18} />
              </button>
            </div>
            <div className="modal-body">
              <p className="modal-desc">
                Paste columns values separated by commas in the layout below. Header row is ignored automatically.
              </p>
              <pre className="csv-format-example">
                Diameter, Length, Quantity, Label{"\n"}
                12, 2500, 32, Part A{"\n"}
                16, 4200, 15, Part B
              </pre>
              <textarea
                className="form-textarea"
                rows={6}
                value={csvText}
                onChange={(e) => setCsvText(e.target.value)}
                placeholder="Paste CSV text here..."
              />
            </div>
            <div className="modal-footer">
              <button className="btn-secondary" onClick={() => setShowImportModal(false)}>Cancel</button>
              <button className="btn-primary" onClick={handleImportCSV}>Import Data</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
