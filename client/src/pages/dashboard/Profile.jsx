import { useState, useEffect } from 'react'
import { useAuth } from '@/context/AuthContext'
import api from '@/services/api'
import { User, Mail, Building2, GraduationCap, AlertCircle, CheckCircle2, Save } from 'lucide-react'

export const Profile = () => {
  const { user, updateProfile } = useAuth()
  const [form, setForm] = useState({ full_name: '', department_id: '', academic_year: '' })
  const [departments, setDepartments] = useState([])
  const [passwords, setPasswords] = useState({ current_password: '', new_password: '', confirm_password: '' })
  const [profileMessage, setProfileMessage] = useState({ type: '', text: '' })
  const [passwordMessage, setPasswordMessage] = useState({ type: '', text: '' })
  const [isSavingProfile, setIsSavingProfile] = useState(false)
  const [isSavingPassword, setIsSavingPassword] = useState(false)

  useEffect(() => {
    api.get('/departments').then((r) => setDepartments(r.data.departments || [])).catch(() => {})
  }, [])

  useEffect(() => {
    if (user) {
      setForm({
        full_name: user.full_name || '',
        department_id: user.department_id || '',
        academic_year: user.academic_year ? String(user.academic_year) : '',
      })
    }
  }, [user])

  const handleProfileSubmit = async (e) => {
    e.preventDefault()
    setProfileMessage({ type: '', text: '' })
    if (!form.full_name.trim()) {
      setProfileMessage({ type: 'error', text: 'Full name is required.' })
      return
    }
    setIsSavingProfile(true)
    try {
      await updateProfile({
        full_name: form.full_name.trim(),
        department_id: form.department_id || null,
        academic_year: user?.role === 'student' && form.academic_year ? parseInt(form.academic_year, 10) : null,
      })
      setProfileMessage({ type: 'success', text: 'Profile updated successfully.' })
    } catch (err) {
      setProfileMessage({ type: 'error', text: err?.response?.data?.message || 'Could not update your profile.' })
    } finally {
      setIsSavingProfile(false)
    }
  }

  const handlePasswordSubmit = async (e) => {
    e.preventDefault()
    setPasswordMessage({ type: '', text: '' })
    if (passwords.new_password.length < 8) {
      setPasswordMessage({ type: 'error', text: 'New password must be at least 8 characters long.' })
      return
    }
    if (passwords.new_password !== passwords.confirm_password) {
      setPasswordMessage({ type: 'error', text: 'New passwords do not match.' })
      return
    }
    setIsSavingPassword(true)
    try {
      await api.put('/auth/password', {
        current_password: passwords.current_password,
        new_password: passwords.new_password,
      })
      setPasswords({ current_password: '', new_password: '', confirm_password: '' })
      setPasswordMessage({ type: 'success', text: 'Password changed successfully.' })
    } catch (err) {
      setPasswordMessage({ type: 'error', text: err?.response?.data?.message || 'Could not change your password.' })
    } finally {
      setIsSavingPassword(false)
    }
  }

  return (
    <div className="max-w-2xl">
      <div className="mb-8">
        <h1 className="font-display text-2xl font-bold text-text">My profile</h1>
        <p className="mt-2 text-text-secondary">Manage your account details and password.</p>
      </div>

      {/* Account summary */}
      <div className="bg-surface rounded-lg border border-gray-200 p-5 mb-6 flex items-center gap-4">
        <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
          <span className="text-primary font-display font-bold text-lg">
            {user?.full_name?.charAt(0)?.toUpperCase() || 'U'}
          </span>
        </div>
        <div className="min-w-0">
          <p className="font-medium text-text truncate">{user?.full_name}</p>
          <p className="text-sm text-text-secondary truncate inline-flex items-center gap-1.5">
            <Mail className="w-3.5 h-3.5" />
            {user?.email}
          </p>
        </div>
        <span className="badge bg-primary/10 text-primary text-xs capitalize ml-auto flex-shrink-0">{user?.role}</span>
      </div>

      {/* Profile details */}
      <section className="bg-surface rounded-lg border border-gray-200 p-5 sm:p-6 mb-6">
        <h2 className="font-display text-lg font-semibold text-text mb-4">Profile details</h2>

        {profileMessage.text && (
          <div
            className={`mb-4 flex items-start gap-2 p-3 rounded-md text-sm border ${
              profileMessage.type === 'success'
                ? 'bg-green-50 border-green-200 text-success'
                : 'bg-red-50 border-red-200 text-error'
            }`}
            role={profileMessage.type === 'error' ? 'alert' : 'status'}
          >
            {profileMessage.type === 'success'
              ? <CheckCircle2 className="w-4 h-4 mt-0.5 flex-shrink-0" />
              : <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />}
            <span>{profileMessage.text}</span>
          </div>
        )}

        <form onSubmit={handleProfileSubmit} className="space-y-4">
          <div>
            <label htmlFor="profile-name" className="label">Full name</label>
            <div className="relative">
              <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-secondary" />
              <input
                id="profile-name"
                type="text"
                value={form.full_name}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                required
                className="input pl-10"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="profile-department" className="label">Department</label>
              <div className="relative">
                <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-secondary pointer-events-none" />
                <select
                  id="profile-department"
                  value={form.department_id}
                  onChange={(e) => setForm({ ...form, department_id: e.target.value })}
                  className="input pl-10"
                >
                  <option value="">No department</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>{d.code} — {d.name}</option>
                  ))}
                </select>
              </div>
            </div>

            {user?.role === 'student' && (
              <div>
                <label htmlFor="profile-year" className="label">Year of study</label>
                <div className="relative">
                  <GraduationCap className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-secondary pointer-events-none" />
                  <select
                    id="profile-year"
                    value={form.academic_year}
                    onChange={(e) => setForm({ ...form, academic_year: e.target.value })}
                    className="input pl-10"
                  >
                    <option value="">Not set</option>
                    <option value="1">1st Year</option>
                    <option value="2">2nd Year</option>
                    <option value="3">3rd Year</option>
                    <option value="4">4th Year</option>
                  </select>
                </div>
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={isSavingProfile}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-primary text-white text-sm font-medium rounded-md hover:bg-primary-dark transition-colors focus-ring disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            {isSavingProfile ? 'Saving…' : 'Save changes'}
          </button>
        </form>
      </section>

      {/* Password */}
      <section className="bg-surface rounded-lg border border-gray-200 p-5 sm:p-6">
        <h2 className="font-display text-lg font-semibold text-text mb-1">Change password</h2>
        <p className="text-sm text-text-secondary mb-4">Use at least 8 characters with a mix of letters and numbers.</p>

        {passwordMessage.text && (
          <div
            className={`mb-4 flex items-start gap-2 p-3 rounded-md text-sm border ${
              passwordMessage.type === 'success'
                ? 'bg-green-50 border-green-200 text-success'
                : 'bg-red-50 border-red-200 text-error'
            }`}
            role={passwordMessage.type === 'error' ? 'alert' : 'status'}
          >
            {passwordMessage.type === 'success'
              ? <CheckCircle2 className="w-4 h-4 mt-0.5 flex-shrink-0" />
              : <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />}
            <span>{passwordMessage.text}</span>
          </div>
        )}

        <form onSubmit={handlePasswordSubmit} className="space-y-4">
          <div>
            <label htmlFor="current-password" className="label">Current password</label>
            <input
              id="current-password"
              type="password"
              value={passwords.current_password}
              onChange={(e) => setPasswords({ ...passwords, current_password: e.target.value })}
              required
              autoComplete="current-password"
              className="input"
            />
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="new-password" className="label">New password</label>
              <input
                id="new-password"
                type="password"
                value={passwords.new_password}
                onChange={(e) => setPasswords({ ...passwords, new_password: e.target.value })}
                required
                autoComplete="new-password"
                className="input"
              />
            </div>
            <div>
              <label htmlFor="confirm-new-password" className="label">Confirm new password</label>
              <input
                id="confirm-new-password"
                type="password"
                value={passwords.confirm_password}
                onChange={(e) => setPasswords({ ...passwords, confirm_password: e.target.value })}
                required
                autoComplete="new-password"
                className="input"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={isSavingPassword}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-primary text-white text-sm font-medium rounded-md hover:bg-primary-dark transition-colors focus-ring disabled:opacity-50"
          >
            {isSavingPassword ? 'Updating…' : 'Update password'}
          </button>
        </form>
      </section>
    </div>
  )
}
