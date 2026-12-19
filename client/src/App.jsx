import { BrowserRouter, Routes, Route, Navigate, Link } from 'react-router-dom'
import { ShieldAlert, ArrowLeft } from 'lucide-react'

// Layouts
import { PublicLayout } from '@/layouts/PublicLayout'
import { DashboardLayout } from '@/layouts/DashboardLayout'

// Public pages
import { Landing } from '@/pages/public/Landing'
import { Login } from '@/pages/public/Login'
import { Register } from '@/pages/public/Register'
import { Explore } from '@/pages/public/Explore'
import { ProgramDetails } from '@/pages/public/ProgramDetails'
import { DepartmentDirectory } from '@/pages/public/DepartmentDirectory'
import { DepartmentDetails } from '@/pages/public/DepartmentDetails'
import { HelpContact } from '@/pages/public/HelpContact'

// Dashboard pages
import { StudentDashboard } from '@/pages/student/Dashboard'
import { FacultyDashboard } from '@/pages/faculty/Dashboard'
import { OrganiserDashboard } from '@/pages/organiser/Dashboard'
import { AdminDashboard } from '@/pages/admin/Dashboard'
import { MyPrograms } from '@/pages/dashboard/MyPrograms'
import { ProgramForm } from '@/pages/dashboard/ProgramForm'
import { Profile } from '@/pages/dashboard/Profile'
import { ComingSoon } from '@/pages/dashboard/ComingSoon'

// Auth context
import { useAuth } from '@/context/AuthContext'

const ROLE_DASHBOARD_PATHS = {
  student: '/dashboard/student',
  faculty: '/dashboard/faculty',
  organiser: '/dashboard/organiser',
  admin: '/dashboard/admin',
}

const STAFF_ROLES = ['faculty', 'organiser', 'admin']

const AccessDenied = () => (
  <div className="min-h-[60vh] flex items-center justify-center p-6">
    <div className="max-w-md bg-surface rounded-lg shadow-sm p-6 border border-gray-200 text-center">
      <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-red-50 mb-4">
        <ShieldAlert className="w-6 h-6 text-error" />
      </div>
      <h2 className="font-display text-xl font-semibold text-text mb-2">Access denied</h2>
      <p className="text-sm text-text-secondary mb-6">
        You do not have permission to view this page. If you think this is a mistake, contact an administrator.
      </p>
      <Link
        to="/dashboard"
        className="inline-flex items-center gap-1.5 px-4 py-2 bg-primary text-white rounded-md text-sm font-medium hover:bg-primary-dark transition-colors focus-ring"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to my dashboard
      </Link>
    </div>
  </div>
)

// Protects a route: requires login, and optionally a specific role.
// This is a UX convenience only — the server enforces the same rules on every API call.
const ProtectedRoute = ({ children, allowedRoles }) => {
  const { user, isLoading, isAuthenticated } = useAuth()

  if (isLoading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-2 border-primary/20 border-t-primary" aria-label="Loading"></div>
      </div>
    )
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <AccessDenied />
  }

  // Children may be a single element or a layout with nested routes
  return children
}

const DashboardIndex = () => {
  const { user } = useAuth()
  return <Navigate to={ROLE_DASHBOARD_PATHS[user?.role] || '/dashboard/profile'} replace />
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public routes */}
        <Route path="/" element={<PublicLayout />}>
          <Route index element={<Landing />} />
          <Route path="login" element={<Login />} />
          <Route path="register" element={<Register />} />
          <Route path="explore" element={<Explore />} />
          <Route path="programs/:id" element={<ProgramDetails />} />
          <Route path="departments" element={<DepartmentDirectory />} />
          <Route path="departments/:id" element={<DepartmentDetails />} />
          <Route path="help" element={<HelpContact />} />
        </Route>

        {/* Authenticated dashboard routes */}
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <DashboardLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<DashboardIndex />} />

          <Route
            path="student"
            element={
              <ProtectedRoute allowedRoles={['student']}>
                <StudentDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="faculty"
            element={
              <ProtectedRoute allowedRoles={['faculty']}>
                <FacultyDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="organiser"
            element={
              <ProtectedRoute allowedRoles={['organiser']}>
                <OrganiserDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="admin"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminDashboard />
              </ProtectedRoute>
            }
          />

          <Route
            path="programs"
            element={
              <ProtectedRoute allowedRoles={STAFF_ROLES}>
                <MyPrograms />
              </ProtectedRoute>
            }
          />
          <Route
            path="programs/new"
            element={
              <ProtectedRoute allowedRoles={STAFF_ROLES}>
                <ProgramForm />
              </ProtectedRoute>
            }
          />
          <Route
            path="programs/:id/edit"
            element={
              <ProtectedRoute allowedRoles={STAFF_ROLES}>
                <ProgramForm />
              </ProtectedRoute>
            }
          />

          <Route
            path="profile"
            element={
              <ProtectedRoute>
                <Profile />
              </ProtectedRoute>
            }
          />

          {/* Planned modules — honest placeholders until built */}
          <Route
            path="calendar"
            element={
              <ProtectedRoute>
                <ComingSoon
                  title="Institution calendar"
                  release="Release 2"
                  description="A unified month, week, and day calendar with department and category filters is planned for the next release."
                />
              </ProtectedRoute>
            }
          />
          <Route
            path="certificates"
            element={
              <ProtectedRoute>
                <ComingSoon
                  title="Certificates & achievements"
                  release="Release 3"
                  description="Verifiable certificates with public verification links are planned for Release 3."
                />
              </ProtectedRoute>
            }
          />
          <Route
            path="notifications"
            element={
              <ProtectedRoute>
                <ComingSoon
                  title="Notifications"
                  release="Release 2"
                  description="In-app notifications for approvals, waitlist promotions, and deadlines are planned for Release 2."
                />
              </ProtectedRoute>
            }
          />
        </Route>

        {/* Catch-all */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
