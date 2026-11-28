import { useEffect, useState } from 'react'
import { createCreator, createCampaign, deleteCreator, deleteCampaign, fetchPlatformOverview } from '../api'

const emptyCreator = { name: '', handle: '', platform: 'YouTube', source_url: '', permission_status: 'pending', notes: '' }
const emptyCampaign = { name: '', creator: '', platform: 'YouTube', payout_type: 'CPM', rate: 0, currency: 'USD', budget: '', max_per_clip: '', status: 'research', brief_url: '', notes: '' }

function Platform() {
  const [tab, setTab] = useState('creators')
  const [data, setData] = useState({ creators: [], campaigns: [], creators_total: 0, creators_authorized: 0, campaigns_total: 0, campaigns_active: 0 })
  const [creator, setCreator] = useState(emptyCreator)
  const [campaign, setCampaign] = useState(emptyCampaign)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const refresh = async () => {
    try { setData(await fetchPlatformOverview()) } catch (err) { setError(err.message) }
  }
  useEffect(() => { refresh() }, [])

  const submitCreator = async (event) => {
    event.preventDefault(); setBusy(true); setError('')
    try { await createCreator(creator); setCreator(emptyCreator); await refresh() }
    catch (err) { setError(err.message) } finally { setBusy(false) }
  }
  const submitCampaign = async (event) => {
    event.preventDefault(); setBusy(true); setError('')
    try { await createCampaign({ ...campaign, rate: Number(campaign.rate), budget: campaign.budget === '' ? null : Number(campaign.budget), max_per_clip: campaign.max_per_clip === '' ? null : Number(campaign.max_per_clip) }); setCampaign(emptyCampaign); await refresh() }
    catch (err) { setError(err.message) } finally { setBusy(false) }
  }
  const field = (label, value, onChange, props = {}) => <label className="platform-field">{label}<input value={value} onChange={e => onChange(e.target.value)} {...props} /></label>

  return <div className="fade-in">
    <div className="page-header"><div><h2>AutoClips AI</h2><p>Creator Manager · Campaign Tracker</p></div></div>
    <div className="platform-stats">
      <div className="card"><small>Creators</small><strong>{data.creators_total}</strong></div>
      <div className="card"><small>Authorized</small><strong>{data.creators_authorized}</strong></div>
      <div className="card"><small>Campaigns</small><strong>{data.campaigns_total}</strong></div>
      <div className="card"><small>Active campaigns</small><strong>{data.campaigns_active}</strong></div>
    </div>
    <div className="platform-tabs">
      <button className={tab === 'creators' ? 'btn btn-primary' : 'btn'} onClick={() => setTab('creators')}>Creators</button>
      <button className={tab === 'campaigns' ? 'btn btn-primary' : 'btn'} onClick={() => setTab('campaigns')}>Campaigns</button>
    </div>
    {error && <div className="platform-error" role="alert">{error}</div>}
    {tab === 'creators' ? <>
      <section className="card platform-form-card"><h3>Add creator</h3><form onSubmit={submitCreator} className="platform-form">
        {field('Creator name', creator.name, v => setCreator({ ...creator, name: v }), { required: true, placeholder: 'Creator or streamer name' })}
        {field('Handle', creator.handle, v => setCreator({ ...creator, handle: v }), { placeholder: '@handle' })}
        <label className="platform-field">Platform<select value={creator.platform} onChange={e => setCreator({ ...creator, platform: e.target.value })}><option>YouTube</option><option>Twitch</option><option>TikTok</option><option>Instagram</option><option>Podcast</option></select></label>
        {field('Source URL', creator.source_url, v => setCreator({ ...creator, source_url: v }), { type: 'url', placeholder: 'https://…' })}
        <label className="platform-field">Clipping permission<select value={creator.permission_status} onChange={e => setCreator({ ...creator, permission_status: e.target.value })}><option value="pending">Pending</option><option value="authorized">Authorized</option><option value="restricted">Restricted</option></select></label>
        <label className="platform-field platform-wide">Notes<textarea value={creator.notes} onChange={e => setCreator({ ...creator, notes: e.target.value })} rows="2" /></label>
        <button className="btn btn-primary" disabled={busy}>Save creator</button>
      </form></section>
      <section className="platform-list">{data.creators.map(item => <article className="card platform-record" key={item.id}><div><h3>{item.name}</h3><p>{item.handle} · {item.platform}</p><small>{item.source_url}</small><p>{item.notes}</p></div><div className="platform-record-actions"><span className={'platform-status status-' + item.permission_status}>{item.permission_status}</span><button className="btn" onClick={async () => { await deleteCreator(item.id); refresh() }}>Delete</button></div></article>)}{!data.creators.length && <div className="empty-state">No creators registered yet.</div>}</section>
    </> : <>
      <section className="card platform-form-card"><h3>Add campaign</h3><form onSubmit={submitCampaign} className="platform-form">
        {field('Campaign name', campaign.name, v => setCampaign({ ...campaign, name: v }), { required: true, placeholder: 'Campaign name' })}
        {field('Creator', campaign.creator, v => setCampaign({ ...campaign, creator: v }), { placeholder: 'Creator name' })}
        <label className="platform-field">Platform<select value={campaign.platform} onChange={e => setCampaign({ ...campaign, platform: e.target.value })}><option>YouTube</option><option>Instagram</option><option>TikTok</option><option>X</option><option>Facebook</option></select></label>
        <label className="platform-field">Payout model<select value={campaign.payout_type} onChange={e => setCampaign({ ...campaign, payout_type: e.target.value })}><option>CPM</option><option>Pool</option><option>Fixed</option><option>Retainer</option></select></label>
        {field('Rate / payout', campaign.rate, v => setCampaign({ ...campaign, rate: v }), { type: 'number', min: '0', step: '0.01' })}
        {field('Budget', campaign.budget, v => setCampaign({ ...campaign, budget: v }), { type: 'number', min: '0', step: '0.01' })}
        {field('Max per clip', campaign.max_per_clip, v => setCampaign({ ...campaign, max_per_clip: v }), { type: 'number', min: '0', step: '0.01' })}
        <label className="platform-field">Status<select value={campaign.status} onChange={e => setCampaign({ ...campaign, status: e.target.value })}><option value="research">Research</option><option value="active">Active</option><option value="paused">Paused</option><option value="ended">Ended</option></select></label>
        {field('Campaign brief URL', campaign.brief_url, v => setCampaign({ ...campaign, brief_url: v }), { type: 'url', placeholder: 'https://…' })}
        <label className="platform-field platform-wide">Notes<textarea value={campaign.notes} onChange={e => setCampaign({ ...campaign, notes: e.target.value })} rows="2" /></label>
        <button className="btn btn-primary" disabled={busy}>Save campaign</button>
      </form></section>
      <section className="platform-list">{data.campaigns.map(item => <article className="card platform-record" key={item.id}><div><h3>{item.name}</h3><p>{item.creator} · {item.platform} · {item.payout_type}</p><small>{item.currency} {Number(item.rate).toFixed(2)} · Budget: {item.budget ?? '—'} · Max/clip: {item.max_per_clip ?? '—'}</small>{item.brief_url && <p><a href={item.brief_url} target="_blank" rel="noreferrer">Open campaign brief</a></p>}<p>{item.notes}</p></div><div className="platform-record-actions"><span className={'platform-status status-' + item.status}>{item.status}</span><button className="btn" onClick={async () => { await deleteCampaign(item.id); refresh() }}>Delete</button></div></article>)}{!data.campaigns.length && <div className="empty-state">No campaigns registered yet.</div>}</section>
    </>}
  </div>
}
export default Platform
