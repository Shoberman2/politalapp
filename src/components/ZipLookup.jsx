import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { GUEST_LOOKUP_PATH } from '../config/access'
import { CTA_LABEL } from '../config/cta'
import { recordPilotStart } from '../services/lookupPilot'
import { rememberZip } from '../services/lookupZip'

export default function ZipLookup({ place }) {
  const navigate = useNavigate()
  const { search } = useLocation()
  const { user } = useAuth()
  const [invalid, setInvalid] = useState(false)

  function submit(event) {
    event.preventDefault()
    const zip = event.currentTarget.elements.zip.value.trim()
    if (!/^[0-9]{5}$/.test(zip)) {
      setInvalid(true)
      event.currentTarget.elements.zip.focus()
      return
    }
    recordPilotStart()
    rememberZip(zip)
    const prompted = new URLSearchParams(search).get('from') === 'pilot-update'
    const next = GUEST_LOOKUP_PATH + '?resume=zip' + (prompted ? '&from=pilot-update' : '')
    navigate(user ? next : '/auth?mode=signup&next=' + encodeURIComponent(next))
  }

  return (
    <>
      <form className="lookup-form" onSubmit={submit}>
        <label htmlFor={`zipInput-${place}`} className="visually-hidden">ZIP code</label>
        <input id={`zipInput-${place}`} name="zip" inputMode="numeric" maxLength={5}
          autoComplete="postal-code" placeholder="ZIP code" aria-invalid={invalid}
          onChange={() => setInvalid(false)} />
        <button className="btn-primary" type="submit" aria-label="Find my representatives">{CTA_LABEL}</button>
      </form>
      {invalid && <p className="zip-error" role="alert">Enter a five-digit ZIP code.</p>}
    </>
  )
}
