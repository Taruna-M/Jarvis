import { useEffect, useState } from 'react'
import { DEFAULT_ROUTE, parseHashRoute, type AppRoute } from './routes'
import { AuthProvider } from '../lib/auth'
import { AppShell } from '../components/layout/AppShell'
import { HybridPlayground } from '../features/hybrid-ai/components/HybridPlayground'
import { DevContextOs } from '../features/dev-context-os'
import { LifeInbox } from '../features/life-inbox'
import { RealLifeDesign } from '../features/real-life-design'
import '../styles/globals.css'

export default function App() {
  const [route, setRoute] = useState<AppRoute>(() => {
    if (typeof window === 'undefined') {
      return DEFAULT_ROUTE
    }
    return window.location.hash ? parseHashRoute(window.location.hash) : DEFAULT_ROUTE
  })

  useEffect(() => {
    function handleHashChange() {
      setRoute(parseHashRoute(window.location.hash))
    }

    window.addEventListener('hashchange', handleHashChange)
    return () => window.removeEventListener('hashchange', handleHashChange)
  }, [])

  function navigate(nextRoute: AppRoute) {
    setRoute(nextRoute)
    const targetHash = `#/${nextRoute}`
    if (window.location.hash !== targetHash) {
      window.location.hash = targetHash
    }
  }

  const openPlayground = () => navigate('hybrid-ai')

  return (
    <AuthProvider>
      <AppShell activeRoute={route} onNavigate={navigate}>
        {route === 'dev-context' && <DevContextOs onOpenPlayground={openPlayground} />}
        {route === 'life-inbox' && <LifeInbox onOpenPlayground={openPlayground} />}
        {route === 'real-life-design' && <RealLifeDesign onOpenPlayground={openPlayground} />}
        {route === 'hybrid-ai' && <HybridPlayground />}
      </AppShell>
    </AuthProvider>
  )
}
