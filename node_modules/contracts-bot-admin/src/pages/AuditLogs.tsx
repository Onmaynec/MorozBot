import { useState } from 'react'
import { useQuery } from 'react-query'
import { 
  Search, 
  Filter, 
  Download,
  User,
  Settings,
  Table,
  Shield,
  Edit3,
  Trash2,
  Plus,
  Eye,
  LogIn
} from 'lucide-react'
import { useGuildStore } from '../stores/guildStore'
import { auditApi } from '../services/api'
import { format } from 'date-fns'
import { ru } from 'date-fns/locale'

const actionIcons: Record<string, React.ElementType> = {
  CREATE: Plus,
  UPDATE: Edit3,
  DELETE: Trash2,
  VIEW: Eye,
  LOGIN: LogIn,
}

const actionColors: Record<string, string> = {
  CREATE: 'bg-green-100 text-green-800',
  UPDATE: 'bg-blue-100 text-blue-800',
  DELETE: 'bg-red-100 text-red-800',
  VIEW: 'bg-gray-100 text-gray-800',
  LOGIN: 'bg-purple-100 text-purple-800',
}

const entityIcons: Record<string, React.ElementType> = {
  USER: User,
  TABLE: Table,
  SETTINGS: Settings,
  ROLE: Shield,
}

