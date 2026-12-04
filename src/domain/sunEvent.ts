export interface SunEvent {
  kind: 'Aufgang' | 'Untergang'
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
  if (t < today.sunrise.getTime()) return { kind: 'Aufgang', time: today.sunrise }
  if (t < today.sunset.getTime()) return { kind: 'Untergang', time: today.sunset }
  return tomorrow ? { kind: 'Aufgang', time: tomorrow.sunrise } : null
}
