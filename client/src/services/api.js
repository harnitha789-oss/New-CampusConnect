import axios from 'axios'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  headers: {
    'Content-Type': 'application/json',
  },
})

// Request interceptor: attach the JWT from localStorage to every request
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('cc_token')
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => Promise.reject(error)
)

// Response interceptor: on 401, clear the stored token.
// Redirect to /login unless the user is already on a public page or the
// request was the silent session check (/auth/me).
const PUBLIC_PATHS = ['/', '/login', '/register', '/explore', '/departments', '/help']

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status
    const requestUrl = error.config?.url || ''
    if (status === 401 && !requestUrl.includes('/auth/login') && !requestUrl.includes('/auth/register')) {
      localStorage.removeItem('cc_token')
      const path = window.location.pathname
      const isPublicPage =
        PUBLIC_PATHS.includes(path) ||
        path.startsWith('/programs/') ||
        path.startsWith('/departments/')
      if (!isPublicPage && path !== '/login') {
        window.location.href = '/login'
      }
    }
    return Promise.reject(error)
  }
)

export default api
