import { useState } from 'react'
import { useQuery, useMutation } from 'react-query'
import { 
  Shield, 
  Bell, 
  Globe, 
  Clock,
  Save,
  CheckCircle,
  Smartphone,
  AlertTriangle
} from 'lucide-react'
import { useGuildStore } from '../stores/guildStore'
import { useAuthStore } from '../stores/authStore'
import { guildsApi, authApi } from '../services/api'
import { QRCodeSVG } from 'qrcode.react'
import toast from 'react-hot-toast'

export default function Settings() {
  const { selectedGuild, updateGuildSettings } = useGuildStore()
  const { user } = useAuthStore()
  const guildId = selectedGuild?.id

  const [activeTab, setActiveTab] = useState<'general' | 'notifications' | 'security'>('general')
  
  // 2FA states
  const [show2FASetup, setShow2FASetup] = useState(false)
  const [twoFASecret, setTwoFASecret] = useState('')
  const [twoFACode, setTwoFACode] = useState('')
  const [twoFAEnabled, setTwoFAEnabled] = useState(user?.twoFactorEnabled || false)

  // General settings form
  const [settings, setSettings] = useState({
    language: selectedGuild?.settings?.language || 'ru',
    timezone: selectedGuild?.settings?.timezone || 'Europe/Moscow',
    autoEnabled: selectedGuild?.settings?.autoEnabled || false,
    autoTime: selectedGuild?.settings?.autoTime || '09:00',
    notifications: {
      tableUpdates: true,
      statusChanges: true,
      dailySummary: false,
    }
  })

  const updateSettings = useMutation(
    (data: any) => guildsApi.updateSettings(guildId!, data),
    {
      onSuccess: () => {
        updateGuildSettings(settings)
        toast.success('Настройки сохранены')
      },
      onError: () => {
        toast.error('Ошибка сохранения')
      }
    }
  )

  const setup2FA = useMutation(
    () => authApi.setup2FA(),
    {
      onSuccess: (response) => {
        setTwoFASecret(response.data.secret)
        setShow2FASetup(true)
      },
      onError: () => {
        toast.error('Ошибка настройки 2FA')
      }
    }
  )

  const verify2FA = useMutation(
    (code: string) => authApi.verify2FA(code),
    {
      onSuccess: () => {
        setTwoFAEnabled(true)
        setShow2FASetup(false)
        toast.success('2FA включена')
      },
      onError: () => {
        toast.error('Неверный код')
      }
    }
  )

  const disable2FA = useMutation(
    (code: string) => authApi.disable2FA(code),
    {
      onSuccess: () => {
        setTwoFAEnabled(false)
        toast.success('2FA отключена')
      },
      onError: () => {
        toast.error('Неверный код')
      }
    }
  )

  const handleSave = () => {
    updateSettings.mutate(settings)
  }

  const tabs = [
    { id: 'general', label: 'Общие', icon: Globe },
    { id: 'notifications', label: 'Уведомления', icon: Bell },
    { id: 'security', label: 'Безопасность', icon: Shield },
  ]

  if (!guildId) {
    return (
      <div className="flex flex-col items-center justify-center h-96">
        <p className="text-gray-500">Выберите сервер</p>
      </div>
    )
  }

  return (
    <div className="animate-fade-in">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900">Настройки</h1>
        <p className="text-gray-500 mt-1">
          Управление параметрами сервера и безопасностью
        </p>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 mb-6">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as any)}
            className={`
              flex items-center px-4 py-2 rounded-lg font-medium transition-colors
              ${activeTab === tab.id 
                ? 'bg-blue-600 text-white' 
                : 'bg-white text-gray-600 hover:bg-gray-50'
              }
            `}
          >
            <tab.icon className="w-4 h-4 mr-2" />
            {tab.label}
          </button>
        ))}
      </div>

      {/* General Settings */}
      {activeTab === 'general' && (
        <div className="bg-white rounded-xl p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-gray-900 mb-6">Общие настройки</h2>
          
          <div className="space-y-6">
            {/* Language */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                <Globe className="w-4 h-4 inline mr-2" />
                Язык интерфейса
              </label>
              <select
                value={settings.language}
                onChange={(e) => setSettings({ ...settings, language: e.target.value })}
                className="w-full max-w-md px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="ru">Русский</option>
                <option value="en">English</option>
              </select>
            </div>

            {/* Timezone */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                <Clock className="w-4 h-4 inline mr-2" />
                Часовой пояс
              </label>
              <select
                value={settings.timezone}
                onChange={(e) => setSettings({ ...settings, timezone: e.target.value })}
                className="w-full max-w-md px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="Europe/Moscow">Москва (UTC+3)</option>
                <option value="Europe/Kiev">Киев (UTC+2/+3)</option>
                <option value="Europe/London">Лондон (UTC+0/+1)</option>
                <option value="America/New_York">Нью-Йорк (UTC-5/-4)</option>
              </select>
            </div>

            {/* Auto Table */}
            <div className="border-t border-gray-200 pt-6">
              <label className="flex items-center">
                <input
                  type="checkbox"
                  checked={settings.autoEnabled}
                  onChange={(e) => setSettings({ ...settings, autoEnabled: e.target.checked })}
                  className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                />
                <span className="ml-2 text-sm font-medium text-gray-700">
                  Автоматическая таблица
                </span>
              </label>
              <p className="text-sm text-gray-500 mt-1 ml-6">
                Автоматически создавать новую таблицу каждый день
              </p>
              
              {settings.autoEnabled && (
                <div className="mt-3 ml-6">
                  <label className="block text-sm text-gray-600 mb-1">Время создания</label>
                  <input
                    type="time"
                    value={settings.autoTime}
                    onChange={(e) => setSettings({ ...settings, autoTime: e.target.value })}
                    className="px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>
              )}
            </div>

            {/* Save Button */}
            <div className="border-t border-gray-200 pt-6">
              <button
                onClick={handleSave}
                disabled={updateSettings.isLoading}
                className="flex items-center px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50"
              >
                <Save className="w-5 h-5 mr-2" />
                {updateSettings.isLoading ? 'Сохранение...' : 'Сохранить изменения'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Notifications */}
      {activeTab === 'notifications' && (
        <div className="bg-white rounded-xl p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-gray-900 mb-6">Уведомления</h2>
          
          <div className="space-y-4">
            <label className="flex items-center p-4 bg-gray-50 rounded-lg cursor-pointer hover:bg-gray-100 transition-colors">
              <input
                type="checkbox"
                checked={settings.notifications.tableUpdates}
                onChange={(e) => setSettings({
                  ...settings,
                  notifications: { ...settings.notifications, tableUpdates: e.target.checked }
                })}
                className="w-5 h-5 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
              />
              <div className="ml-4">
                <p className="font-medium text-gray-900">Обновления таблицы</p>
                <p className="text-sm text-gray-500">Уведомлять при изменении статуса пользователей</p>
              </div>
            </label>

            <label className="flex items-center p-4 bg-gray-50 rounded-lg cursor-pointer hover:bg-gray-100 transition-colors">
              <input
                type="checkbox"
                checked={settings.notifications.statusChanges}
                onChange={(e) => setSettings({
                  ...settings,
                  notifications: { ...settings.notifications, statusChanges: e.target.checked }
                })}
                className="w-5 h-5 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
              />
              <div className="ml-4">
                <p className="font-medium text-gray-900">Изменения статуса</p>
                <p className="text-sm text-gray-500">Уведомлять когда кто-то меняет свой статус</p>
              </div>
            </label>

            <label className="flex items-center p-4 bg-gray-50 rounded-lg cursor-pointer hover:bg-gray-100 transition-colors">
              <input
                type="checkbox"
                checked={settings.notifications.dailySummary}
                onChange={(e) => setSettings({
                  ...settings,
                  notifications: { ...settings.notifications, dailySummary: e.target.checked }
                })}
                className="w-5 h-5 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
              />
              <div className="ml-4">
                <p className="font-medium text-gray-900">Ежедневная сводка</p>
                <p className="text-sm text-gray-500">Отправлять сводку активности каждый день</p>
              </div>
            </label>
          </div>

          <div className="border-t border-gray-200 pt-6 mt-6">
            <button
              onClick={handleSave}
              className="flex items-center px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              <Save className="w-5 h-5 mr-2" />
              Сохранить
            </button>
          </div>
        </div>
      )}

      {/* Security */}
      {activeTab === 'security' && (
        <div className="space-y-6">
          {/* 2FA Section */}
          <div className="bg-white rounded-xl p-6 shadow-sm">
            <h2 className="text-lg font-semibold text-gray-900 mb-6">Двухфакторная аутентификация</h2>
            
            {!twoFAEnabled ? (
              <div>
                <div className="flex items-start mb-6">
                  <div className="w-12 h-12 bg-yellow-100 rounded-lg flex items-center justify-center mr-4">
                    <AlertTriangle className="w-6 h-6 text-yellow-600" />
                  </div>
                  <div>
                    <p className="font-medium text-gray-900">2FA не включена</p>
                    <p className="text-sm text-gray-500 mt-1">
                      Добавьте дополнительный уровень безопасности для вашего аккаунта
                    </p>
                  </div>
                </div>

                {!show2FASetup ? (
                  <button
                    onClick={() => setup2FA.mutate()}
                    disabled={setup2FA.isLoading}
                    className="flex items-center px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50"
                  >
                    <Smartphone className="w-5 h-5 mr-2" />
                    {setup2FA.isLoading ? 'Настройка...' : 'Настроить 2FA'}
                  </button>
                ) : (
                  <div className="bg-gray-50 rounded-lg p-6">
                    <p className="font-medium text-gray-900 mb-4">1. Отсканируйте QR-код</p>
                    <div className="flex justify-center mb-6">
                      <QRCodeSVG 
                        value={`otpauth://totp/ContractsBot:${user?.username}?secret=${twoFASecret}&issuer=ContractsBot`}
                        size={200}
                      />
                    </div>
                    <p className="text-sm text-gray-600 text-center mb-6">
                      Или введите ключ вручную: <code className="bg-gray-200 px-2 py-1 rounded">{twoFASecret}</code>
                    </p>
                    
                    <p className="font-medium text-gray-900 mb-4">2. Введите код из приложения</p>
                    <div className="flex gap-4">
                      <input
                        type="text"
                        value={twoFACode}
                        onChange={(e) => setTwoFACode(e.target.value)}
                        placeholder="000000"
                        maxLength={6}
                        className="px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-center text-2xl tracking-widest w-32"
                      />
                      <button
                        onClick={() => verify2FA.mutate(twoFACode)}
                        disabled={twoFACode.length !== 6 || verify2FA.isLoading}
                        className="px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50"
                      >
                        <CheckCircle className="w-5 h-5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div>
                <div className="flex items-start mb-6">
                  <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center mr-4">
                    <CheckCircle className="w-6 h-6 text-green-600" />
                  </div>
                  <div>
                    <p className="font-medium text-gray-900">2FA включена</p>
                    <p className="text-sm text-gray-500 mt-1">
                      Ваш аккаунт защищён двухфакторной аутентификацией
                    </p>
                  </div>
                </div>

                <div className="bg-red-50 rounded-lg p-4">
                  <p className="text-sm text-red-800 mb-3">
                    Чтобы отключить 2FA, введите код из приложения:
                  </p>
                  <div className="flex gap-4">
                    <input
                      type="text"
                      value={twoFACode}
                      onChange={(e) => setTwoFACode(e.target.value)}
                      placeholder="000000"
                      maxLength={6}
                      className="px-4 py-2 border border-red-200 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-transparent text-center text-2xl tracking-widest w-32"
                    />
                    <button
                      onClick={() => disable2FA.mutate(twoFACode)}
                      disabled={twoFACode.length !== 6 || disable2FA.isLoading}
                      className="px-6 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors disabled:opacity-50"
                    >
                      Отключить
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Sessions */}
          <div className="bg-white rounded-xl p-6 shadow-sm">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Активные сессии</h2>
            <div className="space-y-3">
              <div className="flex items-center justify-between p-4 bg-green-50 rounded-lg border border-green-200">
                <div className="flex items-center">
                  <div className="w-2 h-2 bg-green-500 rounded-full mr-3" />
                  <div>
                    <p className="font-medium text-gray-900">Текущая сессия</p>
                    <p className="text-sm text-gray-500">Chrome на Windows • Москва, Россия</p>
                  </div>
                </div>
                <span className="text-xs text-green-600 font-medium">Активна</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
