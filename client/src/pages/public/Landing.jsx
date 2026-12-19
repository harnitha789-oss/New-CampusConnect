import { Link, useNavigate } from 'react-router-dom'
import { useEffect, useState } from 'react'
import {
  Compass, Building2, Calendar, ArrowRight, Sparkles, Users, BookOpen, ShieldCheck,
} from 'lucide-react'
import api from '@/services/api'

const CARD_BORDERS = ['border-l-accent', 'border-l-support', 'border-l-primary']

const formatDate = (dateStr) => {
  if (!dateStr) return ''
  return new Date(dateStr).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
}

const formatDateRange = (start, end) => {
  if (!start) return 'Date to be announced'
  if (!end) return formatDate(start)
  const startDate = new Date(start)
  const endDate = new Date(end)
  if (startDate.toDateString() === endDate.toDateString()) return formatDate(start)
  return `${formatDate(start)} – ${formatDate(end)}`
}

const HOW_IT_WORKS = [
  {
    icon: Compass,
    title: 'Discover',
    desc: 'Search published programs by keyword, and narrow results by department, category, and format.',
  },
  {
    icon: BookOpen,
    title: 'Register',
    desc: 'Students register for open programs in a click and see every session date, time, and venue in one place.',
  },
  {
    icon: Users,
    title: 'Waitlist',
    desc: 'When a program reaches capacity, new registrations join the waitlist automatically and the earliest in line is promoted when a spot opens.',
  },
  {
    icon: Calendar,
    title: 'Coordinate',
    desc: 'Faculty and organisers draft programs with multi-session schedules and submit them for approval from one dashboard.',
  },
  {
    icon: Sparkles,
    title: 'Review',
    desc: 'Administrators approve or reject submitted programs with feedback and keep track of everything waiting for review.',
  },
  {
    icon: ShieldCheck,
    title: 'Stay secure',
    desc: 'Passwords are hashed with bcrypt, access is checked on the server for every role, and sensitive actions are recorded in an audit log.',
  },
]

