export interface SunEvent {
  kind: 'rise' | 'set'
  time: Date
}

/**
 * Das nächste Sonnenereignis ab `now`: vor dem Aufgang → Aufgang heute, tagsüber → Untergang heute,
 * nach dem Untergang → Aufgang morgen (falls bekannt, sonst null).
 */
export function nextSunEvent(
  now: Date,
  today: { sunrise: Date; sunset: Date } | undefined,
  tomorrow: { sunrise: Date } | undefined,
): SunEvent | null {
  if (!today) return null
  const t = now.getTime()
  if (t < today.sunrise.getTime()) return { kind: 'rise', time: today.sunrise }
  if (t < today.sunset.getTime()) return { kind: 'set', time: today.sunset }
  return tomorrow ? { kind: 'rise', time: tomorrow.sunrise } : null
}
