import { useState, useEffect, useCallback } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '@/context/AuthContext'
import api from '@/services/api'
import { ArrowLeft, Plus, Trash2, AlertCircle, Save, Send, Calendar, Clock } from 'lucide-react'

const FORMATS = ['On campus', 'Online', 'Hybrid']

const emptySession = () => ({
  title: '',
  session_date: '',
  start_time: '10:00',
  end_time: '12:00',
  venue: '',
  trainer_name: '',
})

const emptyForm = {
  title: '',
  description: '',
  category_id: '',
  department_id: '',
  format: 'On campus',
  venue: '',
  start_date: '',
  end_date: '',
  registration_deadline: '',
  capacity: '30',
  learning_objectives: '',
  prerequisites: '',
  eligibility: '',
  trainer_name: '',
  contact_details: '',
}

const toDateInput = (value) => {
  if (!value) return ''
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return ''
  return d.toISOString().slice(0, 10)
}

const toTimeInput = (value) => {
  if (!value) return ''
  return String(value).slice(0, 5)
}

export const ProgramForm = () => {
  const { id } = useParams()
  const isEdit = Boolean(id)
  const { user } = useAuth()
  const navigate = useNavigate()

  const [form, setForm] = useState(emptyForm)
  const [sessions, setSessions] = useState([])
  const [departments, setDepartments] = useState([])
  const [categories, setCategories] = useState([])
  const [isLoading, setIsLoading] = useState(isEdit)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState('')
  const isAdmin = user?.role === 'admin'

  useEffect(() => {
    let isCurrent = true
    Promise.all([
      api.get('/departments').then((r) => r.data.departments || []).catch(() => []),
      api.get('/categories').then((r) => r.data.categories || []).catch(() => []),
    ]).then(([depts, cats]) => {
      if (!isCurrent) return
      setDepartments(depts)
      setCategories(cats)
    })
    return () => {
      isCurrent = false
    }
  }, [])

  // Default the department for non-admin staff to their own department
  useEffect(() => {
    if (!isEdit && !isAdmin && user?.department_id) {
      setForm((prev) => (prev.department_id ? prev : { ...prev, department_id: user.department_id }))
    }
  }, [isEdit, isAdmin, user])

  const loadProgram = useCallback(async () => {
    try {
      const res = await api.get(`/programs/${id}`)
      const p = res.data.program
      setForm({
        title: p.title || '',
        description: p.description || '',
        category_id: p.category_id || '',
        department_id: p.department_id || '',
        format: p.format || 'On campus',
        venue: p.venue || '',
        start_date: toDateInput(p.start_date),
        end_date: toDateInput(p.end_date),
        registration_deadline: toDateInput(p.registration_deadline),
        capacity: String(p.capacity ?? ''),
        learning_objectives: p.learning_objectives || '',
        prerequisites: p.prerequisites || '',
        eligibility: p.eligibility || '',
        trainer_name: p.trainer_name || '',
        contact_details: p.contact_details || '',
      })
      setSessions(
        (p.sessions || []).map((s) => ({
          title: s.title || '',
          session_date: toDateInput(s.session_date),
          start_time: toTimeInput(s.start_time) || '10:00',
          end_time: toTimeInput(s.end_time) || '12:00',
          venue: s.venue || '',
          trainer_name: s.trainer_name || '',
        }))
      )
    } catch (err) {
      setError(err?.response?.data?.message || 'Could not load this program.')
    } finally {
      setIsLoading(false)
    }
  }, [id])

  useEffect(() => {
    if (isEdit) loadProgram()
  }, [isEdit, loadProgram])

  const update = (field, value) => setForm((prev) => ({ ...prev, [field]: value }))

  const updateSession = (index, field, value) => {
    setSessions((prev) => prev.map((s, i) => (i === index ? { ...s, [field]: value } : s)))
  }

  const addSession = () => setSessions((prev) => [...prev, emptySession()])
  const removeSession = (index) => setSessions((prev) => prev.filter((_, i) => i !== index))

  const buildPayload = () => ({
    title: form.title.trim(),
    description: form.description.trim(),
    category_id: form.category_id,
    department_id: form.department_id,
    format: form.format,
    venue: form.venue.trim() || undefined,
    start_date: form.start_date,
    end_date: form.end_date || undefined,
    registration_deadline: form.registration_deadline || undefined,
    capacity: parseInt(form.capacity, 10),
    learning_objectives: form.learning_objectives.trim() || undefined,
    prerequisites: form.prerequisites.trim() || undefined,
    eligibility: form.eligibility.trim() || undefined,
    trainer_name: form.trainer_name.trim() || undefined,
    contact_details: form.contact_details.trim() || undefined,
    sessions: sessions
      .filter((s) => s.title.trim() && s.session_date)
      .map((s) => ({
        title: s.title.trim(),
        session_date: s.session_date,
        start_time: s.start_time,
        end_time: s.end_time,
        venue: s.venue.trim() || undefined,
        trainer_name: s.trainer_name.trim() || undefined,
      })),
  })

  const validate = () => {
    if (!form.title.trim()) return 'Please enter a program title.'
    if (form.title.trim().length < 5) return 'Title must be at least 5 characters long.'
    if (!form.description.trim()) return 'Please enter a description.'
    if (!form.category_id) return 'Please choose a category.'
    if (!form.department_id) return 'Please choose a department.'
    if (!form.start_date) return 'Please choose a start date.'
    if (form.end_date && form.end_date < form.start_date) return 'End date cannot be before the start date.'
    if (form.registration_deadline && form.registration_deadline >= form.start_date) {
      return 'Registration deadline must be before the start date.'
    }
    const cap = parseInt(form.capacity, 10)
    if (!Number.isFinite(cap) || cap < 1) return 'Capacity must be a whole number of at least 1.'
    const incomplete = sessions.findIndex((s) => !s.title.trim() || !s.session_date)
    if (incomplete !== -1) return `Session ${incomplete + 1} needs a title and a date.`
    const badTime = sessions.findIndex((s) => s.start_time && s.end_time && s.end_time <= s.start_time)
    if (badTime !== -1) return `Session ${badTime + 1} end time must be after its start time.`
    return ''
  }

  const handleSave = async (submitAfter) => {
    const validationError = validate()
    if (validationError) {
      setError(validationError)
      window.scrollTo({ top: 0, behavior: 'smooth' })
      return
    }
    setError('')
    setIsSaving(true)
    try {
      const payload = buildPayload()
      const res = isEdit
        ? await api.put(`/programs/${id}`, payload)
        : await api.post('/programs', payload)
      const programId = res.data.program?.id || id
      if (submitAfter) {
        await api.post(`/programs/${programId}/submit`)
      }
      navigate('/dashboard/programs', { replace: true })
    } catch (err) {
      const errors = err?.response?.data?.errors
      const message = err?.response?.data?.message
      const detail = Array.isArray(errors) && errors.length > 0 ? errors[0].message || errors[0].msg : ''
      setError(detail || message || 'Could not save the program. Please check the form and try again.')
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } finally {
      setIsSaving(false)
    }
  }

  if (isLoading) {
    return (
      <div className="max-w-3xl animate-pulse space-y-4">
        <div className="h-8 bg-gray-200 rounded w-1/2"></div>
        <div className="h-4 bg-gray-200 rounded w-1/3"></div>
        <div className="h-96 bg-surface rounded-lg border border-gray-200"></div>
      </div>
    )
  }

  if (!isAdmin && !user?.department_id) {
    return (
      <div className="max-w-lg mx-auto bg-surface rounded-lg border border-gray-200 p-8 text-center">
        <AlertCircle className="w-10 h-10 text-warning mx-auto mb-3" />
        <h2 className="font-display text-lg font-semibold text-text mb-2">No department assigned</h2>
        <p className="text-sm text-text-secondary mb-5">
          Your account is not linked to a department yet. Ask an administrator to assign one before you create a program.
        </p>
        <Link to="/dashboard/programs" className="text-sm font-medium text-primary hover:text-primary-dark">
          Back to my programs
        </Link>
      </div>
    )
  }

  return (
    <div className="max-w-3xl">
      <Link to="/dashboard/programs" className="inline-flex items-center gap-1.5 text-sm text-text-secondary hover:text-primary mb-4 focus-ring rounded">
        <ArrowLeft className="w-4 h-4" />
        Back to my programs
      </Link>

      <div className="mb-6">
        <h1 className="font-display text-2xl font-bold text-text">
          {isEdit ? 'Edit program' : 'Create a program'}
        </h1>
        <p className="mt-2 text-text-secondary">
          Save a draft, then submit it for admin approval. It becomes visible to students once approved.
        </p>
      </div>

      {error && (
        <div className="mb-5 flex items-start gap-2 p-3 rounded-md bg-red-50 border border-red-200 text-sm text-error" role="alert">
          <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form
        onSubmit={(e) => { e.preventDefault(); handleSave(false) }}
        className="space-y-6"
        noValidate
      >
        {/* Basics */}
        <section className="bg-surface rounded-lg border border-gray-200 p-5 sm:p-6 space-y-4">
          <h2 className="font-display text-lg font-semibold text-text">Basics</h2>

          <div>
            <label htmlFor="title" className="label">Program title</label>
            <input
              id="title"
              type="text"
              value={form.title}
              onChange={(e) => update('title', e.target.value)}
              maxLength={150}
              required
              className="input"
              placeholder="e.g. Full-Stack Web Development Bootcamp"
            />
          </div>

          <div>
            <label htmlFor="description" className="label">Description</label>
            <textarea
              id="description"
              value={form.description}
              onChange={(e) => update('description', e.target.value)}
              rows={4}
              required
              className="input h-auto resize-y py-2"
              placeholder="What is this program about? Who is it for?"
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="category_id" className="label">Category</label>
              <select
                id="category_id"
                value={form.category_id}
                onChange={(e) => update('category_id', e.target.value)}
                required
                className="input"
              >
                <option value="">Select a category</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="department_id" className="label">Department</label>
              <select
                id="department_id"
                value={form.department_id}
                onChange={(e) => update('department_id', e.target.value)}
                required
                disabled={!isAdmin && Boolean(user?.department_id)}
                className="input disabled:bg-gray-50"
              >
                <option value="">Select a department</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>{d.code} — {d.name}</option>
                ))}
              </select>
              {!isAdmin && (
                <p className="mt-1 text-xs text-text-secondary">
                  Programs are created for your own department.
                </p>
              )}
            </div>
          </div>
        </section>

        {/* Schedule & venue */}
        <section className="bg-surface rounded-lg border border-gray-200 p-5 sm:p-6 space-y-4">
          <h2 className="font-display text-lg font-semibold text-text">Schedule &amp; venue</h2>

          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="start_date" className="label">Start date</label>
              <input
                id="start_date"
                type="date"
                value={form.start_date}
                onChange={(e) => update('start_date', e.target.value)}
                required
                className="input"
              />
            </div>
            <div>
              <label htmlFor="end_date" className="label">End date <span className="text-text-secondary font-normal">(optional)</span></label>
              <input
                id="end_date"
                type="date"
                value={form.end_date}
                onChange={(e) => update('end_date', e.target.value)}
                className="input"
              />
            </div>
            <div>
              <label htmlFor="registration_deadline" className="label">Registration deadline</label>
              <input
                id="registration_deadline"
                type="date"
                value={form.registration_deadline}
                onChange={(e) => update('registration_deadline', e.target.value)}
                className="input"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="format" className="label">Format</label>
              <select
                id="format"
                value={form.format}
                onChange={(e) => update('format', e.target.value)}
                className="input"
              >
                {FORMATS.map((f) => <option key={f} value={f}>{f}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="venue" className="label">Venue <span className="text-text-secondary font-normal">(optional)</span></label>
              <input
                id="venue"
                type="text"
                value={form.venue}
                onChange={(e) => update('venue', e.target.value)}
                className="input"
                placeholder="e.g. Seminar Hall, Block A"
              />
            </div>
            <div>
              <label htmlFor="capacity" className="label">Capacity</label>
              <input
                id="capacity"
                type="number"
                min="1"
                max="100000"
                value={form.capacity}
                onChange={(e) => update('capacity', e.target.value)}
                required
                className="input"
              />
            </div>
          </div>
        </section>

        {/* Details */}
        <section className="bg-surface rounded-lg border border-gray-200 p-5 sm:p-6 space-y-4">
          <h2 className="font-display text-lg font-semibold text-text">Details</h2>

          <div>
            <label htmlFor="learning_objectives" className="label">What participants will learn <span className="text-text-secondary font-normal">(optional)</span></label>
            <textarea
              id="learning_objectives"
              value={form.learning_objectives}
              onChange={(e) => update('learning_objectives', e.target.value)}
              rows={3}
              className="input h-auto resize-y py-2"
              placeholder="List the key outcomes, one per line"
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="prerequisites" className="label">Prerequisites <span className="text-text-secondary font-normal">(optional)</span></label>
              <textarea
                id="prerequisites"
                value={form.prerequisites}
                onChange={(e) => update('prerequisites', e.target.value)}
                rows={2}
                className="input h-auto resize-y py-2"
                placeholder="Prior knowledge or tools required"
              />
            </div>
            <div>
              <label htmlFor="eligibility" className="label">Eligibility <span className="text-text-secondary font-normal">(optional)</span></label>
              <textarea
                id="eligibility"
                value={form.eligibility}
                onChange={(e) => update('eligibility', e.target.value)}
                rows={2}
                className="input h-auto resize-y py-2"
                placeholder="e.g. Open to all students, years 2–4"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="trainer_name" className="label">Lead trainer / speaker <span className="text-text-secondary font-normal">(optional)</span></label>
              <input
                id="trainer_name"
                type="text"
                value={form.trainer_name}
                onChange={(e) => update('trainer_name', e.target.value)}
                className="input"
                placeholder="Name or organisation"
              />
            </div>
            <div>
              <label htmlFor="contact_details" className="label">Contact details <span className="text-text-secondary font-normal">(optional)</span></label>
              <input
                id="contact_details"
                type="text"
                value={form.contact_details}
                onChange={(e) => update('contact_details', e.target.value)}
                className="input"
                placeholder="Email or phone for queries"
              />
            </div>
          </div>
        </section>

        {/* Sessions */}
        <section className="bg-surface rounded-lg border border-gray-200 p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-semibold text-text">Sessions <span className="text-text-secondary font-normal text-sm">(optional)</span></h2>
              <p className="text-xs text-text-secondary mt-0.5">Break a multi-day program into individual sessions.</p>
            </div>
            <button
              type="button"
              onClick={addSession}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-primary border border-primary/30 rounded-md hover:bg-primary/5 transition-colors focus-ring flex-shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              Add session
            </button>
          </div>

          {sessions.length === 0 ? (
            <p className="text-sm text-text-secondary">
              No sessions added. You can add sessions now or keep the program as a single event.
            </p>
          ) : (
            <div className="space-y-4">
              {sessions.map((session, index) => (
                <div key={index} className="rounded-md border border-gray-200 bg-surface-soft p-4">
                  <div className="flex items-center justify-between mb-3">
                    <p className="text-sm font-medium text-text inline-flex items-center gap-1.5">
                      <Calendar className="w-4 h-4 text-primary" />
                      Session {index + 1}
                    </p>
                    <button
                      type="button"
                      onClick={() => removeSession(index)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-error hover:text-red-700 focus-ring rounded"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Remove
                    </button>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-3">
                    <div className="sm:col-span-2">
                      <label htmlFor={`session-title-${index}`} className="label text-xs">Session title</label>
                      <input
                        id={`session-title-${index}`}
                        type="text"
                        value={session.title}
                        onChange={(e) => updateSession(index, 'title', e.target.value)}
                        className="input h-9 text-sm"
                        placeholder="e.g. Introduction & setup"
                      />
                    </div>
                    <div>
                      <label htmlFor={`session-date-${index}`} className="label text-xs">Date</label>
                      <input
                        id={`session-date-${index}`}
                        type="date"
                        value={session.session_date}
                        onChange={(e) => updateSession(index, 'session_date', e.target.value)}
                        className="input h-9 text-sm"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label htmlFor={`session-start-${index}`} className="label text-xs">Start</label>
                        <div className="relative">
                          <Clock className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-text-secondary pointer-events-none" />
                          <input
                            id={`session-start-${index}`}
                            type="time"
                            value={session.start_time}
                            onChange={(e) => updateSession(index, 'start_time', e.target.value)}
                            className="input h-9 text-sm pl-8"
                          />
                        </div>
                      </div>
                      <div>
                        <label htmlFor={`session-end-${index}`} className="label text-xs">End</label>
                        <div className="relative">
                          <Clock className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-text-secondary pointer-events-none" />
                          <input
                            id={`session-end-${index}`}
                            type="time"
                            value={session.end_time}
                            onChange={(e) => updateSession(index, 'end_time', e.target.value)}
                            className="input h-9 text-sm pl-8"
                          />
                        </div>
                      </div>
                    </div>
                    <div>
                      <label htmlFor={`session-venue-${index}`} className="label text-xs">Venue <span className="text-text-secondary font-normal">(optional)</span></label>
                      <input
                        id={`session-venue-${index}`}
                        type="text"
                        value={session.venue}
                        onChange={(e) => updateSession(index, 'venue', e.target.value)}
                        className="input h-9 text-sm"
                        placeholder="Room / hall"
                      />
                    </div>
                    <div>
                      <label htmlFor={`session-trainer-${index}`} className="label text-xs">Trainer <span className="text-text-secondary font-normal">(optional)</span></label>
                      <input
                        id={`session-trainer-${index}`}
                        type="text"
                        value={session.trainer_name}
                        onChange={(e) => updateSession(index, 'trainer_name', e.target.value)}
                        className="input h-9 text-sm"
                        placeholder="Trainer name"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Actions */}
        <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-3 pb-8">
          <Link
            to="/dashboard/programs"
            className="inline-flex items-center justify-center px-4 py-2.5 text-sm font-medium text-text border border-gray-300 rounded-md hover:bg-gray-50 transition-colors focus-ring"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={isSaving}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-text bg-surface border border-gray-300 rounded-md hover:bg-gray-50 transition-colors focus-ring disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            {isSaving ? 'Saving…' : 'Save as draft'}
          </button>
          <button
            type="button"
            onClick={() => handleSave(true)}
            disabled={isSaving}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-primary rounded-md hover:bg-primary-dark transition-colors focus-ring shadow-sm disabled:opacity-50"
          >
            <Send className="w-4 h-4" />
            {isSaving ? 'Saving…' : 'Save & submit for review'}
          </button>
        </div>
      </form>
    </div>
  )
}
