import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { DEFAULT_SIGNED_IN_PATH, GUEST_LOOKUP_PATH } from '../config/access'
import { REPRESENTATIVES_SIGNUP_HREF } from '../config/cta'
import { getCongressionalDistrict, US_STATES } from '../services/district'
import { findMembersForDistrict } from '../services/myMembers'
import { saveUserAddress } from '../services/userService'
import {
  hasLookupPilot, joinLookupPilot, leaveLookupPilot, lookupPilotInvite,
  recordPilotMatch, recordPilotRecordClick, recordPilotStart,
} from '../services/lookupPilot'
import { DELEGATE_JURISDICTIONS, isAtLargeState, isDelegateJurisdiction } from '../../shared/atLargeStates.js'
import { displayName } from '../utils/tellYourRepDraft'
import RecordLink from './RecordLink'
import RepresentativeAddressForm from './RepresentativeAddressForm'
import SEO from './SEO'
import '../styles/MyPolitician.css'

const jurisdictions = [...US_STATES, ...DELEGATE_JURISDICTIONS]
const HOUSE_DIRECTORY = 'https://www.house.gov/representatives/find-your-representative'

export default function GuestRepresentativeLookup() {
  const { hash, key, search, state } = useLocation()
  const { user } = useAuth()
  const prefill = state?.zipLookup
  const [form, setForm] = useState({
    street: '', city: prefill?.city || '', state: prefill?.state || '', zip: prefill?.zip || '',
  })
  const [pending, setPending] = useState(false)
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [pilot, setPilot] = useState(hasLookupPilot)
  const [pilotError, setPilotError] = useState(false)
  const submitting = useRef(false)
  const resultsHeading = useRef(null)
  const prompted = new URLSearchParams(search).get('from') === 'pilot-update'
  const validAddress = form.street.trim() && form.state && (form.city.trim() || /^\d{5}$/.test(form.zip.trim()))
  const canSubmit = validAddress || isAtLargeState(form.state) || isDelegateJurisdiction(form.state)

  useEffect(() => {
    if (result) resultsHeading.current?.focus()
  }, [result])

  useEffect(() => {
    if (hash === '#street') document.getElementById('street')?.focus()
  }, [hash, key])

  async function handleSubmit(event) {
    event.preventDefault()
    if (!canSubmit || submitting.current) return
    submitting.current = true
    setPending(true)
    setError('')
    setResult(null)
    recordPilotStart()
    const address = Object.fromEntries(Object.entries(form).map(([key, value]) => [key, value.trim()]))

    try {
      const match = validAddress && await getCongressionalDistrict(address.street, address.city, address.state, address.zip)
      const state = match?.state ?? address.state
      const delegate = isDelegateJurisdiction(state)
      const statewide = delegate || isAtLargeState(state)
      const district = statewide ? '0' : match?.district ?? null
      const members = (await findMembersForDistrict(state, district)).filter(member => member.bioguideId)
      setResult({ state, district, delegate, members, address: address.street && match ? address : null })
      const house = members.some(member => member.chamber === 'house')
      if (members.length) recordPilotMatch(house ? (delegate ? 'delegate' : 'house') : 'senate', prompted)
    } catch {
      setError('We could not load your representatives. Please try again.')
    } finally {
      submitting.current = false
      setPending(false)
    }
  }

  function handlePilotClick() {
    if (pilot) {
      leaveLookupPilot()
      setPilot(false)
    } else {
      const joined = joinLookupPilot(search)
      setPilot(joined)
      setPilotError(!joined)
    }
  }

  function saveAddress() {
    try {
      saveUserAddress(result.address)
    } catch {
      // Account access still works in browsers that disable local storage.
    }
  }

  return (
    <div className="my-politician guest-lookup">
      <SEO title="Find My Representative" path={GUEST_LOOKUP_PATH}
        description="Find your House member and senators and read their votes." />
      <div className="page-header">
        <h1>Find Your Representatives</h1>
        <p>Look up your members of Congress and read their voting records.</p>
      </div>

      {(pilot || lookupPilotInvite(search)) && (
        <div className="lookup-pilot">
          <p>{pilot
            ? 'You’re in the lookup study. Use this browser when you come back.'
            : 'Join a three-week study to help us see whether people come back to look up their representatives. The study counts lookups from this browser and keeps your address out of analytics.'}</p>
          <button type="button" className="btn-text" onClick={handlePilotClick}>
            {pilot ? 'Leave the study' : 'Join the lookup study'}
          </button>
          {pilotError && <p role="alert">This browser could not save your enrollment. You can still look up your representatives.</p>}
        </div>
      )}

      <p className="lookup-address-note">Enter a street address with a city and state or a state and ZIP. We use the U.S. Census Geocoder to find your district.</p>
      <RepresentativeAddressForm
        formData={form}
        jurisdictions={jurisdictions}
        isLoading={pending}
        canSubmit={canSubmit}
        loadingLabel="Find my reps"
        error={error && <span role="alert">{error}</span>}
        onChange={event => {
          const { name, value } = event.target
          setForm(current => ({ ...current, [name]: value }))
        }}
        onSubmit={handleSubmit}
      />

      {pending && <p role="status">Finding your representatives…</p>}
      {result && (
        <section className="representatives-results" aria-labelledby="guest-lookup-results">
          <h2 id="guest-lookup-results" tabIndex={-1} ref={resultsHeading}>Your Representatives</h2>
          {result.district != null && !result.delegate && (
            <p className="results-subtitle">{result.state} · {result.district === '0' ? 'At-large district' : `District ${result.district}`}</p>
          )}
          {result.district == null && <p>We couldn’t match this address to a House district. Check the address or use the <a href={HOUSE_DIRECTORY}>official House lookup</a>.</p>}
          {result.district != null && !result.members.some(member => member.chamber === 'house') && (
            <p>We couldn’t find a current House member for this district. Check the <a href={HOUSE_DIRECTORY}>official House lookup</a>.</p>
          )}
          {result.members.length > 0 && (
            <ul className="guest-lookup-members">
              {result.members.map(member => (
                <li key={member.bioguideId}>
                  <span>{displayName(member.name)} <small>{member.chamber === 'senate' ? 'Senator' : result.delegate ? 'House delegate' : 'House representative'}</small></span>
                  <RecordLink bioguideId={member.bioguideId} name={displayName(member.name)} onClick={recordPilotRecordClick} />
                </li>
              ))}
            </ul>
          )}
          {result.address && result.members.length > 0 && (
            <Link className="btn-text" to={user ? DEFAULT_SIGNED_IN_PATH : REPRESENTATIVES_SIGNUP_HREF}
              onClick={saveAddress}>{user ? 'Save to My Representatives' : 'Create an account to save'}</Link>
          )}
        </section>
      )}
    </div>
  )
}
