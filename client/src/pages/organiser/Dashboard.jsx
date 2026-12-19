import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '@/context/AuthContext'
import api from '@/services/api'
import { Calendar, Users, ClipboardList, Clock, Plus, Pencil, FileText, CheckCircle2 } from 'lucide-react'

const PUBLISHED_STATUSES = ['Registration open', 'Registration closed', 'Ongoing', 'Completed']

const statusBadge = (status) => {
  if (PUBLISHED_STATUSES.includes(status)) return 'bg-success/10 text-success'
  if (status === 'Submitted') return 'bg-warning/10 text-warning'
  if (status === 'Rejected') return 'bg-red-50 text-error'
  return 'bg-gray-100 text-text-secondary'
}

export const OrganiserDashboard = () => {
  const { user } = useAuth()
  const [programs, setPrograms] = useState([])
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    let isCurrent = true
    api
      .get('/programs/my')
      .then((r) => {
        if (isCurrent) setPrograms(r.data.programs || [])
      })
      .catch(() => {
        if (isCurrent) setPrograms([])
      })
      .finally(() => {
        if (isCurrent) setIsLoading(false)
      })
    return () => {
      isCurrent = false
    }
  }, [])

  const formatDate = (dateStr) =>
    dateStr ? new Date(dateStr).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : ''

  const published = programs.filter((p) => PUBLISHED_STATUSES.includes(p.status))
  const pending = programs.filter((p) => p.status === 'Submitted')
  const drafts = programs.filter((p) => p.status === 'Draft' || p.status === 'Rejected')
  const totalRegistered = programs.reduce((sum, p) => sum + (p.registered_count || 0), 0)

  const stats = [
    { label: 'Live programs', value: published.length, icon: Calendar, color: 'text-primary bg-primary/10' },
    { label: 'Pending approval', value: pending.length, icon: Clock, color: 'text-warning bg-warning/10' },
    { label: 'Drafts / rejected', value: drafts.length, icon: FileText, color: 'text-support bg-support/10' },
    { label: 'Total registrations', value: totalRegistered, icon: Users, color: 'text-success bg-success/10' },
  ]

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
        <div>
          <h1 className="font-display text-2xl md:text-3xl font-bold text-text">Organiser dashboard</h1>
          <p className="mt-2 text-text-secondary">
            Welcome, {user?.full_name}. Manage your programs, submissions, and registrations.
          </p>
        </div>
        <Link
          to="/dashboard/programs/new"
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-primary text-white text-sm font-medium rounded-md hover:bg-primary-dark transition-colors focus-ring shadow-sm self-start"
        >
          <Plus className="w-4 h-4" />
          Create program
        </Link>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {stats.map((stat) => {
          const Icon = stat.icon
          return (
            <div key={stat.label} className="bg-surface rounded-lg border border-gray-200 p-4">
              <div className={`inline-flex items-center justify-center w-9 h-9 rounded-lg ${stat.color} mb-3`}>
                <Icon className="w-4 h-4" />
              </div>
              <p className="font-display text-2xl font-bold text-text">{isLoading ? '–' : stat.value}</p>
              <p className="text-xs text-text-secondary mt-1">{stat.label}</p>
            </div>
          )
        })}
      </div>

      <div className="flex items-center justify-between mb-4">
        <h2 className="font-display text-lg font-semibold text-text">My programs</h2>
        <Link to="/dashboard/programs" className="text-sm font-medium text-primary hover:text-primary-dark">
          Manage all
        </Link>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => <div key={i} className="h-20 bg-surface rounded-lg border border-gray-200 animate-pulse" />)}
        </div>
      ) : programs.length === 0 ? (
        <div className="bg-surface rounded-lg border border-gray-200 p-10 text-center">
          <ClipboardList className="w-10 h-10 text-text-secondary mx-auto mb-4" />
          <h3 className="font-display font-semibold text-text mb-2">No programs yet</h3>
          <p className="text-sm text-text-secondary max-w-md mx-auto mb-4">
            Create your first program, add sessions, and submit it for approval to start accepting registrations.
          </p>
          <Link
            to="/dashboard/programs/new"
            className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-white text-sm font-medium rounded-md hover:bg-primary-dark transition-colors focus-ring"
          >
            <Plus className="w-4 h-4" />
            Create program
          </Link>
        </div>
      ) : (
        <div className="bg-surface rounded-lg border border-gray-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-surface-soft border-b border-gray-200">
                <tr>
                  <th className="text-left font-medium text-text-secondary px-4 py-3">Program</th>
                  <th className="text-left font-medium text-text-secondary px-4 py-3 hidden sm:table-cell">Date</th>
                  <th className="text-left font-medium text-text-secondary px-4 py-3">Status</th>
                  <th className="text-left font-medium text-text-secondary px-4 py-3 hidden md:table-cell">Registrations</th>
                  <th className="text-right font-medium text-text-secondary px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {programs.map((program) => (
                  <tr key={program.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3">
                      <Link to={`/programs/${program.id}`} className="font-medium text-text hover:text-primary transition-colors">
                        {program.title}
                      </Link>
                      {program.review_note && program.status === 'Rejected' && (
                        <p className="text-xs text-error mt-0.5">Reviewer note: {program.review_note}</p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-text-secondary hidden sm:table-cell">{formatDate(program.start_date)}</td>
                    <td className="px-4 py-3">
                      <span className={`badge text-xs ${statusBadge(program.status)}`}>{program.status}</span>
                    </td>
                    <td className="px-4 py-3 text-text-secondary hidden md:table-cell">
                      {program.registered_count || 0} / {program.capacity}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {['Draft', 'Rejected'].includes(program.status) ? (
                        <Link
                          to={`/dashboard/programs/${program.id}/edit`}
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:text-primary-dark"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          Edit
                        </Link>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-xs text-text-secondary">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {program.status === 'Submitted' ? 'In review' : 'Submitted'}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
