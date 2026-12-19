import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '@/context/AuthContext'
import api from '@/services/api'
import { Building2, Calendar, Users, CheckCircle2, Clock, Plus, BookOpen } from 'lucide-react'

const PUBLISHED_STATUSES = ['Registration open', 'Registration closed', 'Ongoing', 'Completed']

export const FacultyDashboard = () => {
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
  const totalRegistrations = programs.reduce((sum, p) => sum + (p.registered_count || 0), 0)

  const stats = [
    { label: 'My programs', value: programs.length, icon: Calendar, color: 'text-primary bg-primary/10' },
    { label: 'Pending approval', value: pending.length, icon: Clock, color: 'text-warning bg-warning/10' },
    { label: 'Published', value: published.length, icon: CheckCircle2, color: 'text-success bg-success/10' },
    { label: 'Total registrations', value: totalRegistrations, icon: Users, color: 'text-accent bg-accent/10' },
  ]

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
        <div>
          <h1 className="font-display text-2xl md:text-3xl font-bold text-text">Faculty dashboard</h1>
          <p className="mt-2 text-text-secondary">
            Welcome, {user?.full_name}. Propose programs and monitor student participation.
          </p>
        </div>
        <Link
          to="/dashboard/programs/new"
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-primary text-white text-sm font-medium rounded-md hover:bg-primary-dark transition-colors focus-ring shadow-sm self-start"
        >
          <Plus className="w-4 h-4" />
          Propose a program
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
          <BookOpen className="w-10 h-10 text-text-secondary mx-auto mb-4" />
          <h3 className="font-display font-semibold text-text mb-2">No programs yet</h3>
          <p className="text-sm text-text-secondary max-w-md mx-auto">
            Propose a workshop, training program, or event for your department. It will be reviewed by an administrator before it goes live.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {programs.map((program) => (
            <Link
              key={program.id}
              to={`/programs/${program.id}`}
              className="flex items-center gap-4 bg-surface rounded-lg border border-gray-200 p-4 hover:shadow-sm transition-shadow focus-ring"
            >
              <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                <Building2 className="w-5 h-5 text-primary" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-medium text-sm text-text truncate">{program.title}</p>
                <p className="text-xs text-text-secondary mt-0.5">
                  {program.category_name}{program.department_name ? ` · ${program.department_name}` : ''}
                </p>
              </div>
              <div className="text-right hidden sm:block">
                <p className="text-xs text-text-secondary">{formatDate(program.start_date)}</p>
                <p className="text-xs text-text-secondary">{program.registered_count || 0} registered</p>
              </div>
              <span className={`badge text-xs flex-shrink-0 ${
                PUBLISHED_STATUSES.includes(program.status)
                  ? 'bg-success/10 text-success'
                  : program.status === 'Submitted'
                  ? 'bg-warning/10 text-warning'
                  : 'bg-gray-100 text-text-secondary'
              }`}>
                {program.status}
              </span>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
