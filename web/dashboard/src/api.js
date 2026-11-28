const API_BASE='/api'
async function request(path,options={}){const res=await fetch(`${API_BASE}${path}`,{...options,headers:{...(options.body?{'Content-Type':'application/json'}:{}),...options.headers}});if(!res.ok){const e=await res.json().catch(()=>({}));throw new Error(e.detail||'Request failed')}return res.status===204?null:res.json()}
export const fetchJobs=()=>request('/jobs')
export const fetchJob=id=>request(`/jobs/${id}`)
export const createJob=payload=>request('/jobs',{method:'POST',body:JSON.stringify(payload)})
export const deleteJob=id=>request(`/jobs/${id}`,{method:'DELETE'})
export async function uploadVideo(file){const body=new FormData();body.append('file',file);const res=await fetch(`${API_BASE}/upload`,{method:'POST',body});if(!res.ok){const e=await res.json().catch(()=>({}));throw new Error(e.detail||'Upload failed')}return res.json()}
export const fetchSettings=()=>request('/settings')
export const updateSettings=payload=>request('/settings',{method:'PUT',body:JSON.stringify(payload)})
export const fetchHealth=()=>request('/health')
export async function changeYoutubeCookies(file){const options=file?{method:'PUT',headers:{'Content-Type':'application/octet-stream'},body:file}:{method:'DELETE'};const res=await fetch(`${API_BASE}/settings/youtube-cookies`,{...options,redirect:'error'});if(!res.ok){const e=new Error('YouTube cookies request failed');e.status=res.status;throw e}return res.json()}
export function createSSEConnection(id,onMessage){const source=new EventSource(`${API_BASE}/jobs/${id}/status`);source.onmessage=e=>{try{onMessage(JSON.parse(e.data))}catch(err){console.error('SSE parse error:',err)}};source.onerror=()=>source.close();return source}

// Preserve HTTP methods for creator, campaign and batch operations.
const platform=(path,options={})=>request(`/platform${path}`,options)
export const fetchPlatformOverview=()=>platform('/overview')
export const createCreator=data=>platform('/creators',{method:'POST',body:JSON.stringify(data)})
export const deleteCreator=id=>platform(`/creators/${id}`,{method:'DELETE'})
export const createCampaign=data=>platform('/campaigns',{method:'POST',body:JSON.stringify(data)})
export const deleteCampaign=id=>platform(`/campaigns/${id}`,{method:'DELETE'})
export const fetchPlatformBatches=()=>platform('/batches')
export const createBatch=data=>platform('/batches',{method:'POST',body:JSON.stringify(data)})
