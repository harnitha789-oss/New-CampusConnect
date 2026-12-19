import { Link } from 'react-router-dom'
import { Clock, ArrowLeft } from 'lucide-react'

/**
 * Honest placeholder for modules that are planned but not built yet.
 * Shows the release in which the feature is planned so nothing is
 * presented as finished when it is not.
 */
export const ComingSoon = ({ title, release, description }) => {
  return (
    <div className="max-w-xl mx-auto bg-surface rounded-lg border border-gray-200 p-8 text-center my-8">
      <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-warning/10 mb-4">
        <Clock className="w-6 h-6 text-warning" />
      </div>
      <span className="badge bg-warning/10 text-warning text-xs mb-3">Not yet available</span>
      <h1 className="font-display text-xl font-semibold text-text mb-2">{title}</h1>
      <p className="text-sm text-text-secondary leading-relaxed mb-1">{description}</p>
      <p className="text-xs text-text-secondary mb-6">Planned for {release}.</p>
      <Link to="/dashboard" className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:text-primary-dark">
        <ArrowLeft className="w-4 h-4" />
        Back to dashboard
      </Link>
    </div>
  )
}
