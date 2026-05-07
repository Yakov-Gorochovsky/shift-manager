import { useState } from 'react'
import ConfigPage from './pages/ConfigPage'
import PeoplePage from './pages/PeoplePage'
import AttendancePage from './pages/AttendancePage'
import SchedulePage from './pages/SchedulePage'
import RolesPage from './pages/RolesPage'
import './index.css'

const TABS = [
  { id: 'schedule', label: 'Schedule' },
  { id: 'attendance', label: 'Attendance' },
  { id: 'people', label: 'People' },
  { id: 'roles', label: 'Roles' },
  { id: 'config', label: 'Config' },
]

export default function App() {
  const [tab, setTab] = useState('schedule')

  return (
    <div className="app">
      <header className="app-header">
        <div className="app-brand">
          <span className="brand-icon">⬡</span>
          <span className="brand-name">SHIFTCTL</span>
        </div>
        <nav className="app-nav">
          {TABS.map(t => (
            <button
              key={t.id}
              className={`nav-tab ${tab === t.id ? 'active' : ''}`}
              onClick={() => setTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </nav>
      </header>
      <main className="app-main">
        {tab === 'schedule' && <SchedulePage />}
        {tab === 'attendance' && <AttendancePage />}
        {tab === 'people' && <PeoplePage />}
        {tab === 'roles' && <RolesPage />}
        {tab === 'config' && <ConfigPage />}
      </main>
    </div>
  )
}
