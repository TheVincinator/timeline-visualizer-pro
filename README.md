# Timeline Visualizer Pro

An interactive map for exploring your Google Location History. Load your exported JSON file and replay everywhere you've been — no account, no server, no data leaving your device.

## How to get your data

1. Go to [Google Takeout](https://takeout.google.com)
2. Select **Location History (Timeline)** only
3. Export and download the archive
4. Find `location-history.json` inside the zip

## How to use

1. Open the app and drop your `location-history.json` onto the upload area
2. Set a date range (or pick a single day)
3. Click **Generate Visualization**
4. Explore the map, or hit **Show Timeline Controls** to replay your journey chronologically

### Keyboard shortcuts

| Key | Action |
|-----|--------|
| `Space` | Play / Pause |
| `←` `→` | Step backward / forward |
| `Home` / `End` | Jump to start / end |
| `ESC` | Stop playback or exit fullscreen |
| `F` | Exit browser fullscreen |

## What gets visualized

| Marker | Color | Meaning |
|--------|-------|---------|
| Small dot | Green | Raw GPS path point |
| Medium dot | Blue | Activity (walk, drive, etc.) |
| Large dot | Red | Place visit — click to open in Google Maps |
| Large dot | Purple | Multi-day trip memory |
| Pulsing dot | Yellow | Current timeline position |

## Privacy

**Your location data never leaves your device.** The file is read and processed entirely in your browser using a Web Worker. There is no backend, no analytics, and no network requests except to load the map tiles from OpenStreetMap and Esri.

## Export formats

After generating a visualization, use the **Export** buttons in the header to download your filtered data as:

- **CSV** — timestamp, coordinates, type, description
- **GPX** — compatible with GPS devices and mapping apps
- **GeoJSON** — compatible with QGIS, Mapbox, and other GIS tools

## Deployment

The app is a static site — no build step required. Any static host works:

**GitHub Pages**
1. Push this repo to GitHub
2. Settings → Pages → Source: `main` branch, `/ (root)`
3. Live at `https://yourusername.github.io/repo-name`

**Netlify**
Drag the project folder onto [app.netlify.com/drop](https://app.netlify.com/drop).

> Note: the app must be served over HTTP/HTTPS (not opened as a local `file://` URL) for the Web Worker to function correctly.

## Project structure

```
├── index.html       # HTML structure
├── style.css        # All styles
└── js/
    ├── ui.js        # Notifications and loading overlay
    ├── map.js       # Leaflet map, fullscreen, shared state
    ├── parser.js    # File handling and data processing
    ├── timeline.js  # Playback controls and keyboard shortcuts
    ├── export.js    # CSV, GPX, and GeoJSON export
    └── main.js      # App initialization
```
