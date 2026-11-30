let Callbacks = new function () {

    const PRIORITY_LEVELS = 5;

    let callbacks = Array();

    let player;

    this.setUp = function () {
        player = document.getElementById("audio");
    }

    let isExporting = false;
    this.setExporting = function (val) {
        isExporting = !!val;
    };
    this.isExporting = function () {
        return isExporting;
    };

    let smoothMultiplier = 0;
    let smoothFullMultiplier = 0;
    let zeroSpectrum = null;

    this.invokeCallbacks = function (spectrum, multiplier, fullMultiplier) {
        let isPaused = !isExporting && (!player || player.paused);
        let targetMultiplier = isPaused ? 0 : multiplier;
        let targetFullMultiplier = isPaused ? 0 : (fullMultiplier !== undefined ? fullMultiplier : multiplier);

        if (isPaused) {
            let keepBins = (typeof Config !== 'undefined' && Config.keepBins) ? Config.keepBins : 40;
            if (!zeroSpectrum || zeroSpectrum.length !== keepBins) {
                zeroSpectrum = new Array(keepBins).fill(0);
            }
            spectrum = zeroSpectrum;
        }

        // Suavizado suave hacia el objetivo para que al pausar vuelva fluidamente a su tamaño base
        smoothMultiplier += (targetMultiplier - smoothMultiplier) * 0.25;
        if (isPaused && Math.abs(smoothMultiplier) < 0.001) {
            smoothMultiplier = 0;
        }

        smoothFullMultiplier += (targetFullMultiplier - smoothFullMultiplier) * 0.25;
        if (isPaused && Math.abs(smoothFullMultiplier) < 0.001) {
            smoothFullMultiplier = 0;
        }

        let isFullFreq = (typeof VisualizerFrequencyManager !== "undefined" && VisualizerFrequencyManager.isFull());
        let activeMultiplier = isFullFreq ? smoothFullMultiplier : smoothMultiplier;

        for (let i = 0; i < PRIORITY_LEVELS; i++) {
            handleCallbackArray(callbacks[i], spectrum, activeMultiplier, smoothFullMultiplier);
        }
    }

    let handleCallbackArray = function (callbacks, spectrum, multiplier, fullMultiplier) {
        if (callbacks === undefined) {
            return;
        }

        let len = callbacks.length;
        for (let i = 0; i < len; i++) {
            callbacks[i](spectrum, multiplier, fullMultiplier);
        }
    }

    this.addCallback = function (callback, priority) {
        if (priority === undefined) {
            priority = 2;
        }
        if (priority < 0 || priority >= PRIORITY_LEVELS || !Number.isInteger(priority)) {
            throw "Invalid priority [0-" + (PRIORITY_LEVELS - 1) + "]";
        }
        if (callbacks[priority] === undefined) {
            callbacks[priority] = Array();
        }
        callbacks[priority].push(callback);
    }

}
