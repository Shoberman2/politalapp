// BallotWatch's display and ingest calendar rolls over on January 3 UTC in
// odd years. Using UTC keeps browser and ETL defaults in agreement.
export function getCurrentCongressForDate(date) {
  const year = date.getUTCFullYear()
  const effectiveYear = date < Date.UTC(year, 0, 3) ? year - 1 : year
  return Math.floor((effectiveYear - 1789) / 2) + 1
}

export function getCurrentCongress(now = new Date()) {
  return getCurrentCongressForDate(now)
}
