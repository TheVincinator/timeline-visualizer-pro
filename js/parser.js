// ── File System Access API + IndexedDB persistence ──────────────────────────

const _DB_NAME = 'timeline-visualizer';
const _STORE   = 'file-handles';

function _openDB() {
    return new Promise((resolve, reject) => {
        const req = indexedDB.open(_DB_NAME, 1);
        req.onupgradeneeded = e => e.target.result.createObjectStore(_STORE);
        req.onsuccess = e => resolve(e.target.result);
        req.onerror   = e => reject(e.target.error);
    });
}

async function saveFileHandle(handle) {
    const db = await _openDB();
    return new Promise((resolve, reject) => {
        const tx = db.transaction(_STORE, 'readwrite');
        tx.objectStore(_STORE).put(handle, 'last');
        tx.oncomplete = () => resolve();
        tx.onerror    = e => reject(e.target.error);
    });
}

async function loadFileHandle() {
    const db = await _openDB();
    return new Promise((resolve, reject) => {
        const tx  = db.transaction(_STORE, 'readonly');
        const req = tx.objectStore(_STORE).get('last');
        req.onsuccess = e => resolve(e.target.result || null);
        req.onerror   = e => reject(e.target.error);
    });
}

async function clearFileHandle() {
    const db = await _openDB();
    return new Promise((resolve, reject) => {
        const tx = db.transaction(_STORE, 'readwrite');
        tx.objectStore(_STORE).delete('last');
        tx.oncomplete = () => resolve();
        tx.onerror    = e => reject(e.target.error);
    });
}

// Called on startup — shows reload banner if a previous file handle exists
async function checkSavedFile() {
    if (!window.showOpenFilePicker) return; // browser doesn't support API

    try {
        const handle = await loadFileHandle();
        if (!handle) return;

        const perm = await handle.queryPermission({ mode: 'read' });
        if (perm === 'denied') {
            await clearFileHandle().catch(() => {});
            return;
        }

        showReloadBanner(handle, handle.name, perm === 'granted');
    } catch {
        await clearFileHandle().catch(() => {});
    }
}

function showReloadBanner(handle, fileName, canReloadImmediately) {
    const banner = document.getElementById('reloadBanner');
    document.getElementById('reloadBannerText').textContent = `📁 Last file: ${fileName}`;

    document.getElementById('reloadBannerBtn').onclick = async function() {
        try {
            if (!canReloadImmediately) {
                const perm = await handle.requestPermission({ mode: 'read' });
                if (perm !== 'granted') return;
            }
            const file = await handle.getFile();
            banner.style.display = 'none';
            handleFile(file);
        } catch {
            showNotification('Could not reload file — please upload it again.', 'warning');
            banner.style.display = 'none';
            await clearFileHandle().catch(() => {});
        }
    };

    document.getElementById('reloadBannerDismiss').onclick = function() {
        banner.style.display = 'none';
    };

    banner.style.display = 'flex';
}

// ─────────────────────────────────────────────────────────────────────────────

function formatDuration(ms) {
    if (ms <= 0) return '0m';
    const totalMinutes = Math.round(ms / 60000);
    if (totalMinutes < 60) return `${totalMinutes}m`;
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    return minutes > 0 ? `${hours}h ${minutes}m` : `${hours}h`;
}

function parseDateTime(dateString) {
    if (!dateString) return null;
    try {
        return new Date(dateString.replace('Z', '+00:00'));
    } catch (error) {
        return null;
    }
}

function getActivityIcon(activityType) {
    const icons = {
        'walking': '🚶',
        'running': '🏃',
        'in passenger vehicle': '🚗',
        'in vehicle': '🚘',
        'in bus': '🚌',
        'in train': '🚆',
        'in subway': '🚇',
        'in airplane': '✈️',
        'in ferry': '⛴️',
        'on bicycle': '🚲',
        'flying': '🛫',
        'still': '⏸️',
        'unknown': '❓'
    };
    return icons[activityType] || '❓';
}

