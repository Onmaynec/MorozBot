import { useState } from 'react'
import { useQuery } from 'react-query'
import { 
  Search, 
  Filter, 
  Download, 
  MoreVertical,
  TrendingUp,
  Calendar,
  Clock,
  Award
} from 'lucide-react'
import { useGuildStore } from '../stores/guildStore'
import { usersApi } from '../services/api'
import { format } from 'date-fns'
import { ru } from 'date-fns/locale'

const statusColors: Record<string, string> = {
  online: 'bg-green-100 text-green-800',
  afk: 'bg-yellow-100 text-yellow-800',
  offline: 'bg-red-100 text-red-800',
}

const roleLabels: Record<string, string> = {
  OWNER: 'Владелец',
  ADMIN: 'Админ',
  MODERATOR: 'Модератор',
  EDITOR: 'Редактор',
  VIEWER: 'Наблюдатель',
  MEMBER: 'Участник',
  GUEST: 'Гость',
}

export default function Users() {
  const { selectedGuild } = useGuildStore()
  const guildId = selectedGuild?.id
  
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [roleFilter, setRoleFilter] = useState<string>('all')
  const [selectedUser, setSelectedUser] = useState<any>(null)

  const { data: users, isLoading } = useQuery(
    ['users', guildId, statusFilter],
    () => usersApi.list(guildId!, { status: statusFilter !== 'all' ? statusFilter : undefined })
      .then(r => r.data),
    { enabled: !!guildId }
  )

  const { data: topUsers } = useQuery(
    ['topUsers', guildId],
    () => usersApi.list(guildId!).then(r => 
      r.data?.sort((a: any, b: any) => (b.onlineHours || 0) - (a.onlineHours || 0)).slice(0, 5)
    ),
    { enabled: !!guildId }
  )

  const filteredUsers = users?.filter((user: any) => {
    const matchesSearch = user.name?.toLowerCase().includes(search.toLowerCase())
    const matchesRole = roleFilter === 'all' || user.role === roleFilter
    return matchesSearch && matchesRole
  })

  const exportToCSV = () => {
    const headers = ['Имя', 'Статус', 'Время', 'Роль', 'Онлайн (часов)']
    const rows = filteredUsers?.map((u: any) => [
      u.name,
      u.status,
      u.time,
      roleLabels[u.role] || u.role,
      u.onlineHours || 0
    ])
    
    const csv = [headers, ...rows].map(row => row.join(',')).join('\n')
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `users-${format(new Date(), 'dd-MM-yyyy')}.csv`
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
          <h1 className="text-2xl font-bold text-gray-900">Пользователи</h1>
          <p className="text-gray-500 mt-1">
            Управление участниками и их статистикой
          </p>
        </div>
        <button
          onClick={exportToCSV}
          className="mt-4 sm:mt-0 flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
        >
          <Download className="w-4 h-4 mr-2" />
          Экспорт CSV
        </button>
      </div>

      {/* Top Users Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4 mb-8">
        {topUsers?.map((user: any, index: number) => (
          <div key={user.userId} className="bg-white rounded-xl p-4 shadow-sm card-hover">
            <div className="flex items-center mb-3">
              <div className={`
                w-8 h-8 rounded-full flex items-center justify-center mr-3
                ${index === 0 ? 'bg-yellow-100 text-yellow-600' :
                  index === 1 ? 'bg-gray-100 text-gray-600' :
                  index === 2 ? 'bg-orange-100 text-orange-600' :
                  'bg-blue-100 text-blue-600'}
              `}>
                <Award className="w-4 h-4" />
              </div>
              <span className="text-lg font-bold">#{index + 1}</span>
            </div>
            <p className="font-medium text-gray-900 truncate">{user.name}</p>
            <p className="text-sm text-gray-500">{user.onlineHours || 0}ч онлайн</p>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl p-4 shadow-sm mb-6">
        <div className="flex flex-col md:flex-row gap-4">
          {/* Search */}
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              type="text"
              placeholder="Поиск по имени..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>

          {/* Status Filter */}
          <div className="relative">
            <Filter className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="pl-10 pr-8 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent appearance-none bg-white"
            >
              <option value="all">Все статусы</option>
              <option value="online">Онлайн</option>
              <option value="afk">Форс-мажор</option>
              <option value="offline">Оффлайн</option>
            </select>
          </div>

          {/* Role Filter */}
          <div className="relative">
            <Filter className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="pl-10 pr-8 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent appearance-none bg-white"
            >
              <option value="all">Все роли</option>
              <option value="OWNER">Владелец</option>
              <option value="ADMIN">Админ</option>
              <option value="MODERATOR">Модератор</option>
              <option value="EDITOR">Редактор</option>
              <option value="VIEWER">Наблюдатель</option>
              <option value="MEMBER">Участник</option>
            </select>
          </div>
        </div>
      </div>

      {/* Users Table */}
      <div className="bg-white rounded-xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>Пользователь</th>
                <th>Статус</th>
                <th>Время</th>
                <th>Роль</th>
                <th>Онлайн (неделя)</th>
                <th>Последнее изменение</th>
                <th>Действия</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="text-center py-8">
                    <div className="animate-spin w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full mx-auto" />
                  </td>
                </tr>
              ) : filteredUsers?.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-8 text-gray-500">
                    Пользователи не найдены
                  </td>
                </tr>
              ) : (
                filteredUsers?.map((user: any) => (
                  <tr key={user.userId} className="cursor-pointer" onClick={() => setSelectedUser(user)}>
                    <td>
                      <div className="flex items-center">
                        <div className="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center mr-3">
                          <span className="font-semibold text-gray-600">
                            {user.name?.charAt(0) || '?'}
                          </span>
                        </div>
                        <span className="font-medium text-gray-900">{user.name}</span>
                      </div>
                    </td>
                    <td>
                      <span className={`
                        inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium
                        ${statusColors[user.status] || 'bg-gray-100 text-gray-800'}
                      `}>
                        {user.status === 'online' ? 'Онлайн' :
                         user.status === 'afk' ? 'Форс-мажор' : 'Оффлайн'}
                      </span>
                    </td>
                    <td className="text-gray-600">{user.time || '-'}</td>
                    <td>
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                        {roleLabels[user.role] || user.role}
                      </span>
                    </td>
                    <td>
                      <div className="flex items-center">
                        <Clock className="w-4 h-4 text-gray-400 mr-2" />
                        <span className="text-gray-900">{user.onlineHours || 0}ч</span>
                      </div>
                    </td>
                    <td className="text-gray-500 text-sm">
                      {user.updatedAt 
                        ? format(new Date(user.updatedAt), 'dd MMM HH:mm', { locale: ru })
                        : '-'
                      }
                    </td>
                    <td>
                      <button className="p-2 text-gray-400 hover:text-gray-600">
                        <MoreVertical className="w-5 h-5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* User Detail Modal */}
      {selectedUser && (
        <div 
          className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"
          onClick={() => setSelectedUser(null)}
        >
          <div 
            className="bg-white rounded-xl max-w-2xl w-full max-h-[90vh] overflow-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6 border-b border-gray-200">
              <div className="flex items-center">
                <div className="w-16 h-16 rounded-full bg-blue-100 flex items-center justify-center mr-4">
                  <span className="text-2xl font-bold text-blue-600">
                    {selectedUser.name?.charAt(0)}
                  </span>
                </div>
                <div>
                  <h2 className="text-xl font-bold text-gray-900">{selectedUser.name}</h2>
                  <p className="text-gray-500">{roleLabels[selectedUser.role] || selectedUser.role}</p>
                </div>
              </div>
            </div>
            
            <div className="p-6">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
                <div className="bg-gray-50 rounded-lg p-4">
                  <p className="text-sm text-gray-500">Текущий статус</p>
                  <p className="text-lg font-semibold text-gray-900 capitalize">{selectedUser.status}</p>
                </div>
                <div className="bg-gray-50 rounded-lg p-4">
                  <p className="text-sm text-gray-500">Время работы</p>
                  <p className="text-lg font-semibold text-gray-900">{selectedUser.time || '-'}</p>
                </div>
                <div className="bg-gray-50 rounded-lg p-4">
                  <p className="text-sm text-gray-500">Онлайн (неделя)</p>
                  <p className="text-lg font-semibold text-gray-900">{selectedUser.onlineHours || 0}ч</p>
                </div>
                <div className="bg-gray-50 rounded-lg p-4">
                  <p className="text-sm text-gray-500">Изменений статуса</p>
                  <p className="text-lg font-semibold text-gray-900">{selectedUser.changesCount || 0}</p>
                </div>
              </div>

              <h3 className="font-semibold text-gray-900 mb-3">История изменений</h3>
              <div className="space-y-2 max-h-60 overflow-auto">
                {/* Здесь будет история изменений */}
                <p className="text-gray-500 text-center py-4">История загружается...</p>
              </div>
            </div>

            <div className="p-6 border-t border-gray-200 flex justify-end">
              <button
                onClick={() => setSelectedUser(null)}
                className="px-4 py-2 text-gray-600 hover:text-gray-900"
              >
                Закрыть
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
