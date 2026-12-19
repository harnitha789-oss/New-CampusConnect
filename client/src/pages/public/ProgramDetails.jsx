import { useState, useEffect, useCallback } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import api from '@/services/api'
import { useAuth } from '@/context/AuthContext'
import { Calendar, MapPin, Users, Building2, Clock, CheckCircle2, AlertCircle, ArrowLeft, UserCheck, Award } from 'lucide-react'

export const ProgramDetails = () => {
  const { id } = useParams()
  const { isAuthenticated, user } = useAuth()
  const navigate = useNavigate()
  const [program, setProgram] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const [registration, setRegistration] = useState(null)
  const [isRegistering, setIsRegistering] = useState(false)
  const [actionMessage, setActionMessage] = useState('')

  const loadProgram = useCallback(() => {
    return api
      .get(`/programs/${id}`)
      .then((res) => {
        setProgram(res.data.program)
        setError('')
      })
      .catch(() => setError('Program not found or no longer available.'))
  }, [id])

  useEffect(() => {
    let isCurrent = true
    setIsLoading(true)
    setError('')
    setProgram(null)

    Promise.all([
      api.get(`/programs/${id}`).then((res) => {
        if (isCurrent) setProgram(res.data.program)
      }),
      isAuthenticated
        ? api.get(`/registrations/program/${id}`).then((res) => {
            if (isCurrent) setRegistration(res.data.registration || null)
          }).catch(() => {
            if (isCurrent) setRegistration(null)
          })
        : Promise.resolve(),
    ])
      .catch(() => {
        if (isCurrent) setError('Program not found or no longer available.')
      })
      .finally(() => {
        if (isCurrent) setIsLoading(false)
      })

    return () => {
      isCurrent = false
    }
  }, [id, isAuthenticated])

  const handleRegister = async () => {
    if (!isAuthenticated) {
      navigate('/login')
      return
    }
    setIsRegistering(true)
    setActionMessage('')
    try {
      const res = await api.post('/registrations', { program_id: id })
      setRegistration(res.data.registration)
      setActionMessage(
        res.data.registration.status === 'waitlisted'
          ? 'You are on the waitlist. We will notify you if a spot opens up.'
          : 'Registration confirmed. You can view it in your dashboard.'
      )
      loadProgram()
    } catch (err) {
      const message = err?.response?.data?.message
      setActionMessage(message || 'Registration failed. Please try again.')
    } finally {
      setIsRegistering(false)
    }
  }

  const handleCancel = async () => {
    if (!registration) return
    setIsRegistering(true)
    setActionMessage('')
    try {
      await api.delete(`/registrations/${registration.id}`)
      setRegistration(null)
      setActionMessage('Your registration has been cancelled.')
      loadProgram()
    } catch (err) {
      const message = err?.response?.data?.message
      setActionMessage(message || 'Could not cancel registration. Please try again.')
    } finally {
      setIsRegistering(false)
    }
  }

  const formatDate = (dateStr) => {
    if (!dateStr) return ''
    return new Date(dateStr).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })
  }

  if (isLoading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12">
        <div className="animate-pulse space-y-4">
          <div className="h-4 bg-gray-200 rounded w-32"></div>
          <div className="h-8 bg-gray-200 rounded w-3/4"></div>
          <div className="h-4 bg-gray-200 rounded w-1/2"></div>
          <div className="h-40 bg-gray-200 rounded"></div>
        </div>
      </div>
    )
  }

  if (error || !program) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center">
        <AlertCircle className="w-12 h-12 text-error mx-auto mb-4" />
        <h1 className="font-display text-xl font-semibold text-text mb-2">Program not available</h1>
        <p className="text-text-secondary mb-6">{error || 'This program could not be found.'}</p>
        <Link to="/explore" className="inline-flex items-center gap-2 px-5 py-2.5 bg-primary text-white text-sm font-medium rounded-md hover:bg-primary-dark transition-colors focus-ring">
          Explore other programs
        </Link>
      </div>
    )
  }

  const spotsLeft = Math.max(0, program.capacity - program.registered_count)
  const isFull = spotsLeft <= 0
  const isOpen = program.status === 'Registration open' && !isFull
  const isStudent = user?.role === 'student'

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <Link to="/explore" className="inline-flex items-center gap-1.5 text-sm text-text-secondary hover:text-primary mb-6 focus-ring rounded">
        <ArrowLeft className="w-4 h-4" />
        Back to explore
      </Link>

      <div className="grid lg:grid-cols-3 gap-8">
        {/* Main content */}
        <div className="lg:col-span-2 space-y-8">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <span className="badge bg-primary/10 text-primary">{program.category_name || 'General'}</span>
              <span className={`badge ${isOpen ? 'bg-success/10 text-success' : 'bg-gray-100 text-text-secondary'}`}>
                {program.status}
              </span>
            </div>
            <h1 className="font-display text-2xl md:text-3xl font-bold text-text leading-tight">
              {program.title}
            </h1>
            {program.department_name && (
              <p className="mt-3 inline-flex items-center gap-1.5 text-sm text-text-secondary">
                <Building2 className="w-4 h-4" />
                {program.department_name}
              </p>
            )}
          </div>

          <div className="text-sm text-text-secondary leading-relaxed whitespace-pre-line">
            {program.description}
          </div>

          {program.learning_objectives && (
            <section>
              <h2 className="font-display text-lg font-semibold text-text mb-3">What you will learn</h2>
              <div className="flex items-start gap-2 text-sm text-text-secondary whitespace-pre-line">
                <CheckCircle2 className="w-4 h-4 text-success mt-0.5 flex-shrink-0" />
                <span>{program.learning_objectives}</span>
              </div>
            </section>
          )}

          {program.prerequisites && (
            <section>
              <h2 className="font-display text-lg font-semibold text-text mb-3">Prerequisites</h2>
              <p className="text-sm text-text-secondary whitespace-pre-line">{program.prerequisites}</p>
            </section>
          )}

          {program.eligibility && (
            <section>
              <h2 className="font-display text-lg font-semibold text-text mb-3">Eligibility</h2>
              <p className="text-sm text-text-secondary whitespace-pre-line">{program.eligibility}</p>
            </section>
          )}

          {program.sessions && program.sessions.length > 0 && (
            <section>
              <h2 className="font-display text-lg font-semibold text-text mb-3">Session schedule</h2>
              <div className="space-y-2">
                {program.sessions.map((session, index) => (
                  <div key={session.id} className="flex gap-3 bg-surface rounded-lg border border-gray-200 p-4">
                    <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-sm font-semibold text-primary">
                      {index + 1}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-text text-sm">{session.title}</p>
                      <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-text-secondary">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5" />
                          {formatDate(session.session_date)}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" />
                          {session.start_time} – {session.end_time}
                        </span>
                        {session.trainer_name && (
                          <span className="inline-flex items-center gap-1">
                            <UserCheck className="w-3.5 h-3.5" />
                            {session.trainer_name}
                          </span>
                        )}
                        {session.venue && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5" />
                            {session.venue}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* Sidebar */}
        <aside className="space-y-4">
          <div className="bg-surface rounded-lg border border-gray-200 p-5 lg:sticky lg:top-20">
            <div className="space-y-3 text-sm">
              <div className="flex items-start gap-2.5">
                <Calendar className="w-4 h-4 text-text-secondary mt-0.5 flex-shrink-0" />
                <div>
                  <p className="font-medium text-text">{formatDate(program.start_date)}</p>
                  {program.end_date && program.end_date !== program.start_date && (
                    <p className="text-xs text-text-secondary">Ends {formatDate(program.end_date)}</p>
                  )}
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-text-secondary mt-0.5 flex-shrink-0" />
                <div>
                  <p className="font-medium text-text">{program.format}</p>
                  {program.venue && <p className="text-xs text-text-secondary">{program.venue}</p>}
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Users className="w-4 h-4 text-text-secondary mt-0.5 flex-shrink-0" />
                <div>
                  <p className="font-medium text-text">
                    {isFull ? 'Program full' : `${spotsLeft} of ${program.capacity} spots left`}
                  </p>
                  <p className="text-xs text-text-secondary">{program.registered_count} registered</p>
                </div>
              </div>
              {program.trainer_name && (
                <div className="flex items-start gap-2.5">
                  <UserCheck className="w-4 h-4 text-text-secondary mt-0.5 flex-shrink-0" />
                  <div>
                    <p className="font-medium text-text">{program.trainer_name}</p>
                    <p className="text-xs text-text-secondary">Trainer</p>
                  </div>
                </div>
              )}
              {program.registration_deadline && (
                <div className="flex items-start gap-2.5">
                  <Clock className="w-4 h-4 text-text-secondary mt-0.5 flex-shrink-0" />
                  <div>
                    <p className="font-medium text-text">{formatDate(program.registration_deadline)}</p>
                    <p className="text-xs text-text-secondary">Registration deadline</p>
                  </div>
                </div>
              )}
            </div>

            <div className="mt-5 pt-5 border-t border-gray-200">
              {actionMessage && (
                <div className="mb-3 flex items-start gap-2 p-2.5 rounded-md bg-primary/5 border border-primary/20 text-xs text-primary" role="status">
                  <AlertCircle className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" />
                  <span>{actionMessage}</span>
                </div>
              )}

              {registration ? (
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-sm font-medium text-success">
                    <CheckCircle2 className="w-4 h-4" />
                    {registration.status === 'waitlisted' ? 'You are on the waitlist' : 'You are registered'}
                  </div>
                  <button
                    onClick={handleCancel}
                    disabled={isRegistering}
                    className="w-full px-4 py-2 text-sm font-medium text-error border border-red-200 rounded-md hover:bg-red-50 transition-colors focus-ring disabled:opacity-50"
                  >
                    {isRegistering ? 'Cancelling…' : 'Cancel registration'}
                  </button>
                </div>
              ) : !isAuthenticated ? (
                <Link
                  to="/login"
                  className="block w-full text-center px-4 py-2.5 bg-primary text-white text-sm font-medium rounded-md hover:bg-primary-dark transition-colors focus-ring"
                >
                  Sign in to register
                </Link>
              ) : !isStudent ? (
                <p className="text-xs text-text-secondary text-center">
                  Only students can register for programs.
                </p>
              ) : isOpen ? (
                <button
                  onClick={handleRegister}
                  disabled={isRegistering}
                  className="w-full px-4 py-2.5 bg-primary text-white text-sm font-medium rounded-md hover:bg-primary-dark transition-colors focus-ring disabled:opacity-50 inline-flex items-center justify-center gap-2"
                >
                  {isRegistering ? (
                    <span className="inline-block w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  ) : (
                    <>
                      <Award className="w-4 h-4" />
                      Register now
                    </>
                  )}
                </button>
              ) : (
                <button
                  disabled
                  className="w-full px-4 py-2.5 bg-gray-100 text-text-secondary text-sm font-medium rounded-md cursor-not-allowed"
                >
                  {isFull ? 'Program full' : 'Registration closed'}
                </button>
              )}
            </div>
          </div>
        </aside>
      </div>
    </div>
  )
}
