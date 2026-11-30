import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { onAuthStateChanged, signInAnonymously } from 'firebase/auth'
import { auth } from './firebase'
import { AuthContext, type AuthState } from './authContext'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({
    uid: null,
    loading: true,
    error: null,
  })

  useEffect(() => {
    let active = true

    const unsubscribe = onAuthStateChanged(
      auth,
      (user) => {
        if (!active) {
          return
        }

        if (user) {
          setState({ uid: user.uid, loading: false, error: null })
          return
        }

        void signInAnonymously(auth).catch((caught: unknown) => {
          if (!active) {
            return
          }
          setState({
            uid: null,
            loading: false,
            error:
              caught instanceof Error
                ? caught.message
                : 'Failed to sign in anonymously.',
          })
        })
      },
      (caught) => {
        if (!active) {
          return
        }
        setState({
          uid: null,
          loading: false,
          error:
            caught instanceof Error
              ? caught.message
              : 'Authentication state listener failed.',
        })
      },
    )

    return () => {
      active = false
      unsubscribe()
    }
  }, [])

  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>
}
