/**
 * Deutsche Texte – Quelle der Wahrheit für alle Sprachen. `Messages` ist der Typ dieses Objekts:
 * jede andere Sprache muss genau dieselben Schlüssel liefern (sonst TypeScript-Fehler).
 * Texte mit Werten sind Funktionen, damit jede Sprache ihre eigene Grammatik/Wortstellung nutzen kann.
 */
import type { GagId } from '../domain/islands'

export type PrecipKind = 'rain' | 'snow'

export const de = {
  // Einstellungen
  settings: 'Einstellungen',
  unit: 'Einheit',
  language: 'Sprache',
  reduceMotion: 'Animationen reduzieren',
  devMode: 'Entwicklermodus',
  srcWeather: 'Wetter',
  srcPlaces: 'Orte',
  nothingStored: 'Nichts wird gespeichert. Inspiriert von (Not Boring) Weather.',

  // Startseite
  tempAria: (temp: number, unit: 'c' | 'f') =>
    `${temp} Grad ${unit === 'f' ? 'Fahrenheit' : 'Celsius'} – alle Details öffnen`,
  currentWeather: 'Aktuelles Wetter',
  noData: 'Keine Daten',
  loading: 'Lade Wetter …',
  loadFailed: 'Wetterdaten gerade nicht erreichbar.',
  retry: 'Nochmal',
  updating: 'Aktualisiere …',
  tapHint: 'Tippe auf die Temperatur für alle Details.',
  feelsLike: 'Gefühlt',
  /** Kürzel für Höchst-/Tiefstwert in „H 12° · T 4°" */
  hi: 'H',
  lo: 'T',
  nextHours: 'Nächste Stunden',
  now: 'Jetzt',
  /** 7-Tage-Reihe; mehr als 5 Zeichen passen nicht in die Pille → dann steht dort der Wochentag */
  today: 'Heute',
  days7: '7 Tage',
  highSr: 'Höchstwert',
  lowSr: 'Tiefstwert',
  wind: 'Wind',
  humidity: 'Luftfeuchte',
  relative: 'relativ',
  uvIndex: 'UV-Index',
  sun: 'Sonne',
  sunRise: 'Aufgang',
  sunSet: 'Untergang',

  // Detailansicht
  closeDetails: 'Details schließen',
  asOf: (time: string) => `Stand ${time} Uhr`,
  next12h: 'Nächste 12 Stunden',
  gusts: 'Böen',
  windFrom: (dir: string) => `Wind aus ${dir}`,
  rainNext4h: 'Regen · nächste 4 Stunden',
  noRainInSight: 'Kein Regen in Sicht – in 15-Minuten-Schritten geprüft.',
  rainSummary: (time: string, amount: string) => `Regen ab etwa ${time} Uhr, zusammen ${amount}`,
  noRainExpected: 'Kein Regen erwartet',
  todayDetail: 'Heute im Detail',
  highLow: 'Höchst / Tiefst',
  precipitation: 'Niederschlag',
  rainNextHour: 'Regen nächste Std.',
  cloudCover: 'Bewölkung',
  precipNow: 'Niederschlag jetzt',
  sunrise: 'Sonnenaufgang',
  sunset: 'Sonnenuntergang',
  weatherData: 'Wetterdaten',

  // Kurzvorhersage (15-Minuten-Daten)
  precipStops: (kind: PrecipKind, time: string) =>
    `${kind === 'snow' ? 'Schnee' : 'Regen'} hört um ${time} auf`,
  precipLasts: (kind: PrecipKind) => `${kind === 'snow' ? 'Schnee' : 'Regen'} hält mindestens 2 Stunden an`,
  precipFrom: (kind: PrecipKind, time: string) => `${kind === 'snow' ? 'Schnee' : 'Regen'} ab etwa ${time}`,
  precipNone: (kind: PrecipKind) => `Kein ${kind === 'snow' ? 'Schnee' : 'Regen'} in den nächsten 2 Stunden`,

  // Suche & Standort
  searchPlace: 'Ort suchen',
  searchResults: 'Suchergebnisse',
  searchPlaceholder: 'Stadt suchen …',
  closeSearch: 'Suche schließen',
  recentSearches: 'Zuletzt gesucht',
  useMyLocation: 'Meinen Standort verwenden',
  noPlacesFound: (q: string) => `Keine Orte für „${q}" gefunden.`,
  searchUnavailable: 'Suche gerade nicht erreichbar. Bitte später erneut versuchen.',
  searchHint: 'Tippe einen Stadtnamen ein – z. B. Hamburg, Wien oder Lissabon.',
  location: 'Standort',
  locating: 'Suche …',
  myLocation: 'Mein Standort',
  placeSource: {
    default: 'Standardstadt',
    url: 'Aus Link',
    search: 'Gesuchte Stadt',
    geolocation: 'Dein Standort',
  },
  defaultPlace: { name: 'Köln', region: 'Nordrhein-Westfalen, Deutschland' },
  geoError: {
    denied: 'Standortzugriff wurde abgelehnt. Du kannst jederzeit über die Suche eine Stadt wählen.',
    timeout: 'Dein Standort hat zu lange gebraucht. Versuch es nochmal oder nutze die Suche.',
    insecure: 'Standort geht nur über eine sichere Verbindung (HTTPS). Nutze die Suche.',
    unsupported: 'Dein Browser kann keinen Standort bestimmen. Nutze die Suche.',
    unavailable: 'Standort konnte nicht bestimmt werden. Nutze die Suche.',
  },
  closeHint: 'Hinweis schließen',

  // Insel
  island: 'Insel',
  chooseIslandShort: 'Insel auswählen',
  chooseIsland: 'Insel wählen',
  active: 'Aktiv',
  islandAria: (place: string) =>
    `Wetterinsel für ${place}. Ziehen oder Pfeiltasten zum Drehen, antippen oder Enter für Überraschungen.`,
  islands: {
    insel: { name: 'Wieseninsel', note: 'Großer Baum, kleines Haus, Fahne' },
    palme: { name: 'Palmeninsel', note: 'Sandstrand, rosa Haus, zwei Palmen' },
    kuh: { name: 'Kuhinsel', note: 'Saftige Weide, eine Kuh, ein Schirm' },
  },

  // Entwicklerwerkzeuge (Entwicklermodus in den Einstellungen + Leva-Testpult)
  dev: {
    title: 'Entwickler',
    testPanel: 'Testpult',
    active: 'Aktiv',
    simulate: 'Wetter simulieren',
    simulated: 'Simuliertes Wetter',
    weather: 'Wetterlage',
    rainbowOption: 'Regenbogen (Sonne + Regen)',
    rainAgo: 'Regen vorbei vor',
    stillRaining: 'regnet noch',
    time: 'Uhrzeit',
    timelapse: 'Zeitraffer',
    windDirection: 'Windrichtung',
    manual: 'Werte von Hand',
    values: {
      rain: 'Regen',
      snow: 'Schnee',
      clouds: 'Wolken',
      wind: 'Wind',
      fog: 'Nebel',
      thunder: 'Gewitter',
      sunshine: 'Sonnenschein',
      rainbow: 'Regenbogen',
    },
    island: 'Insel',
    tap: 'Antippen',
    random: 'Zufall',
    state: 'Zustand',
    app: 'App',
    openDetails: 'Details öffnen',
    openSearch: 'Suche öffnen',
    locate: 'Standort orten',
    defaultPlace: 'Standardort',
    testToast: 'Hinweis testen',
    testToastText: 'Test-Hinweis aus dem Entwicklermodus',
  },
  /** Namen der versteckten Insel-Animationen (Register: domain/islands.ts) – nur in den Entwicklerwerkzeugen */
  gags: {
    Baum_1: 'Großer Baum',
    Baum_2: 'Baum 2',
    Baum_3: 'Baum 3',
    Haus: 'Haus',
    Fahne: 'Fahne',
    Pfuetze: 'Pfütze',
    Steine: 'Steine + Frosch',
    Kristall: 'Kristall',
    Ranken: 'Ranken',
    Felsbrocken: 'Felsbrocken',
    Insel_Basis: 'Insel',
    Kuh_Muh: 'Muh',
    Kuh_Propeller: 'Propeller-Schwanz',
    Kuh_Mondsprung: 'Mondsprung (3× Kuh)',
    Gras: 'Gras fressen',
    Schirm: 'Schirm',
    Busch: 'Busch',
    UFO: 'UFO (nachts 3× Felsbrocken)',
  } satisfies Record<GagId, string>,
  /** Abweichende Gag-Namen auf einzelnen Inseln */
  gagsByIsland: {
    palme: { Baum_1: 'Große Palme', Baum_2: 'Kleine Palme', Baum_3: 'Busch' },
  },
  /** Dauer-Zustände (Kuhinsel), festsetzbar in den Entwicklerwerkzeugen */
  islandStates: {
    auto: 'Automatisch',
    grasen: 'Grasen',
    laufen: 'Laufen',
    wiederkaeuen: 'Wiederkäuen',
    liegen: 'Liegen',
    schlafen: 'Schlafen',
    frieren: 'Frieren',
  },

  // Wörter für Werte
  /** N, NO, O, SO, S, SW, W, NW – genau 8 Einträge im Uhrzeigersinn ab Nord */
  compass: ['N', 'NO', 'O', 'SO', 'S', 'SW', 'W', 'NW'],
  /** Windstill, < 12, < 29, < 50, < 75, darüber (km/h) */
  windWords: ['Windstill', 'Leichte Brise', 'Mäßiger Wind', 'Frischer Wind', 'Stürmisch', 'Sturm'],
  /** UV < 3, < 6, < 8, < 11, darüber */
  uvWords: ['niedrig', 'mäßig', 'hoch', 'sehr hoch', 'extrem'],

  // WMO-Wettercodes (Open-Meteo) – Tagestext; `wmoNight` nur, wo die Nacht anders heißt
  wmo: {
    0: 'Klarer Himmel',
    1: 'Überwiegend sonnig',
    2: 'Teils bewölkt',
    3: 'Bedeckt',
    45: 'Nebel',
    48: 'Gefrierender Nebel',
    51: 'Leichter Nieselregen',
    53: 'Nieselregen',
    55: 'Dichter Nieselregen',
    56: 'Gefrierender Niesel',
    57: 'Starker gefrierender Niesel',
    61: 'Leichter Regen',
    63: 'Regen',
    65: 'Starker Regen',
    66: 'Gefrierender Regen',
    67: 'Starker gefrierender Regen',
    71: 'Leichter Schneefall',
    73: 'Schneefall',
    75: 'Starker Schneefall',
    77: 'Schneegriesel',
    80: 'Leichte Regenschauer',
    81: 'Regenschauer',
    82: 'Heftige Regenschauer',
    85: 'Leichte Schneeschauer',
    86: 'Starke Schneeschauer',
    95: 'Gewitter',
    96: 'Gewitter mit Hagel',
    99: 'Schweres Gewitter mit Hagel',
  },
  wmoNight: {
    0: 'Klare Nacht',
    1: 'Überwiegend klar',
  },
  wmoUnknown: 'Wetter unbekannt',
}

export type Messages = typeof de
