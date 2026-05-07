import { useState, useEffect } from 'react'
import { getPeople, createPerson, updatePerson, deletePerson, getRoles } from '../api'

function PersonForm({ initial, availableRoles, onSave, onCancel }) {
  const [name, setName] = useState(initial?.name ?? '')
  const [selectedRoles, setSelectedRoles] = useState(new Set(initial?.roles ?? []))

  function toggleRole(roleName) {
    setSelectedRoles(prev => {
      const next = new Set(prev)
      if (next.has(roleName)) next.delete(roleName)
      else next.add(roleName)
      return next
    })
  }

  function handleSave() {
    onSave({ name: name.trim(), roles: [...selectedRoles] })
  }

  return (
    <div className="modal-overlay">
      <div className="modal">
        <div className="modal-title">{initial ? 'Edit Person' : 'Add Person'}</div>
        <div className="field">
          <label>Name</label>
          <input
            value={name}
            onChange={e => setName(e.target.value)}
            placeholder="Full name"
            autoFocus
          />
        </div>
        <div className="field">
          <label>Roles</label>
          {availableRoles.length === 0 ? (
            <span style={{ fontSize: 12, color: 'var(--text3)', marginTop: 4 }}>
              No roles defined. Go to the Roles tab to add some first.
            </span>
          ) : (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 4 }}>
              {availableRoles.map(r => {
                const checked = selectedRoles.has(r.name)
                return (
                  <label
                    key={r.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                      background: checked ? 'rgba(240,192,64,0.12)' : 'var(--bg3)',
                      border: `1px solid ${checked ? 'var(--accent)' : 'var(--border)'}`,
                      borderRadius: 6,
                      padding: '5px 12px',
                      cursor: 'pointer',
                      transition: 'all 0.15s',
                      userSelect: 'none',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleRole(r.name)}
                      style={{ display: 'none' }}
                    />
                    <span style={{
                      fontFamily: 'var(--font-mono)',
                      fontSize: 12,
                      color: checked ? 'var(--accent)' : 'var(--text2)',
                      transition: 'color 0.15s',
                    }}>
                      {r.name}
                    </span>
                    {checked && (
                      <span style={{ color: 'var(--accent)', fontSize: 12, lineHeight: 1, fontWeight: 700 }}>✓</span>
                    )}
                  </label>
                )
              })}
            </div>
          )}
        </div>
        <div className="modal-actions">
          <button className="btn btn-ghost" onClick={onCancel}>Cancel</button>
          <button className="btn btn-primary" onClick={handleSave} disabled={!name.trim()}>Save</button>
        </div>
      </div>
    </div>
  )
}

export default function PeoplePage() {
  const [people, setPeople] = useState([])
  const [roles, setRoles] = useState([])
  const [editing, setEditing] = useState(null)  // null | 'new' | person

  async function load() {
    const [p, r] = await Promise.all([getPeople(), getRoles()])
    setPeople(p)
    setRoles(r)
  }

  useEffect(() => { load() }, [])

  async function handleSave(data) {
    if (editing === 'new') {
      await createPerson(data)
    } else {
      await updatePerson(editing.id, data)
    }
    setEditing(null)
    load()
  }

  async function handleDelete(id) {
    if (!confirm('Remove this person? Their assignments will also be removed.')) return
    await deletePerson(id)
    load()
  }

  return (
    <div className="page">
      <div className="page-header">
        <span className="page-title">People</span>
        <button className="btn btn-primary" onClick={() => setEditing('new')}>+ Add Person</button>
      </div>

      <div className="card">
        {people.length === 0 ? (
          <p className="text-muted text-sm">No people yet.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Name</th>
                  <th>Roles</th>
                  <th>Status</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {people.map((p, i) => (
                  <tr key={p.id}>
                    <td className="mono text-muted">{String(i + 1).padStart(2, '0')}</td>
                    <td style={{ fontWeight: 600 }}>{p.name}</td>
                    <td>
                      <div className="flex gap-8 flex-wrap">
                        {p.roles.map(r => <span key={r} className="tag">{r}</span>)}
                        {p.roles.length === 0 && <span className="text-muted text-sm">No roles</span>}
                      </div>
                    </td>
                    <td>
                      <span className={`badge ${p.status === 'PRESENT' ? 'badge-ok' : 'badge-err'}`}>
                        <span
                          className="dot"
                          style={{
                            background: p.status === 'PRESENT' ? 'var(--green)' : 'var(--red)',
                            width: 6,
                            height: 6,
                          }}
                        />
                        {p.status}
                      </span>
                    </td>
                    <td>
                      <div className="flex gap-8">
                        <button className="btn btn-ghost btn-sm" onClick={() => setEditing(p)}>Edit</button>
                        <button className="btn btn-danger btn-sm" onClick={() => handleDelete(p.id)}>Remove</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {editing !== null && (
        <PersonForm
          initial={editing === 'new' ? null : editing}
          availableRoles={roles}
          onSave={handleSave}
          onCancel={() => setEditing(null)}
        />
      )}
    </div>
  )
}
