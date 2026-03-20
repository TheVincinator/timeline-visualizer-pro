function setupTimeline() {
    if (timelineData.length === 0) return;

    const slider = document.getElementById('timelineSlider');
    slider.max = timelineData.length - 1;
    slider.value = 0;

    updateTimelineDisplay(0);
}

function updateTimelinePosition(index) {
    currentIndex = parseInt(index);
    updateTimelineDisplay(currentIndex);

    if (isPlaying) {
        togglePlayback();
    }
}

function updateTimelineDisplay(index) {
    if (index >= timelineData.length) return;

    const point = timelineData[index];

    if (currentMarker) {
        map.removeLayer(currentMarker);
    }

    currentMarker = L.circleMarker([point.lat, point.lon], {
        radius: 15,
        color: '#FFD700',
        fillColor: '#FFD700',
        fillOpacity: 0.9,
        weight: 4,
        className: 'current-position-marker'
    }).bindPopup(`
        <div style="text-align: center; font-family: Arial, sans-serif;">
            <div style="font-size: 24px; margin-bottom: 8px;">${point.icon}</div>
            <div style="font-weight: bold; font-size: 16px; margin-bottom: 4px;">Current Position</div>
            <div style="font-size: 14px; color: #333; margin-bottom: 6px;">${point.type}</div>
            <div style="font-size: 12px; color: #666;">${point.time.toLocaleString()}</div>
            <hr style="margin: 8px 0; border: none; border-top: 1px solid #eee;">
            <div style="font-size: 12px; line-height: 1.4;">${point.popup}</div>
        </div>
    `).addTo(map);

    currentMarker.openPopup();
    map.setView([point.lat, point.lon], Math.max(map.getZoom(), 12), {
        animate: true,
        duration: 0.5
    });

    const progress = ((index / (timelineData.length - 1)) * 100);
    document.getElementById('timelineInfo').innerHTML = `
        Point ${index + 1} of ${timelineData.length} (${progress.toFixed(1)}%)<br>
        <span style="font-size: 11px;">${point.type} • ${point.time.toLocaleString()}</span>
    `;

    document.getElementById('progressFill').style.width = `${progress}%`;
    document.getElementById('timelineSlider').value = index;
}

function togglePlayback() {
    const button = document.getElementById('playButton');

    if (isPlaying) {
        clearInterval(playInterval);
        button.innerHTML = '▶️';
        button.style.background = 'linear-gradient(45deg, #4CAF50, #45a049)';
        isPlaying = false;
        showNotification('Playback paused', 'info', 1500);
    } else {
        button.innerHTML = '⏸️';
        button.style.background = 'linear-gradient(45deg, #f44336, #d32f2f)';
        isPlaying = true;

        playInterval = setInterval(() => {
            if (currentIndex < timelineData.length - 1) {
                currentIndex++;
                updateTimelineDisplay(currentIndex);
            } else {
                currentIndex = 0;
                updateTimelineDisplay(currentIndex);
                showNotification('Timeline completed! Restarting from beginning.', 'success', 2000);
            }
        }, playSpeed);

        showNotification('Playback started', 'success', 1500);
    }
}

function updatePlaybackSpeed() {
    const speedSelect = document.getElementById('speedSelect');
    playSpeed = parseInt(speedSelect.value);

    const speedNames = { '2000': 'Slow', '1000': 'Normal', '500': 'Fast', '200': 'Very Fast' };
    showNotification(`Speed changed to: ${speedNames[playSpeed]}`, 'info', 1500);

    if (isPlaying) {
        clearInterval(playInterval);
        playInterval = setInterval(() => {
            if (currentIndex < timelineData.length - 1) {
                currentIndex++;
                updateTimelineDisplay(currentIndex);
            } else {
                currentIndex = 0;
                updateTimelineDisplay(currentIndex);
            }
        }, playSpeed);
    }
}

function setupKeyboardControls() {
    document.addEventListener('keydown', function(e) {
        // Handle fullscreen exit regardless of whether data is loaded
        if (e.code === 'Escape') {
            const mapEl = document.getElementById('map');
            if (mapEl && mapEl.classList.contains('fullscreen')) {
                e.preventDefault();
                exitFullscreen();
                return;
            }
        }

        if (timelineData.length === 0) return;

        switch(e.code) {
            case 'Space':
                e.preventDefault();
                togglePlayback();
                break;
            case 'ArrowLeft':
                e.preventDefault();
                if (currentIndex > 0) {
                    currentIndex--;
                    updateTimelineDisplay(currentIndex);
                    if (isPlaying) togglePlayback();
                }
                break;
            case 'ArrowRight':
                e.preventDefault();
                if (currentIndex < timelineData.length - 1) {
                    currentIndex++;
                    updateTimelineDisplay(currentIndex);
                    if (isPlaying) togglePlayback();
                }
                break;
            case 'Home':
                e.preventDefault();
                currentIndex = 0;
                updateTimelineDisplay(currentIndex);
                if (isPlaying) togglePlayback();
                showNotification('Jumped to start', 'info', 1000);
                break;
            case 'End':
                e.preventDefault();
                currentIndex = timelineData.length - 1;
                updateTimelineDisplay(currentIndex);
                if (isPlaying) togglePlayback();
                showNotification('Jumped to end', 'info', 1000);
                break;
            case 'Escape':
                e.preventDefault();
                if (isPlaying) {
                    togglePlayback();
                    showNotification('Playback stopped', 'info', 1000);
                }
                break;
        }
    });
}

function toggleTimeline() {
    const container = document.getElementById('timelineContainer');
    if (container.classList.contains('active')) {
        closeTimeline();
    } else {
        showTimeline();
    }
}

function showTimeline() {
    const container = document.getElementById('timelineContainer');
    const toggle = document.getElementById('timelineToggle');

    container.classList.add('active');
    toggle.innerHTML = '📽️ Hide Timeline Controls';

    if (timelineData.length > 0 && currentIndex === 0) {
        updateTimelineDisplay(0);
    }
}

function closeTimeline() {
    const container = document.getElementById('timelineContainer');
    const toggle = document.getElementById('timelineToggle');

    container.classList.remove('active');
    toggle.innerHTML = '📽️ Show Timeline Controls';

    if (isPlaying) {
        togglePlayback();
    }

    if (currentMarker) {
        map.removeLayer(currentMarker);
        currentMarker = null;
    }
}
