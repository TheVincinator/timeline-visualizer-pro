document.addEventListener('DOMContentLoaded', function() {
    initializeMap();
    setupFileUpload();
    setupKeyboardControls();
    setDefaultDates();

    document.getElementById('closeFullscreenBtn').addEventListener('click', function(e) {
        e.preventDefault();
        e.stopPropagation();
        exitFullscreen();
    });

    document.getElementById('exitBrowserFullscreenBtn').addEventListener('click', function(e) {
        e.preventDefault();
        e.stopPropagation();
        exitBrowserFullscreen();
    });

    checkSavedFile(); // show reload banner if a previous file handle exists

    showNotification('Welcome to Timeline Visualizer Pro! Upload your Google Timeline JSON file to get started.', 'success', 5000);
});

// F key exits browser fullscreen
document.addEventListener('keydown', function(e) {
    if (e.code === 'KeyF') {
        if (document.fullscreenElement || document.webkitFullscreenElement ||
            document.mozFullScreenElement || document.msFullscreenElement) {
            e.preventDefault();
            exitBrowserFullscreen();
        }
    }
});
