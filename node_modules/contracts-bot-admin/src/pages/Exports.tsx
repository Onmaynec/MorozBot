import { useState } from 'react'
import { useQuery, useMutation } from 'react-query'
import { 
  FileSpreadsheet, 
  FileText, 
  Download,
  Calendar,
  Filter,
  CheckCircle,
  Clock,
  AlertCircle,
  Loader2
} from 'lucide-react'
import { useGuildStore } from '../stores/guildStore'
import { exportsApi } from '../services/api'
import { format } from 'date-fns'
import { ru } from 'date-fns/locale'
import toast from 'react-hot-toast'

const exportTypes = [
  { 
    id: 'excel', 
    name: 'Excel', 
    icon: FileSpreadsheet, 
    color: 'bg-green-100 text-green-600',
    description: 'Таблица с данными пользователей'
  },
  { 
    id: 'pdf', 
    name: 'PDF', 
    icon: FileText, 
    color: 'bg-red-100 text-red-600',
    description: 'Отчёт со статистикой'
  },
  { 
    id: 'csv', 
    name: 'CSV', 
    icon: FileSpreadsheet, 
    color: 'bg-blue-100 text-blue-600',
    description: 'Данные для импорта'
  },
]

const statusIcons: Record<string, React.ElementType> = {
  pending: Clock,
  processing: Loader2,
  completed: CheckCircle,
  failed: AlertCircle,
}

const statusColors: Record<string, string> = {
  pending: 'text-yellow-600',
  processing: 'text-blue-600 animate-spin',
  completed: 'text-green-600',
  failed: 'text-red-600',
}

