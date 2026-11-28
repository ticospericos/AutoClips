const BACKEND_URL_KEY = 'autoclips_backend_url'

export function getBackendUrl() {
  if (typeof window === 'undefined') return ''
  return window.localStorage.getItem(BACKEND_URL_KEY) || ''
}

export function setBackendUrl(value) {
  const raw = String(value || '').trim().replace(/\/+$/, '')
  if (!raw) {
    if (typeof window !== 'undefined') window.localStorage.removeItem(BACKEND_URL_KEY)
    return ''
  }
  let parsed
  try {
    parsed = new URL(raw)
  } catch {
    throw new Error('Enter a valid backend URL, including https://')
  }
  const localHttp = parsed.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(parsed.hostname)
  if (parsed.protocol !== 'https:' && !localHttp) {
    throw new Error('Use an HTTPS backend URL (HTTP is allowed only for localhost).')
  }
  if (parsed.pathname !== '/' || parsed.search || parsed.hash) {
    throw new Error('Enter only the backend origin, without a path or query string.')
  }
  const normalized = parsed.origin
  if (typeof window !== 'undefined') window.localStorage.setItem(BACKEND_URL_KEY, normalized)
  return normalized
}

function apiBase() {
  const backend = getBackendUrl()
  return backend ? `${backend}/api` : '/api'
}

function apiUrl(path) {
  return `${apiBase()}${path}`
}

async function request(path, options = {}) {
  const res = await fetch(apiUrl(path), {
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      'ngrok-skip-browser-warning': 'true',
      ...options.headers,
    },
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.detail || 'Request failed')
  }
  return res.status === 204 ? null : res.json()
}

export const fetchJobs = () => request('/jobs')
export const fetchJob = (jobId) => request(`/jobs/${jobId}`)
export const createJob = (payload) => request('/jobs', { method: 'POST', body: JSON.stringify(payload) })
export const deleteJob = (jobId) => request(`/jobs/${jobId}`, { method: 'DELETE' })

export async function uploadVideo(file, onProgress) {
  const formData = new FormData()
  formData.append('file', file)
  const res = await fetch(apiUrl('/upload'), { method: 'POST', body: formData, headers: { 'ngrok-skip-browser-warning': 'true' } })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.detail || 'Upload failed')
  }
  return res.json()
}

export const fetchSettings = () => request('/settings')
export const updateSettings = (payload) => request('/settings', { method: 'PUT', body: JSON.stringify(payload) })
export const fetchHealth = () => request('/health')
export const fetchReady = () => request('/ready')

export async function changeYoutubeCookies(file) {
  const options = file
    ? { method: 'PUT', headers: { 'Content-Type': 'application/octet-stream' }, body: file }
    : { method: 'DELETE' }
  const res = await fetch(apiUrl('/settings/youtube-cookies'), { ...options, headers: { 'ngrok-skip-browser-warning': 'true', ...options.headers }, redirect: 'error' })
  if (!res.ok) {
    const error = new Error('YouTube cookies request failed')
    error.status = res.status
    throw error
  }
  return res.json()
}

export function createSSEConnection(jobId, onMessage) {
  const eventSource = new EventSource(apiUrl(`/jobs/${jobId}/status`))
  eventSource.onmessage = (event) => {
    try {
      onMessage(JSON.parse(event.data))
    } catch (error) {
      console.error('SSE parse error:', error)
    }
  }
  eventSource.onerror = () => eventSource.close()
  return eventSource
}

async function platformRequest(path, options = {}) {
  return request(`/platform${path}`, options)
}

export const fetchPlatformOverview = () => platformRequest('/overview')
export const createCreator = (data) => platformRequest('/creators', { method: 'POST', body: JSON.stringify(data) })
export const updateCreator = (id, data) => platformRequest(`/creators/${id}`, { method: 'PUT', body: JSON.stringify(data) })
export const deleteCreator = (id) => platformRequest(`/creators/${id}`, { method: 'DELETE' })
export const createCampaign = (data) => platformRequest('/campaigns', { method: 'POST', body: JSON.stringify(data) })
export const updateCampaign = (id, data) => platformRequest(`/campaigns/${id}`, { method: 'PUT', body: JSON.stringify(data) })
export const deleteCampaign = (id) => platformRequest(`/campaigns/${id}`, { method: 'DELETE' })
export const fetchPlatformBatches = () => platformRequest('/batches')
export const createBatch = (data) => platformRequest('/batches', { method: 'POST', body: JSON.stringify(data) })
