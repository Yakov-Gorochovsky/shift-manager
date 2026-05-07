import { useState, useEffect } from 'react'
import { getPeople, getAttendance, createAttendance, updateAttendance, deleteAttendance, copyAttendance } from '../api'
import { format } from 'date-fns'

function toLocalInput(dt) {
  if (!dt) return ''
  return format(new Date(dt), "yyyy-MM-dd'T'HH:mm")
}

// mode: 'new' | 'edit' | 'copy'
function AttendanceForm({ people, mode, initial, onSave, onCancel }) {
  const isEdit = mode === 'edit'
  const title = mode === 'new' ? 'Add Attendance Record' : mode === 'copy' ? 'Copy Attendance' : 'Edit Attendance'

  const [personId, setPersonId] = useState(
    initial?.person_id ?? (people[0]?.id ?? '')
  )
  const [arrival, setArrival] = useState(toLocalInput(initial?.arrival))
  const [departure, setDeparture] = useState(toLocalInput(initial?.departure))

  function handleSave() {
    onSave({
      person_id: parseInt(personId),
      arrival: new Date(arrival).toISOString(),
      departure: departure ? new Date(departure).toISOString() : null,
    })
  }

  return (
    <div className="modal-overlay">
      <div className="modal">
        <div className="modal-title">{title}</div>

        {/* Person picker: shown on new + copy, hidden (static label) on edit */}
        {!isEdit ? (
          <div className="field">
            <label>Person</label>
            <select value={personId} onChange={e => setPersonId(e.target.value)}>
              {people.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
        ) : (
          <div className="field">
            <label>Person</label>
            <div style={{
              padding: '7px 10px',
              background: 'var(--bg3)',
              border: '1px solid var(--border)',
              borderRadius: 'var(--radius)',
              fontFamily: 'var(--font-mono)',
              fontSize: 13,
              color: 'var(--text2)',
            }}>
              {people.find(p => p.id === initial?.person_id)?.name ?? '—'}
            </div>
          </div>
        )}

        <div className="field">
          <label>Arrival</label>
          <input
            type="datetime-local"
            value={arrival}
            onChange={e => setArrival(e.target.value)}
          />
        </div>
        <div className="field">
          <label>Departure <span style={{ color: 'var(--text3)', fontWeight: 400, textTransform: 'none', letterSpacing: 0 }}>(leave empty if still at work)</span></label>
          <input
            type="datetime-local"
            value={departure}
            onChange={e => setDeparture(e.target.value)}
          />
        </div>
        <div className="modal-actions">
          <button className="btn btn-ghost" onClick={onCancel}>Cancel</button>
          <button
            className="btn btn-primary"
            onClick={handleSave}
            disabled={!arrival}
          >
            {mode === 'copy' ? 'Create Copy' : 'Save'}
          </button>
        </div>
      </div>
    </div>
  )
}

export default function AttendancePage() {
  const [people, setPeople] = useState([])
  const [attendance, setAttendance] = useState([])
  // editing: null | { mode: 'new' } | { mode: 'edit', rec } | { mode: 'copy', rec }
  const [editing, setEditing] = useState(null)
  const [loading, setLoading] = useState(false)

  const peopleMap = Object.fromEntries(people.map(p => [p.id, p]))

  async function load() {
    const [p, a] = await Promise.all([getPeople(), getAttendance()])
    setPeople(p)
    setAttendance(a.sort((a, b) => new Date(b.arrival) - new Date(a.arrival)))
  }

  useEffect(() => { load() }, [])

  async function handleSave(data) {
    setLoading(true)
    try {
      if (editing.mode === 'new') {
        await createAttendance(data)
      } else if (editing.mode === 'edit') {
        await updateAttendance(editing.rec.id, data)
      } else if (editing.mode === 'copy') {
        await copyAttendance(editing.rec.id, data)
      }
      setEditing(null)
      load()
    } finally {
      setLoading(false)
    }
  }

  async function handleDelete(id) {
    await deleteAttendance(id)
    load()
  }

  function fmt(dt) {
    if (!dt) return <span className="text-muted">—</span>
    return <span className="mono">{format(new Date(dt), 'dd MMM HH:mm')}</span>
  }

  function getStatus(rec) {
    const now = new Date()
    const arrived = new Date(rec.arrival)
    const departed = rec.departure ? new Date(rec.departure) : null
    if (arrived > now) return 'upcoming'
    if (!departed) return 'active'
    return 'left'
  }

  return (
    <div className="page">
      <div className="page-header">
        <span className="page-title">Attendance</span>
        <button
          className="btn btn-primary"
          onClick={() => setEditing({ mode: 'new' })}
          disabled={people.length === 0}
        >
          + Add Record
        </button>
      </div>

      {people.length === 0 && (
        <div className="card">
          <p className="text-muted text-sm">Add people first in the People tab.</p>
        </div>
      )}

      {people.length > 0 && (
        <div className="card">
          {attendance.length === 0 ? (
            <p className="text-muted text-sm">No attendance records yet.</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Person</th>
                    <th>Arrival</th>
                    <th>Departure</th>
                    <th>Status</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {attendance.map(rec => {
                    const person = peopleMap[rec.person_id]
                    const status = getStatus(rec)
                    return (
                      <tr key={rec.id}>
                        <td style={{ fontWeight: 600 }}>{person?.name ?? '—'}</td>
                        <td>{fmt(rec.arrival)}</td>
                        <td>{fmt(rec.departure)}</td>
                        <td>
                          <span className={`badge ${status === 'active' ? 'badge-ok' : status === 'upcoming' ? 'badge-warn' : ''}`}
                            style={status === 'left' ? { background: 'var(--bg4)', color: 'var(--text3)' } : {}}
                          >
                            <span
                              className="dot"
                              style={{
                                background: status === 'active' ? 'var(--green)' : status === 'upcoming' ? 'var(--orange)' : 'var(--text3)',
                                width: 6,
                                height: 6,
                              }}
                            />
                            {status === 'active' ? 'At work' : status === 'upcoming' ? 'Upcoming' : 'Left'}
                          </span>
                        </td>
                        <td>
                          <div className="flex gap-8">
                            <button
                              className="btn btn-ghost btn-sm"
                              onClick={() => setEditing({ mode: 'edit', rec })}
                            >
                              Edit
                            </button>
                            <button
                              className="btn btn-ghost btn-sm"
                              onClick={() => setEditing({ mode: 'copy', rec })}
                              title="Copy this record and optionally change person"
                            >
                              Copy
                            </button>
                            <button
                              className="btn btn-danger btn-sm"
                              onClick={() => handleDelete(rec.id)}
                            >
                              Del
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {editing !== null && (
        <AttendanceForm
          people={people}
          mode={editing.mode}
          initial={editing.rec ?? null}
          onSave={handleSave}
          onCancel={() => setEditing(null)}
        />
      )}
    </div>
  )
}
