function csvEscape(val) {
    return '"' + String(val).replace(/"/g, '""') + '"';
}

function exportData(format) {
    if (timelineData.length === 0) {
        showNotification('No data to export!', 'warning');
        return;
    }

    let data, filename, mimeType;

    switch(format) {
        case 'csv':
            data = exportToCSV();
            filename = 'timeline_data.csv';
            mimeType = 'text/csv';
            break;
        case 'gpx':
            data = exportToGPX();
            filename = 'timeline_data.gpx';
            mimeType = 'application/gpx+xml';
            break;
        case 'geojson':
            data = exportToGeoJSON();
            filename = 'timeline_data.geojson';
            mimeType = 'application/json';
            break;
    }

    downloadFile(data, filename, mimeType);
}

function exportToCSV() {
    const headers = ['timestamp', 'latitude', 'longitude', 'type', 'icon', 'description'];
    const rows = timelineData.map(point => [
        point.time.toISOString(),
        point.lat,
        point.lon,
        point.type,
        point.icon,
        point.popup.replace(/<[^>]*>/g, '')
    ]);
    return [headers, ...rows].map(row => row.map(csvEscape).join(',')).join('\n');
}

function exportToGPX() {
    let gpx = `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="Timeline Visualizer Pro">
  <trk>
    <name>Timeline Track</name>
    <trkseg>`;

    timelineData.forEach(point => {
        gpx += `
      <trkpt lat="${point.lat}" lon="${point.lon}">
        <time>${point.time.toISOString()}</time>
        <name>${point.type}</name>
        <desc>${point.popup.replace(/<[^>]*>/g, '')}</desc>
      </trkpt>`;
    });

    gpx += `
    </trkseg>
  </trk>
</gpx>`;

    return gpx;
}

function exportToGeoJSON() {
    const features = timelineData.map(point => ({
        type: 'Feature',
        geometry: {
            type: 'Point',
            coordinates: [point.lon, point.lat]
        },
        properties: {
            timestamp: point.time.toISOString(),
            type: point.type,
            icon: point.icon,
            description: point.popup.replace(/<[^>]*>/g, '')
        }
    }));

    return JSON.stringify({ type: 'FeatureCollection', features }, null, 2);
}

function downloadFile(data, filename, mimeType) {
    const blob = new Blob([data], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showNotification(`Exported ${filename} successfully!`, 'success');
}
