import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import LookupStudy from './LookupStudy'
import ZipLookup from './ZipLookup'
import { LookupBand } from './ClosingCta'
import BillReader from './BillReader'
import { getFeaturedMembers, getTrendingBills } from '../services/congress'
import { getRecentFloorVotes, pickHeadlineVote, rollCallHref, hasSomethingToShow } from '../services/floorVotes'
import { getMemberRecord } from '../services/memberRecord'
import Term from './Term'
import GovernmentLadder from './GovernmentLadder'
import SEO from './SEO'
import { LANDING_FAQ as FAQ } from '../data/landingFaq'
import { CIVICS_PRIMER } from '../data/civicsPrimer'
import { HOME_TITLE, HOME_DESCRIPTION, HOME_H1, HOME_FEATURES, homeJsonLdGraph } from '../data/homeSeo'
import { recordPath } from '../../shared/memberRecord.js'
import '../styles/Landing.css'

const truncate = (str, max) => (str && str.length > max ? `${str.slice(0, max - 1).trimEnd()}…` : str || '')

// Map a derived result string to a color intent for the result word.
function resultKindOf(result) {
  if (!result) return 'neutral'
  const r = result.toLowerCase()
  if (r.includes('reject') || r.includes('fail')) return 'fail'
  if (r.includes('passed') || r.includes('invoked') || r.includes('confirmed') || r.includes('agreed')) return 'pass'
  return 'neutral'
}

const NO_VOTE = 'No recorded vote available right now.'
const NO_RECORD = 'The record could not be loaded right now.'
// The hero ticker: at most this many votes, and at least this long a loop.
const TICKER_MAX = 12
const TICKER_SECONDS_PER_ITEM = 7
const TICKER_MIN_SECONDS = 40
const REDUCED_MOTION = '(prefers-reduced-motion: reduce)'

const reducedMotionQuery = () => (typeof window !== 'undefined' && typeof window.matchMedia === 'function'
  ? window.matchMedia(REDUCED_MOTION)
  : null)

// True when the reader asked for less motion; follows the setting live. Older
// Safari only has the deprecated addListener/removeListener pair.
function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(() => !!reducedMotionQuery()?.matches)
  useEffect(() => {
    const mq = reducedMotionQuery()
    if (!mq) return undefined
    const onChange = (e) => setReduced(!!e.matches)
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', onChange)
      return () => mq.removeEventListener('change', onChange)
    }
    if (typeof mq.addListener === 'function') {
      mq.addListener(onChange)
      return () => mq.removeListener(onChange)
    }
    return undefined
  }, [])
  return reduced
}

// Copies of the ticker list needed for a seamless loop: the track shifts by
// one copy, so the copies must cover the viewport plus one copy. Never fewer
// than two (also the answer when nothing can be measured).
function tickerCopies(viewportWidth, copyWidth) {
  if (!(viewportWidth > 0) || !(copyWidth > 0)) return 2
  return Math.max(2, Math.ceil(viewportWidth / copyWidth) + 1)
}

// The ticker item's accessible name, e.g. "House roll call 412, H.R. 9340:
// A bill to fund the parks, 215 to 210, Passed". Missing parts are left out.
function tickerItemLabel(v, subject) {
  const roll = v.chamber && v.number != null ? `${v.chamber} roll call ${v.number}`
    : v.chamber ? v.chamber
      : v.number != null ? `Roll call ${v.number}` : null
  const clean = subject ? subject.replace(/[\s.,;:]+$/, '') : subject
  const about = v.bill?.display ? (clean ? `${v.bill.display}: ${clean}` : v.bill.display) : clean
  const tally = v.yea != null && v.nay != null ? `${v.yea} to ${v.nay}` : null
  return [roll, about, tally, v.result].filter(Boolean).join(', ')
}

function fromFloorVote(v) {
  return {
    key: v.id,
    chamber: v.chamber,
    number: v.number ?? null,
    rollLabel: v.number != null ? `Roll Call ${v.number}` : null,
    voteHref: rollCallHref(v.id),
    bill: v.bill,
    text: truncate(v.description || v.question || '', 92),
    question: v.question || null,
    description: v.description || null,
    votedAt: v.votedAt || null,
    yea: v.yea,
    nay: v.nay,
    tally: v.yea != null && v.nay != null ? `${v.yea}–${v.nay}` : null,
    result: v.result,
    resultKind: resultKindOf(v.result),
  }
}