function getVisitIcon(semanticType) {
    const icons = {
        'Inferred Home': '🏠',
        'Home': '🏠',
        'Work': '🏢',
        'School': '🏫',
        'Restaurant': '🍽️',
        'Food': '🍽️',
        'Shopping': '🛍️',
        'Store': '🛍️',
        'Medical': '🏥',
        'Hospital': '🏥',
        'Gas Station': '⛽',
        'Gas': '⛽',
        'Entertainment': '🎪',
        'Recreation': '🎮',
        'Travel': '✈️',
        'Transportation': '🚌',
        'Unknown': '📍'
    };

    for (const [key, icon] of Object.entries(icons)) {
        if (semanticType.toLowerCase().includes(key.toLowerCase())) {
            return icon;
        }
    }
    return '📍';
}

function setupFileUpload() {
    const uploadArea = document.getElementById('uploadArea');
    const fileInput  = document.getElementById('fileInput');

    // Use File System Access API when available so the handle can be persisted
    uploadArea.addEventListener('click', async function(e) {
        if (e.target === fileInput) return; // avoid triggering twice

        if (window.showOpenFilePicker) {
            try {
                const [handle] = await window.showOpenFilePicker({
                    types: [{ description: 'JSON files', accept: { 'application/json': ['.json'] } }]
                });
                await saveFileHandle(handle);
                document.getElementById('reloadBanner').style.display = 'none';
                handleFile(await handle.getFile());
            } catch (err) {
                if (err.name !== 'AbortError') {
                    // Unexpected error — fall back to standard input
                    fileInput.click();
                }
                // AbortError means user cancelled — do nothing
            }
        } else {
            fileInput.click(); // fallback for Safari / Firefox
        }
    });

    uploadArea.addEventListener('dragover', function(e) {
        e.preventDefault();
        uploadArea.classList.add('dragover');
    });

    uploadArea.addEventListener('dragleave', function(e) {
        e.preventDefault();
        uploadArea.classList.remove('dragover');
    });

    uploadArea.addEventListener('drop', function(e) {
        e.preventDefault();
        uploadArea.classList.remove('dragover');
        if (e.dataTransfer.files.length > 0) {
            handleFile(e.dataTransfer.files[0]);
        }
    });

    // Fallback <input> for browsers without File System Access API
    fileInput.addEventListener('change', function(e) {
        if (e.target.files.length > 0) {
            handleFile(e.target.files[0]);
        }
    });
}

function handleFile(file) {
    if (!file.name.toLowerCase().endsWith('.json')) {
        showNotification('Please select a JSON file.', 'error');
        return;
    }

    if (file.size > 100 * 1024 * 1024) {
        showNotification('File size too large. Please select a file under 100MB.', 'error');
        return;
    }

    const uploadAreaEl = document.getElementById('uploadArea');
    uploadAreaEl.classList.remove('minimized');
    uploadAreaEl.querySelector('.upload-text').textContent = 'Drop your Google Timeline JSON file here';

    showLoading(true);

    const reader = new FileReader();
    reader.onload = function(e) {
        const workerCode = `
            self.onmessage = function(e) {
                try {
                    const data = JSON.parse(e.data);
                    self.postMessage({ success: true, data: data });
                } catch(err) {
                    self.postMessage({ success: false, error: err.message });
                }
            };
        `;
        const blob = new Blob([workerCode], { type: 'application/javascript' });
        const workerUrl = URL.createObjectURL(blob);
        const worker = new Worker(workerUrl);

        worker.onmessage = function(result) {
            URL.revokeObjectURL(workerUrl);
            worker.terminate();
            if (result.data.success) {
                processTimelineData(result.data.data);
                showNotification('Timeline data loaded successfully!', 'success');
                showLoading(false);
            } else {
                showNotification('Error parsing JSON file: ' + result.data.error, 'error');
                showLoading(false);
            }
        };

        worker.onerror = function(err) {
            URL.revokeObjectURL(workerUrl);
            worker.terminate();
            showNotification('Error parsing JSON file: ' + err.message, 'error');
            showLoading(false);
        };

        worker.postMessage(e.target.result);
    };

    reader.readAsText(file);
}

