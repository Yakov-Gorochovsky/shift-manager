import { useState, useEffect } from 'react'
import { getPeople, getAttendance, createAttendance, updateAttendance, deleteAttendance } from '../api'
import { format } from 'date-fns'

function toLocalInput(dt) {
  if (!dt) return ''
  return format(new Date(dt), "yyyy-MM-dd'T'HH:mm")
}

function AttendanceForm({ people, initial, onSave, onCancel }) {
  const [personId, setPersonId] = useState(initial?.person_id ?? (people[0]?.id ?? ''))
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
        <div className="modal-title">{initial ? 'Edit Attendance' : 'Add Attendance Record'}</div>
        {!initial && (
          <div className="field">
            <label>Person</label>
            <select value={personId} onChange={e => setPersonId(e.target.value)}>
              {people.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
        )}
        <div className="field">
          <label>Arrival</label>
          <input type="datetime-local" value={arrival} onChange={e => setArrival(e.target.value)} />
        </div>
        <div className="field">
          <label>Departure (leave empty if still at work)</label>
          <input type="datetime-local" value={departure} onChange={e => setDeparture(e.target.value)} />
        </div>
        <div className="modal-actions">
          <button className="btn btn-ghost" onClick={onCancel}>Cancel</button>
          <button className="btn btn-primary" onClick={handleSave} disabled={!arrival}>Save</button>
        </div>
      </div>
    </div>
  )
}

export default function AttendancePage() {
  const [people, setPeople] = useState([])
  const [attendance, setAttendance] = useState([])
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
      if (editing === 'new') {
        await createAttendance(data)
      } else {
        await updateAttendance(editing.id, data)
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

  return (
    <div className="page">
      <div className="page-header">
        <span className="page-title">Attendance</span>
        <button className="btn btn-primary" onClick={() => setEditing('new')} disabled={people.length === 0}>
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
                    const active = !rec.departure
                    return (
                      <tr key={rec.id}>
                        <td style={{ fontWeight: 600 }}>{person?.name ?? '—'}</td>
                        <td>{fmt(rec.arrival)}</td>
                        <td>{fmt(rec.departure)}</td>
                        <td>
                          <span className={`badge ${active ? 'badge-ok' : 'badge-warn'}`}>
                            <span className="dot" style={{ background: active ? 'var(--green)' : 'var(--text3)', width: 6, height: 6 }} />
                            {active ? 'At work' : 'Left'}
                          </span>
                        </td>
                        <td>
                          <div className="flex gap-8">
                            <button className="btn btn-ghost btn-sm" onClick={() => setEditing(rec)}>Edit</button>
                            <button className="btn btn-danger btn-sm" onClick={() => handleDelete(rec.id)}>Del</button>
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
          initial={editing === 'new' ? null : editing}
          onSave={handleSave}
          onCancel={() => setEditing(null)}
        />
      )}
    </div>
  )
}
