import { createContext, useContext } from 'react'

export interface AuthState {
  uid: string | null
  loading: boolean
  error: string | null
}

export const AuthContext = createContext<AuthState>({
  uid: null,
  loading: true,
  error: null,
})

export function useAuth(): AuthState {
  return useContext(AuthContext)
}
