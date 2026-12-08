# Wetterbühne

Das Wetter als kleine schwebende Insel im PlayStation-1-Look. Regen, Schnee, Wind, Nebel, Gewitter, Sonnenstand und
Tageszeit sind direkt an der Insel zu sehen – darunter steht die Temperatur groß und gut lesbar.

Läuft komplett im Browser: **kein Server, kein Konto, keine Speicherung** (auch kein Cookie oder localStorage).
Mobile first, mit eigenem Layout für den Desktop.

> Inspiriert von [(Not Boring) Weather](https://www.notboring.software/product/weather).
> Eigener Name, eigener Look, eigener Code – keine Assets oder Markenelemente des Originals.

<p align="center">
  <img src="docs/screenshots/mobil-tag.png" width="190" alt="Wieseninsel bei Sonne und lockeren Wolken" />
  <img src="docs/screenshots/mobil-regenbogen.png" width="190" alt="Schauer mit Sonne und Regenbogen" />
  <img src="docs/screenshots/mobil-nacht-schnee.png" width="190" alt="Schneefall in der Nacht, Fenster leuchten" />
  <img src="docs/screenshots/mobil-kuhinsel.png" width="190" alt="Kuhinsel mit grasender Kuh" />
</p>

<p align="center">
  <img src="docs/screenshots/desktop.png" width="780" alt="Desktop-Layout mit Palmeninsel links und Wetterdaten rechts" />
</p>

## Funktionen

- **Wetterinsel in 3D** – Low-Poly mit groben Pixeltexturen und „wabernden" Ecken wie auf der PS1. Bäume biegen sich
  im Wind, Windstreifen ziehen vorbei, nachts leuchten die Fenster, bei Regen entsteht eine Pfütze, bei Schnee eine
  Schneedecke. Bei Schauern mit tief stehender Sonne erscheint ein Regenbogen.
- **Drei Inseln zur Auswahl** – Wieseninsel, Palmeninsel und Kuhinsel (Knopf „Insel" unten rechts, mit Vorschaubild).
  Die Kuh lebt ihr eigenes Leben: grasen, herumlaufen, wiederkäuen, liegen, schlafen – und bei Kälte frieren.
- **Versteckte Animationen** – Teile der Insel antippen (Baum, Haus, Fahne, Steine …) oder die Insel drehen.
- **Ortssuche** – der Such-Knopf unten verwandelt sich in eine Suchleiste. Gesucht wird in allen Sprachen zugleich
  („Кёльн" findet Köln); „Zuletzt gesucht" gilt nur für die Sitzung.
- **Eigener Standort** – auf Wunsch über die Standort-Pille unten links.
- **Detailansicht** – Temperatur antippen: 12 Stunden, 7 Tage, Wind mit Richtung und Böen, Regen in
  15-Minuten-Schritten, Luftfeuchte, UV-Index, Sonnenauf- und -untergang.
- **Wechsel mit Flug** – beim Orts- oder Inselwechsel fliegt die Insel nach oben weg, die neue fällt herein.
- **9 Sprachen** – Deutsch, English, Français, Español, Italiano, Português, Nederlands, Polski, Русский.
  Ortsnamen erscheinen in der gewählten Sprache. Dazu °C/°F in den Einstellungen.
- **Als App auf dem Home-Bildschirm** – im Browser „Zum Home-Bildschirm" wählen: startet im Vollbild ohne Browserleiste.
- **Barrierearm** – „Animationen reduzieren" (folgt auch der Systemeinstellung), Tastaturbedienung, Fokus-Falle in
  Dialogen, Schriftfarbe passt sich der Himmelshelligkeit an.

<p align="center">
  <img src="docs/screenshots/detailansicht.png" width="260" alt="Detailansicht mit Stunden, 7 Tagen, Wind und Regen" />
</p>

### Ort in der URL

`?place=Wien&lat=48.2085&lon=16.3721` – so lässt sich ein Ort als Link teilen. Optional dazu `&unit=f` für °F und
`&lang=en` für die Sprache (steht nur in der URL, wenn sie von der Browsersprache abweicht). Gesuchte Orte tragen
außerdem ihre GeoNames-`id`, damit der Name in jeder Sprache richtig angezeigt wird.
Ältere Links mit `ort`, `einheit` und `sprache` funktionieren weiterhin.

Reihenfolge beim Start: **Ort aus der URL → eigener Standort (falls erlaubt) → Köln**.
Der eigene Standort wird bewusst nicht in die URL geschrieben.

## Schnellstart

```bash
npm ci               # Abhängigkeiten installieren
npm run dev          # Entwicklungsserver, http://localhost:5173
npm test             # Tests (Vitest, reine Logik ohne 3D)
npm run lint         # ESLint
npm run format       # Code einheitlich formatieren (Prettier)
npm run build        # Produktions-Build nach dist/
npm run preview      # fertigen Build lokal ansehen
```

Der Standort funktioniert nur über HTTPS oder `localhost`.

## Projektaufbau

```
index.html              Einstieg (lädt src/main.tsx)
public/
  models/               fertige Inselmodelle (.glb, Textur eingebettet)
  islands/              2D-Vorschaubilder für die Inselauswahl
  manifest.webmanifest  App-Manifest für den Home-Bildschirm (+ Icons)
docs/screenshots/       Bilder für diese README
src/
  main.tsx, App.tsx     Start der App und Anordnung aller Bausteine
  data/                 Abfragen an Open-Meteo, BigDataCloud, Nominatim + eigene Datentypen
  domain/               reine, getestete Logik: Wetter → Szene, Texte, Formate, Flug-Ablauf (*.test.ts daneben)
  i18n/                 Übersetzungen ohne Bibliothek – de.ts ist die Vorlage, jede Sprache eine Datei
  location/             Ort beim Start, Standort, Ort in der URL
  state/                globaler Zustand (zustand) – nur im Speicher
  scene/                3D-Szene mit React Three Fiber: Inseln, Wolken, Niederschlag, Sonne, Kamera
  ui/                   Oberfläche über der Szene: Suche, Details, Menüs, Knöpfe, Symbole
  styles/               tokens.css (Farben, Schriften, Größen) und global.css (alle Stile)
```

Die drei Schichten bleiben getrennt: **Daten** (`data/`) → **Logik** (`domain/`, ohne React/Three) →
**Darstellung** (`scene/` für 3D, `ui/` für HTML). Die 3D-Szene liest jedes Bild nur einen gemeinsamen Zustand
(`scene/live.ts`), der weich zum Zielwetter überblendet wird. Text steht nie im 3D-Bild, sondern immer als HTML darüber.

Neue Sprache: Datei in `src/i18n/` anlegen (`export const xx: Messages = {…}` – fehlende Texte sind Typfehler) und in
`src/i18n/index.ts` eintragen.

Die Inselmodelle werden lokal mit einem eigenen Generator bzw. in [Blockbench](https://www.blockbench.net/) erstellt;
im Repo liegen nur die fertigen Dateien in `public/models/`.

## Datenquellen & Lizenzen

- Wetter: [Open-Meteo](https://open-meteo.com/) – CC BY 4.0 (Hinweis in Detailansicht und Einstellungen)
- Ortssuche: [Open-Meteo Geocoding](https://open-meteo.com/en/docs/geocoding-api) (GeoNames, CC BY 4.0)
- Koordinaten → Stadt: [BigDataCloud](https://www.bigdatacloud.com/free-api/free-reverse-geocode-to-city-api)
  (kostenlose Client-API), ersatzweise [Nominatim](https://nominatim.org/) © OpenStreetMap-Mitwirkende (ODbL)
- Schriften (SIL Open Font License, selbst gehostet über Fontsource): Oswald (Temperatur), Chakra Petch
  (Wetterbeschreibung), Pixelify Sans (Labels, Ortsname), JetBrains Mono (Daten und Text)
