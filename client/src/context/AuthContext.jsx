import { createContext, useContext, useState, useEffect, useCallback } from 'react'
import api from '@/services/api'

const AuthContext = createContext(undefined)

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null)
  const [isLoading, setIsLoading] = useState(true)

  // On first load, if a token exists in localStorage, ask the server who we are.
  useEffect(() => {
    const initAuth = async () => {
      try {
        const token = localStorage.getItem('cc_token')
        if (token) {
          const response = await api.get('/auth/me')
          setUser(response.data.user)
        }
      } catch {
        localStorage.removeItem('cc_token')
        setUser(null)
      } finally {
        setIsLoading(false)
      }
    }
    initAuth()
  }, [])

  const login = useCallback(async (email, password) => {
    const response = await api.post('/auth/login', { email, password })
    const { token, user: userData } = response.data
    localStorage.setItem('cc_token', token)
    setUser(userData)
  }, [])

  const register = useCallback(async (userData) => {
    const response = await api.post('/auth/register', userData)
    const { token, user: createdUser } = response.data
    localStorage.setItem('cc_token', token)
    setUser(createdUser)
  }, [])

  const logout = useCallback(() => {
    localStorage.removeItem('cc_token')
    setUser(null)
  }, [])

  const updateProfile = useCallback(async (data) => {
    const response = await api.put('/auth/profile', data)
    setUser(response.data.user)
  }, [])

  const value = {
    user,
    isAuthenticated: !!user,
    isLoading,
    login,
    register,
    logout,
    updateProfile,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export const useAuth = () => {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}
