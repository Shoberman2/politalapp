import { getCurrentCongress } from '../../shared/congressCalendar.js'
import { getCongressRoster } from './congress'
import { getMembersByCongress } from './memberTerms'

export async function getChamberRoster(chamber, explicitCongress, now = new Date()) {
  const current = getCurrentCongress(now)
  const congress = explicitCongress ?? current
  let members = await getMembersByCongress(congress, chamber)

  // Congress.gov can publish the new roster before the historical terms are
  // loaded. Use the scoped endpoint so an old roster can't be labeled current.
  if (!members.length && congress === current) {
    try {
      members = (await getCongressRoster(congress)).filter((member) => member.chamber === chamber)
    } catch {
      // An unavailable current roster should leave the prior chamber usable.
    }
  }
  if (!members.length && explicitCongress == null) {
    const previous = await getMembersByCongress(current - 1, chamber)
    if (previous.length) return { congress: current - 1, members: previous }
  }
  return { congress, members }
}