export const Landing = () => {
  const navigate = useNavigate()
  const [searchQuery, setSearchQuery] = useState('')
  const [featuredPrograms, setFeaturedPrograms] = useState([])
  const [stats, setStats] = useState({ departments: null, openNow: null, seatsLeft: null, categories: null })
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)

  useEffect(() => {
    let isCurrent = true

    Promise.all([
      api.get('/programs?sort=upcoming').then((r) => r.data.programs || []),
      api.get('/departments').then((r) => r.data.departments || []),
      api.get('/categories').then((r) => r.data.categories || []),
    ])
      .then(([programs, departments, categories]) => {
        if (!isCurrent) return
        const openNow = programs.filter((p) => p.status === 'Registration open')
        const seatsLeft = openNow.reduce(
          (sum, p) => sum + Math.max(0, p.capacity - p.registered_count),
          0
        )
        setFeaturedPrograms(programs.slice(0, 3))
        setStats({
          departments: departments.length,
          openNow: openNow.length,
          seatsLeft,
          categories: categories.length,
        })
      })
      .catch(() => {
        if (isCurrent) setLoadError(true)
      })
      .finally(() => {
        if (isCurrent) setIsLoading(false)
      })

    return () => {
      isCurrent = false
    }
  }, [])

  const statCards = [
    { value: stats.departments, label: 'Departments', icon: Building2 },
    { value: stats.openNow, label: 'Programs open for registration', icon: Calendar },
    { value: stats.seatsLeft, label: 'Seats available right now', icon: Users },
    { value: stats.categories, label: 'Activity categories', icon: Sparkles },
  ]

  const show = (value) => (isLoading || value === null ? '—' : value.toLocaleString('en-IN'))

  return (
    <div>
      {/* Hero */}
      <section className="bg-surface border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 md:py-24">
          <div className="max-w-3xl mx-auto text-center">
            <h1 className="font-display text-4xl md:text-5xl lg:text-6xl font-extrabold text-text leading-tight text-balance">
              One campus.{' '}
              <span className="text-primary">Every opportunity.</span>
            </h1>
            <p className="mt-6 text-lg md:text-xl text-text-secondary max-w-2xl mx-auto text-balance">
              Discover programs, training, events, and opportunities across every department
              of your institution — all in one connected platform.
            </p>

            {/* Search */}
            <form
              onSubmit={(e) => {
                e.preventDefault()
                const q = searchQuery.trim()
                navigate(q ? `/explore?q=${encodeURIComponent(q)}` : '/explore')
              }}
              className="mt-8 max-w-xl mx-auto"
            >
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Compass className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-text-secondary" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search hackathons, workshops, training programs…"
                    className="w-full h-12 pl-10 pr-4 rounded-lg border border-gray-300 bg-surface text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary shadow-sm"
                    aria-label="Search programs"
                  />
                </div>
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 px-6 h-12 bg-primary text-white text-sm font-medium rounded-lg hover:bg-primary-dark transition-colors focus-ring shadow-sm"
                >
                  Search
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </form>

            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link
                to="/explore"
                className="inline-flex items-center gap-2 px-6 py-3 bg-primary text-white text-sm font-medium rounded-lg hover:bg-primary-dark transition-colors focus-ring shadow-sm"
              >
                <Compass className="w-4 h-4" />
                Explore opportunities
              </Link>
              <Link
                to="/departments"
                className="inline-flex items-center gap-2 px-6 py-3 bg-surface text-text text-sm font-medium rounded-lg border border-gray-300 hover:bg-gray-50 transition-colors focus-ring"
              >
                <Building2 className="w-4 h-4" />
                View departments
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Live stats */}
      <section className="bg-surface-soft border-b border-gray-200" aria-label="CampusConnect at a glance">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            {statCards.map((stat) => {
              const Icon = stat.icon
              return (
                <div key={stat.label} className="text-center">
                  <div className="inline-flex items-center justify-center w-10 h-10 rounded-lg bg-primary/10 mb-3">
                    <Icon className="w-5 h-5 text-primary" />
                  </div>
                  <p className="font-display text-2xl md:text-3xl font-bold text-text">
                    {loadError ? '—' : show(stat.value)}
                  </p>
                  <p className="text-sm text-text-secondary mt-1">{stat.label}</p>
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {/* Featured programs */}
      <section className="bg-surface">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <div className="flex items-end justify-between mb-8">
            <div>
              <h2 className="font-display text-2xl md:text-3xl font-bold text-text">
                Upcoming opportunities
              </h2>
              <p className="mt-2 text-text-secondary">
                The next programs across the institution, live from the CampusConnect calendar.
              </p>
            </div>
            <Link
              to="/explore"
              className="hidden sm:inline-flex items-center gap-1 text-sm font-medium text-primary hover:text-primary-dark transition-colors focus-ring rounded"
            >
              View all
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          {isLoading ? (
            <div className="grid md:grid-cols-3 gap-6" aria-hidden="true">
              {[0, 1, 2].map((i) => (
                <div key={i} className="rounded-lg border border-gray-200 p-5 animate-pulse">
                  <div className="h-5 w-28 bg-gray-200 rounded mb-4" />
                  <div className="h-6 w-3/4 bg-gray-200 rounded mb-3" />
                  <div className="h-4 w-1/2 bg-gray-200 rounded mb-6" />
                  <div className="h-4 w-full bg-gray-200 rounded" />
                </div>
              ))}
            </div>
          ) : loadError ? (
            <div className="rounded-lg border border-gray-200 bg-surface-soft p-8 text-center" role="alert">
              <p className="text-sm text-text-secondary">
                We couldn&apos;t load programs right now. Please refresh the page or try again shortly.
              </p>
            </div>
          ) : featuredPrograms.length === 0 ? (
            <div className="rounded-lg border border-gray-200 bg-surface-soft p-8 text-center">
              <p className="font-medium text-text mb-1">No programs are published yet</p>
              <p className="text-sm text-text-secondary">
                Check back soon — approved programs will appear here as soon as they open.
              </p>
            </div>
          ) : (
            <div className="grid md:grid-cols-3 gap-6">
              {featuredPrograms.map((program, index) => {
                const spotsLeft = Math.max(0, program.capacity - program.registered_count)
                return (
                  <Link
                    key={program.id}
                    to={`/programs/${program.id}`}
                    className={`group block bg-surface rounded-lg border border-gray-200 border-l-4 ${CARD_BORDERS[index % CARD_BORDERS.length]} p-5 hover:shadow-md transition-shadow focus-ring`}
                  >
                    <div className="flex items-center gap-2 mb-3 flex-wrap">
                      <span className="badge bg-primary/10 text-primary text-xs">
                        {program.category_name || 'Program'}
                      </span>
                      {program.status === 'Registration open' ? (
                        <span className="badge bg-green-100 text-success text-xs">Registration open</span>
                      ) : (
                        <span className="badge bg-gray-100 text-text-secondary text-xs">{program.status}</span>
                      )}
                    </div>
                    <h3 className="font-display font-semibold text-text text-lg leading-snug group-hover:text-primary transition-colors">
                      {program.title}
                    </h3>
                    <p className="mt-2 text-sm text-text-secondary">{program.department_name}</p>
                    <div className="mt-4 flex items-center justify-between gap-2 text-xs text-text-secondary">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 flex-shrink-0" />
                        {formatDateRange(program.start_date, program.end_date)}
                      </span>
                      <span>{program.format}</span>
                    </div>
                    <div className="mt-3 pt-3 border-t border-gray-100 flex items-center justify-between text-xs">
                      <span className="text-text-secondary">
                        {spotsLeft > 0 ? `${spotsLeft} of ${program.capacity} spots left` : `Full · ${program.capacity} capacity`}
                      </span>
                      <span className="inline-flex items-center gap-1 font-medium text-primary">
                        View details
                        <ArrowRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </Link>
                )
              })}
            </div>
          )}
        </div>
      </section>

      {/* How it works */}
      <section className="bg-surface-soft border-t border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <div className="text-center mb-12">
            <h2 className="font-display text-2xl md:text-3xl font-bold text-text">
              What you can do today
            </h2>
            <p className="mt-3 text-text-secondary max-w-2xl mx-auto">
              The CampusConnect foundation is live: discover programs, register with automatic
              waitlisting, and manage approvals from one place. More modules are on the roadmap.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {HOW_IT_WORKS.map((item) => {
              const Icon = item.icon
              return (
                <div key={item.title} className="bg-surface rounded-lg border border-gray-200 p-6">
                  <div className="inline-flex items-center justify-center w-10 h-10 rounded-lg bg-primary/10 mb-4">
                    <Icon className="w-5 h-5 text-primary" />
                  </div>
                  <h3 className="font-display font-semibold text-text mb-2">{item.title}</h3>
                  <p className="text-sm text-text-secondary leading-relaxed">{item.desc}</p>
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="bg-primary">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 text-center">
          <h2 className="font-display text-2xl md:text-3xl font-bold text-white">
            Ready to connect with your campus?
          </h2>
          <p className="mt-3 text-lg max-w-xl mx-auto" style={{ color: 'rgba(255,255,255,0.8)' }}>
            Join students, faculty, and administrators already using CampusConnect.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link
              to="/register"
              className="inline-flex items-center gap-2 px-6 py-3 bg-white text-primary text-sm font-semibold rounded-lg hover:bg-gray-50 transition-colors focus-ring shadow-sm"
            >
              Create an account
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/login"
              className="inline-flex items-center gap-2 px-6 py-3 bg-primary-dark text-white text-sm font-medium rounded-lg border border-white/30 hover:bg-primary-dark/80 transition-colors focus-ring"
            >
              Sign in
            </Link>
          </div>
        </div>
      </section>
    </div>
  )
}
