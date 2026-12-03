import axios from 'axios'

// VITE_API_URL points at the API when it's hosted apart from this site. Left empty, it's the same site.
export const API_URL = import.meta.env.VITE_API_URL || '/api'

const api = axios.create({ baseURL: API_URL, timeout: 20000 })

export const errorText = (err) =>
  err?.response?.data?.error || (err?.code === 'ECONNABORTED' ? 'The request took too long. Please try again.' : 'We could not send this right now. Please try again, or email us.')

export const submit = {
  enquiry: (data) => api.post('/enquiries', data).then((r) => r.data),
  application: (data) => api.post('/applications', data).then((r) => r.data),
  consultation: (data) => api.post('/consultations', data).then((r) => r.data),
}

export const admin = {
  submissions: (key, type) => api.get(`/admin/${type}`, { headers: { Authorization: `Bearer ${key}` } }).then((r) => r.data),
  setStatus: (key, type, id, status) => api.patch(`/admin/${type}/${id}`, { status }, { headers: { Authorization: `Bearer ${key}` } }).then((r) => r.data),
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
export const portalError = (err) => err?.response?.data?.error || (err?.code === 'ECONNABORTED' ? 'The request took too long. Please try again.' : 'Something went wrong. Please check your connection and try again.')

export default api