export default function AuditLogs() {
  const { selectedGuild } = useGuildStore()
  const guildId = selectedGuild?.id
  
  const [search, setSearch] = useState('')
  const [actionFilter, setActionFilter] = useState<string>('all')
  const [entityFilter, setEntityFilter] = useState<string>('all')
  const [page, setPage] = useState(1)
  const limit = 20

  const { data: logs, isLoading } = useQuery(
    ['audit', guildId, page, actionFilter, entityFilter],
    () => auditApi.list(guildId!, { 
      page, 
      limit,
      action: actionFilter !== 'all' ? actionFilter : undefined 
    }).then(r => r.data),
    { enabled: !!guildId }
  )

  const filteredLogs = logs?.items?.filter((log: any) => {
    const matchesSearch = 
      log.user?.username?.toLowerCase().includes(search.toLowerCase()) ||
      log.entityType?.toLowerCase().includes(search.toLowerCase())
    const matchesEntity = entityFilter === 'all' || log.entityType === entityFilter
    return matchesSearch && matchesEntity
  })

  const exportLogs = async () => {
    const response = await auditApi.export(guildId!, 'json')
    const blob = new Blob([response.data], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `audit-logs-${format(new Date(), 'dd-MM-yyyy')}.json`
    a.click()
  }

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
          <h1 className="text-2xl font-bold text-gray-900">Аудит</h1>
          <p className="text-gray-500 mt-1">
            История всех действий в системе
          </p>
        </div>
        <button
          onClick={exportLogs}
          className="mt-4 sm:mt-0 flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
        >
          <Download className="w-4 h-4 mr-2" />
          Экспорт JSON
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        <div className="bg-white rounded-xl p-4 shadow-sm">
          <p className="text-sm text-gray-500">Всего записей</p>
          <p className="text-2xl font-bold text-gray-900">{logs?.total || 0}</p>
        </div>
        <div className="bg-white rounded-xl p-4 shadow-sm">
          <p className="text-sm text-gray-500">Создано</p>
          <p className="text-2xl font-bold text-green-600">
            {logs?.items?.filter((l: any) => l.action === 'CREATE').length || 0}
          </p>
        </div>
        <div className="bg-white rounded-xl p-4 shadow-sm">
          <p className="text-sm text-gray-500">Изменено</p>
          <p className="text-2xl font-bold text-blue-600">
            {logs?.items?.filter((l: any) => l.action === 'UPDATE').length || 0}
          </p>
        </div>
        <div className="bg-white rounded-xl p-4 shadow-sm">
          <p className="text-sm text-gray-500">Удалено</p>
          <p className="text-2xl font-bold text-red-600">
            {logs?.items?.filter((l: any) => l.action === 'DELETE').length || 0}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl p-4 shadow-sm mb-6">
        <div className="flex flex-col md:flex-row gap-4">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              type="text"
              placeholder="Поиск по пользователю или сущности..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>

          <div className="relative">
            <Filter className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <select
              value={actionFilter}
              onChange={(e) => setActionFilter(e.target.value)}
              className="pl-10 pr-8 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent appearance-none bg-white"
            >
              <option value="all">Все действия</option>
              <option value="CREATE">Создание</option>
              <option value="UPDATE">Изменение</option>
              <option value="DELETE">Удаление</option>
              <option value="VIEW">Просмотр</option>
              <option value="LOGIN">Вход</option>
            </select>
          </div>

          <div className="relative">
            <Filter className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <select
              value={entityFilter}
              onChange={(e) => setEntityFilter(e.target.value)}
              className="pl-10 pr-8 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent appearance-none bg-white"
            >
              <option value="all">Все сущности</option>
              <option value="USER">Пользователь</option>
              <option value="TABLE">Таблица</option>
              <option value="SETTINGS">Настройки</option>
              <option value="ROLE">Роль</option>
            </select>
          </div>
        </div>
      </div>

      {/* Logs Table */}
      <div className="bg-white rounded-xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>Время</th>
                <th>Пользователь</th>
                <th>Действие</th>
                <th>Сущность</th>
                <th>Детали</th>
                <th>IP</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="text-center py-8">
                    <div className="animate-spin w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full mx-auto" />
                  </td>
                </tr>
              ) : filteredLogs?.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-8 text-gray-500">
                    Логи не найдены
                  </td>
                </tr>
              ) : (
                filteredLogs?.map((log: any) => {
                  const ActionIcon = actionIcons[log.action] || Eye
                  const EntityIcon = entityIcons[log.entityType] || Settings
                  
                  return (
                    <tr key={log.id}>
                      <td className="text-sm text-gray-500">
                        {format(new Date(log.createdAt), 'dd MMM HH:mm:ss', { locale: ru })}
                      </td>
                      <td>
                        <div className="flex items-center">
                          <div className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center mr-2">
                            <User className="w-4 h-4 text-gray-500" />
                          </div>
                          <span className="text-sm font-medium text-gray-900">
                            {log.user?.username || 'Система'}
                          </span>
                        </div>
                      </td>
                      <td>
                        <span className={`
                          inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium
                          ${actionColors[log.action] || 'bg-gray-100 text-gray-800'}
                        `}>
                          <ActionIcon className="w-3 h-3 mr-1" />
                          {log.action}
                        </span>
                      </td>
                      <td>
                        <div className="flex items-center">
                          <EntityIcon className="w-4 h-4 text-gray-400 mr-2" />
                          <span className="text-sm text-gray-900">{log.entityType}</span>
                        </div>
                      </td>
                      <td>
                        <div className="text-sm text-gray-600 max-w-xs truncate">
                          {log.oldValue && log.newValue ? (
                            <span className="text-xs">
                              {JSON.stringify(log.oldValue).slice(0, 30)} → {JSON.stringify(log.newValue).slice(0, 30)}
                            </span>
                          ) : (
                            <span className="text-gray-400">-</span>
                          )}
                        </div>
                      </td>
                      <td className="text-sm text-gray-500 font-mono">
                        {log.ipAddress || '-'}
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {logs?.total > limit && (
          <div className="flex items-center justify-between p-4 border-t border-gray-200">
            <p className="text-sm text-gray-500">
              Показано {(page - 1) * limit + 1} - {Math.min(page * limit, logs.total)} из {logs.total}
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page === 1}
                className="px-4 py-2 border border-gray-200 rounded-lg text-sm font-medium text-gray-600 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Назад
              </button>
              <button
                onClick={() => setPage(p => p + 1)}
                disabled={page * limit >= logs.total}
                className="px-4 py-2 border border-gray-200 rounded-lg text-sm font-medium text-gray-600 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Вперёд
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
