import { getCurrentCongress } from './congressCalendar.js'

// A member can have a prior Congress's stats while the new Congress is empty
// or while that member has yet to record a vote.
export function latestMemberStats(supabase, id, columns, now = new Date()) {
  return supabase.from('member_stats').select(columns)
    .eq('politician_id', id)
    .lte('congress', getCurrentCongress(now))
    .gt('total_votes', 0)
    .order('congress', { ascending: false })
    .limit(1)
    .maybeSingle()
}
