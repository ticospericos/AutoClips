const API_BASE = '/api'

export async function fetchJobs() {
  const res = await fetch(`${API_BASE}/jobs`)
  if (!res.ok) throw new Error('Failed to fetch jobs')
  return res.json()
}

export async function fetchJob(jobId) {
  const res = await fetch(`${API_BASE}/jobs/${jobId}`)
  if (!res.ok) throw new Error('Job not found')
  return res.json()
}

export async function createJob(payload) {
  const res = await fetch(`${API_BASE}/jobs`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.detail || 'Failed to create job')
  }
  return res.json()
}

export async function deleteJob(jobId) {
  const res = await fetch(`${API_BASE}/jobs/${jobId}`, { method: 'DELETE' })
  if (!res.ok) throw new Error('Failed to delete job')
  return res.json()
}

export async function uploadVideo(file, onProgress) {
  const formData = new FormData()
  formData.append('file', file)

  const res = await fetch(`${API_BASE}/upload`, {
    method: 'POST',
    body: formData,
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.detail || 'Upload failed')
  }
  return res.json()
}

export async function fetchSettings() {
  const res = await fetch(`${API_BASE}/settings`)
  if (!res.ok) throw new Error('Failed to fetch settings')
  return res.json()
}

export async function updateSettings(payload) {
  const res = await fetch(`${API_BASE}/settings`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!res.ok) throw new Error('Failed to update settings')
  return res.json()
}

export async function fetchHealth() {
  const res = await fetch(`${API_BASE}/health`)
  if (!res.ok) throw new Error('Health check failed')
  return res.json()
}

export async function changeYoutubeCookies(file) {
  const options = file ? {
    method: 'PUT', headers: { 'Content-Type': 'application/octet-stream' }, body: file,
  } : { method: 'DELETE' }
  const res = await fetch(`${API_BASE}/settings/youtube-cookies`, { ...options, redirect: 'error' })
  if (!res.ok) {
    const error = new Error('YouTube cookies request failed')
    error.status = res.status
    throw error
  }
  return res.json()
}

export function createSSEConnection(jobId, onMessage) {
  const eventSource = new EventSource(`${API_BASE}/jobs/${jobId}/status`)

  eventSource.onmessage = (event) => {
    try {
      const data = JSON.parse(event.data)
      onMessage(data)
    } catch (e) {
      console.error('SSE parse error:', e)
    }
  }

  eventSource.onerror = () => {
    eventSource.close()
  }

  return eventSource
}

// AutoClips AI creator, campaign and batch operations.
async function platformRequest(path, options = {}) {
  const res = await fetch(`${API_BASE}/platform${path}`, {
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers,
    },
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.detail || 'Platform request failed')
  }
  return res.json()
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
