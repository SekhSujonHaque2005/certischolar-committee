import { useEffect, useState } from 'react'
import { ArrowRight, Award, Gavel, GraduationCap, Scale, ShieldAlert } from 'lucide-react'
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { call } from './api.js'
import { getAnalyticsOverview, getOnboarding } from './ui/accountApi.js'
import { DoubleBezelCard, RiskBadge } from './ui/RadixUI.jsx'
import EmptyScenario from './ui/EmptyScenario.jsx'

export default function Overview({ config, runtime }) {
  const token = runtime.token
  const [live, setLive] = useState(null)
  const [onboarding, setOnboarding] = useState(null)
  const [cases, setCases] = useState([])

  useEffect(() => {
    if (!token) {
      setLive(null)
      setOnboarding(null)
      setCases([])
      return
    }
    getAnalyticsOverview(token).then(setLive).catch(() => setLive(null))
    getOnboarding(token).then(setOnboarding).catch(() => setOnboarding(null))
    call('listCommitteeCases', { token })
      .then(res => setCases(res.data?.results || []))
      .catch(() => setCases([]))
  }, [token, runtime.epoch])

  const analytics = live || {}
  const statusData = Object.entries(analytics.applicationsByStatus || {}).map(([name, total]) => ({ name, total }))

  const stats = [
    { label: 'Docket & Tenant Cases', value: analytics.applicationsCount ?? cases.length, icon: Gavel, bg: '#fef3c7', color: '#b45309' },
    { label: 'Scholar Passports Issued', value: analytics.passportsIssuedCount ?? 0, icon: Award, bg: '#d1fae5', color: '#059669' },
    { label: 'Active Schemes', value: analytics.activeSchemesCount ?? 0, icon: GraduationCap, bg: '#e0f2fe', color: '#0369a1' },
  ]

  return (
    <div className="cs-section" style={{ display: 'grid', gap: 18 }}>
      <DoubleBezelCard
        title="Scholarship Decisions & Review Summary"
        subtitle={live ? config.description : `${config.description} (Sign in to load committee docket)`}
        action={
          <a className="cs-button cs-primary" href="#/deliberation">
            Open Deliberation Docket <ArrowRight size={15} />
          </a>
        }
      >
        <div style={{ display: 'grid', gap: 16 }}>
          {token && onboarding && !onboarding.isVerified && (
            <div className="cs-notice cs-attention">
              <ShieldAlert size={17} />
              <div style={{ flex: 1 }}>
                <strong>Committee Credential Status ({onboarding.status})</strong>: Upload your faculty/committee appointment ID for Admin confirmation.
              </div>
              <a className="cs-button cs-small cs-primary" href="#/onboarding">Verify Credential</a>
            </div>
          )}
          <div style={{ display: 'grid', gap: 14, gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))' }}>
            {stats.map(item => {
              const Icon = item.icon
              return (
                <div key={item.label} style={{ padding: 16, borderRadius: 14, background: 'var(--cs-bg)', border: '1px solid var(--cs-line)', display: 'grid', gap: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span style={{ width: 34, height: 34, borderRadius: 10, background: item.bg, color: item.color, display: 'grid', placeItems: 'center' }}>
                      <Icon size={17} />
                    </span>
                    <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--cs-muted)' }}>{item.label}</span>
                  </div>
                  <strong style={{ fontSize: 28, lineHeight: 1 }}>{item.value}</strong>
                </div>
              )
            })}
          </div>
        </div>
      </DoubleBezelCard>

      <div className="cs-overview-grid">
        <DoubleBezelCard title="Cycle Stage Standing" subtitle="Live breakdown across deliberated applications" action={<Scale size={18} />}>
          {statusData.length > 0 ? (
            <div style={{ width: '100%', height: 225 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={statusData}>
                  <XAxis dataKey="name" tick={{ fontSize: 10.5 }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip />
                  <Bar dataKey="total" fill="#b45309" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyScenario
              variant="velocity"
              title={token ? 'No active cases' : 'Decision progress'}
              description={token ? 'No committee cases available yet in the active cycle.' : 'Sign in as a Committee Member to view live decision progress.'}
            />
          )}
        </DoubleBezelCard>

        <DoubleBezelCard title="Applications Ready for Decision" subtitle="Ready for impartiality confirmation & final vote" action={<Award size={18} />}>
          <div style={{ display: 'grid', gap: 10 }}>
            {cases.length > 0 ? cases.slice(0, 4).map(row => (
              <a
                key={row.id}
                href="#/deliberation"
                style={{ textDecoration: 'none', color: 'inherit', padding: '10px 12px', borderRadius: 12, background: 'var(--cs-bg)', border: '1px solid var(--cs-line)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}
              >
                <div>
                  <strong style={{ display: 'block', fontSize: 13.5 }}>
                    {row.applicantName} ({row.applicationNumber})
                  </strong>
                  <span style={{ fontSize: 12, color: 'var(--cs-muted)' }}>
                    {row.scheme?.title || row.schemeTitle || 'Scholarship Scheme'} | {row.status}
                  </span>
                </div>
                <RiskBadge
                  score={row.ruleEngineResult === 'ELIGIBLE' ? 10 : 42}
                  level={row.ruleEngineResult === 'ELIGIBLE' ? 'LOW' : 'MEDIUM'}
                />
              </a>
            )) : (
              <EmptyScenario
                variant="committee"
                compact
                title={token ? 'No pending votes' : 'Candidate dossier'}
                description={token ? 'No assigned applications awaiting your vote.' : 'Sign in to review assigned candidates.'}
              />
            )}
            <a className="cs-button cs-primary cs-small" href="#/deliberation">Open Deliberation Board</a>
          </div>
        </DoubleBezelCard>
      </div>
    </div>
  )
}
