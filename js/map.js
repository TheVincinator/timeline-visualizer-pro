// Shared global state
let map;
let timelineData = [];
let currentMarker = null;
let isPlaying = false;
let playInterval = null;
let currentIndex = 0;
let playSpeed = 1000;
let markerLayer = null;
let pathLayer = null;
let canvasRenderer = null;
let allMarkers = [];

function initializeMap() {
    map = L.map('map', {
        zoomControl: false
    }).setView([40.7128, -74.0060], 10);

    L.control.zoom({ position: 'topright' }).addTo(map);

    const osm = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap contributors',
        name: 'Street Map'
    });

    const satellite = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
        attribution: '© Esri',
        name: 'Satellite'
    });

    const dark = L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
        attribution: '© CartoDB',
        name: 'Dark Mode'
    });

    osm.addTo(map);

    L.control.layers({ 'Street Map': osm, 'Satellite': satellite, 'Dark Mode': dark }).addTo(map);

    // Canvas renderer is much faster than SVG for large datasets
    canvasRenderer = L.canvas({ padding: 0.5 });

    pathLayer = L.featureGroup().addTo(map);
    markerLayer = L.featureGroup().addTo(map);
}

function clearMap() {
    if (markerLayer) markerLayer.clearLayers();
    if (pathLayer) pathLayer.clearLayers();
    allMarkers = [];

    if (currentMarker) {
        map.removeLayer(currentMarker);
        currentMarker = null;
    }
}

function toggleFullscreen() {
    const mapElement = document.getElementById('map');
    const appHeader = document.getElementById('appHeader');
    const statsPanel = document.getElementById('statsPanel');
    const fullscreenBtn = document.getElementById('fullscreenBtn');
    const closeBtn = document.getElementById('closeFullscreenBtn');
    const statsToggle = document.getElementById('statsToggle');
    const uploadArea = document.getElementById('uploadArea');
    const legend = document.querySelector('.legend');
    const timelineToggle = document.getElementById('timelineToggle');

    mapElement.classList.add('fullscreen');
    appHeader.classList.add('hidden');
    uploadArea.style.display = 'none';
    fullscreenBtn.style.display = 'none';
    closeBtn.classList.add('visible');
    statsToggle.classList.add('visible');
    legend.style.display = 'none';
    timelineToggle.style.display = 'none';

    statsPanel.classList.remove('hidden-fullscreen');
    statsPanel.classList.add('active');

    setTimeout(() => map.invalidateSize(), 300);

    showNotification('Fullscreen mode activated! Click 📊 to toggle stats, ESC or ✕ to exit', 'info', 4000);
}

function exitFullscreen() {
    const mapElement = document.getElementById('map');
    const appHeader = document.getElementById('appHeader');
    const statsPanel = document.getElementById('statsPanel');
    const fullscreenBtn = document.getElementById('fullscreenBtn');
    const closeBtn = document.getElementById('closeFullscreenBtn');
    const statsToggle = document.getElementById('statsToggle');
    const uploadArea = document.getElementById('uploadArea');
    const legend = document.querySelector('.legend');
    const timelineToggle = document.getElementById('timelineToggle');

    if (mapElement) mapElement.classList.remove('fullscreen');
    if (appHeader) appHeader.classList.remove('hidden');
    if (uploadArea) uploadArea.style.display = 'block';
    if (fullscreenBtn) fullscreenBtn.style.display = 'flex';
    if (closeBtn) closeBtn.classList.remove('visible');
    if (statsToggle) statsToggle.classList.remove('visible');
    if (statsPanel) {
        statsPanel.classList.add('hidden-fullscreen');
        statsPanel.classList.remove('active');
    }
    if (legend) legend.style.display = 'block';

    if (timelineData.length > 0 && timelineToggle) {
        timelineToggle.style.display = 'block';
    }

    if (map) setTimeout(() => map.invalidateSize(), 300);

    showNotification('Exited fullscreen mode', 'info', 2000);
    return false;
}

function toggleStatsPanel() {
    document.getElementById('statsPanel').classList.toggle('active');
}

function toggleBrowserFullscreen() {
    const mapElement = document.getElementById('map');
    const browserFullscreenBtn = document.getElementById('browserFullscreenBtn');
    const exitBrowserBtn = document.getElementById('exitBrowserFullscreenBtn');
    const timelineToggle = document.getElementById('timelineToggle');

    if (mapElement.requestFullscreen) {
        mapElement.requestFullscreen().catch(err => {
            showNotification(`Error entering fullscreen: ${err.message}`, 'error');
        });
    } else if (mapElement.webkitRequestFullscreen) {
        mapElement.webkitRequestFullscreen();
    } else if (mapElement.mozRequestFullScreen) {
        mapElement.mozRequestFullScreen();
    } else if (mapElement.msRequestFullscreen) {
        mapElement.msRequestFullscreen();
    }

    mapElement.classList.add('browser-fullscreen');
    document.body.classList.add('browser-fullscreen-active');
    browserFullscreenBtn.style.display = 'none';
    exitBrowserBtn.classList.add('visible');

    document.getElementById('appHeader').style.display = 'none';
    document.getElementById('uploadArea').style.display = 'none';
    document.getElementById('statsPanel').classList.remove('active');
    document.getElementById('statsPanel').style.display = 'none';
    document.querySelector('.legend').style.display = 'none';
    document.getElementById('closeFullscreenBtn').style.display = 'none';
    document.getElementById('statsToggle').classList.remove('visible');

    if (timelineToggle.classList.contains('visible')) {
        timelineToggle.classList.add('browser-fullscreen-mode');
    }

    if (map) setTimeout(() => map.invalidateSize(), 300);

    showNotification('Full browser mode activated! Timeline controls available at bottom. Press F or click ✕ to exit', 'success', 4000);
}

function exitBrowserFullscreen() {
    const mapElement = document.getElementById('map');
    const browserFullscreenBtn = document.getElementById('browserFullscreenBtn');
    const exitBrowserBtn = document.getElementById('exitBrowserFullscreenBtn');
    const timelineToggle = document.getElementById('timelineToggle');

    if (document.fullscreenElement) {
        document.exitFullscreen();
    } else if (document.webkitFullscreenElement) {
        document.webkitExitFullscreen();
    } else if (document.mozFullScreenElement) {
        document.mozCancelFullScreen();
    } else if (document.msFullscreenElement) {
        document.msExitFullscreen();
    }

    mapElement.classList.remove('browser-fullscreen');
    document.body.classList.remove('browser-fullscreen-active');
    browserFullscreenBtn.style.display = 'flex';
    exitBrowserBtn.classList.remove('visible');

    document.getElementById('appHeader').style.display = 'block';
    document.getElementById('uploadArea').style.display = 'block';
    document.querySelector('.legend').style.display = 'block';
    if (timelineData.length > 0) {
        document.getElementById('closeFullscreenBtn').style.display = 'flex';
    }
    document.getElementById('statsPanel').style.display = 'block';

    timelineToggle.classList.remove('browser-fullscreen-mode');

    if (map) setTimeout(() => map.invalidateSize(), 300);

    showNotification('Exited full browser mode', 'info', 2000);
}
