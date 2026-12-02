import { useEffect, useState } from 'react'
import { ArrowDownToLine, Award, CheckCircle2, Eye, FileText, Gavel, Scale, ShieldAlert } from 'lucide-react'
import { call, saveFile } from './api.js'
import AiDraftButton from './ui/AiDraftButton.jsx'
import ApplicationChat from './ui/ApplicationChat.jsx'
import DocumentViewer, { detectDocumentInfo } from './ui/DocumentViewer.jsx'
import { AriaListbox, DoubleBezelCard, RadixDialog, RadixProgress, RiskBadge, VerificationGateCard } from './ui/RadixUI.jsx'

export default function DeliberationBoard({ runtime }) {
  const token = runtime.token
  const [cases, setCases] = useState([])
  const [selectedId, setSelectedId] = useState('')
  const [detail, setDetail] = useState(null)
  const [decisionCtx, setDecisionCtx] = useState(null)
  const [vote, setVote] = useState('APPROVE')
  const [rationale, setRationale] = useState('')
  const [coiConfirmed, setCoiConfirmed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState(null)
  const [viewerOpen, setViewerOpen] = useState(false)
  const [viewerDoc, setViewerDoc] = useState(null)
  const [loadingDocId, setLoadingDocId] = useState('')

  async function inspectCandidateDoc(doc, { downloadOnly = false } = {}) {
    if (!token || !doc?.id || loadingDocId) return
    setLoadingDocId(doc.id)
    try {
      const res = await call('downloadDocument', { token, params: { document_id: doc.id } })
      if (!(res.data instanceof Blob)) throw new Error('Unable to load document file.')
      const info = await detectDocumentInfo(res.data, {
        fallbackName: doc.fileName,
        fallbackMime: doc.mimeType,
        headers: res.headers,
      })
      if (downloadOnly) {
        saveFile(res.data, info.fileName)
        return
      }
      if (viewerDoc?.url) URL.revokeObjectURL(viewerDoc.url)
      setViewerDoc({
        blob: res.data,
        url: URL.createObjectURL(res.data),
        fileName: info.fileName,
        mimeType: info.mimeType,
        docType: doc.docType,
      })
      setViewerOpen(true)
    } catch (err) {
      setNotice({ kind: 'error', text: err.message })
    } finally {
      setLoadingDocId('')
    }
  }

  useEffect(() => {
    if (!token) return
    call('listCommitteeCases', { token })
      .then(res => {
        const list = res.data?.results || []
        setCases(list)
        if (!selectedId && list.length) setSelectedId(list[0].id)
      })
      .catch(() => {})
  }, [token, runtime.epoch])

  useEffect(() => {
    if (!token || !selectedId) return
    Promise.all([
      call('getApplication', { token, params: { application_id: selectedId } }).catch(() => null),
      call('getApplicationDecisionContext', { token, params: { application_id: selectedId } }).catch(() => null),
    ]).then(([appRes, ctxRes]) => {
      if (appRes) setDetail(appRes.data)
      if (ctxRes) setDecisionCtx(ctxRes.data)
    })
  }, [token, selectedId, runtime.epoch])

  async function submitVote(e) {
    e.preventDefault()
    if (!token || !detail || !rationale.trim() || !coiConfirmed || busy) return
    setBusy(true)
    setNotice(null)
    try {
      const res = await call('recordCommitteeVote', {
        token,
        params: { application_id: detail.id },
        key: crypto.randomUUID(),
        body: { decision: vote, remarks: rationale.trim() },
      })
      setNotice({
        kind: 'success',
        text: res.data?.scholarPassport
          ? `All required committee votes received. Scholar Passport issued: ${res.data.scholarPassport.passportCode}`
          : 'Committee vote recorded in official ledger.',
      })
      setRationale('')
      runtime.refresh?.()
    } catch (err) {
      setNotice({ kind: 'error', text: err.message })
    } finally {
      setBusy(false)
    }
  }

  const votes = decisionCtx?.votes || []
  const quorum = decisionCtx?.quorum || 2
  const quorumPct = Math.min(100, Math.round((votes.length / Math.max(1, quorum)) * 100))

  if (token && runtime.onboardingReady && (!runtime.onboarding || !runtime.onboarding.isVerified)) {
    return (
      <div className="cs-section" style={{ display: 'grid', gap: 18 }}>
        <DoubleBezelCard
          title="Governance Deliberation Board"
          subtitle="Complete committee staff verification before voting on scholarship awards"
        >
          <VerificationGateCard
            onboarding={runtime.onboarding}
            workflowLabel="recording committee votes and issuing Scholar Passports"
          />
        </DoubleBezelCard>
      </div>
    )
  }

  return (
    <div className="cs-section" style={{ display: 'grid', gap: 18 }}>
      <div style={{ display: 'grid', gap: 18, gridTemplateColumns: 'minmax(260px, 340px) minmax(0, 1fr)' }} className="cs-docket-grid">
        <DoubleBezelCard title="Assigned Docket" subtitle={`${cases.length} cases queued`}>
          <div style={{ display: 'grid', gap: 8 }}>
            {cases.length ? cases.map(c => (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedId(c.id)}
                style={{
                  textAlign: 'left',
                  padding: '11px 12px',
                  borderRadius: 12,
                  border: `1px solid ${c.id === selectedId ? '#b45309' : 'var(--cs-line)'}`,
                  background: c.id === selectedId ? 'var(--cs-tint)' : 'var(--cs-bg)',
                  display: 'grid',
                  gap: 4,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                  <strong>{c.applicationNumber}</strong>
                  <span className="cs-status cs-attention">{c.status}</span>
                </div>
                <span style={{ fontSize: 13.5, fontWeight: 700 }}>{c.applicantName}</span>
                <span style={{ fontSize: 12, color: 'var(--cs-muted)' }}>
                  Marks: {c.recomputedPercentage ?? c.declaredPercentage ?? 'N/A'}% | {c.ruleEngineResult}
                </span>
              </button>
            )) : (
              <p className="cs-muted">No active cases assigned for committee vote.</p>
            )}
          </div>
        </DoubleBezelCard>

        <div style={{ display: 'grid', gap: 16 }}>
          <DoubleBezelCard
            title={detail ? `${detail.applicantName} (${detail.applicationNumber})` : 'Governance Resolution Panel'}
            subtitle={detail?.scheme?.title || 'Select a candidate from the docket'}
            action={detail ? <RiskBadge score={detail.ruleEngineResult === 'ELIGIBLE' ? 10 : 42} level={detail.ruleEngineResult === 'ELIGIBLE' ? 'LOW' : 'MEDIUM'} /> : <Scale size={19} />}
          >
            {!detail ? (
              <p className="cs-muted">Choose an application on the left to review applicant details and cast your decision.</p>
            ) : (
              <div style={{ display: 'grid', gap: 16 }}>
                <div style={{ display: 'grid', gap: 8, padding: 14, borderRadius: 14, background: 'var(--cs-bg)', border: '1px solid var(--cs-line)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                    <strong>Committee Voting Progress</strong>
                    <span>{votes.length} of {quorum} votes recorded</span>
                  </div>
                  <RadixProgress value={quorumPct} label="Committee voting progress" />
                </div>

                <dl className="cs-record">
                  <div><dt>Declared / Recomputed %</dt><dd>{detail.recomputedPercentage ?? detail.declaredPercentage ?? 'N/A'}%</dd></div>
                  <div><dt>Declared Annual Income</dt><dd>{detail.declaredAnnualIncome ? `INR ${detail.declaredAnnualIncome.toLocaleString('en-IN')}` : 'N/A'}</dd></div>
                  <div><dt>Rule Engine Result</dt><dd>{detail.ruleEngineResult}</dd></div>
                  <div><dt>Benefit Tier</dt><dd>{detail.scheme?.benefit || 'Governed fee waiver'}</dd></div>
                </dl>

                {(detail.documents || []).length > 0 && (
                  <div style={{ display: 'grid', gap: 8, padding: 12, borderRadius: 12, background: 'var(--cs-bg)', border: '1px solid var(--cs-line)' }}>
                    <strong style={{ fontSize: 13 }}>Candidate Supporting Documents ({detail.documents.length})</strong>
                    {detail.documents.map(doc => (
                      <div key={doc.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, padding: '8px 10px', borderRadius: 10, background: '#fff', border: '1px solid var(--cs-line)', flexWrap: 'wrap' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <FileText size={15} />
                          <div>
                            <strong style={{ display: 'block', fontSize: 13 }}>{doc.customLabel || doc.fileName}</strong>
                            <span style={{ fontSize: 11.5, color: 'var(--cs-muted)' }}>
                              {doc.customLabel ? `${doc.fileName} · ` : ''}{doc.docType} | {doc.status}
                            </span>
                          </div>
                        </div>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button type="button" className="cs-button cs-small" disabled={loadingDocId === doc.id} onClick={() => inspectCandidateDoc(doc)}>
                            <Eye size={13} /> {loadingDocId === doc.id ? 'Opening...' : 'View'}
                          </button>
                          <button type="button" className="cs-button cs-small" disabled={loadingDocId === doc.id} onClick={() => inspectCandidateDoc(doc, { downloadOnly: true })}>
                            <ArrowDownToLine size={13} /> Download
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {detail.customResponses && Object.keys(detail.customResponses).length > 0 && (
                  <div style={{ display: 'grid', gap: 8, padding: 12, borderRadius: 12, background: 'var(--cs-bg)', border: '1px solid var(--cs-line)' }}>
                    <strong style={{ fontSize: 13 }}>Candidate Additional Step Responses</strong>
                    <dl className="cs-record">
                      {Object.entries(detail.customResponses).map(([key, val]) => {
                        const matched = (detail.scheme?.customSteps || [])
                          .flatMap(st => st.fields || [])
                          .find(fld => fld.key === key)
                        return (
                          <div key={key}>
                            <dt>{matched?.label || key}</dt>
                            <dd>{typeof val === 'boolean' ? (val ? 'Yes' : 'No') : String(val)}</dd>
                          </div>
                        )
                      })}
                    </dl>
                  </div>
                )}

                {detail.status === 'FINAL_AWARDED' ? (
                  <div className="cs-notice cs-success">
                    <Award size={18} />
                    <span>Award decision finalized. Scholar Passport has been issued.</span>
                  </div>
                ) : (
                  <form onSubmit={submitVote} style={{ display: 'grid', gap: 12, paddingTop: 8, borderTop: '1px solid var(--cs-line)' }}>
                    <div className="cs-input">
                      <label>Formal committee resolution<span className="cs-required-star" aria-hidden="true">*</span></label>
                      <AriaListbox
                        value={vote}
                        options={[
                          { value: 'APPROVE', label: 'APPROVE Award & Seal Scholar Passport' },
                          { value: 'DEFER', label: 'DEFER pending further clarification' },
                          { value: 'NOT_AWARDED', label: 'FINAL NOT AWARDED (Criteria unmet)' },
                        ]}
                        onChange={setVote}
                      />
                    </div>
                    <div className="cs-input">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <label>Resolution rationale<span className="cs-required-star" aria-hidden="true">*</span></label>
                        <AiDraftButton
                          token={token}
                          task="committee_rationale"
                          label="Draft rationale"
                          context={{ name: detail.applicantName, schemeTitle: detail.scheme?.title, cgpa: detail.recomputedPercentage || detail.declaredPercentage, notes: rationale }}
                          onDraft={setRationale}
                        />
                      </div>
                      <textarea rows={3} required value={rationale} onChange={e => setRationale(e.target.value)} placeholder="State rubric reasoning for audit ledger..." />
                    </div>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, cursor: 'pointer' }}>
                      <input type="checkbox" required checked={coiConfirmed} onChange={e => setCoiConfirmed(e.target.checked)} />
                      <span>I confirm no personal or financial conflict of interest with this candidate.<span className="cs-required-star" aria-hidden="true">*</span></span>
                    </label>
                    {notice && (
                      <div className={`cs-notice cs-${notice.kind}`}>
                        {notice.kind === 'success' ? <CheckCircle2 size={16} /> : <ShieldAlert size={16} />}
                        <span>{notice.text}</span>
                      </div>
                    )}
                    <button type="submit" className="cs-button cs-primary" disabled={busy || !coiConfirmed || !rationale.trim()}>
                      <Gavel size={15} /> {busy ? 'Sealing vote...' : 'Seal Committee Vote'}
                    </button>
                  </form>
                )}
              </div>
            )}
          </DoubleBezelCard>
          {detail && <ApplicationChat applicationId={detail.id} token={token} role="committee" />}
        </div>
      </div>

      <RadixDialog
        open={viewerOpen}
        onOpenChange={open => {
          setViewerOpen(open)
          if (!open && viewerDoc?.url) {
            URL.revokeObjectURL(viewerDoc.url)
            setViewerDoc(null)
          }
        }}
        title={viewerDoc?.fileName || 'Document Viewer'}
        subtitle={viewerDoc?.docType || ''}
      >
        {viewerDoc && (
          <DocumentViewer
            blob={viewerDoc.blob}
            blobUrl={viewerDoc.url}
            fileName={viewerDoc.fileName}
            mimeType={viewerDoc.mimeType}
            minHeight={360}
          />
        )}
      </RadixDialog>
    </div>
  )
}
