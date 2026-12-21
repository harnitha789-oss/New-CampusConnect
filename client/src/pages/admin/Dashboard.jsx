import { useState, useEffect, useCallback } from 'react'
import { Link } from 'react-router-dom'
import api from '@/services/api'
import {
  Users, Building2, Calendar, ClipboardList, CheckCircle2, XCircle,
  AlertCircle, RefreshCw, ShieldCheck, Clock,
} from 'lucide-react'

export const AdminDashboard = () => {
  const [overview, setOverview] = useState(null)
  const [users, setUsers] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const [actionMessage, setActionMessage] = useState('')
  const [busyId, setBusyId] = useState(null)

  const loadData = useCallback(async () => {
    setError('')
    try {
      const [overviewRes, usersRes] = await Promise.all([
        api.get('/admin/overview'),
        api.get('/admin/users'),
      ])
      setOverview(overviewRes.data)
      setUsers(usersRes.data.users || [])
    } catch (err) {
      setError(err?.response?.data?.message || 'Could not load admin data. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  const reviewProgram = async (programId, decision) => {
    let note
    if (decision === 'reject') {
      note = window.prompt('Reason for rejection (optional):') ?? undefined
      if (note === undefined) return
    } else {
      const ok = window.confirm('Approve this program and open it for registration?')
      if (!ok) return
    }
    setBusyId(programId)
    setActionMessage('')
    try {
      await api.post(`/programs/${programId}/review`, { decision, note })
      setActionMessage(
        decision === 'approve'
          ? 'Program approved and opened for registration.'
          : 'Program rejected. The organiser can edit and resubmit it.'
      )
      await loadData()
    } catch (err) {
      setActionMessage(err?.response?.data?.message || 'Review action failed. Please try again.')
    } finally {
      setBusyId(null)
    }
  }

  const formatDate = (dateStr) =>
    dateStr ? new Date(dateStr).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : ''

  if (isLoading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-9 bg-gray-200 rounded w-64"></div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => <div key={i} className="h-28 bg-surface rounded-lg border border-gray-200" />)}
        </div>
        <div className="h-56 bg-surface rounded-lg border border-gray-200" />
      </div>
    )
  }

  if (error) {
    return (
      <div className="max-w-lg mx-auto bg-surface rounded-lg border border-gray-200 p-8 text-center">
        <AlertCircle className="w-10 h-10 text-error mx-auto mb-3" />
        <h2 className="font-display text-lg font-semibold text-text mb-2">Something went wrong</h2>
        <p className="text-sm text-text-secondary mb-5">{error}</p>
        <button
          onClick={() => { setIsLoading(true); loadData() }}
          className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-white text-sm font-medium rounded-md hover:bg-primary-dark transition-colors focus-ring"
        >
          <RefreshCw className="w-4 h-4" />
          Try again
        </button>
      </div>
    )
  }

  const stats = overview?.stats || {}
  const pendingPrograms = overview?.pending_programs || []

  const statCards = [
    { label: 'Total users', value: stats.users ?? 0, icon: Users, color: 'text-primary bg-primary/10' },
    { label: 'Students', value: stats.students ?? 0, icon: ShieldCheck, color: 'text-accent bg-accent/10' },
    { label: 'Live programs', value: stats.live_programs ?? 0, icon: Calendar, color: 'text-success bg-success/10' },
    { label: 'Pending approvals', value: stats.pending_programs ?? 0, icon: Clock, color: 'text-warning bg-warning/10' },
  ]

  return (
    <div>
      <div className="mb-8">
        <h1 className="font-display text-2xl md:text-3xl font-bold text-text">Admin dashboard</h1>
        <p className="mt-2 text-text-secondary">
          Institution-wide view of users, programs, and approvals.
        </p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {statCards.map((stat) => {
          const Icon = stat.icon
          return (
            <div key={stat.label} className="bg-surface rounded-lg border border-gray-200 p-4">
              <div className={`inline-flex items-center justify-center w-9 h-9 rounded-lg ${stat.color} mb-3`}>
                <Icon className="w-4 h-4" />
              </div>
              <p className="font-display text-2xl font-bold text-text">{stat.value}</p>
              <p className="text-xs text-text-secondary mt-1">{stat.label}</p>
            </div>
          )
        })}
      </div>

      {/* Secondary stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-8 text-sm">
        {[
          { label: 'Faculty', value: stats.faculty ?? 0 },
          { label: 'Organisers', value: stats.organisers ?? 0 },
          { label: 'Departments', value: stats.departments ?? 0 },
          { label: 'Registrations', value: stats.registrations ?? 0 },
        ].map((item) => (
          <div key={item.label} className="bg-surface rounded-lg border border-gray-200 px-4 py-3">
            <p className="font-display text-lg font-bold text-text">{item.value}</p>
            <p className="text-xs text-text-secondary">{item.label}</p>
          </div>
        ))}
      </div>

      {actionMessage && (
        <div className="mb-6 flex items-start gap-2 p-3 rounded-md bg-primary/5 border border-primary/20 text-sm text-primary" role="status">
          <CheckCircle2 className="w-4 h-4 mt-0.5 flex-shrink-0" />
          <span>{actionMessage}</span>
        </div>
      )}

      {/* Pending approvals */}
      <section className="mb-10">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display text-lg font-semibold text-text">Programs awaiting approval</h2>
          <button
            onClick={() => loadData()}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:text-primary-dark focus-ring rounded"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
        </div>

        {pendingPrograms.length === 0 ? (
          <div className="bg-surface rounded-lg border border-gray-200 p-10 text-center">
            <CheckCircle2 className="w-10 h-10 text-success mx-auto mb-3" />
            <h3 className="font-display font-semibold text-text mb-1">All caught up</h3>
            <p className="text-sm text-text-secondary">There are no programs waiting for review.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {pendingPrograms.map((program) => (
              <div key={program.id} className="bg-surface rounded-lg border border-gray-200 p-5">
                <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
                  <div className="min-w-0">
                    <h3 className="font-display font-semibold text-text">{program.title}</h3>
                    <p className="mt-1 text-xs text-text-secondary">
                      By {program.creator_name} · {program.department_name} · {program.category_name}
                    </p>
                    <p className="mt-2 text-sm text-text-secondary line-clamp-2">{program.description}</p>
                    <p className="mt-2 text-xs text-text-secondary">
                      Starts {formatDate(program.start_date)} · Capacity {program.capacity} · {program.format}
                      {program.venue ? ` · ${program.venue}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <Link
                      to={`/programs/${program.id}`}
                      className="px-3 py-2 text-xs font-medium text-text border border-gray-300 rounded-md hover:bg-gray-50 focus-ring"
                    >
                      Preview
                    </Link>
                    <button
                      onClick={() => reviewProgram(program.id, 'approve')}
                      disabled={busyId === program.id}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-success rounded-md hover:bg-green-800 transition-colors focus-ring disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Approve
                    </button>
                    <button
                      onClick={() => reviewProgram(program.id, 'reject')}
                      disabled={busyId === program.id}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-error border border-red-200 rounded-md hover:bg-red-50 transition-colors focus-ring disabled:opacity-50"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      Reject
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Users */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display text-lg font-semibold text-text">Users</h2>
          <span className="text-xs text-text-secondary">{users.length} total</span>
        </div>
        <div className="bg-surface rounded-lg border border-gray-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-surface-soft border-b border-gray-200">
                <tr>
                  <th className="text-left font-medium text-text-secondary px-4 py-3">Name</th>
                  <th className="text-left font-medium text-text-secondary px-4 py-3 hidden md:table-cell">UID</th>
                  <th className="text-left font-medium text-text-secondary px-4 py-3 hidden sm:table-cell">Department</th>
                  <th className="text-left font-medium text-text-secondary px-4 py-3">Role</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 font-medium text-text">{u.full_name}</td>
                    <td className="px-4 py-3 text-text-secondary font-mono text-xs hidden md:table-cell">{u.uid}</td>
                    <td className="px-4 py-3 text-text-secondary hidden sm:table-cell">
                      {u.department ? `${u.department.code} — ${u.department.name}` : '—'}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`badge text-xs capitalize ${
                        u.role === 'admin'
                          ? 'bg-support/10 text-support'
                          : u.role === 'organiser'
                          ? 'bg-accent/10 text-accent'
                          : u.role === 'faculty'
                          ? 'bg-primary/10 text-primary'
                          : 'bg-gray-100 text-text-secondary'
                      }`}>
                        {u.role}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  )
}
