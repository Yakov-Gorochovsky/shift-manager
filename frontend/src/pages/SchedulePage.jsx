import { useState, useEffect, useCallback } from 'react'
import { getSchedule, getPeople, getShiftTypes, manualAssign, removeAssignment, reassignAll } from '../api'
import { format, startOfDay, addDays, isSameDay, parseISO } from 'date-fns'

function AssignModal({ shift, people, onAssign, onClose }) {
  const [personId, setPersonId] = useState('')
  const [role, setRole] = useState('')
  const [warning, setWarning] = useState(null)
  const [saving, setSaving] = useState(false)

  const reqs = shift.requirements
  const assignedPersonIds = new Set(shift.assignments.map(a => a.person_id))

  const eligiblePeople = people.filter(p =>
    !assignedPersonIds.has(p.id) &&
    p.roles.some(r => Object.keys(reqs).includes(r))
  )

  const rolesForPerson = personId
    ? (people.find(p => p.id === parseInt(personId))?.roles ?? []).filter(r => reqs[r])
    : []

  async function handleAssign() {
    setSaving(true)
    try {
      const result = await manualAssign(shift.id, { person_id: parseInt(personId), role })
      if (result.warnings?.length) {
        setWarning(result.warnings.join('; '))
      } else {
        onAssign()
      }
    } catch (e) {
      setWarning(e.response?.data?.detail ?? 'Error')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-title">Assign Person</div>
        <div style={{ fontSize: 12, color: 'var(--text3)' }}>
          {shift.shift_type_name} · {format(parseISO(shift.start), 'dd MMM HH:mm')} – {format(parseISO(shift.end), 'HH:mm')}
        </div>

        {warning && (
          <div style={{ background: 'rgba(224,136,50,0.1)', border: '1px solid var(--orange)', borderRadius: 6, padding: '10px 12px' }}>
            <div className="warning-text">⚠ Rest constraint warning:</div>
            <div style={{ fontSize: 12, color: 'var(--text2)', marginTop: 4 }}>{warning}</div>
            <div style={{ fontSize: 11, color: 'var(--text3)', marginTop: 6 }}>Assignment was saved anyway with a warning flag.</div>
            <button className="btn btn-ghost btn-sm" style={{ marginTop: 8 }} onClick={onAssign}>OK</button>
          </div>
        )}

        {!warning && (
          <>
            <div className="field">
              <label>Person</label>
              <select value={personId} onChange={e => { setPersonId(e.target.value); setRole('') }}>
                <option value="">Select person…</option>
                {eligiblePeople.map(p => (
                  <option key={p.id} value={p.id}>{p.name} ({p.roles.join(', ')})</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label>Fill Role</label>
              <select value={role} onChange={e => setRole(e.target.value)} disabled={!personId}>
                <option value="">Select role…</option>
                {rolesForPerson.map(r => <option key={r} value={r}>{r}</option>)}
              </select>
            </div>
            <div className="modal-actions">
              <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
              <button className="btn btn-primary" onClick={handleAssign} disabled={!personId || !role || saving}>
                {saving ? 'Saving…' : 'Assign'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

function ShiftCard({ shift, people, onRefresh }) {
  const [expanded, setExpanded] = useState(false)
  const [assigning, setAssigning] = useState(false)

  const statusColor = shift.fully_filled ? 'var(--green)' : shift.has_gaps ? 'var(--red)' : 'var(--orange)'

  async function handleRemove(assignmentId) {
    await removeAssignment(assignmentId)
    onRefresh()
  }

  return (
    <div
      className="shift-card"
      style={{ borderLeft: `3px solid ${shift.shift_type_color}` }}
    >
      <div className="shift-card-header" onClick={() => setExpanded(e => !e)}>
        <div className="flex items-center gap-8" style={{ flex: 1, minWidth: 0 }}>
          <div className="dot" style={{ background: statusColor, flexShrink: 0 }} />
          <span style={{ fontWeight: 700, fontSize: 13, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {shift.shift_type_name}
          </span>
        </div>
        <div style={{ fontSize: 11, color: 'var(--text3)', fontFamily: 'var(--font-mono)', whiteSpace: 'nowrap' }}>
          {Object.entries(shift.role_status).map(([role, s]) => `${s.filled}/${s.needed}`).join(' · ')}
        </div>
        <span style={{ color: 'var(--text3)', fontSize: 12 }}>{expanded ? '▲' : '▼'}</span>
      </div>

      {expanded && (
        <div className="shift-card-body">
          {Object.entries(shift.requirements).map(([role, needed]) => {
            const filled = shift.assignments.filter(a => a.role === role)
            const gaps = needed - filled.length
            return (
              <div key={role} className="shift-role-section">
                <div className="shift-role-label">
                  <span className="tag" style={{ fontSize: 10 }}>{role}</span>
                  <span style={{ fontSize: 11, color: 'var(--text3)' }}>{filled.length}/{needed}</span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  {filled.map(a => (
                    <div key={a.id} className="assignment-row">
                      <span style={{ fontSize: 12, fontWeight: 600 }}>{a.person_name}</span>
                      <div className="flex items-center gap-8">
                        {a.is_manual && <span className="badge" style={{ background: 'rgba(74,158,255,0.1)', color: 'var(--blue)', fontSize: 9 }}>MANUAL</span>}
                        {a.is_warning && <span className="warning-text" style={{ fontSize: 10 }}>⚠</span>}
                        <button
                          className="btn btn-ghost btn-sm btn-icon"
                          style={{ fontSize: 10, padding: '2px 6px' }}
                          onClick={() => handleRemove(a.id)}
                          title="Remove assignment"
                        >✕</button>
                      </div>
                    </div>
                  ))}
                  {Array.from({ length: gaps }).map((_, i) => (
                    <div key={`gap-${i}`} className="assignment-row" style={{ opacity: 0.5 }}>
                      <span style={{ fontSize: 11, color: 'var(--red)', fontStyle: 'italic' }}>⚠ Unfilled</span>
                    </div>
                  ))}
                </div>
              </div>
            )
          })}
          <button
            className="btn btn-ghost btn-sm"
            style={{ marginTop: 8, alignSelf: 'flex-start' }}
            onClick={() => setAssigning(true)}
          >+ Assign</button>
        </div>
      )}

      {assigning && (
        <AssignModal
          shift={shift}
          people={people}
          onAssign={() => { setAssigning(false); onRefresh() }}
          onClose={() => setAssigning(false)}
        />
      )}
    </div>
  )
}

export default function SchedulePage() {
  const [schedule, setSchedule] = useState([])
  const [people, setPeople] = useState([])
  const [shiftTypes, setShiftTypes] = useState([])
  const [viewDate, setViewDate] = useState(startOfDay(new Date()))
  const [loading, setLoading] = useState(true)
  const [reassigning, setReassigning] = useState(false)

  async function load() {
    setLoading(true)
    try {
      const [s, p, st] = await Promise.all([getSchedule(), getPeople(), getShiftTypes()])
      setSchedule(s)
      setPeople(p)
      setShiftTypes(st)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  async function handleReassign() {
    setReassigning(true)
    try { await reassignAll(); await load() }
    finally { setReassigning(false) }
  }

  // Build 7-day view
  const days = Array.from({ length: 7 }, (_, i) => addDays(viewDate, i))

  // Group shifts by day and slot start
  const byDay = {}
  for (const shift of schedule) {
    const day = format(parseISO(shift.start), 'yyyy-MM-dd')
    if (!byDay[day]) byDay[day] = {}
    const slotKey = format(parseISO(shift.start), 'HH:mm')
    if (!byDay[day][slotKey]) byDay[day][slotKey] = []
    byDay[day][slotKey].push(shift)
  }

  // Get all unique time slots across the entire schedule
  const allSlots = [...new Set(schedule.map(s => format(parseISO(s.start), 'HH:mm')))].sort()

  const isEmpty = schedule.length === 0

  return (
    <div className="page" style={{ padding: 0, overflow: 'hidden' }}>
      {/* Toolbar */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: 12, padding: '12px 20px',
        borderBottom: '1px solid var(--border)', background: 'var(--bg2)', flexShrink: 0
      }}>
        <span className="page-title">Schedule</span>

        <div className="flex items-center gap-8" style={{ marginLeft: 16 }}>
          <button className="btn btn-ghost btn-sm btn-icon" onClick={() => setViewDate(d => addDays(d, -7))}>◀</button>
          <span className="mono" style={{ fontSize: 12, color: 'var(--text2)', minWidth: 160, textAlign: 'center' }}>
            {format(viewDate, 'dd MMM')} – {format(addDays(viewDate, 6), 'dd MMM yyyy')}
          </span>
          <button className="btn btn-ghost btn-sm btn-icon" onClick={() => setViewDate(d => addDays(d, 7))}>▶</button>
          <button className="btn btn-ghost btn-sm" onClick={() => setViewDate(startOfDay(new Date()))}>Today</button>
        </div>

        <div className="flex gap-8 items-center ml-auto">
          {shiftTypes.map(st => (
            <div key={st.id} className="flex items-center gap-8">
              <div className="dot" style={{ background: st.color }} />
              <span style={{ fontSize: 11, color: 'var(--text2)' }}>{st.name}</span>
            </div>
          ))}
        </div>

        <button className="btn btn-primary btn-sm" onClick={handleReassign} disabled={reassigning}>
          {reassigning ? '…' : '⟳ Re-assign'}
        </button>
      </div>

      {/* Grid */}
      <div style={{ flex: 1, overflow: 'auto' }}>
        {loading && (
          <div style={{ padding: 40, color: 'var(--text3)', textAlign: 'center' }}>Loading…</div>
        )}
        {!loading && isEmpty && (
          <div style={{ padding: 40, color: 'var(--text3)', textAlign: 'center' }}>
            <p>No shifts generated yet.</p>
            <p style={{ marginTop: 8, fontSize: 12 }}>Go to Config → set period + shift types → Generate & Assign Schedule.</p>
          </div>
        )}
        {!loading && !isEmpty && (
          <div style={{ display: 'grid', gridTemplateColumns: `80px repeat(7, 1fr)`, minWidth: 800 }}>
            {/* Header row */}
            <div style={{ borderBottom: '1px solid var(--border)', borderRight: '1px solid var(--border)' }} />
            {days.map(day => {
              const isToday = isSameDay(day, new Date())
              return (
                <div key={day.toISOString()} style={{
                  padding: '10px 12px',
                  borderBottom: '1px solid var(--border)',
                  borderRight: '1px solid var(--border)',
                  background: isToday ? 'rgba(240,192,64,0.05)' : 'transparent',
                }}>
                  <div style={{ fontSize: 10, color: 'var(--text3)', fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase' }}>
                    {format(day, 'EEE')}
                  </div>
                  <div style={{ fontSize: 16, fontWeight: 800, color: isToday ? 'var(--accent)' : 'var(--text)', lineHeight: 1.2 }}>
                    {format(day, 'd')}
                  </div>
                  <div style={{ fontSize: 10, color: 'var(--text3)' }}>{format(day, 'MMM')}</div>
                </div>
              )
            })}

            {/* Time slot rows */}
            {allSlots.map(slot => (
              <>
                {/* Time label */}
                <div key={`label-${slot}`} style={{
                  padding: '12px 8px',
                  borderBottom: '1px solid var(--border)',
                  borderRight: '1px solid var(--border)',
                  display: 'flex',
                  alignItems: 'flex-start',
                  justifyContent: 'center',
                }}>
                  <span className="mono" style={{ fontSize: 11, color: 'var(--text3)' }}>{slot}</span>
                </div>

                {/* Day cells */}
                {days.map(day => {
                  const dayKey = format(day, 'yyyy-MM-dd')
                  const cellShifts = byDay[dayKey]?.[slot] ?? []
                  return (
                    <div key={`${dayKey}-${slot}`} style={{
                      padding: 6,
                      borderBottom: '1px solid var(--border)',
                      borderRight: '1px solid var(--border)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 4,
                      minHeight: 60,
                      background: isSameDay(day, new Date()) ? 'rgba(240,192,64,0.02)' : 'transparent',
                    }}>
                      {cellShifts.map(shift => (
                        <ShiftCard key={shift.id} shift={shift} people={people} onRefresh={load} />
                      ))}
                    </div>
                  )
                })}
              </>
            ))}
          </div>
        )}
      </div>

      <style>{`
        .shift-card {
          background: var(--bg3);
          border-radius: 5px;
          overflow: hidden;
          cursor: pointer;
          transition: background 0.15s;
        }
        .shift-card:hover { background: var(--bg4); }
        .shift-card-header {
          display: flex;
          align-items: center;
          gap: 6px;
          padding: 6px 8px;
        }
        .shift-card-body {
          padding: 0 8px 8px 8px;
          display: flex;
          flex-direction: column;
          gap: 8px;
          border-top: 1px solid var(--border);
        }
        .shift-role-section { display: flex; flex-direction: column; gap: 4; padding-top: 8px; }
        .shift-role-label { display: flex; align-items: center; gap: 6px; margin-bottom: 4px; }
        .assignment-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 3px 6px;
          background: var(--bg2);
          border-radius: 4px;
        }
      `}</style>
    </div>
  )
}
