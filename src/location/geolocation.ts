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

export class GeoError extends Error {
  constructor(
    public kind: 'denied' | 'unavailable' | 'timeout' | 'unsupported' | 'insecure',
    message: string,
  ) {
    super(message)
  }
}

export function geoErrorMessage(kind: GeoError['kind']): string {
  switch (kind) {
    case 'denied':
      return 'Standortzugriff wurde abgelehnt. Du kannst jederzeit über die Suche eine Stadt wählen.'
    case 'timeout':
      return 'Dein Standort hat zu lange gebraucht. Versuch es nochmal oder nutze die Suche.'
    case 'insecure':
      return 'Standort geht nur über eine sichere Verbindung (HTTPS). Nutze die Suche.'
    case 'unsupported':
      return 'Dein Browser kann keinen Standort bestimmen. Nutze die Suche.'
    default:
      return 'Standort konnte nicht bestimmt werden. Nutze die Suche.'
  }
}

export function getPosition(timeoutMs = 8000): Promise<{ lat: number; lon: number }> {
  return new Promise((resolve, reject) => {
    if (!window.isSecureContext) return reject(new GeoError('insecure', geoErrorMessage('insecure')))
    if (!('geolocation' in navigator))
      return reject(new GeoError('unsupported', geoErrorMessage('unsupported')))
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lon: pos.coords.longitude }),
      (err) => {
        const kind = err.code === 1 ? 'denied' : err.code === 3 ? 'timeout' : 'unavailable'
        reject(new GeoError(kind, geoErrorMessage(kind)))
      },
      { enableHighAccuracy: false, timeout: timeoutMs, maximumAge: 10 * 60 * 1000 },
    )
  })
}
