import { useState, useEffect } from 'react'
import { getConfig, updateConfig, generateSchedule, getShiftTypes, createShiftType, updateShiftType, deleteShiftType } from '../api'
import { format } from 'date-fns'

function toLocalInput(dt) {
  if (!dt) return ''
  return format(new Date(dt), "yyyy-MM-dd'T'HH:mm")
}

function ShiftTypeForm({ initial, onSave, onCancel }) {
  const [name, setName] = useState(initial?.name ?? '')
  const [color, setColor] = useState(initial?.color ?? '#4f8ef7')
  const [reqs, setReqs] = useState(
    initial?.requirements
      ? Object.entries(initial.requirements).map(([role, count]) => ({ role, count }))
      : [{ role: '', count: 1 }]
  )

  function addReq() { setReqs(r => [...r, { role: '', count: 1 }]) }
  function removeReq(i) { setReqs(r => r.filter((_, idx) => idx !== i)) }
  function setReqField(i, field, val) {
    setReqs(r => r.map((row, idx) => idx === i ? { ...row, [field]: val } : row))
  }

  function handleSave() {
    const requirements = {}
    for (const { role, count } of reqs) {
      if (role.trim()) requirements[role.trim()] = parseInt(count) || 1
    }
    onSave({ name: name.trim(), color, requirements })
  }

  return (
    <div className="modal-overlay">
      <div className="modal">
        <div className="modal-title">{initial ? 'Edit Shift Type' : 'New Shift Type'}</div>
        <div className="field">
          <label>Name</label>
          <input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Kitchen" />
        </div>
        <div className="field">
          <label>Color</label>
          <div className="flex gap-8 items-center">
            <input type="color" value={color} onChange={e => setColor(e.target.value)} style={{ width: 40, height: 32, padding: 2, cursor: 'pointer' }} />
            <span className="mono text-muted text-sm">{color}</span>
          </div>
        </div>
        <div className="field">
          <label>Role Requirements</label>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {reqs.map((req, i) => (
              <div key={i} className="flex gap-8 items-center">
                <input
                  value={req.role}
                  onChange={e => setReqField(i, 'role', e.target.value)}
                  placeholder="Role name"
                  style={{ flex: 1 }}
                />
                <input
                  type="number"
                  min={1}
                  value={req.count}
                  onChange={e => setReqField(i, 'count', e.target.value)}
                  style={{ width: 64 }}
                />
                <button className="btn btn-ghost btn-sm btn-icon" onClick={() => removeReq(i)}>✕</button>
              </div>
            ))}
            <button className="btn btn-ghost btn-sm" onClick={addReq} style={{ alignSelf: 'flex-start' }}>+ Add Role</button>
          </div>
        </div>
        <div className="modal-actions">
          <button className="btn btn-ghost" onClick={onCancel}>Cancel</button>
          <button className="btn btn-primary" onClick={handleSave} disabled={!name.trim()}>Save</button>
        </div>
      </div>
    </div>
  )
}

