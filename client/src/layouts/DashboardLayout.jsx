import { Outlet, Link, useLocation, useNavigate } from 'react-router-dom'
import { useState } from 'react'
import { useAuth } from '@/context/AuthContext'
import {
  LayoutDashboard, LogOut, Menu, X, Compass, ClipboardList, Users,
  ShieldCheck, FolderKanban, User,
} from 'lucide-react'

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Overview', icon: LayoutDashboard },
  { to: '/dashboard/student', label: 'Student Dashboard', icon: Compass, roles: ['student'] },
  { to: '/dashboard/faculty', label: 'Faculty Dashboard', icon: ClipboardList, roles: ['faculty'] },
  { to: '/dashboard/organiser', label: 'Organiser Dashboard', icon: Users, roles: ['organiser'] },
  { to: '/dashboard/admin', label: 'Admin Dashboard', icon: ShieldCheck, roles: ['admin'] },
  { to: '/explore', label: 'Explore Programs', icon: Compass },
  { to: '/dashboard/programs', label: 'My Programs', icon: FolderKanban, roles: ['faculty', 'organiser', 'admin'] },
  { to: '/dashboard/profile', label: 'Profile', icon: User },
]

const ROLE_DASHBOARD_MAP = {
  student: '/dashboard/student',
  faculty: '/dashboard/faculty',
  organiser: '/dashboard/organiser',
  admin: '/dashboard/admin',
}

export const DashboardLayout = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const { user, logout } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()

  const visibleItems = NAV_ITEMS.filter(
    (item) => !item.roles || (user && item.roles.includes(user.role))
  )

  // Highlight the most specific matching route (so /dashboard/programs/new
  // still highlights "My Programs", and /dashboard/programs does not highlight
  // "Overview").
  const isActive = (item) => {
    const path = location.pathname
    if (item.to === '/dashboard') return path === '/dashboard' || path in ROLE_DASHBOARD_MAP
    if (item.to === '/dashboard/programs') return path === '/dashboard/programs' || path.startsWith('/dashboard/programs/')
    return path === item.to
  }

  const handleLogout = () => {
    logout()
    navigate('/')
  }

  const sidebarContent = (
    <div className="flex flex-col h-full">
      {/* Logo */}
      <Link
        to="/"
        className="flex items-center gap-2 px-4 h-16 border-b border-gray-200 focus-ring flex-shrink-0"
      >
        <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center">
          <span className="text-white font-display font-bold text-base">C</span>
        </div>
        <span className="font-display font-bold text-text">CampusConnect</span>
      </Link>

      {/* User info */}
      <div className="px-4 py-4 border-b border-gray-200">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
            <span className="text-primary font-semibold text-sm">
              {user?.full_name?.charAt(0)?.toUpperCase() || 'U'}
            </span>
          </div>
          <div className="min-w-0">
            <p className="text-sm font-medium text-text truncate">{user?.full_name}</p>
            <p className="text-xs text-text-secondary capitalize">{user?.role}</p>
          </div>
        </div>
      </div>

      {/* Nav items */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="Dashboard navigation">
        {visibleItems.map((item) => {
          const Icon = item.icon
          return (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => setSidebarOpen(false)}
              aria-current={isActive(item) ? 'page' : undefined}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-colors focus-ring ${
                isActive(item)
                  ? 'bg-primary text-white'
                  : 'text-text-secondary hover:text-text hover:bg-gray-100'
              }`}
            >
              <Icon className="w-4 h-4 flex-shrink-0" />
              {item.label}
            </Link>
          )
        })}
      </nav>

      {/* Logout */}
      <div className="p-3 border-t border-gray-200 flex-shrink-0">
        <button
          onClick={handleLogout}
          className="flex items-center gap-3 w-full px-3 py-2.5 rounded-md text-sm font-medium text-text-secondary hover:text-error hover:bg-red-50 transition-colors focus-ring"
        >
          <LogOut className="w-4 h-4" />
          Logout
        </button>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen bg-surface-soft flex">
      {/* Desktop sidebar */}
      <aside className="hidden lg:block w-64 bg-surface border-r border-gray-200 flex-shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile sidebar overlay */}
      {sidebarOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-64 bg-surface h-full shadow-lg">
            <button
              onClick={() => setSidebarOpen(false)}
              className="absolute top-4 right-3 p-2 rounded-md text-text-secondary hover:text-text hover:bg-gray-100 focus-ring z-10"
              aria-label="Close sidebar"
            >
              <X className="w-5 h-5" />
            </button>
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top bar (mobile) */}
        <header className="lg:hidden bg-surface border-b border-gray-200 h-14 flex items-center px-4 sticky top-0 z-40">
          <button
            onClick={() => setSidebarOpen(true)}
            className="p-2 rounded-md text-text-secondary hover:text-text hover:bg-gray-100 focus-ring"
            aria-label="Open sidebar"
          >
            <Menu className="w-5 h-5" />
          </button>
          <span className="ml-3 font-display font-semibold text-text">CampusConnect</span>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 overflow-auto">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
