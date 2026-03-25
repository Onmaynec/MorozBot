import { useState } from 'react'
import { useQuery, useMutation } from 'react-query'
import { 
  Table, 
  RefreshCw, 
  Trash2, 
  Plus,
  History,
  Calendar,
  CheckCircle,
  XCircle,
  AlertCircle
} from 'lucide-react'
import { useGuildStore } from '../stores/guildStore'
import { tablesApi } from '../services/api'
import { format } from 'date-fns'
import { ru } from 'date-fns/locale'
import toast from 'react-hot-toast'

const statusColors: Record<string, string> = {
  online: 'bg-green-100 text-green-800 border-green-200',
  afk: 'bg-yellow-100 text-yellow-800 border-yellow-200',
  offline: 'bg-red-100 text-red-800 border-red-200',
}

export default function Tables() {
  const { selectedGuild } = useGuildStore()
  const guildId = selectedGuild?.id
  
  const [activeTab, setActiveTab] = useState<'current' | 'history'>('current')
  const [selectedDate, setSelectedDate] = useState('')

  const { data: currentTable, refetch: refetchCurrent } = useQuery(
    ['table', guildId],
    () => tablesApi.getCurrent(guildId!).then(r => r.data),
    { enabled: !!guildId, refetchInterval: 30000 }
  )

  const { data: history } = useQuery(
    ['table-history', guildId],
    () => tablesApi.getHistory(guildId!).then(r => r.data),
    { enabled: !!guildId && activeTab === 'history' }
  )

  const createTable = useMutation(
    () => tablesApi.create(guildId!),
    {
      onSuccess: () => {
        toast.success('Таблица создана')
        refetchCurrent()
      },
      onError: () => {
        toast.error('Ошибка создания таблицы')
      }
    }
  )

  const clearTable = useMutation(
    () => tablesApi.clear(guildId!),
    {
      onSuccess: () => {
        toast.success('Таблица очищена')
        refetchCurrent()
      },
      onError: () => {
        toast.error('Ошибка очистки таблицы')
      }
    }
  )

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
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Таблицы</h1>
          <p className="text-gray-500 mt-1">
            Управление таблицами контрактов
          </p>
        </div>
        <div className="flex gap-2 mt-4 sm:mt-0">
          <button
            onClick={() => createTable.mutate()}
            disabled={createTable.isLoading}
            className="flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50"
          >
            <Plus className="w-4 h-4 mr-2" />
            Новая таблица
          </button>
          <button
            onClick={() => clearTable.mutate()}
            disabled={clearTable.isLoading}
            className="flex items-center px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors disabled:opacity-50"
          >
            <Trash2 className="w-4 h-4 mr-2" />
            Очистить
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 mb-6">
        <button
          onClick={() => setActiveTab('current')}
          className={`
            flex items-center px-4 py-2 rounded-lg font-medium transition-colors
            ${activeTab === 'current' 
              ? 'bg-blue-600 text-white' 
              : 'bg-white text-gray-600 hover:bg-gray-50'
            }
          `}
        >
          <Table className="w-4 h-4 mr-2" />
          Текущая таблица
        </button>
        <button
          onClick={() => setActiveTab('history')}
          className={`
            flex items-center px-4 py-2 rounded-lg font-medium transition-colors
            ${activeTab === 'history' 
              ? 'bg-blue-600 text-white' 
              : 'bg-white text-gray-600 hover:bg-gray-50'
            }
          `}
        >
          <History className="w-4 h-4 mr-2" />
          История
        </button>
      </div>

      {/* Current Table */}
      {activeTab === 'current' && (
        <div className="bg-white rounded-xl shadow-sm overflow-hidden">
          <div className="p-4 border-b border-gray-200 flex items-center justify-between">
            <div className="flex items-center">
              <Calendar className="w-5 h-5 text-gray-400 mr-2" />
              <span className="font-medium text-gray-900">
                {format(new Date(), 'dd MMMM yyyy', { locale: ru })}
              </span>
            </div>
            <button
              onClick={() => refetchCurrent()}
              className="p-2 text-gray-400 hover:text-gray-600"
            >
              <RefreshCw className="w-5 h-5" />
            </button>
          </div>

          {/* Online Section */}
          <div className="p-4 border-b border-gray-100">
            <h3 className="flex items-center font-semibold text-green-700 mb-3">
              <CheckCircle className="w-5 h-5 mr-2" />
              🟢 Онлайн ({currentTable?.online?.length || 0})
            </h3>
            <div className="space-y-2">
              {currentTable?.online?.map((user: any, index: number) => (
                <div 
                  key={index}
                  className="flex items-center justify-between p-3 bg-green-50 rounded-lg border border-green-200"
                >
                  <span className="font-medium text-gray-900">{user.name}</span>
                  <span className="text-sm text-green-700 font-mono">{user.time}</span>
                </div>
              )) || (
                <p className="text-gray-400 text-center py-4">Нет пользователей онлайн</p>
              )}
            </div>
          </div>

          {/* AFK Section */}
          <div className="p-4 border-b border-gray-100">
            <h3 className="flex items-center font-semibold text-yellow-700 mb-3">
              <AlertCircle className="w-5 h-5 mr-2" />
              🟡 Форс-мажор ({currentTable?.afk?.length || 0})
            </h3>
            <div className="space-y-2">
              {currentTable?.afk?.map((user: any, index: number) => (
                <div 
                  key={index}
                  className="flex items-center justify-between p-3 bg-yellow-50 rounded-lg border border-yellow-200"
                >
                  <div>
                    <span className="font-medium text-gray-900">{user.name}</span>
                    {user.reason && (
                      <span className="text-sm text-yellow-600 ml-2">({user.reason})</span>
                    )}
                  </div>
                  <span className="text-sm text-yellow-700 font-mono">{user.time}</span>
                </div>
              )) || (
                <p className="text-gray-400 text-center py-4">Нет пользователей в форс-мажоре</p>
              )}
            </div>
          </div>

          {/* Offline Section */}
          <div className="p-4">
            <h3 className="flex items-center font-semibold text-red-700 mb-3">
              <XCircle className="w-5 h-5 mr-2" />
              🔴 Оффлайн ({currentTable?.offline?.length || 0})
            </h3>
            <div className="space-y-2">
              {currentTable?.offline?.map((user: any, index: number) => (
                <div 
                  key={index}
                  className="flex items-center justify-between p-3 bg-red-50 rounded-lg border border-red-200"
                >
                  <span className="font-medium text-gray-900">{user.name}</span>
                  <span className="text-sm text-red-700 font-mono">{user.time}</span>
                </div>
              )) || (
                <p className="text-gray-400 text-center py-4">Нет пользователей оффлайн</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* History */}
      {activeTab === 'history' && (
        <div className="bg-white rounded-xl shadow-sm overflow-hidden">
          <div className="p-4 border-b border-gray-200">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Выберите дату
            </label>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>

          <div className="divide-y divide-gray-100">
            {history?.map((item: any) => (
              <div key={item.id} className="p-4 hover:bg-gray-50">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium text-gray-900">
                      {format(new Date(item.date), 'dd MMMM yyyy', { locale: ru })}
                    </p>
                    <p className="text-sm text-gray-500">
                      {item.totalUsers} пользователей • {item.onlineCount} онлайн
                    </p>
                  </div>
                  <button className="text-blue-600 hover:text-blue-700">
                    Просмотр
                  </button>
                </div>
              </div>
            )) || (
              <p className="text-gray-400 text-center py-8">История пуста</p>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
