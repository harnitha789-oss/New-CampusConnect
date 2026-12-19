import { useState, useEffect, useCallback } from 'react'
import { Link } from 'react-router-dom'
import api from '@/services/api'
import {
  Plus, Pencil, Trash2, Send, AlertCircle, ClipboardList, CheckCircle2,
  Clock, XCircle, RefreshCw,
} from 'lucide-react'

const PUBLISHED_STATUSES = ['Registration open', 'Registration closed', 'Ongoing', 'Completed']

const statusBadge = (status) => {
  if (PUBLISHED_STATUSES.includes(status)) return 'bg-success/10 text-success'
  if (status === 'Submitted') return 'bg-warning/10 text-warning'
  if (status === 'Rejected') return 'bg-red-50 text-error'
  return 'bg-gray-100 text-text-secondary'
}

export const MyPrograms = () => {
  const [programs, setPrograms] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState(null)

  const loadPrograms = useCallback(() => {
    return api
      .get('/programs/my')
      .then((r) => setPrograms(r.data.programs || []))
      .catch((err) => setError(err?.response?.data?.message || 'Could not load your programs.'))
      .finally(() => setIsLoading(false))
  }, [])

  useEffect(() => {
    loadPrograms()
  }, [loadPrograms])

  const submitForReview = async (program) => {
    if (!window.confirm(`Submit "${program.title}" for admin approval?`)) return
    setBusyId(program.id)
    setMessage('')
    setError('')
    try {
      await api.post(`/programs/${program.id}/submit`)
      setMessage(`"${program.title}" was submitted for review.`)
      await loadPrograms()
    } catch (err) {
      setError(err?.response?.data?.message || 'Could not submit the program.')
    } finally {
      setBusyId(null)
    }
  }

  const deleteDraft = async (program) => {
    if (!window.confirm(`Delete "${program.title}"? This cannot be undone.`)) return
    setBusyId(program.id)
    setMessage('')
    setError('')
    try {
      await api.delete(`/programs/${program.id}`)
      setMessage(`"${program.title}" was deleted.`)
      await loadPrograms()
    } catch (err) {
      setError(err?.response?.data?.message || 'Could not delete the program.')
    } finally {
      setBusyId(null)
    }
  }

  const formatDate = (dateStr) =>
    dateStr ? new Date(dateStr).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : ''

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <h1 className="font-display text-2xl font-bold text-text">My programs</h1>
          <p className="mt-2 text-text-secondary">
            Drafts can be edited and submitted. Submitted programs wait for admin approval.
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

      {message && (
        <div className="mb-4 flex items-start gap-2 p-3 rounded-md bg-green-50 border border-green-200 text-sm text-success" role="status">
          <CheckCircle2 className="w-4 h-4 mt-0.5 flex-shrink-0" />
          <span>{message}</span>
        </div>
      )}
      {error && (
        <div className="mb-4 flex items-start gap-2 p-3 rounded-md bg-red-50 border border-red-200 text-sm text-error" role="alert">
          <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => <div key={i} className="h-24 bg-surface rounded-lg border border-gray-200 animate-pulse" />)}
        </div>
      ) : programs.length === 0 ? (
        <div className="bg-surface rounded-lg border border-gray-200 p-12 text-center">
          <ClipboardList className="w-10 h-10 text-text-secondary mx-auto mb-4" />
          <h3 className="font-display font-semibold text-text mb-2">No programs yet</h3>
          <p className="text-sm text-text-secondary max-w-md mx-auto mb-4">
            Create your first program to get started.
          </p>
          <Link to="/dashboard/programs/new" className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-white text-sm font-medium rounded-md hover:bg-primary-dark transition-colors focus-ring">
            <Plus className="w-4 h-4" />
            Create program
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {programs.map((program) => {
            const isEditable = ['Draft', 'Rejected'].includes(program.status)
            const isSubmitted = program.status === 'Submitted'
            const busy = busyId === program.id
            return (
              <div key={program.id} className="bg-surface rounded-lg border border-gray-200 p-5">
                <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <Link to={`/programs/${program.id}`} className="font-display font-semibold text-text hover:text-primary transition-colors">
                        {program.title}
                      </Link>
                      <span className={`badge text-xs ${statusBadge(program.status)}`}>{program.status}</span>
                    </div>
                    <p className="text-xs text-text-secondary">
                      {program.category_name} · {program.department_name} · Starts {formatDate(program.start_date)}
                    </p>
                    <p className="mt-2 text-xs text-text-secondary">
                      {program.registered_count || 0} / {program.capacity} registered
                      {program.sessions_count !== undefined ? ` · ${program.sessions_count} session${program.sessions_count === 1 ? '' : 's'}` : ''}
                      {program.registration_deadline ? ` · Deadline ${formatDate(program.registration_deadline)}` : ''}
                    </p>
                    {program.status === 'Rejected' && program.review_note && (
                      <p className="mt-2 text-xs text-error">Reviewer note: {program.review_note}</p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 flex-shrink-0">
                    {isEditable && (
                      <>
                        <Link
                          to={`/dashboard/programs/${program.id}/edit`}
                          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-text border border-gray-300 rounded-md hover:bg-gray-50 focus-ring"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          Edit
                        </Link>
                        <button
                          onClick={() => submitForReview(program)}
                          disabled={busy}
                          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-primary rounded-md hover:bg-primary-dark transition-colors focus-ring disabled:opacity-50"
                        >
                          <Send className="w-3.5 h-3.5" />
                          Submit for review
                        </button>
                        <button
                          onClick={() => deleteDraft(program)}
                          disabled={busy}
                          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-error border border-red-200 rounded-md hover:bg-red-50 transition-colors focus-ring disabled:opacity-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Delete
                        </button>
                      </>
                    )}
                    {isSubmitted && (
                      <span className="inline-flex items-center gap-1.5 text-xs text-warning font-medium">
                        <Clock className="w-3.5 h-3.5" />
                        Awaiting admin review
                      </span>
                    )}
                    {program.status === 'Cancelled' && (
                      <span className="inline-flex items-center gap-1.5 text-xs text-text-secondary">
                        <XCircle className="w-3.5 h-3.5" />
                        Cancelled
                      </span>
                    )}
                    {PUBLISHED_STATUSES.includes(program.status) && (
                      <span className="inline-flex items-center gap-1.5 text-xs text-success font-medium">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Live
                      </span>
                    )}
                    <button
                      onClick={() => loadPrograms()}
                      className="p-2 rounded-md text-text-secondary hover:text-text hover:bg-gray-100 focus-ring"
                      aria-label={`Refresh ${program.title}`}
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