function processTimelineData(data) {
    const dateMode = document.getElementById('dateMode').value;
    let startDate, endDate;

    if (dateMode === 'single') {
        const singleDateValue = document.getElementById('singleDate').value;
        if (!singleDateValue) {
            showNotification('Please select a date', 'warning');
            return;
        }
        startDate = new Date(singleDateValue);
        endDate = new Date(singleDateValue);
        endDate.setHours(23, 59, 59, 999);
    } else {
        startDate = new Date(document.getElementById('startDate').value || '2000-01-01');
        endDate = new Date(document.getElementById('endDate').value || '2030-12-31');
        endDate.setHours(23, 59, 59, 999);
    }

    timelineData = [];
    let stats = {
        totalPoints: 0,
        activities: 0,
        visits: 0,
        timelinePaths: 0,
        totalDistance: 0,
        totalMovingTime: 0,
        trips: 0,
        totalTripDistance: 0
    };

    clearMap();

    data.forEach((entry, index) => {
        const entryStart = parseDateTime(entry.startTime);
        if (!entryStart || entryStart < startDate || entryStart > endDate) {
            return;
        }

        // Timeline paths
        if (entry.timelinePath) {
            stats.timelinePaths++;
            const path = [];

            entry.timelinePath.forEach((point, pointIndex) => {
                if (point.point) {
                    const [lat, lon] = point.point.replace('geo:', '').split(',').map(parseFloat);
                    const offset = parseInt(point.durationMinutesOffsetFromStartTime || 0);
                    const pointTime = new Date(entryStart.getTime() + offset * 60000);

                    const timelinePoint = {
                        lat, lon,
                        time: pointTime,
                        type: 'Timeline Point',
                        icon: '📍',
                        color: '#4CAF50',
                        popup: `Timeline point ${pointIndex + 1}<br>${pointTime.toLocaleString()}<br>+${offset} minutes from start`
                    };

                    timelineData.push(timelinePoint);
                    path.push([lat, lon]);
                    stats.totalPoints++;

                    const marker = L.circleMarker([lat, lon], {
                        renderer: canvasRenderer,
                        radius: 4,
                        color: '#4CAF50',
                        fillColor: '#4CAF50',
                        fillOpacity: 0.7,
                        weight: 2
                    }).bindPopup(timelinePoint.popup);

                    allMarkers.push(marker);
                    markerLayer.addLayer(marker);
                }
            });

            if (path.length > 1) {
                pathLayer.addLayer(L.polyline(path, { color: '#4CAF50', weight: 3, opacity: 0.7 }));
            }
        }

        // Activities
        if (entry.activity && entry.activity.start && entry.activity.end) {
            stats.activities++;
            const start = entry.activity.start.replace('geo:', '').split(',').map(parseFloat);
            const end = entry.activity.end.replace('geo:', '').split(',').map(parseFloat);

            const activityType = entry.activity.topCandidate?.type || 'unknown';
            const distance = parseFloat(entry.activity.distanceMeters || 0);
            const typeProbability = parseFloat(entry.activity.topCandidate?.probability || 0);
            const activityProbability = parseFloat(entry.activity.probability || 0);

            const entryEnd = parseDateTime(entry.endTime);
            const durationMs = entryEnd ? entryEnd - entryStart : 0;
            stats.totalDistance += distance / 1000;
            stats.totalMovingTime += durationMs;

            const activityIcon = getActivityIcon(activityType);
            const distanceStr = distance > 1000 ? `${(distance/1000).toFixed(2)}km` : `${distance.toFixed(0)}m`;
            const durationStr = durationMs > 0 ? formatDuration(durationMs) : '';

            const activityPoint = {
                lat: start[0], lon: start[1],
                time: entryStart,
                type: activityType,
                icon: activityIcon,
                color: '#2196F3',
                popup: `${activityIcon} ${activityType}${durationStr ? `<br>Duration: ${durationStr}` : ''}<br>Distance: ${distanceStr}<br>Type confidence: ${(typeProbability*100).toFixed(1)}%<br>Activity confidence: ${(activityProbability*100).toFixed(1)}%<br>${entryStart.toLocaleString()}`
            };

            timelineData.push(activityPoint);
            stats.totalPoints++;

            const startMarker = L.circleMarker(start, {
                renderer: canvasRenderer, radius: 6,
                color: '#2196F3', fillColor: '#2196F3', fillOpacity: 0.8, weight: 2
            }).bindPopup(activityPoint.popup);

            const endMarker = L.circleMarker(end, {
                renderer: canvasRenderer, radius: 6,
                color: '#2196F3', fillColor: '#2196F3', fillOpacity: 0.8, weight: 2
            }).bindPopup(`End: ${activityIcon} ${activityType}`);

            const activityPath = L.polyline([start, end], {
                color: '#2196F3', weight: 4, opacity: 0.8
            }).bindPopup(activityPoint.popup);

            allMarkers.push(startMarker, endMarker);
            markerLayer.addLayer(startMarker);
            markerLayer.addLayer(endMarker);
            pathLayer.addLayer(activityPath);
        }

        // Visits
        if (entry.visit && entry.visit.topCandidate?.placeLocation) {
            stats.visits++;
            const location = entry.visit.topCandidate.placeLocation.replace('geo:', '').split(',').map(parseFloat);
            const semanticType = entry.visit.topCandidate.semanticType || 'Unknown';
            const placeProbability = parseFloat(entry.visit.topCandidate.probability || 0);
            const visitProbability = parseFloat(entry.visit.probability || 0);
            const placeID = entry.visit.topCandidate.placeID || null;
            const mapsLink = placeID
                ? `<br><a href="https://www.google.com/maps/place/?q=place_id:${placeID}" target="_blank" style="color:#667eea;">Open in Google Maps ↗</a>`
                : '';

            const visitEnd = parseDateTime(entry.endTime);
            const visitDurationMs = visitEnd ? visitEnd - entryStart : 0;
            const visitDurationStr = visitDurationMs > 0 ? formatDuration(visitDurationMs) : '';

            const visitIcon = getVisitIcon(semanticType);

            const visitPoint = {
                lat: location[0], lon: location[1],
                time: entryStart,
                type: semanticType,
                icon: visitIcon,
                color: '#f44336',
                popup: `${visitIcon} ${semanticType}${visitDurationStr ? `<br>Duration: ${visitDurationStr}` : ''}<br>Place confidence: ${(placeProbability*100).toFixed(1)}%<br>Visit confidence: ${(visitProbability*100).toFixed(1)}%<br>${entryStart.toLocaleString()}${mapsLink}`
            };

            timelineData.push(visitPoint);
            stats.totalPoints++;

            const visitMarker = L.circleMarker(location, {
                renderer: canvasRenderer, radius: 8,
                color: '#f44336', fillColor: '#f44336', fillOpacity: 0.8, weight: 2
            }).bindPopup(visitPoint.popup);

            allMarkers.push(visitMarker);
            markerLayer.addLayer(visitMarker);
        }

        // Timeline memories (multi-day trips)
        if (entry.timelineMemory) {
            stats.trips++;
            const tripDistance = parseFloat(entry.timelineMemory.distanceFromOriginKms || 0);
            stats.totalTripDistance += tripDistance;
            const destinations = entry.timelineMemory.destinations || [];
            const numDestinations = destinations.length;
            const destinationLinks = destinations.length > 0
                ? '<br>' + destinations.map((d, i) =>
                    `<a href="https://www.google.com/maps/place/?q=place_id:${d.identifier}" target="_blank" style="color:#9C27B0;">Destination ${i + 1} ↗</a>`
                  ).join('<br>')
                : '';

            let tripLat, tripLon;
            const prevEntry = index > 0 ? data[index - 1] : null;
            if (prevEntry) {
                if (prevEntry.activity?.end) {
                    [tripLat, tripLon] = prevEntry.activity.end.replace('geo:', '').split(',').map(parseFloat);
                } else if (prevEntry.visit?.topCandidate?.placeLocation) {
                    [tripLat, tripLon] = prevEntry.visit.topCandidate.placeLocation.replace('geo:', '').split(',').map(parseFloat);
                }
            }

            if (tripLat && tripLon) {
                const tripEnd = parseDateTime(entry.endTime);
                const tripDurationMs = tripEnd ? tripEnd - entryStart : 0;
                const tripDurationStr = tripDurationMs > 0 ? formatDuration(tripDurationMs) : '';

                const tripPoint = {
                    lat: tripLat, lon: tripLon,
                    time: entryStart,
                    type: 'Trip Memory',
                    icon: '✈️',
                    color: '#9C27B0',
                    popup: `✈️ Trip Memory${tripDurationStr ? `<br>Duration: ${tripDurationStr}` : ''}<br>Destinations: ${numDestinations}<br>Distance: ${tripDistance.toFixed(0)} km<br>${entryStart.toLocaleString()}${destinationLinks}`
                };

                timelineData.push(tripPoint);
                stats.totalPoints++;

                const tripMarker = L.circleMarker([tripLat, tripLon], {
                    renderer: canvasRenderer, radius: 10,
                    color: '#9C27B0', fillColor: '#9C27B0', fillOpacity: 0.85, weight: 3
                }).bindPopup(tripPoint.popup);

                allMarkers.push(tripMarker);
                markerLayer.addLayer(tripMarker);
            }
        }
    });

    timelineData.sort((a, b) => a.time - b.time);

    updateStats(stats);
    setupTimeline();

    if (timelineData.length > 0) {
        document.getElementById('timelineToggle').classList.add('visible');
        document.getElementById('fullscreenBtn').style.display = 'flex';
        document.getElementById('browserFullscreenBtn').style.display = 'flex';
        document.getElementById('exportControls').style.display = 'flex';

        if (dateMode === 'single') {
            showTimeline();
            showNotification(`Found ${stats.totalPoints} location points for ${new Date(startDate).toLocaleDateString()}`, 'success');
        } else {
            const days = timelineData.length > 0
                ? Math.ceil((timelineData[timelineData.length - 1].time - timelineData[0].time) / (1000 * 60 * 60 * 24))
                : 0;
            showNotification(`Processed ${stats.totalPoints} location points from ${days} days`, 'success');
        }
    } else {
        document.getElementById('timelineToggle').classList.remove('visible');
        document.getElementById('fullscreenBtn').style.display = 'none';
        document.getElementById('browserFullscreenBtn').style.display = 'none';
        document.getElementById('exportControls').style.display = 'none';
        const dateStr = dateMode === 'single'
            ? new Date(startDate).toLocaleDateString()
            : `${new Date(startDate).toLocaleDateString()} - ${new Date(endDate).toLocaleDateString()}`;
        showNotification(`No location data found for ${dateStr}`, 'warning');
    }

    const uploadArea = document.getElementById('uploadArea');
    uploadArea.classList.add('minimized');
    uploadArea.querySelector('.upload-text').textContent = '📁 File loaded — click to change';

    if (allMarkers.length > 0) {
        map.fitBounds(new L.featureGroup(allMarkers).getBounds().pad(0.1));
    }

    document.getElementById('statsPanel').classList.add('active');
}

