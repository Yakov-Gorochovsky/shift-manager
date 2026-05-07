import { useState, useEffect } from 'react'
import { getRoles, createRole, deleteRole } from '../api'

export default function RolesPage() {
  const [roles, setRoles] = useState([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function load() {
    setRoles(await getRoles())
  }

  useEffect(() => { load() }, [])

  async function handleAdd() {
    const name = input.trim()
    if (!name) return
    setLoading(true)
    setError('')
    try {
      await createRole({ name })
      setInput('')
      load()
    } catch (e) {
      setError(e.response?.data?.detail ?? 'Error adding role')
    } finally {
      setLoading(false)
    }
  }

  async function handleDelete(id, name) {
    if (!confirm(`Remove role "${name}"? People who have this role will keep it until edited.`)) return
    await deleteRole(id)
    load()
  }

  return (
    <div className="page">
      <div className="page-header">
        <span className="page-title">Roles</span>
      </div>

      <div className="card">
        <div className="card-title">Add Role</div>
        <div style={{ display: 'flex', gap: 8 }}>
          <input
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && !loading && handleAdd()}
            placeholder='Role name, e.g. Chef'
            style={{ flex: 1 }}
          />
          <button
            className="btn btn-primary"
            onClick={handleAdd}
            disabled={!input.trim() || loading}
          >
            Add
          </button>
        </div>
        {error && (
          <span style={{ color: 'var(--red)', fontSize: 12, marginTop: 4, display: 'block' }}>
            {error}
          </span>
        )}
      </div>

      <div className="card">
        <div className="card-title">All Roles ({roles.length})</div>
        {roles.length === 0 ? (
          <p className="text-muted text-sm">No roles defined yet. Add your first role above.</p>
        ) : (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {roles.map(r => (
              <div
                key={r.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  background: 'var(--bg3)',
                  border: '1px solid var(--border2)',
                  borderRadius: 6,
                  padding: '5px 10px',
                  transition: 'border-color 0.15s',
                }}
              >
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--text2)' }}>
                  {r.name}
                </span>
                <button
                  onClick={() => handleDelete(r.id, r.name)}
                  title="Remove role"
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'var(--text3)',
                    cursor: 'pointer',
                    padding: '0 2px',
                    fontSize: 16,
                    lineHeight: 1,
                    display: 'flex',
                    alignItems: 'center',
                    transition: 'color 0.15s',
                  }}
                  onMouseEnter={e => e.target.style.color = 'var(--red)'}
                  onMouseLeave={e => e.target.style.color = 'var(--text3)'}
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
