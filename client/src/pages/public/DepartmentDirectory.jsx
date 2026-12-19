import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import api from '@/services/api'
import { Building2, Users, Calendar, ArrowRight, Search } from 'lucide-react'

export const DepartmentDirectory = () => {
  const [departments, setDepartments] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [query, setQuery] = useState('')

  useEffect(() => {
    let isCurrent = true
    api
      .get('/departments')
      .then((res) => {
        if (isCurrent) setDepartments(res.data.departments || [])
      })
      .catch(() => {
        if (isCurrent) setDepartments([])
      })
      .finally(() => {
        if (isCurrent) setIsLoading(false)
      })
    return () => {
      isCurrent = false
    }
  }, [])

  const filtered = departments.filter(
    (d) =>
      d.name.toLowerCase().includes(query.toLowerCase()) ||
      d.code.toLowerCase().includes(query.toLowerCase())
  )

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-6">
        <h1 className="font-display text-2xl md:text-3xl font-bold text-text">Departments</h1>
        <p className="mt-2 text-text-secondary">
          Explore every department and the activities they run across the institution.
        </p>
      </div>

      <div className="relative max-w-md mb-6">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-secondary" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search departments…"
          className="input pl-10"
          aria-label="Search departments"
        />
      </div>

      {isLoading ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="bg-surface rounded-lg border border-gray-200 p-5 animate-pulse">
              <div className="h-10 w-10 bg-gray-200 rounded-lg mb-3"></div>
              <div className="h-5 bg-gray-200 rounded w-3/4 mb-2"></div>
              <div className="h-3 bg-gray-200 rounded w-full"></div>
            </div>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-surface rounded-lg border border-gray-200 p-12 text-center">
          <Building2 className="w-10 h-10 text-text-secondary mx-auto mb-4" />
          <h3 className="font-display font-semibold text-text mb-2">No departments found</h3>
          <p className="text-sm text-text-secondary">
            {query ? 'Try a different search term.' : 'Departments have not been set up yet.'}
          </p>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((dept) => (
            <Link
              key={dept.id}
              to={`/departments/${dept.id}`}
              className="group bg-surface rounded-lg border border-gray-200 p-5 hover:shadow-md transition-shadow focus-ring"
            >
              <div className="inline-flex items-center justify-center w-10 h-10 rounded-lg bg-primary/10 mb-3">
                <Building2 className="w-5 h-5 text-primary" />
              </div>
              <h3 className="font-display font-semibold text-text group-hover:text-primary transition-colors">
                {dept.name}
              </h3>
              <p className="text-xs font-mono text-text-secondary mt-1">{dept.code}</p>
              {dept.description && (
                <p className="mt-2 text-sm text-text-secondary line-clamp-2">{dept.description}</p>
              )}
              <div className="mt-4 flex items-center gap-4 text-xs text-text-secondary">
                <span className="inline-flex items-center gap-1">
                  <Users className="w-3.5 h-3.5" />
                  {dept.faculty_count ?? 0} faculty
                </span>
                <span className="inline-flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5" />
                  {dept.program_count ?? 0} programs
                </span>
              </div>
              <div className="mt-3 pt-3 border-t border-gray-100 text-xs font-medium text-primary inline-flex items-center gap-1">
                View department
                <ArrowRight className="w-3.5 h-3.5" />
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
