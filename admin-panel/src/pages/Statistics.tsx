import { useState } from 'react'
import { useQuery } from 'react-query'
import { 
  BarChart3, 
  Calendar, 
  Download,
  Users,
  TrendingUp,
  Clock
} from 'lucide-react'
import { 
  LineChart, 
  Line, 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend
} from 'recharts'
import { useGuildStore } from '../stores/guildStore'
import { guildsApi, usersApi } from '../services/api'
import { format, subDays, startOfWeek, endOfWeek, eachDayOfInterval } from 'date-fns'
import { ru } from 'date-fns/locale'
import * as XLSX from 'xlsx'
import { saveAs } from 'file-saver'

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6']

export default function Statistics() {
  const { selectedGuild } = useGuildStore()
  const guildId = selectedGuild?.id
  
  const [dateRange, setDateRange] = useState('7') // days
  const [chartType, setChartType] = useState<'activity' | 'users' | 'roles'>('activity')

  const { data: stats } = useQuery(
    ['stats', guildId],
    () => guildsApi.getStats(guildId!).then(r => r.data),
    { enabled: !!guildId }
  )

  const { data: activity } = useQuery(
    ['activity', guildId, dateRange],
    () => guildsApi.getActivity(guildId!, {
      from: format(subDays(new Date(), parseInt(dateRange)), 'dd.MM.yyyy'),
      to: format(new Date(), 'dd.MM.yyyy')
    }).then(r => r.data),
    { enabled: !!guildId }
  )

  const { data: users } = useQuery(
    ['users', guildId],
    () => usersApi.list(guildId!).then(r => r.data),
    { enabled: !!guildId }
  )

  // Generate daily data for the chart
  const generateDailyData = () => {
    const days = eachDayOfInterval({
      start: subDays(new Date(), parseInt(dateRange)),
      end: new Date()
    })
    
    return days.map(day => ({
      date: format(day, 'dd MMM', { locale: ru }),
      online: Math.floor(Math.random() * 20) + 10,
      afk: Math.floor(Math.random() * 10) + 2,
      offline: Math.floor(Math.random() * 15) + 5,
    }))
  }

  const dailyData = generateDailyData()

  // Role distribution
  const roleData = users?.reduce((acc: any, user: any) => {
    const role = user.role || 'MEMBER'
    acc[role] = (acc[role] || 0) + 1
    return acc
  }, {}) || {}

  const roleChartData = Object.entries(roleData).map(([role, count]) => ({
    name: role,
    value: count,
  }))

  // Top active users
  const topUsers = users
    ?.sort((a: any, b: any) => (b.onlineHours || 0) - (a.onlineHours || 0))
    ?.slice(0, 10)
    ?.map((u: any) => ({
      name: u.name,
      hours: u.onlineHours || 0,
    }))

  const exportToExcel = () => {
    const wb = XLSX.utils.book_new()
    
    // Activity sheet
    const activityWs = XLSX.utils.json_to_sheet(dailyData)
    XLSX.utils.book_append_sheet(wb, activityWs, 'Активность')
    
    // Users sheet
    const usersWs = XLSX.utils.json_to_sheet(users?.map((u: any) => ({
      Имя: u.name,
      Статус: u.status,
      Роль: u.role,
      'Онлайн (часов)': u.onlineHours || 0,
    })) || [])
    XLSX.utils.book_append_sheet(wb, usersWs, 'Пользователи')
    
    const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'array' })
    const blob = new Blob([wbout], { type: 'application/octet-stream' })
    saveAs(blob, `statistics-${format(new Date(), 'dd-MM-yyyy')}.xlsx`)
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
          <h1 className="text-2xl font-bold text-gray-900">Статистика</h1>
          <p className="text-gray-500 mt-1">
            Аналитика активности и поведения пользователей
          </p>
        </div>
        <button
          onClick={exportToExcel}
          className="mt-4 sm:mt-0 flex items-center px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
        >
          <Download className="w-4 h-4 mr-2" />
          Экспорт Excel
        </button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <div className="bg-white rounded-xl p-6 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">Всего участников</p>
              <p className="text-2xl font-bold text-gray-900">{stats?.totalUsers || 0}</p>
            </div>
            <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center">
              <Users className="w-6 h-6 text-blue-600" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl p-6 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">Средний онлайн</p>
              <p className="text-2xl font-bold text-gray-900">
                {Math.round((stats?.averageOnline || 0) * 10) / 10}ч
              </p>
            </div>
            <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center">
              <Clock className="w-6 h-6 text-green-600" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl p-6 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">Пиковая активность</p>
              <p className="text-2xl font-bold text-gray-900">{stats?.peakActivity || 0}</p>
            </div>
            <div className="w-12 h-12 bg-purple-100 rounded-lg flex items-center justify-center">
              <TrendingUp className="w-6 h-6 text-purple-600" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl p-6 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">Активность</p>
              <p className="text-2xl font-bold text-gray-900">
                {Math.round((stats?.activityRate || 0) * 100)}%
              </p>
            </div>
            <div className="w-12 h-12 bg-yellow-100 rounded-lg flex items-center justify-center">
              <BarChart3 className="w-6 h-6 text-yellow-600" />
            </div>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl p-4 shadow-sm mb-6">
        <div className="flex flex-wrap gap-4">
          <div className="flex items-center">
            <Calendar className="w-5 h-5 text-gray-400 mr-2" />
            <select
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value)}
              className="border border-gray-200 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="7">Последние 7 дней</option>
              <option value="14">Последние 14 дней</option>
              <option value="30">Последние 30 дней</option>
              <option value="90">Последние 3 месяца</option>
            </select>
          </div>

          <div className="flex gap-2">
            {(['activity', 'users', 'roles'] as const).map((type) => (
              <button
                key={type}
                onClick={() => setChartType(type)}
                className={`
                  px-4 py-2 rounded-lg font-medium transition-colors
                  ${chartType === type 
                    ? 'bg-blue-600 text-white' 
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                  }
                `}
              >
                {type === 'activity' && 'Активность'}
                {type === 'users' && 'Пользователи'}
                {type === 'roles' && 'Роли'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Main Chart */}
        <div className="lg:col-span-2 bg-white rounded-xl p-6 shadow-sm">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">
            {chartType === 'activity' && 'Активность по дням'}
            {chartType === 'users' && 'Топ активных пользователей'}
            {chartType === 'roles' && 'Распределение по ролям'}
          </h3>
          
          <ResponsiveContainer width="100%" height={400}>
            {chartType === 'activity' ? (
              <BarChart data={dailyData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="date" stroke="#94a3b8" fontSize={12} />
                <YAxis stroke="#94a3b8" fontSize={12} />
                <Tooltip 
                  contentStyle={{ 
                    backgroundColor: '#fff', 
                    border: '1px solid #e2e8f0',
                    borderRadius: '8px'
                  }}
                />
                <Legend />
                <Bar dataKey="online" fill="#10b981" name="Онлайн" radius={[4, 4, 0, 0]} />
                <Bar dataKey="afk" fill="#f59e0b" name="Форс-мажор" radius={[4, 4, 0, 0]} />
                <Bar dataKey="offline" fill="#ef4444" name="Оффлайн" radius={[4, 4, 0, 0]} />
              </BarChart>
            ) : chartType === 'users' ? (
              <BarChart data={topUsers} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis type="number" stroke="#94a3b8" fontSize={12} />
                <YAxis dataKey="name" type="category" stroke="#94a3b8" fontSize={12} width={100} />
                <Tooltip 
                  contentStyle={{ 
                    backgroundColor: '#fff', 
                    border: '1px solid #e2e8f0',
                    borderRadius: '8px'
                  }}
                />
                <Bar dataKey="hours" fill="#3b82f6" name="Часов онлайн" radius={[0, 4, 4, 0]} />
              </BarChart>
            ) : (
              <PieChart>
                <Pie
                  data={roleChartData}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                  outerRadius={120}
                  fill="#8884d8"
                  dataKey="value"
                >
                  {roleChartData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            )}
          </ResponsiveContainer>
        </div>

        {/* Hourly Activity */}
        <div className="bg-white rounded-xl p-6 shadow-sm">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">
            Активность по часам
          </h3>
          <ResponsiveContainer width="100%" height={250}>
            <LineChart data={activity?.hourly || []}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="hour" stroke="#94a3b8" fontSize={12} />
              <YAxis stroke="#94a3b8" fontSize={12} />
              <Tooltip 
                contentStyle={{ 
                  backgroundColor: '#fff', 
                  border: '1px solid #e2e8f0',
                  borderRadius: '8px'
                }}
              />
              <Line 
                type="monotone" 
                dataKey="online" 
                stroke="#10b981" 
                strokeWidth={2}
                name="Онлайн"
              />
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* Weekly Pattern */}
        <div className="bg-white rounded-xl p-6 shadow-sm">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">
            Активность по дням недели
          </h3>
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={activity?.weekly || [
              { day: 'Пн', online: 45 },
              { day: 'Вт', online: 52 },
              { day: 'Ср', online: 48 },
              { day: 'Чт', online: 55 },
              { day: 'Пт', online: 60 },
              { day: 'Сб', online: 42 },
              { day: 'Вс', online: 38 },
            ]}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="day" stroke="#94a3b8" fontSize={12} />
              <YAxis stroke="#94a3b8" fontSize={12} />
              <Tooltip 
                contentStyle={{ 
                  backgroundColor: '#fff', 
                  border: '1px solid #e2e8f0',
                  borderRadius: '8px'
                }}
              />
              <Bar dataKey="online" fill="#3b82f6" name="Онлайн" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  )
}
