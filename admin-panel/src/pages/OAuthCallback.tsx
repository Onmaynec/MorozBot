import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { Loader2, ShieldCheck } from 'lucide-react'
import { authApi } from '../services/api'
import { useAuthStore } from '../stores/authStore'

export default function OAuthCallback() {
  const navigate = useNavigate()
  const setAuth = useAuthStore((state) => state.setAuth)
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated)
  const [error, setError] = useState('')
  const [tempToken, setTempToken] = useState('')
  const [twoFactorCode, setTwoFactorCode] = useState('')
  const [isSubmitting2FA, setIsSubmitting2FA] = useState(false)
  const started = useRef(false)

  useEffect(() => {
    if (started.current) return
    started.current = true
    const params = new URLSearchParams(window.location.search)
    const code = params.get('code')
    const returnedState = params.get('state')
    const expectedState = sessionStorage.getItem('moroz_oauth_state')
    const guildId = sessionStorage.getItem('moroz_oauth_guild_id')

    if (!code || !guildId || !returnedState || returnedState !== expectedState) {
      setError('OAuth-сессия недействительна. Начните вход заново.')
      return
    }

    sessionStorage.removeItem('moroz_oauth_state')

    authApi
      .login(code, guildId)
      .then((response) => {
        if (response.data.requires2FA) {
          setTempToken(response.data.tempToken)
          return
        }

        setAuth(response.data.user, response.data.token, guildId)
        sessionStorage.removeItem('moroz_oauth_guild_id')
        navigate('/', { replace: true })
      })
      .catch((requestError) => {
        setError(requestError.response?.data?.error || 'Не удалось войти через Discord')
      })
  }, [navigate, setAuth])

  if (isAuthenticated) return <Navigate to="/" replace />

  const submit2FA = async (event: FormEvent) => {
    event.preventDefault()
    const guildId = sessionStorage.getItem('moroz_oauth_guild_id')
    if (!guildId) {
      setError('Не найден ID сервера. Начните вход заново.')
      return
    }

    setIsSubmitting2FA(true)
    setError('')
    try {
      const response = await authApi.verify2FA(twoFactorCode, tempToken)
      setAuth(response.data.user, response.data.token, guildId)
      sessionStorage.removeItem('moroz_oauth_guild_id')
      navigate('/', { replace: true })
    } catch (requestError: any) {
      setError(requestError.response?.data?.error || 'Неверный код 2FA')
    } finally {
      setIsSubmitting2FA(false)
    }
  }

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-8 text-center shadow-2xl">
        {error ? (
          <>
            <h1 className="text-xl font-semibold text-white">Ошибка авторизации</h1>
            <p className="mt-3 text-sm text-red-300">{error}</p>
            <button
              onClick={() => navigate('/login', { replace: true })}
              className="mt-6 rounded-lg bg-slate-700 px-5 py-3 text-white hover:bg-slate-600"
            >
              Вернуться ко входу
            </button>
          </>
        ) : tempToken ? (
          <>
            <ShieldCheck className="mx-auto h-12 w-12 text-cyan-300" />
            <h1 className="mt-4 text-xl font-semibold text-white">Двухфакторная проверка</h1>
            <p className="mt-2 text-sm text-slate-400">
              Введите код приложения-аутентификатора или резервный код.
            </p>
            <form onSubmit={submit2FA} className="mt-6 space-y-4">
              <input
                value={twoFactorCode}
                onChange={(event) => setTwoFactorCode(event.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-4 py-3 text-center text-lg tracking-widest text-white outline-none focus:border-cyan-400"
                autoFocus
                required
              />
              <button
                disabled={isSubmitting2FA}
                className="flex w-full items-center justify-center rounded-lg bg-cyan-500 px-5 py-3 font-semibold text-slate-950 disabled:opacity-60"
              >
                {isSubmitting2FA && <Loader2 className="mr-2 h-5 w-5 animate-spin" />}
                Подтвердить
              </button>
            </form>
          </>
        ) : (
          <>
            <Loader2 className="mx-auto h-12 w-12 animate-spin text-cyan-300" />
            <h1 className="mt-4 text-xl font-semibold text-white">Выполняется вход</h1>
            <p className="mt-2 text-sm text-slate-400">Проверяем Discord и доступ к серверу…</p>
          </>
        )}
      </div>
    </div>
  )
}
