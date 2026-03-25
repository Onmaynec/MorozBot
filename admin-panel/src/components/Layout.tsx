import { Outlet, NavLink, useNavigate } from 'react-router-dom'
import { 
  LayoutDashboard, 
  Users, 
  Table, 
  BarChart3, 
  ClipboardList, 
  Settings, 
  FileDown,
  LogOut,
  ChevronDown,
  Shield,
  Menu,
  X
} from 'lucide-react'
import { useState } from 'react'
import { useAuthStore } from '../stores/authStore'
import { useGuildStore } from '../stores/guildStore'
import toast from 'react-hot-toast'

const navItems = [
  { path: '/', icon: LayoutDashboard, label: 'Дашборд' },
  { path: '/users', icon: Users, label: 'Пользователи' },
  { path: '/tables', icon: Table, label: 'Таблицы' },
  { path: '/statistics', icon: BarChart3, label: 'Статистика' },
  { path: '/audit', icon: ClipboardList, label: 'Аудит' },
  { path: '/exports', icon: FileDown, label: 'Экспорт' },
  { path: '/settings', icon: Settings, label: 'Настройки' },
]

export default function Layout() {
  const navigate = useNavigate()
  const { user, logout, guildId } = useAuthStore()
  const { selectedGuild, guilds, setSelectedGuild } = useGuildStore()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [guildDropdownOpen, setGuildDropdownOpen] = useState(false)

  const handleLogout = () => {
    logout()
    toast.success('Вы вышли из системы')
    navigate('/login')
  }

  const handleGuildSelect = (guild: typeof selectedGuild) => {
    setSelectedGuild(guild)
    setGuildDropdownOpen(false)
    toast.success(`Выбран сервер: ${guild?.name}`)
  }

  return (
    <div className="min-h-screen bg-gray-50 flex">
      {/* Mobile sidebar overlay */}
      {sidebarOpen && (
        <div 
          className="fixed inset-0 bg-black/50 z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside 
        className={`
          fixed lg:static inset-y-0 left-0 z-50
          w-64 bg-white border-r border-gray-200
          transform transition-transform duration-200
          ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
        `}
      >
        {/* Logo */}
        <div className="h-16 flex items-center px-6 border-b border-gray-200">
          <Shield className="w-8 h-8 text-blue-600 mr-3" />
          <div>
            <h1 className="font-bold text-gray-900">Contracts Bot</h1>
            <p className="text-xs text-gray-500">Admin Panel v3.0</p>
          </div>
        </div>

        {/* Guild Selector */}
        <div className="p-4 border-b border-gray-200">
          <button
            onClick={() => setGuildDropdownOpen(!guildDropdownOpen)}
            className="w-full flex items-center justify-between p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors"
          >
            <div className="flex items-center">
              {selectedGuild?.icon ? (
                <img 
                  src={selectedGuild.icon} 
                  alt="" 
                  className="w-8 h-8 rounded-full mr-3"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center mr-3">
                  <span className="text-blue-600 font-semibold text-sm">
                    {selectedGuild?.name?.charAt(0) || '?'}
                  </span>
                </div>
              )}
              <div className="text-left">
                <p className="font-medium text-sm text-gray-900 truncate max-w-[120px]">
                  {selectedGuild?.name || 'Выберите сервер'}
                </p>
                <p className="text-xs text-gray-500">
                  {selectedGuild?.memberCount || 0} участников
                </p>
              </div>
            </div>
            <ChevronDown className={`w-4 h-4 text-gray-400 transition-transform ${guildDropdownOpen ? 'rotate-180' : ''}`} />
          </button>

          {/* Guild Dropdown */}
          {guildDropdownOpen && (
            <div className="mt-2 bg-white border border-gray-200 rounded-lg shadow-lg max-h-60 overflow-auto">
              {guilds.map((guild) => (
                <button
                  key={guild.id}
                  onClick={() => handleGuildSelect(guild)}
                  className={`
                    w-full flex items-center p-3 hover:bg-gray-50 transition-colors
                    ${selectedGuild?.id === guild.id ? 'bg-blue-50' : ''}
                  `}
                >
                  {guild.icon ? (
                    <img src={guild.icon} alt="" className="w-8 h-8 rounded-full mr-3" />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center mr-3">
                      <span className="text-gray-600 font-semibold text-sm">
                        {guild.name.charAt(0)}
                      </span>
                    </div>
                  )}
                  <div className="text-left">
                    <p className="font-medium text-sm text-gray-900">{guild.name}</p>
                    <p className="text-xs text-gray-500">{guild.memberCount} участников</p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Navigation */}
        <nav className="p-4 space-y-1">
          {navItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) => `
                flex items-center px-4 py-3 rounded-lg text-sm font-medium transition-colors
                ${isActive 
                  ? 'bg-blue-50 text-blue-600' 
                  : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                }
              `}
            >
              <item.icon className="w-5 h-5 mr-3" />
              {item.label}
            </NavLink>
          ))}
        </nav>

        {/* User & Logout */}
        <div className="absolute bottom-0 left-0 right-0 p-4 border-t border-gray-200 bg-white">
          <div className="flex items-center mb-3">
            {user?.avatar ? (
              <img 
                src={`https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png`}
                alt=""
                className="w-10 h-10 rounded-full mr-3"
              />
            ) : (
              <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center mr-3">
                <span className="text-blue-600 font-semibold">
                  {user?.username?.charAt(0) || '?'}
                </span>
              </div>
            )}
            <div>
              <p className="font-medium text-sm text-gray-900">{user?.username}</p>
              <p className="text-xs text-gray-500">{user?.role}</p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center px-4 py-2 text-sm font-medium text-red-600 bg-red-50 rounded-lg hover:bg-red-100 transition-colors"
          >
            <LogOut className="w-4 h-4 mr-2" />
            Выйти
          </button>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 min-w-0">
        {/* Mobile header */}
        <header className="lg:hidden h-16 bg-white border-b border-gray-200 flex items-center justify-between px-4">
          <div className="flex items-center">
            <Shield className="w-6 h-6 text-blue-600 mr-2" />
            <span className="font-bold text-gray-900">Contracts Bot</span>
          </div>
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="p-2 text-gray-600 hover:text-gray-900"
          >
            {sidebarOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </header>

        {/* Page content */}
        <div className="p-4 lg:p-8">
          <Outlet />
        </div>
      </main>
    </div>
  )
}
