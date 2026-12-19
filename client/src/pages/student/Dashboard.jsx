import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '@/context/AuthContext'
import api from '@/services/api'
import { Calendar, ArrowRight, Clock, MapPin, BookOpen, User, CheckCircle2, AlertCircle } from 'lucide-react'

export const StudentDashboard = () => {
  const { user } = useAuth()
  const [registrations, setRegistrations] = useState([])
  const [openPrograms, setOpenPrograms] = useState([])
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    let isCurrent = true
    Promise.all([
      api.get('/registrations/my').then((r) => r.data.registrations || []).catch(() => []),
      api.get('/programs?sort=upcoming').then((r) => r.data.programs || []).catch(() => []),
    ])
      .then(([regs, programs]) => {
        if (!isCurrent) return
        setRegistrations(regs)
        setOpenPrograms(programs.filter((p) => p.status === 'Registration open'))
      })
      .finally(() => {
        if (isCurrent) setIsLoading(false)
      })
    return () => {
      isCurrent = false
    }
  }, [])

  const registered = registrations.filter((r) => r.status === 'registered')
  const waitlisted = registrations.filter((r) => r.status === 'waitlisted')
  const upcoming = registered.filter((r) => r.start_date && new Date(r.start_date) >= new Date())
  const nextUpcoming = upcoming[0]

  const formatDate = (dateStr) =>
    dateStr ? new Date(dateStr).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : ''

  const stats = [
    { label: 'Registered programs', value: registered.length, icon: Calendar, color: 'text-primary bg-primary/10' },
    { label: 'Waitlisted', value: waitlisted.length, icon: Clock, color: 'text-warning bg-warning/10' },
    { label: 'Upcoming', value: upcoming.length, icon: CheckCircle2, color: 'text-success bg-success/10' },
    { label: 'Open for registration', value: openPrograms.length, icon: BookOpen, color: 'text-support bg-support/10' },
  ]

  return (
    <div>
      {/* Welcome */}
      <div className="mb-8">
        <h1 className="font-display text-2xl md:text-3xl font-bold text-text">
          Welcome back, {user?.full_name?.split(' ')[0] || 'Student'}
        </h1>
        <p className="mt-2 text-text-secondary">
          Here's what's happening with your programs and opportunities.
        </p>
      </div>

      {/* Stats */}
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

      {nextUpcoming && (
        <div className="mb-8 flex items-start gap-3 bg-primary/5 border border-primary/20 rounded-lg p-4">
          <Calendar className="w-5 h-5 text-primary mt-0.5 flex-shrink-0" />
          <div className="text-sm">
            <p className="font-medium text-text">Next up: {nextUpcoming.program_title}</p>
            <p className="text-text-secondary text-xs mt-0.5">
              {formatDate(nextUpcoming.start_date)}
              {nextUpcoming.venue ? ` · ${nextUpcoming.venue}` : ''}
              {nextUpcoming.format ? ` · ${nextUpcoming.format}` : ''}
            </p>
          </div>
        </div>
      )}

      <div className="grid lg:grid-cols-2 gap-8">
        {/* My registrations */}
        <section>
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-lg font-semibold text-text">My registrations</h2>
          </div>
          {isLoading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => <div key={i} className="h-20 bg-surface rounded-lg border border-gray-200 animate-pulse" />)}
            </div>
          ) : registrations.length === 0 ? (
            <div className="bg-surface rounded-lg border border-gray-200 p-8 text-center">
              <Calendar className="w-8 h-8 text-text-secondary mx-auto mb-3" />
              <p className="text-sm text-text-secondary mb-3">You haven't registered for any programs yet.</p>
              <Link to="/explore" className="text-sm font-medium text-primary hover:text-primary-dark">
                Explore opportunities
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {registrations.map((reg) => (
                <Link
                  key={reg.id}
                  to={`/programs/${reg.program_id}`}
                  className="flex items-center gap-3 bg-surface rounded-lg border border-gray-200 p-4 hover:shadow-sm transition-shadow focus-ring"
                >
                  <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                    <Calendar className="w-5 h-5 text-primary" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-sm text-text truncate">{reg.program_title}</p>
                    <p className="text-xs text-text-secondary mt-0.5">
                      {formatDate(reg.start_date)}{reg.format ? ` · ${reg.format}` : ''}
                    </p>
                  </div>
                  <span className={`badge text-xs flex-shrink-0 ${
                    reg.status === 'registered' ? 'bg-success/10 text-success' : 'bg-warning/10 text-warning'
                  }`}>
                    {reg.status}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* Upcoming opportunities */}
        <section>
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-lg font-semibold text-text">Open for registration</h2>
            <Link to="/explore" className="text-sm font-medium text-primary hover:text-primary-dark inline-flex items-center gap-1">
              Explore <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          {isLoading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => <div key={i} className="h-20 bg-surface rounded-lg border border-gray-200 animate-pulse" />)}
            </div>
          ) : openPrograms.length === 0 ? (
            <div className="bg-surface rounded-lg border border-gray-200 p-8 text-center">
              <AlertCircle className="w-8 h-8 text-text-secondary mx-auto mb-3" />
              <p className="text-sm text-text-secondary">No programs are open for registration right now.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {openPrograms.slice(0, 6).map((program) => (
                <Link
                  key={program.id}
                  to={`/programs/${program.id}`}
                  className="block bg-surface rounded-lg border border-gray-200 border-l-4 border-l-accent p-4 hover:shadow-sm transition-shadow focus-ring"
                >
                  <span className="badge bg-primary/10 text-primary text-xs">{program.category_name || 'Program'}</span>
                  <p className="font-medium text-sm text-text mt-2">{program.title}</p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-text-secondary">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5" />
                      {formatDate(program.start_date)}
                    </span>
                    {program.venue && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5" />
                        {program.venue}
                      </span>
                    )}
                    <span>{program.format}</span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Quick links */}
      <section className="mt-8">
        <h2 className="font-display text-lg font-semibold text-text mb-4">Quick access</h2>
        <div className="grid sm:grid-cols-2 gap-4">
          {[
            { to: '/explore', icon: BookOpen, title: 'Explore programs', desc: 'Browse every opportunity across all departments' },
            { to: '/dashboard/profile', icon: User, title: 'My profile', desc: 'View and update your account details' },
          ].map((link) => {
            const Icon = link.icon
            return (
              <Link
                key={link.to}
                to={link.to}
                className="bg-surface rounded-lg border border-gray-200 p-5 hover:shadow-md transition-shadow focus-ring"
              >
                <div className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-primary/10 mb-3">
                  <Icon className="w-4 h-4 text-primary" />
                </div>
                <h3 className="font-display font-semibold text-text text-sm">{link.title}</h3>
                <p className="mt-1 text-xs text-text-secondary">{link.desc}</p>
              </Link>
            )
          })}
        </div>
      </section>
    </div>
  )
}