// "Motion to Invoke Cloture on the Motion to Proceed to H.R. 9340; A bill to
// amend…" reads as procedure first. Keep what the vote was about: the bill's
// own words after the semicolon, else the description, else the question.
// Long subjects are cut at a word boundary to at most `max` characters,
// ellipsis included, without a dangling comma, semicolon or colon.
function voteSubject(v, max = 110) {
  const desc = String(v.description || '')
  const after = desc.includes(';') ? desc.slice(desc.indexOf(';') + 1).trim() : ''
  const text = after || desc || v.question || ''
  if (text.length <= max) return text
  const cut = text.slice(0, max)
  const space = cut.lastIndexOf(' ')
  const head = space > 0 ? cut.slice(0, space) : cut.slice(0, max - 1)
  return `${head.trimEnd().replace(/[,;:]$/, '')}…`
}

function Landing() {
  // The recorded votes; the headline vote is picked from these with
  // pickHeadlineVote.
  const [floorVotes, setFloorVotes] = useState([])
  // votesReady: the recorded votes have resolved (or failed), so skeletons
  // give way to real rows or the one-line fallback.
  const [votesReady, setVotesReady] = useState(false)
  const reducedMotion = usePrefersReducedMotion()
  // The hero ticker: paused by the reader's Pause control; focused while a
  // link inside it has keyboard focus (the strip stops and scrolls instead).
  const [tickerPaused, setTickerPaused] = useState(false)
  const [tickerFocused, setTickerFocused] = useState(false)
  const [tickerCopyCount, setTickerCopyCount] = useState(2)
  const tickerViewportRef = useRef(null)
  const tickerGroupRef = useRef(null)
  const [featuredBill, setFeaturedBill] = useState(null)
  const [featuredMembers, setFeaturedMembers] = useState([])
  const [featuredRecord, setFeaturedRecord] = useState(null)
  // Failures end the skeletons: a mock shows a one-line fallback instead of
  // loading forever.
  const [membersFailed, setMembersFailed] = useState(false)
  const [recordFailed, setRecordFailed] = useState(false)

  // The extra record examples fetch a current bill only when requested.
  async function loadBill(event) {
    if (!event.currentTarget.open || featuredBill) return
    const bills = await getTrendingBills().catch(() => [])
    const current = bills?.find(bill => bill.congress && bill.type && bill.number)
    if (current) setFeaturedBill(current)
  }

  // Real members for the expandable record examples: actual names
  // and headshots instead of blank placeholders. Best-effort; the mock shows
  // a skeleton while this resolves and a one-line fallback if it fails.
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

  // The latest recorded votes, for the ticker and the mocks built on the
  // headline vote. Real data only: an empty or failed query shows the one-line
  // fallback, never invented votes.
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        // The service never rejects: a failed query resolves to null.
        const data = await getRecentFloorVotes(16)
        if (cancelled) return
        const all = data?.votes || []
        setFloorVotes(all)
      } catch {
        // Only runs if a future change (or a test double) makes the service
        // reject: treat that like an empty feed.
      } finally {
        if (!cancelled) setVotesReady(true)
      }
    })()
    return () => { cancelled = true }
  }, [])

  // The find feature's illustration, built from real members, with a skeleton fallback.
  const repsRows = featuredMembers.length ? featuredMembers : membersFailed ? [] : [null, null, null]
  const repsVisual = (
    <div className="mock mock-reps" aria-hidden="true">
      {membersFailed && <p className="mk-unavailable">Members could not be loaded right now.</p>}
      {repsRows.map((m, i) => {
        const bioguideId = m?.bioguideId
        const photo = m && (m.imageUrl || m.photoFallbackUrl)
        const partyKey = (m?.party || '').toLowerCase()
        const ptag = partyKey === 'r' ? 'r' : partyKey === 'i' ? 'i' : 'd'
        return (
          <div className="mk-rep" key={bioguideId || i}>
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
              {m ? <b>{m.name}</b> : <b className="mk-skel" />}
              {m
                ? <small>{m.chamber === 'senate' ? 'U.S. Senate' : 'U.S. House'}{m.state ? ` · ${m.state}` : ''}</small>
                : <small className="mk-skel mk-skel-sm" />}
            </span>
            {m?.party && <span className={`ptag ${ptag}`}>{m.party}</span>}
          </div>
        )
      })}
    </div>
  )

  // The headline vote, picked by pickHeadlineVote:
  // the latest vote with a roll-call page, a bill and a real tally, else the
  // latest vote with a roll-call page and anything to show. Never invented.
  const headlineRaw = pickHeadlineVote(floorVotes)
  const headlineVote = headlineRaw ? fromFloorVote(headlineRaw) : null
  // The hero ticker: the recorded votes newest first (the service order), only
  // ones with a roll-call page to link to. Real data only; never padded.
  const tickerVotes = floorVotes
    .filter(hasSomethingToShow)
    .map(fromFloorVote)
    .filter((v) => v.voteHref)
    .slice(0, TICKER_MAX)
  // Seconds for the track to move by one copy of the list.
  const tickerSeconds = Math.max(TICKER_MIN_SECONDS, TICKER_SECONDS_PER_ITEM * tickerVotes.length)
  const tickerRolling = votesReady && tickerVotes.length > 0 && !reducedMotion
  const tickerKeys = tickerVotes.map((v) => v.key).join('|')
  // Measure one copy against the viewport so even a one-vote list covers the
  // strip with no gap; re-measured when either changes size.
  useLayoutEffect(() => {
    if (!tickerRolling) return undefined
    const measure = () => {
      const viewport = tickerViewportRef.current
      const group = tickerGroupRef.current
      if (!viewport || !group) return
      setTickerCopyCount(tickerCopies(viewport.getBoundingClientRect().width, group.getBoundingClientRect().width))
    }
    measure()
    if (typeof ResizeObserver === 'function') {
      const ro = new ResizeObserver(measure)
      if (tickerViewportRef.current) ro.observe(tickerViewportRef.current)
      if (tickerGroupRef.current) ro.observe(tickerGroupRef.current)
      return () => ro.disconnect()
    }
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [tickerRolling, tickerKeys])
  const tickerCopiesShown = reducedMotion ? 1 : tickerCopyCount
  // The track renders the list `tickerCopiesShown` times back to back and
  // shifts by one copy (--ft-shift), so the loop is seamless; every copy after
  // the first is hidden from assistive tech and the tab order.
  const renderTickerGroup = (index) => {
    const copy = index > 0
    return (
      <div
        className="ft-group"
        aria-hidden={copy ? 'true' : undefined}
        key={copy ? `copy-${index}` : 'main'}
        ref={copy ? undefined : tickerGroupRef}
      >
        {tickerVotes.map((v) => {
          const subject = voteSubject(v, 72)
          const roll = [v.chamber, v.number != null ? `Roll ${v.number}` : null].filter(Boolean).join(' · ')
          return (
            <Link
              className="ft-item"
              to={v.voteHref}
              key={v.key}
              tabIndex={copy ? -1 : undefined}
              aria-label={tickerItemLabel(v, subject)}
            >
              {roll && <span className="ft-roll">{roll}</span>}
              {v.bill?.display && <span className="ft-bill">{v.bill.display}</span>}
              <span className="ft-subject">{subject}</span>
              {v.tally && <span className="ft-tally">{v.tally}</span>}
              {v.result && <span className={`fr-result ${v.resultKind}`}>{v.result}</span>}
            </Link>
          )
        })}
      </div>
    )
  }
  // Keyboard focus on a ticker link stops the strip and lets the browser
  // scroll the focused link into view; leaving resets the scroll.
  // Only KEYBOARD focus counts: a mouse press also focuses the link, and
  // snapping the track back to offset 0 between mousedown and mouseup would
  // move a different link under the pointer and swallow the click.
  // A pointer press sets a flag for the rest of this task; the focus event it
  // raises is then ignored, so only Tab (or script) focus counts.
  const tickerPointerRef = useRef(false)
  const onTickerPointerDown = () => {
    tickerPointerRef.current = true
    setTimeout(() => { tickerPointerRef.current = false }, 0)
  }
  const onTickerFocus = (e) => {
    if (!e.target.closest?.('a.ft-item')) return
    if (tickerPointerRef.current) return
    setTickerFocused(true)
  }
  const onTickerBlur = (e) => {
    const next = e.relatedTarget
    const stillOnLink = next && e.currentTarget.contains(next) && next.closest?.('a.ft-item')
    if (stillOnLink) return
    if (tickerViewportRef.current) tickerViewportRef.current.scrollLeft = 0
    setTickerFocused(false)
  }

  // The vote record feature: the real one-screen record card for a featured member,
  // laid out like their profile (photo, seat, totals, latest votes).
  const rs = featuredRecord?.stats
  const recordPhoto = featuredRecord ? (featuredMembers[0]?.imageUrl || featuredRecord.photo_url || featuredMembers[0]?.photoFallbackUrl) : null
  const recordVisual = (
    <div className="mock mock-record" aria-hidden="true">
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
              <b>{featuredRecord.name}</b>
              <small>{featuredRecord.chamber === 'senate' ? 'U.S. Senate' : 'U.S. House'} · {featuredRecord.state}</small>
            </span>
          </div>
          {rs && (
            <div className="mk-rec-stats">
              <span><b>{rs.total}</b><small>Roll calls</small></span>
              <span><b>{rs.cast}</b><small>Votes cast</small></span>
              <span><b>{rs.notVoting}</b><small>Not voting</small></span>
            </div>
          )}
          {(featuredRecord.recentVotes || []).slice(0, 3).map((v) => (
            <div className="mk-rec-vote" key={v.roll_call_id}>
              <span className="mk-desc">{truncate(v.bill?.label ? `${v.bill.label} · ${v.question || ''}` : v.question, 44)}</span>
              {v.position && <span className={`mk-pos ${String(v.position).toLowerCase().replace(/\s+/g, '-')}`}>{v.position}</span>}
            </div>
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

  // The write feature: the opening of a real Tell your rep draft, built from
  // the latest recorded vote.
  const writeVisual = (
    <div className="mock mock-write" aria-hidden="true">
      {headlineVote ? (
        <p className="mk-letter">
          The {headlineVote.chamber || 'chamber'} voted on{' '}
          {headlineVote.bill ? `${headlineVote.bill.display}: ` : ''}{truncate(headlineVote.text, 70)}
          {headlineVote.tally ? ` The result was ${headlineVote.tally}.` : ''}
          <br />
          <span className="mk-yours">[Write your message here, in your own words.]</span>
        </p>
      ) : votesReady ? (
        <p className="mk-unavailable">{NO_VOTE}</p>
      ) : (
        <p className="mk-letter">
          <span className="mk-skel" style={{ width: '90%', maxWidth: 'none' }} />
          <span className="mk-skel" style={{ width: '70%', maxWidth: 'none', marginTop: 8 }} />
        </p>
      )}
      <span className="mk-src">You send it through their official contact page</span>
    </div>
  )

  const recordHref = featuredRecord ? recordPath(featuredRecord.id, featuredRecord.name) : '/my-representative'
  const writeHref = headlineVote ? `${headlineVote.voteHref}#tell-your-rep` : '/how-it-works'

  // Headlines and copy come from src/data/homeSeo.js, the same text the
  // server-rendered homepage gives crawlers and AI answer engines.
  const VISUALS = {
    find: <img src="/gov/primer-reps.jpg" alt="The House chamber" loading="lazy" />,
    bills: <BillReader />,
    votes: recordVisual,
    write: writeVisual,
  }
  const LINK_OVERRIDES = {
    votes: { to: recordHref, label: 'See a record' },
    write: { to: writeHref, label: 'Write about the latest vote' },
  }
  function renderFeature(feature) {
    const link = LINK_OVERRIDES[feature.id] || { to: feature.href, label: feature.label }
    return (
      <article className={`feature feature-${feature.id}`} key={feature.id}>
        <div className="feature-text">
          <h2>{feature.title}</h2>
          <p>{feature.body}</p>
          <Link className="btn-text feature-link" to={link.to}>{link.label}</Link>
        </div>
        <div className="feature-visual">{VISUALS[feature.id]}</div>
      </article>
    )
  }

  return (
    <div className="bw landing">
      <SEO fullTitle={HOME_TITLE} description={HOME_DESCRIPTION} path="/" schema={homeJsonLdGraph({ dateModified: null })} />

      {/* ===== HERO: centered question, mission, lookup, and the latest real votes ===== */}
      <section className="hero">
        <div className="hero-inner">
          <h1 className="hero-title">{HOME_H1}</h1>
          <p className="hero-mission">Enter your ZIP code to get started.</p>

          <ZipLookup place="hero" />
          <LookupStudy />
        </div>

        {/* The latest recorded votes as a news ticker that rolls left (the only
            continuously scrolling content on the site, loading indicators
            aside; DESIGN.md, 2026-10-06). */}
        <div
          className={`floor-ticker${tickerPaused ? ' is-paused' : ''}${tickerFocused ? ' is-focused' : ''}`}
          role="region"
          aria-label="Latest recorded votes"
          onPointerDownCapture={onTickerPointerDown}
          onMouseDownCapture={onTickerPointerDown}
          onFocus={onTickerFocus}
          onBlur={onTickerBlur}
        >
          <div className="ft-label">
            <span className="ft-label-long">Latest recorded votes</span>
            <span className="ft-label-short">Latest votes</span>
            {tickerRolling && (
              <button
                type="button"
                className="ft-pause"
                onClick={() => setTickerPaused((p) => !p)}
              >
                {tickerPaused ? 'Play' : 'Pause'}
              </button>
            )}
          </div>
          {!votesReady ? (
            <div className="ft-viewport">
              <div className="ft-track ft-static" aria-hidden="true">
                {[0, 1, 2].map((i) => (
                  <span className="ft-item ft-skel" key={i}>
                    <span className="mk-skel" style={{ width: 92, maxWidth: 'none', height: 10 }} />
                    <span className="mk-skel" style={{ width: 260, maxWidth: 'none', height: 12 }} />
                    <span className="mk-skel" style={{ width: 44, maxWidth: 'none', height: 10 }} />
                  </span>
                ))}
              </div>
            </div>
          ) : tickerVotes.length ? (
            <div className="ft-viewport" ref={tickerViewportRef}>
              <div
                className={`ft-track${reducedMotion ? ' ft-static' : ''}`}
                style={reducedMotion ? undefined : {
                  animationDuration: `${tickerSeconds}s`,
                  '--ft-shift': `${-(100 / tickerCopiesShown)}%`,
                }}
              >
                {Array.from({ length: tickerCopiesShown }, (_, i) => renderTickerGroup(i))}
              </div>
            </div>
          ) : (
            <p className="mk-unavailable ft-empty">{NO_VOTE}</p>
          )}
        </div>
      </section>

      {/* ===== FEATURES: one idea per section, a simple real-data image each ===== */}
      <section className="features">
        {HOME_FEATURES.slice(0, 2).map(renderFeature)}
      </section>

      <details className="more-records" onToggle={loadBill}>
        <summary>Explore votes and representatives</summary>
        <div className="features">
          <div className="feature">
            <div className="feature-text">
              <h2>Members of Congress</h2>
              <Link className="btn-text feature-link" to="/members">Browse members</Link>
            </div>
            <div className="feature-visual">{repsVisual}</div>
          </div>
          {featuredBill && (
            <div className="feature">
              <div className="feature-text">
                <h2>In Congress</h2>
                <Link className="btn-text feature-link"
                  to={`/bill/${featuredBill.congress}/${featuredBill.type.toLowerCase()}/${featuredBill.number}`}>
                  {featuredBill.headline || featuredBill.title}
                </Link>
              </div>
              <p>{featuredBill.whyItMatters || featuredBill.summary || featuredBill.latestAction?.text}</p>
            </div>
          )}
          {HOME_FEATURES.slice(2).map(renderFeature)}
        </div>
      </details>
      <details className="more-records">
        <summary>How government works</summary>
        <GovernmentLadder />

        {/* ===== PRIMER: five facts, each beside a real photograph ===== */}
        <section className="primer" aria-labelledby="primer-title">
          <div className="primer-inner">
            <h2 id="primer-title">New To Congress? Start Here.</h2>
            <ul className="primer-list">
              {CIVICS_PRIMER.map((p) => (
                <li key={p.title}>
                  <img src={p.image} alt={p.alt} width="1600" height="1000" loading="lazy" decoding="async" />
                  <h3><Term id={p.term}>{p.title}</Term></h3>
                  <p>{p.body}</p>
                </li>
              ))}
            </ul>
            <Link className="btn-text primer-link" to="/glossary">Open the glossary</Link>
          </div>
        </section>
      </details>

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
