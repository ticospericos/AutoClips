import { useEffect, useState } from 'react'
import { createCreator, updateCreator, createCampaign, updateCampaign, deleteCreator, deleteCampaign, fetchPlatformOverview, fetchPlatformBatches, createBatch } from '../api'

const blankCreator={name:'',handle:'',platform:'YouTube',source_url:'',permission_status:'pending',permission_evidence_url:'',notes:''}
const blankCampaign={name:'',creator:'',platform:'YouTube',payout_type:'CPM',rate:0,currency:'USD',budget:'',max_per_clip:'',status:'research',brief_url:'',notes:''}
const blankBatch={creator_id:'',campaign_id:'',source:'youtube',clips:7,urls:''}

export default function Platform(){
 const [tab,setTab]=useState('creators')
 const [data,setData]=useState({creators:[],campaigns:[],creators_total:0,creators_authorized:0,campaigns_total:0,campaigns_active:0})
 const [batches,setBatches]=useState([])
 const [creator,setCreator]=useState(blankCreator)
 const [campaign,setCampaign]=useState(blankCampaign)
 const [editingCreatorId,setEditingCreatorId]=useState(null)
 const [editingCampaignId,setEditingCampaignId]=useState(null)
 const [batch,setBatch]=useState(blankBatch)
 const [error,setError]=useState('')
 const [notice,setNotice]=useState('')
 const [busy,setBusy]=useState(false)

 const refresh=async()=>{
  try{
   const [overview,batchData]=await Promise.all([fetchPlatformOverview(),fetchPlatformBatches()])
   setData(overview)
   setBatches(batchData.batches||[])
   setError('')
  }catch(e){setError(e.message)}
 }
 useEffect(()=>{refresh()},[])

 const submit=async(e)=>{
  e.preventDefault();setBusy(true);setError('');setNotice('')
  try{
   if(tab==='creators'){
    if(editingCreatorId!==null){await updateCreator(editingCreatorId,creator);setNotice('Creator updated.')}else{await createCreator(creator);setNotice('Creator saved.')}
    setCreator(blankCreator);setEditingCreatorId(null)
   }else if(tab==='campaigns'){
    const payload={...campaign,rate:Number(campaign.rate),budget:campaign.budget===''?null:Number(campaign.budget),max_per_clip:campaign.max_per_clip===''?null:Number(campaign.max_per_clip)}
    if(editingCampaignId!==null){await updateCampaign(editingCampaignId,payload);setNotice('Campaign updated.')}else{await createCampaign(payload);setNotice('Campaign saved.')}
    setCampaign(blankCampaign);setEditingCampaignId(null)
   }else{
    const urls=batch.urls.split(/\r?\n/).map(x=>x.trim()).filter(Boolean)
    if(!batch.creator_id)throw new Error('Select an authorized creator first.')
    if(!urls.length)throw new Error('Paste at least one source URL.')
    const result=await createBatch({creator_id:Number(batch.creator_id),campaign_id:batch.campaign_id?Number(batch.campaign_id):null,source:batch.source,clips:Number(batch.clips),urls})
    setBatch({...batch,urls:''})
    setNotice(`Batch ${result.batch_id} queued: ${result.total} source video(s).`)
   }
   await refresh()
  }catch(e){setError(e.message)}finally{setBusy(false)}
 }

 const field=(label,value,onChange,props={})=><label className="platform-field">{label}<input value={value} onChange={e=>onChange(e.target.value)} {...props}/></label>
 const remove=async(type,id)=>{
  if(!window.confirm('Delete this record?'))return
  try{type==='creator'?await deleteCreator(id):await deleteCampaign(id);await refresh()}
  catch(e){setError(e.message)}
 }
 const authorizedCreators=(data.creators||[]).filter(c=>c.permission_status==='authorized'&&Boolean(c.permission_evidence_url))
 const selectedCreator=(data.creators||[]).find(c=>String(c.id)===String(batch.creator_id))
 const eligibleCampaigns=(data.campaigns||[]).filter(c=>c.status==='active'&&(!c.creator||!selectedCreator||c.creator.trim().toLowerCase()===selectedCreator.name.trim().toLowerCase()))

 return <div className="fade-in">
  <div className="page-header"><div><h2>AutoClips AI</h2><p>Creator Manager · Campaign Tracker · Batch Production</p></div></div>
  <div className="platform-stats">
   {[
    ['Creators',data.creators_total||0],
    ['Authorized',data.creators_authorized||0],
    ['Campaigns',data.campaigns_total||0],
    ['Active campaigns',data.campaigns_active||0],
   ].map(([k,v])=><div className="card" key={k}><small>{k}</small><strong>{v}</strong></div>)}
  </div>
  <div className="platform-tabs">
   <button className={tab==='creators'?'btn btn-primary':'btn'} onClick={()=>{setTab('creators');setEditingCampaignId(null);setError('');setNotice('')}}>Creators</button>
   <button className={tab==='campaigns'?'btn btn-primary':'btn'} onClick={()=>{setTab('campaigns');setEditingCreatorId(null);setError('');setNotice('')}}>Campaigns</button>
   <button className={tab==='batches'?'btn btn-primary':'btn'} onClick={()=>{setTab('batches');setEditingCreatorId(null);setEditingCampaignId(null);setError('');setNotice('')}}>Batch production</button>
  </div>
  {error&&<div className="platform-error" role="alert">{error}</div>}
  {notice&&<div className="platform-notice" role="status">{notice}</div>}

  {tab!=='batches'&&<section className="card platform-form-card">
   <h3>{tab==='creators'?(editingCreatorId!==null?'Edit creator':'Register creator'):(editingCampaignId!==null?'Edit campaign':'Register campaign')}</h3>
   <form onSubmit={submit} className="platform-form">
    {tab==='creators'?<>
     {field('Creator name',creator.name,v=>setCreator({...creator,name:v}),{required:true,placeholder:'Streamer / podcast'})}
     {field('Handle',creator.handle,v=>setCreator({...creator,handle:v}),{placeholder:'@handle'})}
     <label className="platform-field">Platform<select value={creator.platform} onChange={e=>setCreator({...creator,platform:e.target.value})}>{['YouTube','Twitch','TikTok','Instagram','Podcast'].map(x=><option key={x}>{x}</option>)}</select></label>
     {field('Source URL',creator.source_url,v=>setCreator({...creator,source_url:v}),{type:'url',placeholder:'https://…'})}
     <label className="platform-field">Clipping permission<select value={creator.permission_status} onChange={e=>setCreator({...creator,permission_status:e.target.value})}><option value="pending">Pending</option><option value="authorized">Authorized</option><option value="restricted">Restricted</option></select></label>
     {field('Permission evidence URL',creator.permission_evidence_url,v=>setCreator({...creator,permission_evidence_url:v}),{type:'url',placeholder:'Link to signed agreement or written permission'})}
     <label className="platform-field platform-wide">Notes<textarea value={creator.notes} onChange={e=>setCreator({...creator,notes:e.target.value})} rows="2"/></label>
    </>:<>
     {field('Campaign name',campaign.name,v=>setCampaign({...campaign,name:v}),{required:true})}
     {field('Creator',campaign.creator,v=>setCampaign({...campaign,creator:v}))}
     <label className="platform-field">Platform<select value={campaign.platform} onChange={e=>setCampaign({...campaign,platform:e.target.value})}>{['YouTube','Instagram','TikTok','X','Facebook'].map(x=><option key={x}>{x}</option>)}</select></label>
     <label className="platform-field">Payout model<select value={campaign.payout_type} onChange={e=>setCampaign({...campaign,payout_type:e.target.value})}>{['CPM','Pool','Fixed','Retainer'].map(x=><option key={x}>{x}</option>)}</select></label>
     {field('Rate / payout',campaign.rate,v=>setCampaign({...campaign,rate:v}),{type:'number',min:0,step:'0.01'})}
     {field('Budget',campaign.budget,v=>setCampaign({...campaign,budget:v}),{type:'number',min:0,step:'0.01'})}
     {field('Maximum per clip',campaign.max_per_clip,v=>setCampaign({...campaign,max_per_clip:v}),{type:'number',min:0,step:'0.01'})}
     <label className="platform-field">Status<select value={campaign.status} onChange={e=>setCampaign({...campaign,status:e.target.value})}>{['research','active','paused','ended'].map(x=><option key={x}>{x}</option>)}</select></label>
     {field('Campaign brief URL',campaign.brief_url,v=>setCampaign({...campaign,brief_url:v}),{type:'url'})}
     <label className="platform-field platform-wide">Notes<textarea value={campaign.notes} onChange={e=>setCampaign({...campaign,notes:e.target.value})} rows="2"/></label>
    </>}
    <button className="btn btn-primary" disabled={busy}>{busy?'Saving…':(editingCreatorId!==null||editingCampaignId!==null?'Save changes':'Save')}</button>
    {(editingCreatorId!==null||editingCampaignId!==null)&&<button type="button" className="btn" onClick={()=>{setCreator(blankCreator);setCampaign(blankCampaign);setEditingCreatorId(null);setEditingCampaignId(null)}}>Cancel edit</button>}
   </form>
  </section>}

  {tab==='batches'&&<section className="card platform-form-card">
   <h3>Queue multiple source videos</h3>
   <p className="form-hint">One URL per line. Jobs run through the existing renderer queue, one at a time. Only creators marked Authorized can enter production.</p>
   <form onSubmit={submit} className="platform-form">
    <label className="platform-field platform-wide">Authorized creator
     <select required value={batch.creator_id} onChange={e=>setBatch({...batch,creator_id:e.target.value,campaign_id:''})}>
      <option value="">Select creator…</option>
      {authorizedCreators.map(c=><option key={c.id} value={c.id}>{c.name} · {c.platform}</option>)}
     </select>
    </label>
    <label className="platform-field platform-wide">Campaign (optional)
     <select value={batch.campaign_id} onChange={e=>setBatch({...batch,campaign_id:e.target.value})}>
      <option value="">No campaign attached</option>
      {eligibleCampaigns.map(c=><option key={c.id} value={c.id}>{c.name} · {c.payout_type} · {c.status}</option>)}
     </select>
    </label>
    <label className="platform-field">Source platform
     <select value={batch.source} onChange={e=>setBatch({...batch,source:e.target.value})}>
      <option value="youtube">YouTube</option><option value="tiktok">TikTok</option><option value="instagram">Instagram</option>
     </select>
    </label>
    {field('Clips per source video',batch.clips,v=>setBatch({...batch,clips:v}),{type:'number',min:1,max:30,step:1,required:true})}
    <label className="platform-field platform-wide">Video URLs (up to 20)
     <textarea required rows="7" value={batch.urls} onChange={e=>setBatch({...batch,urls:e.target.value})} placeholder={'https://www.youtube.com/watch?v=…\nhttps://www.youtube.com/watch?v=…'}/>
    </label>
    <button className="btn btn-primary" disabled={busy||authorizedCreators.length===0}>{busy?'Queueing…':'Start batch'}</button>
    {authorizedCreators.length===0&&<p className="platform-error platform-wide">No authorized creators yet. Register a creator and record permission before producing clips.</p>}
   </form>
  </section>}

  {tab==='creators'&&<section className="platform-list">
   {(data.creators||[]).map(item=><article className="card platform-record" key={item.id}><div><h3>{item.name}</h3><p>{item.handle} · {item.platform}</p><small>{item.source_url}</small>{item.permission_evidence_url&&<p><a href={item.permission_evidence_url} target="_blank" rel="noreferrer">Permission evidence</a></p>}{item.notes&&<p>{item.notes}</p>}</div><div className="platform-record-actions"><span className="platform-status">{item.permission_status}</span><button className="btn" onClick={()=>{setCreator({name:item.name,handle:item.handle||'',platform:item.platform||'YouTube',source_url:item.source_url||'',permission_status:item.permission_status||'pending',permission_evidence_url:item.permission_evidence_url||'',notes:item.notes||''});setEditingCreatorId(item.id);setTab('creators');setError('');setNotice('')}}>Edit</button><button className="btn" onClick={()=>remove('creator',item.id)}>Delete</button></div></article>)}
   {!data.creators?.length&&<div className="empty-state">No creators registered yet.</div>}
  </section>}

  {tab==='campaigns'&&<section className="platform-list">
   {(data.campaigns||[]).map(item=><article className="card platform-record" key={item.id}><div><h3>{item.name}</h3><p>{item.creator} · {item.platform} · {item.payout_type}</p><small>{item.currency||'USD'} {Number(item.rate||0).toFixed(2)} · Budget: {item.budget??'—'} · Max/clip: {item.max_per_clip??'—'}</small>{item.brief_url&&<p><a href={item.brief_url} target="_blank" rel="noreferrer">Campaign brief</a></p>}{item.notes&&<p>{item.notes}</p>}</div><div className="platform-record-actions"><span className="platform-status">{item.status}</span><button className="btn" onClick={()=>{setCampaign({name:item.name,creator:item.creator||'',platform:item.platform||'YouTube',payout_type:item.payout_type||'CPM',rate:item.rate||0,currency:item.currency||'USD',budget:item.budget??'',max_per_clip:item.max_per_clip??'',status:item.status||'research',brief_url:item.brief_url||'',notes:item.notes||''});setEditingCampaignId(item.id);setTab('campaigns');setError('');setNotice('')}}>Edit</button><button className="btn" onClick={()=>remove('campaign',item.id)}>Delete</button></div></article>)}
   {!data.campaigns?.length&&<div className="empty-state">No campaigns registered yet.</div>}
  </section>}

  {tab==='batches'&&<section className="platform-list">
   {batches.map(item=><article className="card platform-record" key={item.batch_id}>
    <div><h3>Batch {item.batch_id}</h3><p>{item.creator_name} · {item.campaign_name||'No campaign attached'} · {item.total} source video(s)</p><small>{item.completed} completed · {item.running} running · {item.queued} queued · {item.failed} failed</small>
     <div className="platform-batch-jobs">{item.jobs.map(job=><div key={job.id}><span>{job.url}</span><strong>{job.status}</strong>{job.clips_created>0&&<small>{job.clips_created} clips</small>}</div>)}</div>
    </div>
   </article>)}
   {!batches.length&&<div className="empty-state">No production batches yet.</div>}
  </section>}
 </div>
}
