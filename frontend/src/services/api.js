import axios from 'axios'

// VITE_API_URL points at the API when it's hosted apart from this site. Left empty, it's the same site.
export const API_URL = import.meta.env.VITE_API_URL || '/api'

const api = axios.create({ baseURL: API_URL, timeout: 25000 })

export const errorText = (err) =>
  err?.response?.data?.error || (err?.code === 'ECONNABORTED' ? 'The request took too long. Please try again.' : 'We could not send this right now. Please try again, or email us.')

export const submit = {
  enquiry: (data) => api.post('/enquiries', data).then((r) => r.data),
  application: (data) => api.post('/applications', data).then((r) => r.data),
  uploadDocument: (docType, file, onProgress) => {
    const fd = new FormData()
    fd.append('docType', docType)
    fd.append('file', file)
    return api.post('/applications/upload', fd, {
      timeout: 60000,
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: (e) => {
        if (onProgress && e.total) onProgress(Math.round((e.loaded * 100) / e.total))
      },
    }).then((r) => r.data)
  },
  consultation: (data) => api.post('/consultations', data).then((r) => r.data),
}

export const admin = {
  submissions: (key, type) => api.get(`/admin/${type}`, { headers: { Authorization: `Bearer ${key}` } }).then((r) => r.data),
  applicationDetail: (key, id) => api.get(`/admin/applications/${id}`, { headers: { Authorization: `Bearer ${key}` } }).then((r) => r.data),
  setStatus: (key, type, id, status) => api.patch(`/admin/${type}/${id}`, { status }, { headers: { Authorization: `Bearer ${key}` } }).then((r) => r.data),
  documentUrl: (key, appId, docId, download = false) =>
    api.get(`/admin/applications/${appId}/documents/${docId}`, {
      params: download ? { download: 1 } : undefined,
      headers: { Authorization: `Bearer ${key}` },
    }).then((r) => r.data),
}

// The Edubridge portals: the sign-in token rides on every request.
export const TOKEN_KEY = 'bhgaToken'
export const portalApi = axios.create({ baseURL: API_URL, timeout: 20000 })
portalApi.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY)
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})
portalApi.interceptors.response.use((r) => r, (err) => {
  // A sign-in that expired or was switched off: back to the sign-in page.
  if (err?.response?.status === 401 && localStorage.getItem(TOKEN_KEY) && !err.config?.url?.startsWith('/auth/')) {
    localStorage.removeItem(TOKEN_KEY)
    window.dispatchEvent(new Event('bhga:signed-out'))
  }
  return Promise.reject(err)
})
// The admissions inbox for an admin signed in to the portal (same data as `admin` above, without the shared key).
export const admissions = {
  list: (type) => portalApi.get(`/admissions/${type}`).then((r) => r.data),
  setStatus: (type, id, status) => portalApi.patch(`/admissions/${type}/${id}`, { status }).then((r) => r.data),
  documentUrl: (appId, docId, download = false) => portalApi.get(`/admissions/applications/${appId}/documents/${docId}`, { params: download ? { download: 1 } : undefined }).then((r) => r.data),
  counts: () => portalApi.get('/admissions/counts').then((r) => r.data),
  enrol: (appId, body) => portalApi.post(`/admissions/applications/${appId}/enrol`, body).then((r) => r.data),
}
export const portalError = (err) => err?.response?.data?.error || (err?.code === 'ECONNABORTED' ? 'The request took too long. Please try again.' : 'Something went wrong. Please check your connection and try again.')

export default api
