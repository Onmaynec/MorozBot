import axios from 'axios'
import { useAuthStore } from '../stores/authStore'
import toast from 'react-hot-toast'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001/api'

const api = axios.create({
  baseURL: API_URL,
  headers: { 'Content-Type': 'application/json' },
})

api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().token
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && useAuthStore.getState().token) {
      useAuthStore.getState().logout()
      window.location.href = '/login'
    }

    toast.error(error.response?.data?.error || 'Произошла ошибка')
    return Promise.reject(error)
  }
)

export const authApi = {
  login: (code: string, guildId: string) => api.post('/auth/login', { code, guildId }),
  verify2FA: (code: string, tempToken?: string) =>
    tempToken
      ? api.post('/auth/2fa/verify', { code }, {
          headers: { Authorization: `Bearer ${tempToken}` },
        })
      : api.post('/auth/2fa/enable', { code }),
  setup2FA: () => api.post('/auth/2fa/setup'),
  enable2FA: (code: string) => api.post('/auth/2fa/enable', { code }),
  disable2FA: (code: string) => api.post('/auth/2fa/disable', { code }),
  logout: () => api.post('/auth/logout'),
  me: () => api.get('/auth/me'),
}

export const guildsApi = {
  list: () => api.get('/guilds'),
  get: (id: string) => api.get(`/guilds/${id}`),
  updateSettings: (id: string, settings: Record<string, unknown>) =>
    api.patch(`/guilds/${id}/settings`, settings),
  getStats: (id: string) => api.get(`/guilds/${id}/stats`),
  getActivity: (id: string, params?: { from?: string; to?: string }) =>
    api.get(`/guilds/${id}/activity`, { params }),
}

export const usersApi = {
  list: (guildId: string, params?: { date?: string; status?: string }) =>
    api.get(`/guilds/${guildId}/users`, { params }),
  get: (guildId: string, userId: string) =>
    api.get(`/guilds/${guildId}/users/${userId}`),
  getStats: (guildId: string, userId: string) =>
    api.get(`/guilds/${guildId}/users/${userId}/stats`),
  getHistory: (guildId: string, userId: string) =>
    api.get(`/guilds/${guildId}/users/${userId}/history`),
  updateRole: (guildId: string, userId: string, role: string) =>
    api.patch(`/guilds/${guildId}/users/${userId}/role`, { role }),
}

export const tablesApi = {
  getCurrent: (guildId: string) => api.get(`/guilds/${guildId}/table`),
  create: (guildId: string) => api.post(`/guilds/${guildId}/table`),
  clear: (guildId: string) => api.delete(`/guilds/${guildId}/table`),
  getHistory: (guildId: string, params?: { date?: string }) =>
    api.get(`/guilds/${guildId}/table/history`, { params }),
}

export const auditApi = {
  list: (guildId: string, params?: { page?: number; limit?: number; action?: string }) =>
    api.get(`/guilds/${guildId}/audit`, { params }),
  export: (guildId: string, format: 'json' | 'csv') =>
    api.get(`/guilds/${guildId}/audit/export`, {
      params: { format },
      responseType: 'blob',
    }),
}

export const exportsApi = {
  create: (
    guildId: string,
    data: { type: 'excel' | 'pdf' | 'csv'; filters?: Record<string, unknown> }
  ) => api.post(`/guilds/${guildId}/exports`, data),
  list: (guildId: string) => api.get(`/guilds/${guildId}/exports`),
  download: (guildId: string, exportId: string) =>
    api.get(`/guilds/${guildId}/exports/${exportId}/download`, {
      responseType: 'blob',
    }),
}

export default api
