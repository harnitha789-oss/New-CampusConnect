import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '@/context/AuthContext'
import api from '@/services/api'
import { UserPlus, Hash, Lock, User, Building2, AlertCircle, ArrowRight, GraduationCap } from 'lucide-react'

export const Register = () => {
  const [formData, setFormData] = useState({
    full_name: '',
    uid: '',
    password: '',
    confirmPassword: '',
    role: 'student',
    department_id: '',
    academic_year: '1',
  })
  const [departments, setDepartments] = useState([])
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const { register } = useAuth()
  const navigate = useNavigate()

  useEffect(() => {
    api
      .get('/departments')
      .then((res) => setDepartments(res.data.departments || []))
      .catch(() => {})
  }, [])

  const update = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    if (formData.password !== formData.confirmPassword) {
      setError('Passwords do not match.')
      return
    }
    if (formData.password.length < 8) {
      setError('Password must be at least 8 characters long.')
      return
    }

    setIsSubmitting(true)
    try {
      await register({
        full_name: formData.full_name,
        uid: formData.uid.trim(),
        password: formData.password,
        role: formData.role,
        department_id: formData.department_id || undefined,
        academic_year: formData.role === 'student' ? parseInt(formData.academic_year, 10) : undefined,
      })
      navigate('/dashboard')
    } catch (err) {
      const message = err?.response?.data?.message
      setError(message || 'Registration failed. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4 py-12 bg-surface-soft">
      <div className="w-full max-w-lg">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-primary mb-4">
            <UserPlus className="w-6 h-6 text-white" />
          </div>
          <h1 className="font-display text-2xl font-bold text-text">Create your account</h1>
          <p className="mt-2 text-text-secondary">Join CampusConnect and discover every opportunity.</p>
        </div>

        <div className="bg-surface rounded-lg border border-gray-200 p-6 sm:p-8 shadow-sm">
          {error && (
            <div className="mb-4 flex items-start gap-2 p-3 rounded-md bg-red-50 border border-red-200 text-sm text-error" role="alert">
              <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="full_name" className="label">Full name</label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-secondary" />
                <input
                  id="full_name"
                  type="text"
                  value={formData.full_name}
                  onChange={(e) => update('full_name', e.target.value)}
                  required
                  autoComplete="name"
                  placeholder="Your full name"
                  className="input pl-10"
                />
              </div>
            </div>

            <div>
              <label htmlFor="uid" className="label">UID</label>
              <div className="relative">
                <Hash className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-secondary" />
                <input
                  id="uid"
                  type="text"
                  value={formData.uid}
                  onChange={(e) => update('uid', e.target.value)}
                  required
                  autoComplete="username"
                  placeholder="e.g. STU2026001"
                  className="input pl-10 uppercase"
                />
              </div>
              <p className="mt-1 text-xs text-text-secondary">3–32 characters (letters, numbers, ., _, or -).</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="role" className="label">I am a</label>
                <select
                  id="role"
                  value={formData.role}
                  onChange={(e) => update('role', e.target.value)}
                  className="input"
                >
                  <option value="student">Student</option>
                  <option value="faculty">Faculty</option>
                  <option value="organiser">Organiser</option>
                </select>
              </div>

              <div>
                <label htmlFor="department_id" className="label">Department</label>
                <div className="relative">
                  <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-secondary pointer-events-none" />
                  <select
                    id="department_id"
                    value={formData.department_id}
                    onChange={(e) => update('department_id', e.target.value)}
                    className="input pl-10"
                  >
                    <option value="">Select department</option>
                    {departments.map((dept) => (
                      <option key={dept.id} value={dept.id}>
                        {dept.code} — {dept.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {formData.role === 'student' && (
              <div>
                <label htmlFor="academic_year" className="label">Year of study</label>
                <div className="relative">
                  <GraduationCap className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-secondary pointer-events-none" />
                  <select
                    id="academic_year"
                    value={formData.academic_year}
                    onChange={(e) => update('academic_year', e.target.value)}
                    className="input pl-10"
                  >
                    <option value="1">1st Year</option>
                    <option value="2">2nd Year</option>
                    <option value="3">3rd Year</option>
                    <option value="4">4th Year</option>
                  </select>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="password" className="label">Password</label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-secondary" />
                  <input
                    id="password"
                    type="password"
                    value={formData.password}
                    onChange={(e) => update('password', e.target.value)}
                    required
                    autoComplete="new-password"
                    placeholder="Min. 8 characters"
                    className="input pl-10"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="confirmPassword" className="label">Confirm</label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-secondary" />
                  <input
                    id="confirmPassword"
                    type="password"
                    value={formData.confirmPassword}
                    onChange={(e) => update('confirmPassword', e.target.value)}
                    required
                    autoComplete="new-password"
                    placeholder="Repeat password"
                    className="input pl-10"
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-primary text-white text-sm font-medium rounded-md hover:bg-primary-dark transition-colors focus-ring disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSubmitting ? (
                <span className="inline-block w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <>
                  Create account
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-text-secondary">
            Already have an account?{' '}
            <Link to="/login" className="font-medium text-primary hover:text-primary-dark">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}
