/** Zugriff auf den Gerätestandort (Berechtigung prüfen, Position abfragen). */
export type PermissionStatusName = 'granted' | 'prompt' | 'denied' | 'unsupported'

/** Prüft ohne Nachfrage beim Nutzer, ob Standort schon erlaubt ist (Permissions-API, wo vorhanden). */
export async function queryGeoPermission(): Promise<PermissionStatusName> {
  if (!('geolocation' in navigator)) return 'unsupported'
  try {
    if (!navigator.permissions?.query) return 'prompt'
    const status = await navigator.permissions.query({ name: 'geolocation' })
    return status.state
  } catch {
    // z. B. ältere Safari-Versionen
    return 'prompt'
  }
}

/** Fehler beim Orten. Der Text für die Nutzer kommt aus `t.geoError[kind]` (src/i18n). */
export class GeoError extends Error {
  constructor(public kind: 'denied' | 'unavailable' | 'timeout' | 'unsupported' | 'insecure') {
    super(`Standort: ${kind}`)
  }
}

export function getPosition(timeoutMs = 8000): Promise<{ lat: number; lon: number }> {
  return new Promise((resolve, reject) => {
    if (!window.isSecureContext) return reject(new GeoError('insecure'))
    if (!('geolocation' in navigator)) return reject(new GeoError('unsupported'))
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lon: pos.coords.longitude }),
      (err) => {
        const kind = err.code === 1 ? 'denied' : err.code === 3 ? 'timeout' : 'unavailable'
        reject(new GeoError(kind))
      },
      { enableHighAccuracy: false, timeout: timeoutMs, maximumAge: 10 * 60 * 1000 },
    )
  })
}
