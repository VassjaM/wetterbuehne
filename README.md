# Wetterbühne

Das Wetter als kleine schwebende Insel im PlayStation-1-Look. Regen, Schnee, Wind, Nebel, Gewitter, Sonnenstand und
Tageszeit sind direkt an der Insel zu sehen – darunter steht die Temperatur groß und gut lesbar.

Läuft komplett im Browser: **kein Server, kein Konto, keine Speicherung** (auch kein Cookie oder localStorage).
Mobile first, mit eigenem Layout für den Desktop.

> Inspiriert von [(Not Boring) Weather](https://www.notboring.software/product/weather).
> Eigener Name, eigener Look, eigener Code – keine Assets oder Markenelemente des Originals.

## Funktionen

- **Wetterinsel in 3D** – Low-Poly mit groben Pixeltexturen und „wabernden" Ecken wie auf der PS1. Bäume biegen sich
  im Wind, nachts leuchten die Fenster, bei Regen entsteht eine Pfütze, bei Schnee eine Schneedecke.
- **Zwei Inseln zur Auswahl** – Wieseninsel und Palmeninsel (Knopf „Insel" unten rechts, mit Vorschaubild).
- **Ortssuche** – der Such-Knopf unten verwandelt sich in eine Suchleiste; „Zuletzt gesucht" gilt nur für die Sitzung.
- **Eigener Standort** – auf Wunsch über die Standort-Pille unten links.
- **Detailansicht** – Temperatur antippen: 12 Stunden, 7 Tage, Wind mit Richtung und Böen, Regen in
  15-Minuten-Schritten, Luftfeuchte, UV-Index, Sonnenauf- und -untergang.
- **Wechsel mit Flug** – beim Orts- oder Inselwechsel fliegt die Insel nach oben weg, die neue fällt herein.
- **Versteckte Animationen** – Teile der Insel antippen (Baum, Haus, Fahne, Steine …) oder die Insel drehen.
- **Barrierearm** – „Animationen reduzieren" (folgt auch der Systemeinstellung), Tastaturbedienung, Fokus-Falle in
  Dialogen, Schriftfarbe passt sich der Himmelshelligkeit an.

### Ort in der URL

`?ort=Wien&lat=48.2085&lon=16.3721` (optional `&einheit=f` für °F) – so lässt sich ein Ort als Link teilen.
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
src/
  main.tsx, App.tsx     Start der App und Anordnung aller Bausteine
  data/                 Abfragen an Open-Meteo, BigDataCloud, Nominatim + eigene Datentypen
  domain/               reine, getestete Logik: Wetter → Szene, Texte, Formate, Flug-Ablauf (*.test.ts daneben)
  location/             Ort beim Start, Standort, Ort in der URL
  state/                globaler Zustand (zustand) – nur im Speicher
  scene/                3D-Szene mit React Three Fiber: Insel, Wolken, Niederschlag, Sonne, Kamera
  ui/                   Oberfläche über der Szene: Suche, Details, Menüs, Knöpfe, Symbole
  styles/               tokens.css (Farben, Schriften, Größen) und global.css (alle Stile)
```

Die drei Schichten bleiben getrennt: **Daten** (`data/`) → **Logik** (`domain/`, ohne React/Three) →
**Darstellung** (`scene/` für 3D, `ui/` für HTML). Die 3D-Szene liest jedes Bild nur einen gemeinsamen Zustand
(`scene/live.ts`), der weich zum Zielwetter überblendet wird. Text steht nie im 3D-Bild, sondern immer als HTML darüber.

Die Inselmodelle werden lokal mit einem eigenen Generator bzw. in [Blockbench](https://www.blockbench.net/) erstellt;
im Repo liegen nur die fertigen Dateien in `public/models/`.

## Veröffentlichen (GitHub Pages)

1. Auf GitHub unter *Settings → Pages* als **Source „GitHub Actions"** wählen.
2. Auf `main` pushen. Der Workflow `.github/workflows/deploy.yml` installiert, testet, baut und veröffentlicht.

Die App liegt dann unter `https://<nutzer>.github.io/<repo>/`. Der Workflow setzt dafür automatisch
`BASE_PATH=/<repo>/`. Heißt das Repo `<nutzer>.github.io`, muss `BASE_PATH` im Workflow auf `/` stehen.

## Datenquellen & Lizenzen

- Wetter: [Open-Meteo](https://open-meteo.com/) – CC BY 4.0 (Hinweis in Detailansicht und Einstellungen)
- Ortssuche: [Open-Meteo Geocoding](https://open-meteo.com/en/docs/geocoding-api) (GeoNames, CC BY 4.0)
- Koordinaten → Stadt: [BigDataCloud](https://www.bigdatacloud.com/free-api/free-reverse-geocode-to-city-api)
  (kostenlose Client-API), ersatzweise [Nominatim](https://nominatim.org/) © OpenStreetMap-Mitwirkende (ODbL)
- Schriften (SIL Open Font License, selbst gehostet über Fontsource): Oswald (Temperatur), Chakra Petch
  (Wetterbeschreibung), Pixelify Sans (Labels, Ortsname), JetBrains Mono (Daten und Text)