export default function Exports() {
  const { selectedGuild } = useGuildStore()
  const guildId = selectedGuild?.id
  
  const [selectedType, setSelectedType] = useState<string>('excel')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [includeStats, setIncludeStats] = useState(true)
  const [includeHistory, setIncludeHistory] = useState(false)

  const { data: exports, refetch } = useQuery(
    ['exports', guildId],
    () => exportsApi.list(guildId!).then(r => r.data),
    { enabled: !!guildId, refetchInterval: 5000 }
  )

  const createExport = useMutation(
    (data: any) => exportsApi.create(guildId!, data),
    {
      onSuccess: () => {
        toast.success('Экспорт создан')
        refetch()
      },
      onError: () => {
        toast.error('Ошибка создания экспорта')
      }
    }
  )

  const handleCreateExport = () => {
    createExport.mutate({
      type: selectedType,
      filters: {
        dateFrom: dateFrom || undefined,
        dateTo: dateTo || undefined,
        includeStats,
        includeHistory,
      }
    })
  }

  const handleDownload = async (exportId: string, filename: string) => {
    try {
      const response = await exportsApi.download(guildId!, exportId)
      const blob = new Blob([response.data])
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = filename
      a.click()
      URL.revokeObjectURL(url)
      toast.success('Файл скачан')
    } catch {
      toast.error('Ошибка скачивания')
    }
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
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900">Экспорт данных</h1>
        <p className="text-gray-500 mt-1">
          Создание отчётов и выгрузка данных
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Create Export */}
        <div className="bg-white rounded-xl p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-gray-900 mb-6">
            Создать новый экспорт
          </h2>

          {/* Export Type */}
          <div className="mb-6">
            <label className="block text-sm font-medium text-gray-700 mb-3">
              Тип файла
            </label>
            <div className="grid grid-cols-3 gap-4">
              {exportTypes.map((type) => (
                <button
                  key={type.id}
                  onClick={() => setSelectedType(type.id)}
                  className={`
                    p-4 rounded-xl border-2 transition-all text-left
                    ${selectedType === type.id 
                      ? 'border-blue-500 bg-blue-50' 
                      : 'border-gray-200 hover:border-gray-300'
                    }
                  `}
                >
                  <div className={`w-10 h-10 rounded-lg ${type.color} flex items-center justify-center mb-3`}>
                    <type.icon className="w-5 h-5" />
                  </div>
                  <p className="font-medium text-gray-900">{type.name}</p>
                  <p className="text-xs text-gray-500 mt-1">{type.description}</p>
                </button>
              ))}
            </div>
          </div>

          {/* Date Range */}
          <div className="mb-6">
            <label className="block text-sm font-medium text-gray-700 mb-3">
              <Calendar className="w-4 h-4 inline mr-2" />
              Период
            </label>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-gray-500 mb-1">С</label>
                <input
                  type="date"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">По</label>
                <input
                  type="date"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
            </div>
          </div>

          {/* Options */}
          <div className="mb-6">
            <label className="block text-sm font-medium text-gray-700 mb-3">
              <Filter className="w-4 h-4 inline mr-2" />
              Дополнительно
            </label>
            <div className="space-y-3">
              <label className="flex items-center">
                <input
                  type="checkbox"
                  checked={includeStats}
                  onChange={(e) => setIncludeStats(e.target.checked)}
                  className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                />
                <span className="ml-2 text-sm text-gray-700">Включить статистику</span>
              </label>
              <label className="flex items-center">
                <input
                  type="checkbox"
                  checked={includeHistory}
                  onChange={(e) => setIncludeHistory(e.target.checked)}
                  className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                />
                <span className="ml-2 text-sm text-gray-700">Включить историю изменений</span>
              </label>
            </div>
          </div>

          {/* Create Button */}
          <button
            onClick={handleCreateExport}
            disabled={createExport.isLoading}
            className="w-full flex items-center justify-center px-4 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {createExport.isLoading ? (
              <>
                <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                Создание...
              </>
            ) : (
              <>
                <Download className="w-5 h-5 mr-2" />
                Создать экспорт
              </>
            )}
          </button>
        </div>

        {/* Recent Exports */}
        <div className="bg-white rounded-xl p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-gray-900 mb-6">
            История экспортов
          </h2>

          <div className="space-y-3 max-h-[500px] overflow-auto">
            {exports?.length === 0 ? (
              <p className="text-gray-500 text-center py-8">
                Пока нет экспортов
              </p>
            ) : (
              exports?.map((exp: any) => {
                const StatusIcon = statusIcons[exp.status] || Clock
                const exportType = exportTypes.find(t => t.id === exp.type)
                
                return (
                  <div 
                    key={exp.id}
                    className="flex items-center p-4 bg-gray-50 rounded-lg"
                  >
                    <div className={`w-10 h-10 rounded-lg ${exportType?.color} flex items-center justify-center mr-4`}>
                      {/* <exportType?.icon className="w-5 h-5" /> */}
                    </div>
                    
                    <div className="flex-1">
                      <p className="font-medium text-gray-900">
                        Экспорт {exportType?.name}
                      </p>
                      <p className="text-sm text-gray-500">
                        {format(new Date(exp.createdAt), 'dd MMM yyyy HH:mm', { locale: ru })}
                      </p>
                    </div>

                    <div className="flex items-center mr-4">
                      <StatusIcon className={`w-5 h-5 ${statusColors[exp.status]}`} />
                      <span className={`ml-2 text-sm ${statusColors[exp.status].replace('animate-spin', '')}`}>
                        {exp.status === 'pending' && 'В очереди'}
                        {exp.status === 'processing' && 'Обработка'}
                        {exp.status === 'completed' && 'Готово'}
                        {exp.status === 'failed' && 'Ошибка'}
                      </span>
                    </div>

                    {exp.status === 'completed' && (
                      <button
                        onClick={() => handleDownload(exp.id, exp.filename)}
                        className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                      >
                        <Download className="w-5 h-5" />
                      </button>
                    )}
                  </div>
                )
              })
            )}
          </div>
        </div>
      </div>

      {/* Info */}
      <div className="mt-8 bg-blue-50 rounded-xl p-6">
        <h3 className="font-medium text-blue-900 mb-2">О форматах экспорта</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm text-blue-800">
          <div>
            <p className="font-medium">Excel (.xlsx)</p>
            <p>Полная таблица с данными пользователей, фильтрами и формулами</p>
          </div>
          <div>
            <p className="font-medium">PDF (.pdf)</p>
            <p>Красивый отчёт со статистикой и графиками для печати</p>
          </div>
          <div>
            <p className="font-medium">CSV (.csv)</p>
            <p>Сырые данные для импорта в другие системы</p>
          </div>
        </div>
      </div>
    </div>
  )
}