export default function ConfigPage() {
  const [config, setConfig] = useState(null)
  const [shiftTypes, setShiftTypes] = useState([])
  const [saving, setSaving] = useState(false)
  const [generating, setGenerating] = useState(false)
  const [editST, setEditST] = useState(null)      // null | 'new' | shift type object
  const [msg, setMsg] = useState('')

  async function load() {
    const [c, st] = await Promise.all([getConfig(), getShiftTypes()])
    setConfig(c)
    setShiftTypes(st)
  }

  useEffect(() => { load() }, [])

  async function saveConfig() {
    setSaving(true)
    try {
      await updateConfig({
        schedule_start: config.schedule_start ? new Date(config.schedule_start).toISOString() : null,
        schedule_end: config.schedule_end ? new Date(config.schedule_end).toISOString() : null,
        shift_duration_hours: parseFloat(config.shift_duration_hours),
        min_rest_shifts: parseInt(config.min_rest_shifts),
      })
      setMsg('Saved.')
    } finally {
      setSaving(false)
      setTimeout(() => setMsg(''), 2000)
    }
  }

  async function handleGenerate() {
    setGenerating(true)
    try {
      await generateSchedule()
      setMsg('Schedule generated & assigned.')
    } finally {
      setGenerating(false)
      setTimeout(() => setMsg(''), 3000)
    }
  }

  async function handleSaveST(data) {
    if (editST === 'new') {
      await createShiftType(data)
    } else {
      await updateShiftType(editST.id, data)
    }
    setEditST(null)
    load()
  }

  async function handleDeleteST(id) {
    if (!confirm('Delete this shift type? All its generated shifts will be removed.')) return
    await deleteShiftType(id)
    load()
  }

  if (!config) return <div className="page"><span className="text-muted">Loading…</span></div>

  return (
    <div className="page">
      <div className="page-header">
        <span className="page-title">Configuration</span>
        {msg && <span className="badge badge-ok">{msg}</span>}
      </div>

      {/* Schedule settings */}
      <div className="card">
        <div className="card-title">Schedule Settings</div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 16 }}>
          <div className="field">
            <label>Schedule Start</label>
            <input
              type="datetime-local"
              value={toLocalInput(config.schedule_start)}
              onChange={e => setConfig(c => ({ ...c, schedule_start: e.target.value }))}
            />
          </div>
          <div className="field">
            <label>Schedule End</label>
            <input
              type="datetime-local"
              value={toLocalInput(config.schedule_end)}
              onChange={e => setConfig(c => ({ ...c, schedule_end: e.target.value }))}
            />
          </div>
          <div className="field">
            <label>Shift Duration (hours)</label>
            <input
              type="number"
              min={1}
              step={0.5}
              value={config.shift_duration_hours}
              onChange={e => setConfig(c => ({ ...c, shift_duration_hours: e.target.value }))}
            />
          </div>
          <div className="field">
            <label>Min Rest (# of shifts)</label>
            <input
              type="number"
              min={0}
              value={config.min_rest_shifts}
              onChange={e => setConfig(c => ({ ...c, min_rest_shifts: e.target.value }))}
            />
          </div>
        </div>
        <div className="flex gap-8">
          <button className="btn btn-ghost" onClick={saveConfig} disabled={saving}>
            {saving ? 'Saving…' : 'Save Settings'}
          </button>
          <button className="btn btn-primary" onClick={handleGenerate} disabled={generating}>
            {generating ? 'Generating…' : '⟳ Generate & Assign Schedule'}
          </button>
        </div>
        <p style={{ marginTop: 10, fontSize: 12, color: 'var(--text3)' }}>
          Generating will create all shift slots from start→end and run auto-assignment. Manual assignments are preserved.
        </p>
      </div>

      {/* Shift Types */}
      <div className="card">
        <div className="flex items-center gap-12" style={{ marginBottom: 14 }}>
          <span className="card-title" style={{ margin: 0 }}>Shift Types</span>
          <button className="btn btn-primary btn-sm ml-auto" onClick={() => setEditST('new')}>+ New Type</button>
        </div>
        {shiftTypes.length === 0 ? (
          <p className="text-muted text-sm">No shift types yet. Add one to get started.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Requirements</th>
                  <th>Color</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {shiftTypes.map(st => (
                  <tr key={st.id}>
                    <td style={{ fontWeight: 600 }}>{st.name}</td>
                    <td>
                      <div className="flex gap-8 flex-wrap">
                        {Object.entries(st.requirements).map(([role, count]) => (
                          <span key={role} className="tag">{count}× {role}</span>
                        ))}
                      </div>
                    </td>
                    <td>
                      <div className="flex items-center gap-8">
                        <div className="dot" style={{ background: st.color }} />
                        <span className="mono text-muted" style={{ fontSize: 11 }}>{st.color}</span>
                      </div>
                    </td>
                    <td>
                      <div className="flex gap-8">
                        <button className="btn btn-ghost btn-sm" onClick={() => setEditST(st)}>Edit</button>
                        <button className="btn btn-danger btn-sm" onClick={() => handleDeleteST(st.id)}>Del</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {editST !== null && (
        <ShiftTypeForm
          initial={editST === 'new' ? null : editST}
          onSave={handleSaveST}
          onCancel={() => setEditST(null)}
        />
      )}
    </div>
  )
}
