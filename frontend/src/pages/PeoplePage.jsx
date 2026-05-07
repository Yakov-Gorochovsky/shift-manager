import { useState, useEffect } from 'react'
import { getPeople, createPerson, updatePerson, deletePerson } from '../api'

function PersonForm({ initial, onSave, onCancel }) {
  const [name, setName] = useState(initial?.name ?? '')
  const [rolesInput, setRolesInput] = useState(initial?.roles?.join(', ') ?? '')

  function handleSave() {
    const roles = rolesInput.split(',').map(r => r.trim()).filter(Boolean)
    onSave({ name: name.trim(), roles })
  }

  return (
    <div className="modal-overlay">
      <div className="modal">
        <div className="modal-title">{initial ? 'Edit Person' : 'Add Person'}</div>
        <div className="field">
          <label>Name</label>
          <input value={name} onChange={e => setName(e.target.value)} placeholder="Full name" />
        </div>
        <div className="field">
          <label>Roles (comma-separated)</label>
          <input
            value={rolesInput}
            onChange={e => setRolesInput(e.target.value)}
            placeholder="e.g. Chef, Head Waiter"
          />
          <span style={{ fontSize: 11, color: 'var(--text3)' }}>
            Must match role names defined in shift types exactly.
          </span>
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
  const [editing, setEditing] = useState(null)  // null | 'new' | person

  async function load() {
    setPeople(await getPeople())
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
          onSave={handleSave}
          onCancel={() => setEditing(null)}
        />
      )}
    </div>
  )
}
