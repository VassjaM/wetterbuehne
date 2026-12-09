# Wetterbühne

The weather as a small floating island in PlayStation 1 style. Rain, snow, wind, fog, thunderstorms, the sun's position
and the time of day show up directly on the island – with the temperature below it, big and easy to read.

Runs entirely in the browser: **no server, no account, no storage** (not even cookies or localStorage).
Mobile first, with its own layout for desktop.

> Inspired by [(Not Boring) Weather](https://www.notboring.software/product/weather).

<p align="center">
  <img src="docs/screenshots/mobil-tag.png" width="190" alt="Meadow island in sunshine with scattered clouds" />
  <img src="docs/screenshots/mobil-regenbogen.png" width="190" alt="Showers with sun and a rainbow" />
  <img src="docs/screenshots/mobil-nacht-schnee.png" width="190" alt="Snowfall at night, windows glowing" />
  <img src="docs/screenshots/mobil-kuhinsel.png" width="190" alt="Cow island with a grazing cow" />
</p>

<p align="center">
  <img src="docs/screenshots/desktop.png" width="780" alt="Desktop layout with the palm island on the left and weather data on the right" />
</p>

## Features

- **3D weather island** – low poly with coarse pixel textures and "wobbly" vertices like on the PS1. Trees bend in
  the wind, wind streaks drift past, windows light up at night, rain leaves a puddle, snow a blanket of snow.
  Showers with a low sun bring out a rainbow.
- **Three islands to choose from** – Meadow island, Palm island and Cow island. The cow lives its own life: grazing, wandering, chewing the cud, lying down, sleeping – and shivering in the cold.
- **Hidden animations** – tap parts of the island (tree, house, flag, stones …) or rotate the island.
- **Place search** – the search button at the bottom turns into a search bar. It searches in all languages at once
  ("Кёльн" finds Cologne); "Recent searches" only lasts for the session.
- **Your location** – on request, via the location pill bottom left.
- **Detail view** – tap the temperature: 12 hours, 7 days, wind with direction and gusts, rain in 15-minute steps,
  humidity, UV index, sunrise and sunset.
- **Switching with a flight** – when changing place or island, the island flies off upwards and the new one drops in.
- **9 languages** – Deutsch, English, Français, Español, Italiano, Português, Nederlands, Polski, Русский.
  Place names appear in the chosen language. Plus °C/°F in the settings.
- **Accessible** – "Reduce motion" (also follows the system setting), keyboard control, focus trap in dialogs,
  text color adapts to the brightness of the sky.

<p align="center">
  <img src="docs/screenshots/detailansicht.png" width="260" alt="Detail view with hours, 7 days, wind and rain" />
</p>

### Location in the URL

`?place=Wien&lat=48.2085&lon=16.3721` – this way a place can be shared as a link. Optionally add `&unit=f` for °F and
`&lang=en` for the language (only in the URL if it differs from the browser language). Searched places also carry
their GeoNames `id`, so the name is shown correctly in every language.
Older links with `ort`, `einheit` and `sprache` still work.

Order on startup: **place from the URL → your own location (if allowed) → Cologne**.
Your own location is deliberately not written to the URL.

## Quick start

```bash
npm ci               # install dependencies
npm run dev          # development server, http://localhost:5173
npm test             # tests (Vitest, pure logic without 3D)
npm run lint         # ESLint
npm run format       # format code consistently (Prettier)
npm run build        # production build to dist/
npm run preview      # view the finished build locally
```

Location only works over HTTPS or on `localhost`.

## Project structure

```
index.html              entry point (loads src/main.tsx)
public/
  models/               finished island models (.glb, texture embedded)
  islands/              2D preview images for the island picker
  manifest.webmanifest  app manifest for the home screen (+ icons)
docs/screenshots/       images for this README
src/
  main.tsx, App.tsx     app startup and arrangement of all building blocks
  data/                 requests to Open-Meteo, BigDataCloud, Nominatim + own data types
  domain/               pure, tested logic: weather → scene, texts, formats, flight sequence (*.test.ts alongside)
  i18n/                 translations without a library – de.ts is the template, one file per language
  location/             place on startup, geolocation, place in the URL
  state/                global state (zustand) – in memory only
  scene/                3D scene with React Three Fiber: islands, clouds, precipitation, sun, camera
  ui/                   interface on top of the scene: search, details, menus, buttons, icons
  styles/               tokens.css (colors, fonts, sizes) and global.css (all styles)
```

The three layers stay separate: **data** (`data/`) → **logic** (`domain/`, without React/Three) →
**presentation** (`scene/` for 3D, `ui/` for HTML). Every frame, the 3D scene reads only one shared state
(`scene/live.ts`), which is smoothly blended towards the target weather. Text never appears in the 3D image, always
as HTML on top of it.

New language: create a file in `src/i18n/` (`export const xx: Messages = {…}` – missing texts are type errors) and
register it in `src/i18n/index.ts`.

The island models are created locally with a custom generator or in [Blockbench](https://www.blockbench.net/);
the repo only contains the finished files in `public/models/`.

## Data sources & licenses

- Weather: [Open-Meteo](https://open-meteo.com/) – CC BY 4.0 (credited in the detail view and settings)
- Place search: [Open-Meteo Geocoding](https://open-meteo.com/en/docs/geocoding-api) (GeoNames, CC BY 4.0)
- Coordinates → city: [BigDataCloud](https://www.bigdatacloud.com/free-api/free-reverse-geocode-to-city-api)
  (free client API), with [Nominatim](https://nominatim.org/) © OpenStreetMap contributors (ODbL) as fallback
- Fonts (SIL Open Font License, self-hosted via Fontsource): Oswald (temperature), Chakra Petch
  (weather description), Pixelify Sans (labels, place name), JetBrains Mono (data and text)
