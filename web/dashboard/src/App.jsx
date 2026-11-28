import { Routes, Route, NavLink } from 'react-router-dom'
import Dashboard from './pages/Dashboard'
import NewJob from './pages/NewJob'
import JobDetail from './pages/JobDetail'
import Settings from './pages/Settings'
import Platform from './pages/Platform'

function App() {
 return <div className="app-layout">
  <aside className="sidebar">
   <div className="sidebar-brand"><h1>🎬 AutoClips AI</h1><p>Clipping Operations Center</p></div>
   <nav className="sidebar-nav">
    <NavLink to="/" end className={({isActive})=>`nav-link ${isActive?'active':''}`}><span className="icon">📊</span>Dashboard</NavLink>
    <NavLink to="/platform" className={({isActive})=>`nav-link ${isActive?'active':''}`}><span className="icon">👥</span>Creators & Campaigns</NavLink>
    <NavLink to="/new" className={({isActive})=>`nav-link ${isActive?'active':''}`}><span className="icon">➕</span>New Clip Job</NavLink>
    <NavLink to="/settings" className={({isActive})=>`nav-link ${isActive?'active':''}`}><span className="icon">⚙️</span>Settings</NavLink>
   </nav>
   <div style={{padding:'12px 14px',borderTop:'1px solid var(--border-color)'}}><div style={{fontSize:'11px',color:'var(--text-muted)'}}>AutoClips AI · Foundation</div></div>
  </aside>
  <main className="main-content"><Routes><Route path="/" element={<Dashboard/>}/><Route path="/platform" element={<Platform/>}/><Route path="/new" element={<NewJob/>}/><Route path="/job/:jobId" element={<JobDetail/>}/><Route path="/settings" element={<Settings/>}/></Routes></main>
 </div>
}
export default App
