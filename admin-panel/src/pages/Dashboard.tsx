import { useEffect } from 'react'
import { useQuery } from 'react-query'
import { 
  Users, 
  Activity, 
  Clock, 
  TrendingUp,
  Calendar,
  AlertCircle
} from 'lucide-react'
import { 
  LineChart, 
  Line, 
  AreaChart, 
  Area,
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell
} from 'recharts'
import { useGuildStore } from '../stores/guildStore'
import { guildsApi, tablesApi } from '../services/api'
import { format, subDays } from 'date-fns'
import { ru } from 'date-fns/locale'

const COLORS = ['#10b981', '#f59e0b', '#ef4444']

interface StatCardProps {
  title: string
  value: string | number
  change?: string
  changeType?: 'positive' | 'negative' | 'neutral'
  icon: React.ElementType
  color: string
}

function StatCard({ title, value, change, changeType = 'neutral', icon: Icon, color }: StatCardProps) {
  return (
    <div className="bg-white rounded-xl p-6 shadow-sm card-hover">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-gray-500">{title}</p>
          <p className="text-2xl font-bold text-gray-900 mt-1">{value}</p>
          {change && (
            <p className={`text-sm mt-1 ${
              changeType === 'positive' ? 'text-green-600' :
              changeType === 'negative' ? 'text-red-600' :
              'text-gray-500'
            }`}>
              {change}
            </p>
          )}
        </div>
        <div 
          className="w-12 h-12 rounded-lg flex items-center justify-center"
          style={{ backgroundColor: `${color}20` }}
        >
          <Icon className="w-6 h-6" style={{ color }} />
        </div>
      </div>
    </div>
  )
}