function updateStats(stats) {
    document.getElementById('totalPoints').textContent = stats.totalPoints.toLocaleString();
    document.getElementById('totalActivities').textContent = stats.activities.toLocaleString();
    document.getElementById('totalVisits').textContent = stats.visits.toLocaleString();
    document.getElementById('totalDistance').textContent = `${stats.totalDistance.toFixed(1)} km`;
    document.getElementById('totalMovingTime').textContent = stats.totalMovingTime > 0 ? formatDuration(stats.totalMovingTime) : '—';
    document.getElementById('totalTrips').textContent = stats.trips > 0 ? `${stats.trips} (${stats.totalTripDistance.toFixed(0)} km)` : '—';

    if (timelineData.length > 0) {
        const dateMode = document.getElementById('dateMode').value;
        if (dateMode === 'single') {
            document.getElementById('totalDuration').textContent = '1 day';
        } else {
            const duration = Math.ceil((timelineData[timelineData.length - 1].time - timelineData[0].time) / (1000 * 60 * 60 * 24));
            document.getElementById('totalDuration').textContent = `${duration} day${duration !== 1 ? 's' : ''}`;
        }
    } else {
        document.getElementById('totalDuration').textContent = '0 days';
    }
}

function processData() {
    const fileInput = document.getElementById('fileInput');
    if (!fileInput.files.length) {
        showNotification('Please select a file first!', 'warning');
        return;
    }
    handleFile(fileInput.files[0]);
}

function setDefaultDates() {
    const today = new Date();
    const oneYearAgo = new Date(today.getFullYear() - 1, today.getMonth(), today.getDate());
    document.getElementById('startDate').value = oneYearAgo.toISOString().split('T')[0];
    document.getElementById('endDate').value = today.toISOString().split('T')[0];
    document.getElementById('singleDate').value = today.toISOString().split('T')[0];
}

function toggleDateMode() {
    const dateMode = document.getElementById('dateMode').value;
    const rangeControls = document.getElementById('rangeControls');
    const singleControls = document.getElementById('singleControls');

    if (dateMode === 'single') {
        rangeControls.style.display = 'none';
        singleControls.style.display = 'flex';
        showNotification('Single day mode selected - perfect for detailed daily analysis!', 'info', 2000);
    } else {
        rangeControls.style.display = 'flex';
        singleControls.style.display = 'none';
        showNotification('Date range mode selected - great for long-term analysis!', 'info', 2000);
    }
}
