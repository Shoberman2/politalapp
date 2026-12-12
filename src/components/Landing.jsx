import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import SenatorSlides from './SenatorSlides'
import LookupStudy from './LookupStudy'
import { LookupAction, LookupBand } from './ClosingCta'
import { displayName } from '../utils/tellYourRepDraft'
import { toStateName } from '../utils/states'
import { getFeaturedMembers } from '../services/congress'
import BillReader from './BillReader'
import { rollCallHref } from '../services/floorVotes'
import { getMemberRecord } from '../services/memberRecord'
import SEO from './SEO'
import { LANDING_FAQ as FAQ } from '../data/landingFaq'
import { HOME_TITLE, HOME_DESCRIPTION, HOME_H1, HOME_MISSION, HOME_FEATURES, homeJsonLdGraph } from '../data/homeSeo'
import { recordPath } from '../../shared/memberRecord.js'
import '../styles/Landing.css'

function voteDate(value) {
  if (!value) return ''
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC',
  })
}

const NO_RECORD = 'The record could not be loaded right now.'
function Landing() {
  const [featuredMembers, setFeaturedMembers] = useState([])
  const [featuredRecord, setFeaturedRecord] = useState(null)
  // Failures end the skeletons: a mock shows a one-line fallback instead of
  // loading forever.
  const [membersFailed, setMembersFailed] = useState(false)
  const [recordFailed, setRecordFailed] = useState(false)

  // These are examples from the current roster, never a guessed local delegation.
  useEffect(() => {
    let cancelled = false
    getFeaturedMembers(3)
      .then((members) => {
        if (cancelled) return
        if (members?.length) setFeaturedMembers(members)
        else { setMembersFailed(true); setRecordFailed(true) }
      })
      .catch(() => { if (!cancelled) { setMembersFailed(true); setRecordFailed(true) } })
    return () => { cancelled = true }
  }, [])

  // The vote record illustration: the real card for the first
  // featured member. Best-effort; a skeleton while it loads, a one-line
  // fallback if it fails.
  const recordMemberId = featuredMembers[0]?.bioguideId
  useEffect(() => {
    if (!recordMemberId) return undefined
    let cancelled = false
    getMemberRecord(recordMemberId)
      .then((r) => {
        if (cancelled) return
        if (r) setFeaturedRecord(r)
        else setRecordFailed(true)
      })
      .catch(() => { if (!cancelled) setRecordFailed(true) })
    return () => { cancelled = true }
  }, [recordMemberId])

  // The find feature's illustration, built from real members, with a skeleton fallback.
  const repsRows = featuredMembers.length ? featuredMembers : membersFailed ? [] : [null, null, null]
  const repsVisual = (
    <div className="mock mock-reps">
      {membersFailed && <p className="mk-unavailable">Members could not be loaded right now.</p>}
      {repsRows.map((m, i) => {
        const bioguideId = m?.bioguideId
        const photo = m && (m.imageUrl || m.photoFallbackUrl)
        const partyKey = (m?.party || '').toLowerCase()
        const party = { d: 'Democrat', r: 'Republican', i: 'Independent' }[partyKey] || m?.party
        const Row = m ? Link : 'div'
        return (
          <Row className="mk-rep" key={bioguideId || i} to={m ? recordPath(bioguideId, displayName(m.name)) : undefined}>
            {photo ? (
              <img
                className="mk-avatar"
                src={photo}
                alt=""
                loading="lazy"
                onError={(e) => {
                  // High-res unitedstates portrait failed (e.g. a brand-new
                  // member): fall back to the API's own portrait, then hide.
                  const el = e.currentTarget
                  const fb = m.photoFallbackUrl
                  if (fb && el.dataset.fb !== '1') { el.dataset.fb = '1'; el.src = fb }
                  else el.style.visibility = 'hidden'
                }}
              />
            ) : (
              <span className="mk-avatar" />
            )}
            <span className="mk-lines">
              {m ? <b>{displayName(m.name)}</b> : <b className="mk-skel" />}
              {m
                ? <small>{[m.chamber === 'senate' ? 'Senate' : 'House', toStateName(m.state), party].filter(Boolean).join(' · ')}</small>
                : <small className="mk-skel mk-skel-sm" />}
            </span>
          </Row>
        )
      })}
    </div>
  )

  // The vote record feature: the real one-screen record card for a featured member,
  // laid out like their profile (photo, seat, totals, latest votes).
  const rs = featuredRecord?.stats
  const recordPhoto = featuredRecord ? (featuredMembers[0]?.imageUrl || featuredRecord.photo_url || featuredMembers[0]?.photoFallbackUrl) : null
  const recordVisual = (
    <div className="mock mock-record">
      {featuredRecord ? (
        <>
          <div className="mk-rec-head">
            {recordPhoto ? (
              <img
                className="mk-rec-photo"
                src={recordPhoto}
                alt=""
                loading="lazy"
                onError={(e) => {
                  const el = e.currentTarget
                  const fb = featuredMembers[0]?.photoFallbackUrl
                  if (fb && el.dataset.fb !== '1') { el.dataset.fb = '1'; el.src = fb }
                  else el.style.visibility = 'hidden'
                }}
              />
            ) : <span className="mk-rec-photo" />}
            <span className="mk-rec-id">
              <b>{displayName(featuredRecord.name)}</b>
              <small>{featuredRecord.chamber === 'senate' ? 'U.S. Senate' : 'U.S. House'} · {toStateName(featuredRecord.state)}</small>
            </span>
          </div>
          {rs && (
            <div className="mk-rec-stats">
              <span><b>{rs.total}</b><small>Votes held</small></span>
              <span><b>{rs.cast}</b><small>Votes cast</small></span>
              <span><b>{rs.notVoting}</b><small>Didn’t vote</small></span>
            </div>
          )}
          {(featuredRecord.recentVotes || []).slice(0, 3).map((v) => (
            <Link className="mk-rec-vote" key={v.roll_call_id} to={v.path || rollCallHref(v.roll_call_id)}>
              <span className="mk-desc">{[v.bill?.label || (v.roll && `Vote ${v.roll}`), v.bill?.title || v.question?.replace(/^On Agreeing to the Resolution$/i, 'Approve the resolution')].filter(Boolean).join(' · ')}</span>
              {v.position && <span className={`mk-pos ${String(v.position).toLowerCase().replace(/\s+/g, '-')}`}>{{ Yea: 'Yes', Nay: 'No' }[v.position] || v.position}</span>}
            </Link>
          ))}
        </>
      ) : recordFailed ? (
        <p className="mk-unavailable">{NO_RECORD}</p>
      ) : (
        <>
          <div className="mk-rec-head"><span className="mk-rec-photo" /><b className="mk-skel" style={{ width: 140, maxWidth: 'none', height: 14 }} /></div>
          <span className="mk-skel" style={{ width: '80%', maxWidth: 'none', marginTop: 14 }} />
          <span className="mk-skel" style={{ width: '64%', maxWidth: 'none', marginTop: 8 }} />
        </>
      )}
    </div>
  )

  const VISUALS = { find: repsVisual, activity: <BillReader />, votes: recordVisual }
  const exampleVote = featuredRecord?.recentVotes?.[0]
  const votePath = exampleVote?.path || rollCallHref(exampleVote?.roll_call_id)
  const exampleName = featuredRecord && displayName(featuredRecord.name)
  const LINK_OVERRIDES = {
    votes: featuredRecord && { to: recordPath(featuredRecord.id, featuredRecord.name), label: 'Full voting record' },
  }
  function renderFeature(feature) {
    const link = LINK_OVERRIDES[feature.id] || { to: feature.href, label: feature.label }
    return (
      <article className={`feature feature-${feature.id}`} key={feature.id}>
        <div className="feature-text">
          <h2>{feature.title}</h2>
          <p>{feature.id === 'votes' && exampleVote?.voted_at && voteDate(exampleVote.voted_at)
            ? `See ${exampleName}’s voting record through ${voteDate(exampleVote.voted_at)}.`
            : feature.body}</p>
          <Link className="btn-text feature-link" to={link.to}>{link.label}</Link>
          {feature.id === 'votes' && votePath && (
            <Link className="btn-text feature-link" to={votePath + '#tell-your-rep'}>Write about the latest vote</Link>
          )}
        </div>
        <div className="feature-visual">{VISUALS[feature.id]}</div>
      </article>
    )
  }

  return (
    <div className="bw landing">
      <SEO fullTitle={HOME_TITLE} description={HOME_DESCRIPTION} path="/" schema={homeJsonLdGraph({ dateModified: null })} />

      {/* ===== HERO: centered question and lookup ===== */}
      <section className="hero">
        <div className="hero-inner">
          <h1 className="hero-title">{HOME_H1}</h1>
          <p className="hero-mission">{HOME_MISSION}</p>
          <LookupAction />
          <LookupStudy />
        </div>
      </section>

      <SenatorSlides />

      {/* ===== FEATURES: one idea per section, a simple real-data image each ===== */}
      <section className="features">
        {HOME_FEATURES.map(renderFeature)}
      </section>

      {/* ===== FAQ: one question open at a time ===== */}
      <section className="faq" aria-labelledby="faq-title">
        <div className="faq-inner">
          <h2 id="faq-title">Common Questions</h2>
          <div className="faq-list">
            {FAQ.map((item) => (
              <details key={item.q} className="faq-item" name="landing-faq">
                <summary>{item.q}</summary>
                <p>{item.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <LookupBand />
    </div>
  )
}

export default Landing
