import { lazy, Suspense, useEffect, useState, useSyncExternalStore } from 'react'
import { MotionConfig } from 'framer-motion'
import { Award, Bell, Gavel, House, Scale, Search, Settings2, ShieldCheck, User } from 'lucide-react'
import BrandMark from './BrandMark.jsx'
import config from './config.json'
import { WorkspaceTokenContext } from './Fields.jsx'
import { Notice } from './Resources.jsx'
import { getOnboarding } from './ui/accountApi.js'
import GlobalSearch from './ui/GlobalSearch.jsx'
import NotificationBell from './ui/NotificationBell.jsx'
import './workspace.css'

const Overview = lazy(() => import('./Overview.jsx'))
const DeliberationBoard = lazy(() => import('./DeliberationBoard.jsx'))
const Section = lazy(() => import('./Section.jsx'))
const OnboardingPage = lazy(() => import('./ui/OnboardingPage.jsx'))
const ProfilePage = lazy(() => import('./ui/ProfilePage.jsx'))
const SettingsPage = lazy(() => import('./ui/SettingsPage.jsx'))

const navItems = [
  { slug: '', title: 'Executive Desk', icon: House, lead: config.description },
  { slug: 'deliberation', title: 'Deliberation Board', icon: Gavel, lead: 'Review candidate evidence, confirm impartiality, and cast your award vote.' },
  { slug: 'cases', title: 'Committee Docket', icon: Scale, lead: 'Inspect applications forwarded by verification officers.' },
  { slug: 'passports', title: 'Scholar Passports', icon: Award, lead: 'Issued institutional award certificates.' },
  { slug: 'inbox', title: 'Notices', icon: Bell, lead: 'Decision assignment notices.' },
  { slug: 'onboarding', title: 'Staff Verification', icon: ShieldCheck, lead: 'Upload your committee appointment ID for administrator approval.' },
  { slug: 'profile', title: 'Profile', icon: User, lead: 'Committee member profile.' },
  { slug: 'settings', title: 'Settings', icon: Settings2, lead: 'Display, language, notifications, and security.' },
]

const subscribeRoute = cb => { window.addEventListener('hashchange', cb); return () => window.removeEventListener('hashchange', cb) }
const getRoute = () => window.location.hash

export default function Workspace({ session, signOut }) {
  const hash = useSyncExternalStore(subscribeRoute, getRoute)
  const route = hash.replace(/^#\/?/, '').split('?')[0].replace(/\/$/, '')
  const active = navItems.find(item => item.slug === route) || config.sections.find(s => s.slug === route) || navItems[0]

  const [epoch, setEpoch] = useState(0)
  const [onboarding, setOnboarding] = useState(null)
  const [onboardingReady, setOnboardingReady] = useState(() => !session?.accessToken)
  const [searchOpen, setSearchOpen] = useState(false)
  const [displayPrefs, setDisplayPrefs] = useState({ fontScale: 100, density: 'comfortable' })

  const runtime = {
    token: session?.accessToken,
    claims: session?.claims,
    epoch,
    onboarding,
    onboardingReady,
    refresh: () => setEpoch(v => v + 1),
  }

  useEffect(() => {
    if (!runtime.token) {
      setOnboardingReady(true)
      return
    }
    setOnboardingReady(false)
    getOnboarding(runtime.token)
      .then(setOnboarding)
      .catch(() => {})
      .finally(() => setOnboardingReady(true))
  }, [runtime.token, epoch])

  useEffect(() => {
    document.title = `${active.title} | CertiScholar Committee`
    window.scrollTo(0, 0)
  }, [route, active])

  function renderPage() {
    if (!route) return <Overview config={config} runtime={runtime} />
    if (route === 'deliberation') return <DeliberationBoard runtime={runtime} />
    if (route === 'onboarding') return <OnboardingPage config={config} runtime={runtime} />
    if (route === 'profile') return <ProfilePage config={config} runtime={runtime} />
    if (route === 'settings') return <SettingsPage config={config} runtime={runtime} signOut={signOut} displayPrefs={displayPrefs} onDisplayChange={setDisplayPrefs} />
    const section = config.sections.find(s => s.slug === route)
    return section ? <Section section={section} runtime={runtime} /> : <Notice>Requested docket unavailable.</Notice>
  }

  return (
    <MotionConfig reducedMotion="user">
      <WorkspaceTokenContext.Provider value={runtime.token || ''}>
        <div
          className={`cs-shell cs-committee-horizon${displayPrefs.density === 'compact' ? ' cs-compact' : ''}`}
          data-portal="committee"
          style={{ fontSize: `${Math.round(14 * (displayPrefs.fontScale || 100) / 100)}px` }}
        >
          <header className="cs-horizon-header">
            <div className="cs-horizon-top">
              <a className="cs-brand" href="#/"><BrandMark subtitle="Governance Committee" /></a>
              <div className="cs-top-actions">
                <button type="button" className="cs-icon-button" aria-label="Search" onClick={() => setSearchOpen(true)}><Search size={17} /></button>
                <NotificationBell token={runtime.token} epoch={epoch} />
                <a className="cs-icon-button" href="#/profile" aria-label="Profile"><User size={17} /></a>
                <a className="cs-icon-button" href="#/settings" aria-label="Settings"><Settings2 size={17} /></a>
                {signOut}
              </div>
            </div>
            <nav className="cs-horizon-tabs" aria-label="Committee navigation">
              {navItems.slice(0, 7).map(item => {
                const Icon = item.icon
                return (
                  <a key={item.slug} href={`#/${item.slug}`} className={`cs-horizon-tab${route === item.slug ? ' is-active' : ''}`}>
                    <Icon size={15} /> <span>{item.title}</span>
                  </a>
                )
              })}
            </nav>
          </header>

          <main className="cs-horizon-main">
            {route !== '' && (
              <div className="cs-head" style={{ marginBottom: 18 }}>
                <h1 style={{ fontFamily: "'Lora', Georgia, serif", fontSize: 'clamp(24px, 2.8vw, 32px)', fontWeight: 600 }}>{active.title}</h1>
                {active.lead && <p style={{ color: 'var(--cs-muted)', marginTop: 4 }}>{active.lead}</p>}
              </div>
            )}
            <Suspense fallback={<Notice>Loading governance docket...</Notice>}>
              {renderPage()}
            </Suspense>
          </main>

          <GlobalSearch pages={navItems} open={searchOpen} onOpenChange={setSearchOpen} />
        </div>
      </WorkspaceTokenContext.Provider>
    </MotionConfig>
  )
}