export default function Dashboard() {
  const { selectedGuild } = useGuildStore()
  const guildId = selectedGuild?.id

  // Fetch stats
  const { data: stats, isLoading: statsLoading } = useQuery(
    ['stats', guildId],
    () => guildsApi.getStats(guildId!).then(r => r.data),
    { enabled: !!guildId }
  )

  // Fetch current table
  const { data: table, isLoading: tableLoading } = useQuery(
    ['table', guildId],
    () => tablesApi.getCurrent(guildId!).then(r => r.data),
    { enabled: !!guildId, refetchInterval: 30000 }
  )

  // Fetch activity data
  const { data: activity } = useQuery(
    ['activity', guildId],
    () => guildsApi.getActivity(guildId!, { 
      from: format(subDays(new Date(), 7), 'dd.MM.yyyy'),
      to: format(new Date(), 'dd.MM.yyyy')
    }).then(r => r.data),
    { enabled: !!guildId }
  )

  // Mock data for charts (replace with real data)
  const hourlyData = activity?.hourly || [
    { hour: '00:00', online: 5, afk: 2, offline: 10 },
    { hour: '04:00', online: 3, afk: 1, offline: 13 },
    { hour: '08:00', online: 12, afk: 3, offline: 2 },
    { hour: '12:00', online: 15, afk: 4, offline: 1 },
    { hour: '16:00', online: 18, afk: 2, offline: 0 },
    { hour: '20:00', online: 14, afk: 5, offline: 1 },
  ]

  const dailyData = activity?.daily || [
    { day: 'Пн', online: 45, afk: 12, offline: 8 },
    { day: 'Вт', online: 52, afk: 15, offline: 6 },
    { day: 'Ср', online: 48, afk: 10, offline: 9 },
    { day: 'Чт', online: 55, afk: 18, offline: 5 },
    { day: 'Пт', online: 60, afk: 20, offline: 4 },
    { day: 'Сб', online: 42, afk: 8, offline: 12 },
    { day: 'Вс', online: 38, afk: 6, offline: 15 },
  ]

  const statusData = table ? [
    { name: 'Онлайн', value: table.online?.length || 0, color: '#10b981' },
    { name: 'Форс-мажор', value: table.afk?.length || 0, color: '#f59e0b' },
    { name: 'Оффлайн', value: table.offline?.length || 0, color: '#ef4444' },
  ] : []

  if (!guildId) {
    return (
      <div className="flex flex-col items-center justify-center h-96">
        <AlertCircle className="w-16 h-16 text-gray-300 mb-4" />
        <h2 className="text-xl font-semibold text-gray-900">Выберите сервер</h2>
        <p className="text-gray-500 mt-2">Выберите сервер из выпадающего списка слева</p>
      </div>
    )
  }

  return (
    <div className="animate-fade-in">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900">Дашборд</h1>
        <p className="text-gray-500 mt-1">
          Обзор активности сервера {selectedGuild?.name}
        </p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <StatCard
          title="Всего участников"
          value={stats?.totalUsers || selectedGuild?.memberCount || 0}
          change="+5 за неделю"
          changeType="positive"
          icon={Users}
          color="#3b82f6"
        />
        <StatCard
          title="Сейчас онлайн"
          value={table?.online?.length || 0}
          change={`${Math.round(((table?.online?.length || 0) / (selectedGuild?.memberCount || 1)) * 100)}% от общего числа`}
          changeType="positive"
          icon={Activity}
          color="#10b981"
        />
        <StatCard
          title="Среднее время онлайн"
          value="6.5ч"
          change="+0.5ч за неделю"
          changeType="positive"
          icon={Clock}
          color="#f59e0b"
        />
        <StatCard
          title="Активность"
          value="87%"
          change="+3% за неделю"
          changeType="positive"
          icon={TrendingUp}
          color="#8b5cf6"
        />
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
        {/* Hourly Activity */}
        <div className="lg:col-span-2 bg-white rounded-xl p-6 shadow-sm">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">
            Активность по часам (сегодня)
          </h3>
          <ResponsiveContainer width="100%" height={300}>
            <AreaChart data={hourlyData}>
              <defs>
                <linearGradient id="colorOnline" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.3}/>
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                </linearGradient>
                <linearGradient id="colorAfk" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.3}/>
                  <stop offset="95%" stopColor="#f59e0b" stopOpacity={0}/>
                </linearGradient>
              </defs>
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
              <Area 
                type="monotone" 
                dataKey="online" 
                stackId="1" 
                stroke="#10b981" 
                fill="url(#colorOnline)"
                name="Онлайн"
              />
              <Area 
                type="monotone" 
                dataKey="afk" 
                stackId="1" 
                stroke="#f59e0b" 
                fill="url(#colorAfk)"
                name="Форс-мажор"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {/* Current Status Distribution */}
        <div className="bg-white rounded-xl p-6 shadow-sm">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">
            Текущий статус
          </h3>
          <ResponsiveContainer width="100%" height={250}>
            <PieChart>
              <Pie
                data={statusData}
                cx="50%"
                cy="50%"
                innerRadius={60}
                outerRadius={80}
                paddingAngle={5}
                dataKey="value"
              >
                {statusData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
          <div className="flex justify-center gap-4 mt-4">
            {statusData.map((item) => (
              <div key={item.name} className="flex items-center">
                <div 
                  className="w-3 h-3 rounded-full mr-2"
                  style={{ backgroundColor: item.color }}
                />
                <span className="text-sm text-gray-600">
                  {item.name}: {item.value}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Charts Row 2 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Weekly Activity */}
        <div className="bg-white rounded-xl p-6 shadow-sm">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">
            Активность за неделю
          </h3>
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={dailyData}>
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
              <Bar dataKey="online" fill="#10b981" name="Онлайн" radius={[4, 4, 0, 0]} />
              <Bar dataKey="afk" fill="#f59e0b" name="Форс-мажор" radius={[4, 4, 0, 0]} />
              <Bar dataKey="offline" fill="#ef4444" name="Оффлайн" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Recent Activity */}
        <div className="bg-white rounded-xl p-6 shadow-sm">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">
            Последние изменения
          </h3>
          <div className="space-y-3 max-h-[250px] overflow-auto">
            {stats?.recentChanges?.map((change: any, index: number) => (
              <div key={index} className="flex items-center p-3 bg-gray-50 rounded-lg">
                <div className={`
                  w-2 h-2 rounded-full mr-3
                  ${change.newStatus === 'online' ? 'bg-green-500' :
                    change.newStatus === 'afk' ? 'bg-yellow-500' : 'bg-red-500'}
                `} />
                <div className="flex-1">
                  <p className="text-sm font-medium text-gray-900">{change.userName}</p>
                  <p className="text-xs text-gray-500">
                    {change.oldStatus} → {change.newStatus}
                  </p>
                </div>
                <span className="text-xs text-gray-400">
                  {format(new Date(change.createdAt), 'HH:mm', { locale: ru })}
                </span>
              </div>
            )) || (
              <p className="text-gray-500 text-center py-8">Нет недавних изменений</p>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
