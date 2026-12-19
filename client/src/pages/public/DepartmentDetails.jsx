import { useState, useEffect } from 'react'
import { useParams, Link } from 'react-router-dom'
import api from '@/services/api'
import { Building2, Calendar, ArrowLeft, AlertCircle, BookOpen } from 'lucide-react'

export const DepartmentDetails = () => {
  const { id } = useParams()
  const [department, setDepartment] = useState(null)
  const [programs, setPrograms] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let isCurrent = true
    setIsLoading(true)
    setError('')
    Promise.all([
      api.get(`/departments/${id}`).then((r) => {
        if (isCurrent) setDepartment(r.data.department)
      }),
      api.get(`/programs?department=${id}`).then((r) => {
        if (isCurrent) setPrograms(r.data.programs || [])
      }),
    ])
      .catch(() => {
        if (isCurrent) setError('Department not found.')
      })
      .finally(() => {
        if (isCurrent) setIsLoading(false)
      })
    return () => {
      isCurrent = false
    }
  }, [id])

  const formatDate = (dateStr) =>
    dateStr ? new Date(dateStr).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : ''

  if (isLoading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-8 animate-pulse space-y-4">
        <div className="h-4 bg-gray-200 rounded w-32"></div>
        <div className="h-8 bg-gray-200 rounded w-1/2"></div>
        <div className="h-24 bg-gray-200 rounded"></div>
      </div>
    )
  }

  if (error || !department) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center">
        <AlertCircle className="w-12 h-12 text-error mx-auto mb-4" />
        <h1 className="font-display text-xl font-semibold text-text mb-2">Department not found</h1>
        <p className="text-text-secondary mb-6">{error || 'This department does not exist.'}</p>
        <Link to="/departments" className="text-sm font-medium text-primary hover:text-primary-dark">
          Back to all departments
        </Link>
      </div>
    )
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <Link to="/departments" className="inline-flex items-center gap-1.5 text-sm text-text-secondary hover:text-primary mb-6 focus-ring rounded">
        <ArrowLeft className="w-4 h-4" />
        All departments
      </Link>

      <div className="bg-surface rounded-lg border border-gray-200 p-6 sm:p-8 mb-6">
        <div className="flex items-start gap-4">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-xl bg-primary/10 flex-shrink-0">
            <Building2 className="w-7 h-7 text-primary" />
          </div>
          <div className="min-w-0">
            <h1 className="font-display text-2xl md:text-3xl font-bold text-text">{department.name}</h1>
            <p className="text-sm font-mono text-text-secondary mt-1">{department.code}</p>
            {department.description && (
              <p className="mt-4 text-text-secondary leading-relaxed">{department.description}</p>
            )}
            {department.head_name && (
              <p className="mt-4 text-sm text-text-secondary">
                <span className="font-medium text-text">Head of Department:</span> {department.head_name}
              </p>
            )}
          </div>
        </div>

        <div className="mt-6 pt-6 border-t border-gray-200 grid grid-cols-3 gap-4 max-w-md">
          <div>
            <p className="font-display text-xl font-bold text-text">{department.faculty_count ?? 0}</p>
            <p className="text-xs text-text-secondary mt-0.5">Faculty</p>
          </div>
          <div>
            <p className="font-display text-xl font-bold text-text">{department.student_count ?? 0}</p>
            <p className="text-xs text-text-secondary mt-0.5">Students</p>
          </div>
          <div>
            <p className="font-display text-xl font-bold text-text">{programs.length}</p>
            <p className="text-xs text-text-secondary mt-0.5">Programs</p>
          </div>
        </div>
      </div>

      <div className="mb-4 flex items-center justify-between">
        <h2 className="font-display text-lg font-semibold text-text">Department activities</h2>
        <Link to={`/explore?department=${department.id}`} className="text-sm font-medium text-primary hover:text-primary-dark">
          View all in explore
        </Link>
      </div>

      {programs.length === 0 ? (
        <div className="bg-surface rounded-lg border border-gray-200 p-12 text-center">
          <BookOpen className="w-10 h-10 text-text-secondary mx-auto mb-4" />
          <h3 className="font-display font-semibold text-text mb-2">No activities yet</h3>
          <p className="text-sm text-text-secondary">This department has not published any programs.</p>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 gap-4">
          {programs.map((program) => (
            <Link
              key={program.id}
              to={`/programs/${program.id}`}
              className="bg-surface rounded-lg border border-gray-200 p-5 hover:shadow-md transition-shadow focus-ring"
            >
              <span className="badge bg-primary/10 text-primary text-xs mb-2 inline-block">
                {program.category_name || 'General'}
              </span>
              <h3 className="font-display font-semibold text-text leading-snug">{program.title}</h3>
              <div className="mt-3 flex items-center gap-4 text-xs text-text-secondary">
                <span className="inline-flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5" />
                  {formatDate(program.start_date)}
                </span>
                <span>{program.format}</span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
