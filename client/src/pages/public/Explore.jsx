import { useState, useEffect, useMemo } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import api from '@/services/api'
import { Search, Filter, Calendar, Building2, MapPin, Users, X, ChevronDown } from 'lucide-react'

const FORMATS = [
  { value: '', label: 'All formats' },
  { value: 'On campus', label: 'On campus' },
  { value: 'Online', label: 'Online' },
  { value: 'Hybrid', label: 'Hybrid' },
]

export const Explore = () => {
  const [searchParams, setSearchParams] = useSearchParams()
  const [programs, setPrograms] = useState([])
  const [departments, setDepartments] = useState([])
  const [categories, setCategories] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [showFilters, setShowFilters] = useState(false)
  const [searchInput, setSearchInput] = useState(searchParams.get('q') || '')

  const query = searchParams.get('q') || ''
  const department = searchParams.get('department') || ''
  const category = searchParams.get('category') || ''
  const format = searchParams.get('format') || ''
  const sort = searchParams.get('sort') || 'upcoming'

  // Keep the input in sync if the URL changes (e.g. landing page search)
  useEffect(() => {
    setSearchInput(query)
  }, [query])

  useEffect(() => {
    Promise.all([
      api.get('/departments').then((r) => setDepartments(r.data.departments || [])).catch(() => {}),
      api.get('/categories').then((r) => setCategories(r.data.categories || [])).catch(() => {}),
    ])
  }, [])

  useEffect(() => {
    let isCurrent = true
    setIsLoading(true)
    const params = new URLSearchParams()
    if (query) params.set('search', query)
    if (department) params.set('department', department)
    if (category) params.set('category', category)
    if (format) params.set('format', format)
    if (sort) params.set('sort', sort)

    api
      .get(`/programs?${params.toString()}`)
      .then((res) => {
        if (isCurrent) setPrograms(res.data.programs || [])
      })
      .catch(() => {
        if (isCurrent) setPrograms([])
      })
      .finally(() => {
        if (isCurrent) setIsLoading(false)
      })

    return () => {
      isCurrent = false
    }
  }, [query, department, category, format, sort])

  const updateFilter = (key, value) => {
    const next = new URLSearchParams(searchParams)
    if (value) next.set(key, value)
    else next.delete(key)
    setSearchParams(next)
  }

  const activeFilterCount = useMemo(
    () => [department, category, format].filter(Boolean).length,
    [department, category, format]
  )

  const clearFilters = () => {
    setSearchParams({})
    setSearchInput('')
  }

  const formatDate = (dateStr) => {
    if (!dateStr) return ''
    return new Date(dateStr).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Header */}
      <div className="mb-6">
        <h1 className="font-display text-2xl md:text-3xl font-bold text-text">Explore opportunities</h1>
        <p className="mt-2 text-text-secondary">
          Discover programs, training, events, and opportunities across every department.
        </p>
      </div>

      {/* Search + filter toggle */}
      <div className="flex flex-col sm:flex-row gap-2 mb-4">
        <form
          className="relative flex-1"
          onSubmit={(e) => {
            e.preventDefault()
            updateFilter('q', searchInput.trim())
          }}
          role="search"
        >
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-secondary" />
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search by title, category, department…"
            className="input pl-10 h-11"
            aria-label="Search programs"
          />
        </form>
        <button
          onClick={() => setShowFilters(!showFilters)}
          className={`inline-flex items-center justify-center gap-2 px-4 h-11 rounded-md text-sm font-medium border transition-colors focus-ring ${
            activeFilterCount > 0
              ? 'bg-primary/10 border-primary text-primary'
              : 'bg-surface border-gray-300 text-text hover:bg-gray-50'
          }`}
          aria-expanded={showFilters}
        >
          <Filter className="w-4 h-4" />
          Filters
          {activeFilterCount > 0 && (
            <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-primary text-white text-xs">
              {activeFilterCount}
            </span>
          )}
          <ChevronDown className={`w-4 h-4 transition-transform ${showFilters ? 'rotate-180' : ''}`} />
        </button>
      </div>

      {/* Filters panel */}
      {showFilters && (
        <div className="bg-surface rounded-lg border border-gray-200 p-4 mb-6">
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label htmlFor="filter-department" className="label text-xs">Department</label>
              <select
                id="filter-department"
                value={department}
                onChange={(e) => updateFilter('department', e.target.value)}
                className="input h-9 text-sm"
              >
                <option value="">All departments</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>{d.code} — {d.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="filter-category" className="label text-xs">Category</label>
              <select
                id="filter-category"
                value={category}
                onChange={(e) => updateFilter('category', e.target.value)}
                className="input h-9 text-sm"
              >
                <option value="">All categories</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="filter-format" className="label text-xs">Format</label>
              <select
                id="filter-format"
                value={format}
                onChange={(e) => updateFilter('format', e.target.value)}
                className="input h-9 text-sm"
              >
                {FORMATS.map((f) => (
                  <option key={f.value} value={f.value}>{f.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="filter-sort" className="label text-xs">Sort by</label>
              <select
                id="filter-sort"
                value={sort}
                onChange={(e) => updateFilter('sort', e.target.value)}
                className="input h-9 text-sm"
              >
                <option value="upcoming">Upcoming first</option>
                <option value="recent">Recently published</option>
                <option value="popular">Most popular</option>
              </select>
            </div>
          </div>
          {activeFilterCount > 0 && (
            <button
              onClick={() => {
                const next = new URLSearchParams(searchParams)
                next.delete('department')
                next.delete('category')
                next.delete('format')
                setSearchParams(next)
              }}
              className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-error hover:text-red-700"
            >
              <X className="w-3 h-3" />
              Clear all filters
            </button>
          )}
        </div>
      )}

      {/* Results */}
      {isLoading ? (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="bg-surface rounded-lg border border-gray-200 p-5 animate-pulse">
              <div className="h-3 bg-gray-200 rounded w-24 mb-3"></div>
              <div className="h-5 bg-gray-200 rounded w-3/4 mb-2"></div>
              <div className="h-3 bg-gray-200 rounded w-1/2 mb-4"></div>
              <div className="h-3 bg-gray-200 rounded w-full"></div>
            </div>
          ))}
        </div>
      ) : programs.length === 0 ? (
        <div className="bg-surface rounded-lg border border-gray-200 p-12 text-center">
          <Search className="w-10 h-10 text-text-secondary mx-auto mb-4" />
          <h3 className="font-display font-semibold text-text mb-2">No programs found</h3>
          <p className="text-sm text-text-secondary max-w-md mx-auto">
            {query || activeFilterCount > 0
              ? 'Try adjusting your search or filters to find more opportunities.'
              : 'No programs have been published yet. Check back soon.'}
          </p>
          {(query || activeFilterCount > 0) && (
            <button onClick={clearFilters} className="mt-4 text-sm font-medium text-primary hover:text-primary-dark">
              Clear all filters
            </button>
          )}
        </div>
      ) : (
        <>
          <p className="text-sm text-text-secondary mb-4">
            {programs.length} {programs.length === 1 ? 'program' : 'programs'} found
          </p>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {programs.map((program) => {
              const spotsLeft = program.capacity - program.registered_count
              return (
                <Link
                  key={program.id}
                  to={`/programs/${program.id}`}
                  className="group bg-surface rounded-lg border border-gray-200 p-5 hover:shadow-md transition-shadow focus-ring flex flex-col"
                >
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="badge bg-primary/10 text-primary text-xs">
                      {program.category_name || 'General'}
                    </span>
                    <span className={`text-xs font-medium text-right ${
                      program.status === 'Registration open' ? 'text-success' : 'text-text-secondary'
                    }`}>
                      {program.status}
                    </span>
                  </div>
                  <h3 className="font-display font-semibold text-text leading-snug group-hover:text-primary transition-colors line-clamp-2">
                    {program.title}
                  </h3>
                  <p className="mt-2 text-sm text-text-secondary line-clamp-2 flex-1">
                    {program.description}
                  </p>
                  <div className="mt-4 space-y-1.5 text-xs text-text-secondary">
                    <span className="flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 flex-shrink-0" />
                      {formatDate(program.start_date)}
                      {program.end_date && program.end_date !== program.start_date && ` – ${formatDate(program.end_date)}`}
                    </span>
                    {program.department_name && (
                      <span className="flex items-center gap-1.5">
                        <Building2 className="w-3.5 h-3.5 flex-shrink-0" />
                        {program.department_name}
                      </span>
                    )}
                    {program.venue && (
                      <span className="flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 flex-shrink-0" />
                        {program.venue}
                      </span>
                    )}
                  </div>
                  <div className="mt-3 pt-3 border-t border-gray-100 flex items-center justify-between text-xs">
                    <span className="flex items-center gap-1.5 text-text-secondary">
                      <Users className="w-3.5 h-3.5" />
                      {spotsLeft > 0 ? `${spotsLeft} spots left` : 'Full'}
                    </span>
                    <span className="font-medium text-primary">View details</span>
                  </div>
                </Link>
              )
            })}
          </div>
        </>
      )}
    </div>
  )
}
