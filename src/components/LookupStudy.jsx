import { useState } from 'react'
import { useLocation } from 'react-router-dom'
import { hasLookupPilot, joinLookupPilot, leaveLookupPilot, lookupPilotInvite } from '../services/lookupPilot'

export default function LookupStudy() {
  const { search } = useLocation()
  const [pilot, setPilot] = useState(hasLookupPilot)
  const [pilotError, setPilotError] = useState(false)
  if (!pilot && !lookupPilotInvite(search)) return null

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

  return (
    <div className="lookup-pilot">
      <p>{pilot
        ? 'You’re in the lookup study. Use this browser when you come back.'
        : 'Join a three-week study to help us see whether people come back to look up their representatives. The study counts lookups from this browser and keeps your address out of analytics.'}</p>
      <button type="button" className="btn-text" onClick={handlePilotClick}>
        {pilot ? 'Leave the study' : 'Join the lookup study'}
      </button>
      {pilotError && <p role="alert">This browser could not save your enrollment. You can still look up your representatives.</p>}
    </div>
  )
}
