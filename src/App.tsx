/**
 * Wurzel der Oberfläche: verbindet Ort, Wetterdaten und 3D-Szene und ordnet alle Bausteine an –
 * Kopf (Ort, Einstellungen), Insel-Bereich, große Temperatur, Wetterliste, untere Knopfreihe und Overlays.
 */
import { lazy, Suspense, useEffect } from 'react'
import { useForecast } from './data/queries'
import { useT } from './i18n/useT'
import { useStartLocation } from './location/useStartLocation'
import { useSceneTarget } from './scene/useSceneTarget'
import { useApp } from './state/store'
import { DetailSheet } from './ui/DetailSheet'
import { IslandHit } from './ui/IslandHit'
import { IslandPicker } from './ui/IslandPicker'
import { IslandPill } from './ui/IslandPill'
import { LocatePill } from './ui/LocatePill'
import { LocationLabel } from './ui/LocationLabel'
import { SearchMorph } from './ui/SearchMorph'
import { SettingsButton, SettingsMenu } from './ui/SettingsMenu'
import { Toast } from './ui/Toast'
import { useThemeColor } from './ui/useThemeColor'
import { BarTint } from './ui/BarTint'
import { BigTemperature, WeatherList } from './ui/WeatherList'
import { usePlaceLabel } from './ui/placeLabel'

// 3D wird nachgeladen: Text steht sofort, die Insel blendet weich ein.
const Stage = lazy(() => import('./scene/Stage'))
const DevPanel = import.meta.env.DEV ? lazy(() => import('./scene/DevPanel')) : null

export function App() {
  useStartLocation()
  const place = useApp((s) => s.place)
  const reduced = useApp((s) => s.reducedMotion)
  const island = useApp((s) => s.island)
  const { lang } = useT()
  const placeName = usePlaceLabel(place).name
  const { data, isFetching, isPlaceholderData, error, refetch } = useForecast(place)
  const target = useSceneTarget(data, place)

  // Himmel (CSS-Verlauf) und Schriftton folgen dem Szenenzustand.
  useEffect(() => {
    const root = document.documentElement
    root.style.setProperty('--sky-top', target.skyTop)
    root.style.setProperty('--sky-bottom', target.skyBottom)
    root.dataset.tone = target.textTone
  }, [target.skyTop, target.skyBottom, target.textTone])
  // Android-Statusleiste (theme-color) folgt der oberen Himmelsfarbe
  useThemeColor(target.skyTop)
  // Safaris Leisten (iPhone) werden nach dem Schließen von Suche/Details/Einstellungen neu eingefärbt (BarTint)
  const overlayOpen = useApp((s) => s.searchOpen || s.detailOpen || s.settingsOpen)

  useEffect(() => {
    document.documentElement.dataset.reducedMotion = String(reduced)
  }, [reduced])

  // Sprache der Seite (Screenreader, Silbentrennung `hyphens: auto`)
  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])

  // Die große Temperatur öffnet die Details; die Insel selbst ist zum Drehen und Entdecken da.
  const openDetails = () => useApp.getState().setDetailOpen(true)

  return (
    <>
      <Suspense fallback={null}>
        <Stage
          target={target}
          placeKey={`${place.lat.toFixed(3)},${place.lon.toFixed(3)}`}
          arrived={!!data && !isPlaceholderData}
          island={island}
        />
      </Suspense>
      <BarTint skyTop={target.skyTop} skyBottom={target.skyBottom} overlayOpen={overlayOpen} />

      <div className="app">
        <header className="top">
          <span className="top__spacer" aria-hidden="true" />
          <LocationLabel />
          <SettingsButton />
        </header>

        <div className="island-zone" id="island-zone">
          <IslandHit placeName={placeName} />
        </div>

        <div className="temp-zone">
          <BigTemperature forecast={data} scene={target} onOpen={openDetails} />
        </div>

        <WeatherList
          forecast={data}
          scene={target}
          isLoading={isFetching}
          error={error}
          onRetry={() => void refetch()}
        />
      </div>

      <LocatePill />
      <SearchMorph />
      <IslandPill />
      <IslandPicker />
      <DetailSheet forecast={data} />
      <SettingsMenu />
      <Toast />
      {DevPanel && (
        <Suspense fallback={null}>
          <DevPanel />
        </Suspense>
      )}
    </>
  )
}
