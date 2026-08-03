import { useState } from 'react'
import type { FormEvent } from 'react'
import { Navigate } from 'react-router-dom'
import { Loader2, Shield, Snowflake } from 'lucide-react'
import { useAuthStore } from '../stores/authStore'

const clientId = import.meta.env.VITE_DISCORD_CLIENT_ID
const redirectUri =
  import.meta.env.VITE_DISCORD_REDIRECT_URI || `${window.location.origin}/auth/callback`

export default function Login() {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated)
  const [guildId, setGuildId] = useState('')
  const [isRedirecting, setIsRedirecting] = useState(false)
  const [error, setError] = useState('')

  if (isAuthenticated) return <Navigate to="/" replace />

  const startOAuth = (event: FormEvent) => {
    event.preventDefault()
    setError('')

    if (!clientId) {
      setError('Не задан VITE_DISCORD_CLIENT_ID')
      return
    }

    const normalizedGuildId = guildId.trim()
    if (!/^\d{17,20}$/.test(normalizedGuildId)) {
      setError('Введите корректный ID Discord-сервера')
      return
    }

    const state = crypto.randomUUID()
    sessionStorage.setItem('moroz_oauth_state', state)
    sessionStorage.setItem('moroz_oauth_guild_id', normalizedGuildId)

    const params = new URLSearchParams({
      client_id: clientId,
      response_type: 'code',
      redirect_uri: redirectUri,
      scope: 'identify email guilds',
      state,
      prompt: 'consent',
    })

    setIsRedirecting(true)
    window.location.assign(`https://discord.com/oauth2/authorize?${params.toString()}`)
  }

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-8 shadow-2xl">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-2xl bg-cyan-500/10 text-cyan-300">
            <Snowflake className="h-10 w-10" />
          </div>
          <h1 className="text-3xl font-bold text-white">MorozBot</h1>
          <p className="mt-2 text-slate-400">Admin Panel v3.1</p>
        </div>

        {error && (
          <div className="mb-5 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-200">
            {error}
          </div>
        )}

        <form onSubmit={startOAuth} className="space-y-5">
          <div>
            <label className="mb-2 block text-sm font-medium text-slate-200">
              ID Discord-сервера
            </label>
            <input
              value={guildId}
              onChange={(event) => setGuildId(event.target.value)}
              placeholder="123456789012345678"
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-4 py-3 text-white outline-none transition focus:border-cyan-400"
              autoComplete="off"
              required
            />
            <p className="mt-2 text-xs text-slate-500">
              Включите режим разработчика Discord и скопируйте ID сервера.
            </p>
          </div>

          <button
            type="submit"
            disabled={isRedirecting}
            className="flex w-full items-center justify-center rounded-lg bg-indigo-500 px-5 py-3 font-semibold text-white transition hover:bg-indigo-400 disabled:opacity-60"
          >
            {isRedirecting ? (
              <Loader2 className="mr-2 h-5 w-5 animate-spin" />
            ) : (
              <Shield className="mr-2 h-5 w-5" />
            )}
            Войти через Discord
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-slate-500">
          Доступ разрешён только к серверам, где установлен MorozBot.
        </p>
      </div>
    </div>
  )
}
