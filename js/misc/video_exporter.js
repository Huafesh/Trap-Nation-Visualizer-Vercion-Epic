// Trap Nation Video Exporter Studio (Master 4K 60FPS Offline Deterministic Engine)
// Generates buttery-smooth, 100% lag-free visualizer videos with full audio sync

(function (window) {
    'use strict';

    // =========================================================================
    // 1. High Performance Radix-2 Offline FFT Engine (Matching Web Audio Analyser)
    // =========================================================================
    class OfflineFFT {
        constructor(fftSize = 2048, sampleRate = 44100) {
            this.fftSize = fftSize;
            this.binCount = fftSize / 2; // 1024 bins
            this.sampleRate = sampleRate;
            this.real = new Float32Array(fftSize);
            this.imag = new Float32Array(fftSize);
            this.window = new Float32Array(fftSize);
            this.smoothedDB = new Float32Array(this.binCount);

            this.smoothing = (typeof Config !== 'undefined' && Config.temporalSmoothing !== undefined) ? Config.temporalSmoothing : 0.8;
            this.minDecibels = (typeof Config !== 'undefined' && Config.minDecibels !== undefined) ? Config.minDecibels : -100;
            this.maxDecibels = (typeof Config !== 'undefined' && Config.maxDecibels !== undefined) ? Config.maxDecibels : -30;

            // Precompute Blackman Window
            for (let i = 0; i < fftSize; i++) {
                this.window[i] = 0.42 - 0.5 * Math.cos((2 * Math.PI * i) / (fftSize - 1)) + 0.08 * Math.cos((4 * Math.PI * i) / (fftSize - 1));
            }

            // Bit reversal table
            this.bitRev = new Uint32Array(fftSize);
            let bits = Math.round(Math.log2(fftSize));
            for (let i = 0; i < fftSize; i++) {
                let rev = 0;
                for (let j = 0; j < bits; j++) {
                    if ((i & (1 << j))) rev |= (1 << (bits - 1 - j));
                }
                this.bitRev[i] = rev;
            }

            // Precompute Twiddle Factors
            this.cosTable = new Float32Array(fftSize / 2);
            this.sinTable = new Float32Array(fftSize / 2);
            for (let i = 0; i < fftSize / 2; i++) {
                this.cosTable[i] = Math.cos((-2 * Math.PI * i) / fftSize);
                this.sinTable[i] = Math.sin((-2 * Math.PI * i) / fftSize);
            }

            this.reset();
        }

        reset() {
            this.smoothedDB.fill(this.minDecibels);
        }

        compute(audioData, centerSample, outByteFreq) {
            const N = this.fftSize;
            const halfN = N / 2;
            const safeCenter = Math.max(0, Math.min(audioData.length - 1, centerSample));
            const start = safeCenter - halfN;

            // Apply window and bit reversal permutation
            for (let i = 0; i < N; i++) {
                let idx = start + i;
                let val = (idx >= 0 && idx < audioData.length) ? audioData[idx] : 0;
                let rev = this.bitRev[i];
                this.real[rev] = val * this.window[i];
                this.imag[rev] = 0;
            }

            // In-place Cooley-Tukey Butterflies
            for (let len = 2; len <= N; len <<= 1) {
                let halfLen = len >> 1;
                let step = N / len;
                for (let i = 0; i < N; i += len) {
                    for (let j = 0; j < halfLen; j++) {
                        let k = j * step;
                        let c = this.cosTable[k];
                        let s = this.sinTable[k];
                        let uR = this.real[i + j];
                        let uI = this.imag[i + j];
                        let vR = this.real[i + j + halfLen] * c - this.imag[i + j + halfLen] * s;
                        let vI = this.real[i + j + halfLen] * s + this.imag[i + j + halfLen] * c;
                        this.real[i + j] = uR + vR;
                        this.imag[i + j] = uI + vI;
                        this.real[i + j + halfLen] = uR - vR;
                        this.imag[i + j + halfLen] = uI - vI;
                    }
                }
            }

            // Magnitudes, Decibel scaling and temporal smoothing
            const range = this.maxDecibels - this.minDecibels;
            const invRange = range > 0 ? 255 / range : 0;
            const alpha = this.smoothing;
            const oneMinusAlpha = 1 - alpha;

            for (let k = 0; k < this.binCount; k++) {
                let r = this.real[k];
                let im = this.imag[k];
                let mag = Math.sqrt(r * r + im * im) / N;
                let dB = 20 * Math.log10(Math.max(mag, 1e-6));
                if (dB < this.minDecibels) dB = this.minDecibels;
                if (dB > this.maxDecibels) dB = this.maxDecibels;

                this.smoothedDB[k] = alpha * this.smoothedDB[k] + oneMinusAlpha * dB;

                let byteVal = Math.round((this.smoothedDB[k] - this.minDecibels) * invRange);
                outByteFreq[k] = (byteVal < 0) ? 0 : ((byteVal > 255) ? 255 : byteVal);
            }
        }
    }

    // =========================================================================
    // 2. VideoExporter Studio Manager
    // =========================================================================
    let VideoExporter = new function () {

        this.isExporting = false;
        let shouldCancel = false;
        let exportModalEl = null;
        let lastExportedBlob = null;
        let lastExportedFilePath = null;
        let lastExportedFileName = "";

        // Resoluciones disponibles
        const RESOLUTION_PRESETS = {
            '4k': { width: 3840, height: 2160, label: "4K Ultra HD (2160p)", defaultBitrate: 65_000_000 },
            '2k': { width: 2560, height: 1440, label: "2K Quad HD (1440p)", defaultBitrate: 32_000_000 },
            '1080p': { width: 1920, height: 1080, label: "1080p Full HD", defaultBitrate: 18_000_000 },
            '720p': { width: 1280, height: 720, label: "720p HD", defaultBitrate: 8_000_000 }
        };

        // Estado de configuración actual
        let currentConfig = {
            resKey: '4k',
            fps: 60,
            orientation: '16:9', // '16:9' o '9:16'
            format: 'mp4',       // 'mp4' o 'webm'
            bitrate: 65_000_000,
            timeRange: 'full',   // 'full' o 'custom'
            customStart: 0,
            customEnd: 0
        };

        this.setUp = function () {
            exportModalEl = document.getElementById("video-export-modal");
        };

        // =====================================================================
        // UI & Modal Controls
        // =====================================================================
        this.openExportStudio = function () {
            if (this.isExporting) return;
            if (!exportModalEl) {
                exportModalEl = document.getElementById("video-export-modal");
            }
            if (!exportModalEl) return;

            // Pausar música en vivo para preparar la exportación
            let audio = document.getElementById("audio");
            if (audio && !audio.paused) {
                audio.pause();
                if (typeof GuiWrapper !== 'undefined' && GuiWrapper.updatePlayBtn) {
                    GuiWrapper.updatePlayBtn();
                }
            }

            this.updateCurrentInfoUI();
            this.showStep('config');
            exportModalEl.classList.add("show");
        };

        this.closeExportStudio = function () {
            if (this.isExporting) {
                if (!confirm("Hay una exportación de video en curso. ¿Deseas cancelarla?")) {
                    return;
                }
                this.cancelExport();
            }
            if (exportModalEl) {
                exportModalEl.classList.remove("show");
            }
        };

        this.showStep = function (step) {
            let configStep = document.getElementById("export-step-config");
            let renderStep = document.getElementById("export-step-render");
            let successStep = document.getElementById("export-step-success");

            if (configStep) configStep.style.display = (step === 'config') ? 'block' : 'none';
            if (renderStep) renderStep.style.display = (step === 'render') ? 'block' : 'none';
            if (successStep) successStep.style.display = (step === 'success') ? 'block' : 'none';
        };

        this.updateCurrentInfoUI = function () {
            let audio = document.getElementById("audio");
            let duration = (audio && audio.duration && !isNaN(audio.duration)) ? audio.duration : 180;

            // Título y artista
            let artist = document.getElementById("gui-artist") ? document.getElementById("gui-artist").textContent : "Trap Nation";
            let title = document.getElementById("gui-title") ? document.getElementById("gui-title").textContent : "Sub Zero (Trap VIP)";

            let infoTitleEl = document.getElementById("export-song-title");
            if (infoTitleEl) infoTitleEl.textContent = `${artist} - ${title}`;

            // Modo visualizador
            let mode = (typeof VisualizerModeManager !== "undefined") ? VisualizerModeManager.getMode() : "flow";
            let modeNames = {
                'flow': 'Modo Flow 🔥 (Círculo Clásico)',
                'sad': 'Modo Sad 🌧️ (Círculo Melancólico)',
                'triangle': 'Modo Triangle 🔺 (Trap Nation Original)',
                'avee': 'Modo Avee Triangle 📐 (Espectro Geométrico)',
                'phonk': 'Modo Drift Phonk 🏎️ (Agresivo)',
                'fire': 'Modo Fire Dragon 🐉 (Fuego Vivo)',
                'aura': 'Modo Aura Neón ⚡ (Aura Mística)',
                'frost': 'Modo Frost Crystal ❄️ (Hielo Nórdico)'
            };
            let infoModeEl = document.getElementById("export-mode-tag");
            if (infoModeEl) infoModeEl.textContent = modeNames[mode] || mode.toUpperCase();

            // Tema de color
            let theme = (typeof ThemePresets !== "undefined" && ThemePresets.getCurrentTheme) ? ThemePresets.getCurrentTheme() : null;
            let infoThemeEl = document.getElementById("export-theme-tag");
            if (infoThemeEl) infoThemeEl.textContent = theme ? theme.name : "Trap Nation (Amarillo Neón)";

            // Duración de la canción
            let infoDurEl = document.getElementById("export-duration-tag");
            if (infoDurEl) {
                let m = Math.floor(duration / 60);
                let s = Math.floor(duration % 60);
                infoDurEl.textContent = `${m}:${s < 10 ? '0' + s : s}`;
            }

            // Inputs de rango personalizado amigables
            let defaultEnd = Math.min(30, Math.ceil(duration));
            this.setTimeValues(0, defaultEnd);

            this.updateBitrateLabel();
        };

        // =====================================================================
        // Control Amigable de Rango de Tiempo (MM:SS y Clips Rápidos)
        // =====================================================================
        function formatMMSS(sec) {
            sec = Math.max(0, Math.round(sec));
            let m = Math.floor(sec / 60);
            let s = sec % 60;
            return `${m < 10 ? '0' + m : m}:${s < 10 ? '0' + s : s}`;
        }

        function parseMMSS(val, fallback) {
            if (typeof val === 'number') return Math.max(0, val);
            if (!val || typeof val !== 'string') return fallback || 0;
            val = val.trim();
            if (val.includes(':')) {
                let parts = val.split(':');
                let m = parseInt(parts[0], 10) || 0;
                let s = parseInt(parts[1], 10) || 0;
                return Math.max(0, m * 60 + s);
            }
            let n = parseFloat(val);
            return isNaN(n) ? (fallback || 0) : Math.max(0, n);
        }

        this.applyQuickPreset = function (durationSec) {
            let audio = document.getElementById("audio");
            let totalDur = (audio && audio.duration && !isNaN(audio.duration)) ? audio.duration : 180;
            let startInp = document.getElementById("export-time-start");
            let currentStart = startInp ? parseFloat(startInp.value) || 0 : 0;

            let newStart = currentStart;
            let newEnd = newStart + durationSec;
            if (newEnd > totalDur) {
                newEnd = totalDur;
                newStart = Math.max(0, newEnd - durationSec);
            }

            this.setTimeValues(newStart, newEnd);
        };

        this.setStartFromCurrentPlayback = function () {
            let audio = document.getElementById("audio");
            let currentPlaySec = (audio && !isNaN(audio.currentTime)) ? Math.floor(audio.currentTime) : 0;
            let totalDur = (audio && audio.duration && !isNaN(audio.duration)) ? audio.duration : 180;

            let startInp = document.getElementById("export-time-start");
            let endInp = document.getElementById("export-time-end");
            let prevDur = 30;
            if (startInp && endInp) {
                let s = parseFloat(startInp.value) || 0;
                let e = parseFloat(endInp.value) || 30;
                if (e > s) prevDur = e - s;
            }

            let newStart = Math.min(currentPlaySec, Math.max(0, totalDur - 5));
            let newEnd = Math.min(totalDur, newStart + prevDur);
            this.setTimeValues(newStart, newEnd);
        };

        this.adjustTime = function (type, deltaSec) {
            let audio = document.getElementById("audio");
            let totalDur = (audio && audio.duration && !isNaN(audio.duration)) ? audio.duration : 180;
            let startInp = document.getElementById("export-time-start");
            let endInp = document.getElementById("export-time-end");

            let start = startInp ? parseFloat(startInp.value) || 0 : 0;
            let end = endInp ? parseFloat(endInp.value) || 30 : 30;

            if (type === 'start') {
                start = Math.max(0, Math.min(totalDur - 1, start + deltaSec));
                if (start >= end) end = Math.min(totalDur, start + 5);
            } else {
                end = Math.max(1, Math.min(totalDur, end + deltaSec));
                if (end <= start) start = Math.max(0, end - 5);
            }

            this.setTimeValues(start, end);
        };

        this.onTimeDisplayChange = function (type, strVal) {
            let audio = document.getElementById("audio");
            let totalDur = (audio && audio.duration && !isNaN(audio.duration)) ? audio.duration : 180;
            let startInp = document.getElementById("export-time-start");
            let endInp = document.getElementById("export-time-end");

            let start = startInp ? parseFloat(startInp.value) || 0 : 0;
            let end = endInp ? parseFloat(endInp.value) || 30 : 30;

            let parsed = parseMMSS(strVal, type === 'start' ? start : end);

            if (type === 'start') {
                start = Math.max(0, Math.min(totalDur - 1, parsed));
                if (start >= end) end = Math.min(totalDur, start + 5);
            } else {
                end = Math.max(1, Math.min(totalDur, parsed));
                if (end <= start) start = Math.max(0, end - 5);
            }

            this.setTimeValues(start, end);
        };

        this.setTimeValues = function (startSec, endSec) {
            let audio = document.getElementById("audio");
            let totalDur = (audio && audio.duration && !isNaN(audio.duration)) ? audio.duration : 180;

            startSec = Math.max(0, Math.min(startSec, totalDur - 1));
            endSec = Math.max(startSec + 1, Math.min(endSec, totalDur));

            let startInp = document.getElementById("export-time-start");
            let startDisp = document.getElementById("export-time-start-display");
            let endInp = document.getElementById("export-time-end");
            let endDisp = document.getElementById("export-time-end-display");

            if (startInp) startInp.value = Math.round(startSec);
            if (startDisp) startDisp.value = formatMMSS(startSec);
            if (endInp) endInp.value = Math.round(endSec);
            if (endDisp) endDisp.value = formatMMSS(endSec);

            this.updateRangeSummary();
        };

        this.updateRangeSummary = function () {
            let startInp = document.getElementById("export-time-start");
            let endInp = document.getElementById("export-time-end");
            let start = startInp ? parseFloat(startInp.value) || 0 : 0;
            let end = endInp ? parseFloat(endInp.value) || 30 : 30;
            let diff = Math.max(1, end - start);

            let durLabel = document.getElementById("export-range-duration-label");
            if (durLabel) {
                let m = Math.floor(diff / 60);
                let s = Math.round(diff % 60);
                durLabel.textContent = `${m > 0 ? m + 'm ' : ''}${s}s`;
            }

            let framesLabel = document.getElementById("export-range-frames-label");
            if (framesLabel) {
                let totalFrames = Math.ceil(diff * currentConfig.fps);
                framesLabel.textContent = `${totalFrames.toLocaleString()} fotogramas`;
            }
        };

        let previewAudioTimer = null;
        this.toggleAudioPreview = function () {
            let audio = document.getElementById("audio");
            let btn = document.getElementById("btn-export-preview-audio");
            if (!audio) return;

            if (previewAudioTimer) {
                clearTimeout(previewAudioTimer);
                previewAudioTimer = null;
                audio.pause();
                if (btn) {
                    btn.classList.remove("playing");
                    btn.innerHTML = '<i class="fa-solid fa-play"></i> Probar Audio';
                }
                return;
            }

            let startInp = document.getElementById("export-time-start");
            let endInp = document.getElementById("export-time-end");
            let start = startInp ? parseFloat(startInp.value) || 0 : 0;
            let end = endInp ? parseFloat(endInp.value) || 30 : 30;
            let playDurMs = Math.max(1000, (end - start) * 1000);

            audio.currentTime = start;
            audio.play();

            if (btn) {
                btn.classList.add("playing");
                btn.innerHTML = '<i class="fa-solid fa-pause"></i> Detener Audio';
            }

            previewAudioTimer = setTimeout(() => {
                audio.pause();
                previewAudioTimer = null;
                if (btn) {
                    btn.classList.remove("playing");
                    btn.innerHTML = '<i class="fa-solid fa-play"></i> Probar Audio';
                }
            }, playDurMs);
        };

        this.setResolution = function (resKey) {
            if (!RESOLUTION_PRESETS[resKey]) return;
            currentConfig.resKey = resKey;
            currentConfig.bitrate = RESOLUTION_PRESETS[resKey].defaultBitrate;

            document.querySelectorAll(".export-res-btn").forEach(btn => {
                btn.classList.toggle("active", btn.dataset.res === resKey);
            });

            let slider = document.getElementById("export-bitrate-slider");
            if (slider) {
                slider.value = Math.round(currentConfig.bitrate / 1_000_000);
            }
            this.updateBitrateLabel();
        };

        this.setFps = function (fps) {
            currentConfig.fps = parseInt(fps, 10) || 60;
            document.querySelectorAll(".export-fps-btn").forEach(btn => {
                btn.classList.toggle("active", parseInt(btn.dataset.fps, 10) === currentConfig.fps);
            });
            this.updateRangeSummary();
        };

        this.setOrientation = function (orientation) {
            currentConfig.orientation = orientation;
            document.querySelectorAll(".export-orientation-btn").forEach(btn => {
                btn.classList.toggle("active", btn.dataset.orientation === orientation);
            });
        };

        this.setFormat = function (format) {
            currentConfig.format = format;
            document.querySelectorAll(".export-format-btn").forEach(btn => {
                btn.classList.toggle("active", btn.dataset.format === format);
            });
        };

        this.setTimeRange = function (range) {
            currentConfig.timeRange = range;
            document.querySelectorAll(".export-range-btn").forEach(btn => {
                btn.classList.toggle("active", btn.dataset.range === range);
            });
            let customWrap = document.getElementById("export-custom-range-wrap");
            if (customWrap) {
                customWrap.style.display = (range === 'custom') ? 'flex' : 'none';
            }
            if (range === 'custom') {
                this.updateRangeSummary();
            }
        };

        this.onBitrateChange = function (valMb) {
            currentConfig.bitrate = parseInt(valMb, 10) * 1_000_000;
            this.updateBitrateLabel();
        };

        this.updateBitrateLabel = function () {
            let label = document.getElementById("export-bitrate-val");
            if (label) {
                label.textContent = `${Math.round(currentConfig.bitrate / 1_000_000)} Mbps`;
            }
        };

        // =====================================================================
        // Master Audio Processing (EQ & 808 Bass Boost Integration)
        // =====================================================================
        async function fetchAndDecodeAudio(audioUrl) {
            let arrayBuffer = null;

            // 1. En Electron Desktop, leer el archivo directamente de disco para evitar truncamiento por streaming HTTP
            if (window.electronAPI && window.electronAPI.readMusicFile) {
                let filePath = null;
                if (audioUrl.startsWith('local-audio:')) {
                    filePath = decodeURIComponent(audioUrl.replace(/^local-audio:\/\/local-file\/?/i, ''));
                } else if (audioUrl.startsWith('file:///')) {
                    filePath = decodeURIComponent(audioUrl.replace(/^file:\/\/\/?/i, ''));
                }
                if (filePath) {
                    if (window.electronAPI.platform === 'win32' || (typeof process !== 'undefined' && process?.platform === 'win32')) {
                        if (filePath.startsWith('/') && filePath[2] === ':') {
                            filePath = filePath.slice(1);
                        }
                    }
                    try {
                        let res = await window.electronAPI.readMusicFile(filePath);
                        if (res && res.success && res.buffer) {
                            let raw = res.buffer;
                            arrayBuffer = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength);
                            console.log(`[VideoExporter] Leído archivo nativo (${(arrayBuffer.byteLength / (1024 * 1024)).toFixed(2)} MB):`, filePath);
                        }
                    } catch (e) {
                        console.warn("[VideoExporter] Lectura IPC directa falló, recurriendo a fetch:", e);
                    }
                }
            }

            // 2. Fallback a fetch tradicional para Web / URLs remotas / Blobs
            if (!arrayBuffer) {
                const resp = await fetch(audioUrl);
                arrayBuffer = await resp.arrayBuffer();
            }

            const audioCtx = Nodes.getContext() || new (window.AudioContext || window.webkitAudioContext)();
            return await audioCtx.decodeAudioData(arrayBuffer.slice(0));
        }

        async function renderMasterAudioBuffer(sourceAudioBuffer, startSec, durationSec) {
            const sampleRate = sourceAudioBuffer.sampleRate;
            const startSample = Math.floor(startSec * sampleRate);
            const totalSamples = Math.min(Math.floor(durationSec * sampleRate), sourceAudioBuffer.length - startSample);

            if (totalSamples <= 0) {
                throw new Error("Duración de audio inválida para exportar.");
            }

            // Crear OfflineAudioContext para masterizar con los mismos efectos de Nodes.js
            const offlineCtx = new OfflineAudioContext(2, totalSamples, sampleRate);
            const sourceNode = offlineCtx.createBufferSource();

            // Copiar el fragmento requerido al buffer de entrada
            const slicedBuffer = offlineCtx.createBuffer(sourceAudioBuffer.numberOfChannels, totalSamples, sampleRate);
            for (let ch = 0; ch < sourceAudioBuffer.numberOfChannels; ch++) {
                const srcData = sourceAudioBuffer.getChannelData(ch);
                const destData = slicedBuffer.getChannelData(ch);
                destData.set(srcData.subarray(startSample, startSample + totalSamples));
            }
            sourceNode.buffer = slicedBuffer;

            // 1. Pre-Amp (si EQ 10-bandas está activo)
            let preampNode = offlineCtx.createGain();
            let eqMode = (typeof Nodes !== "undefined" && Nodes.getEQMode) ? Nodes.getEQMode() : '5band';
            let eqEnabled = (typeof Nodes !== "undefined" && Nodes.isEQEnabled) ? Nodes.isEQEnabled() : true;
            let preampDb = (eqMode === '10band' && eqEnabled && typeof Nodes !== "undefined" && Nodes.getPreamp) ? Nodes.getPreamp() : 0;
            preampNode.gain.value = Math.pow(10, preampDb / 20);

            // 2. Hardware Bass Booster 808
            let bassFilter = offlineCtx.createBiquadFilter();
            bassFilter.type = "lowshelf";
            bassFilter.frequency.value = 110;
            let bassLevel = (typeof Nodes !== "undefined" && Nodes.getBassBoostLevel) ? Nodes.getBassBoostLevel() : 0;
            let dBGain = bassLevel === 2 ? 12 : (bassLevel === 1 ? 6 : 0);
            bassFilter.gain.value = dBGain;

            // 3. Cadena de Filtros de Ecualizador de 10 o 5 Bandas
            let eqBands = (typeof Nodes !== "undefined" && Nodes.getEQ10Bands) ? Nodes.getEQ10Bands() : [];
            let eqBandDefs = [
                { freq: 31, type: "lowshelf" },
                { freq: 62, type: "peaking", q: 1.4 },
                { freq: 125, type: "peaking", q: 1.4 },
                { freq: 250, type: "peaking", q: 1.4 },
                { freq: 500, type: "peaking", q: 1.4 },
                { freq: 1000, type: "peaking", q: 1.4 },
                { freq: 2000, type: "peaking", q: 1.4 },
                { freq: 4000, type: "peaking", q: 1.4 },
                { freq: 8000, type: "peaking", q: 1.4 },
                { freq: 16000, type: "highshelf" }
            ];

            let lastNode = bassFilter;
            sourceNode.connect(preampNode);
            preampNode.connect(bassFilter);

            if (eqEnabled && Array.isArray(eqBands) && eqBands.length === 10) {
                for (let i = 0; i < 10; i++) {
                    let filter = offlineCtx.createBiquadFilter();
                    filter.type = eqBandDefs[i].type;
                    filter.frequency.value = eqBandDefs[i].freq;
                    if (eqBandDefs[i].q) filter.Q.value = eqBandDefs[i].q;
                    filter.gain.value = eqBands[i] || 0;
                    lastNode.connect(filter);
                    lastNode = filter;
                }
            }

            // 4. Master Limiter y Soft Clipper analógico
            let masterLimiter = offlineCtx.createDynamicsCompressor();
            masterLimiter.threshold.value = -0.5;
            masterLimiter.knee.value = 3.0;
            masterLimiter.ratio.value = 20.0;
            masterLimiter.attack.value = 0.001;
            masterLimiter.release.value = 0.050;

            let softClipper = offlineCtx.createWaveShaper();
            let curveSamples = 2048;
            let curve = new Float32Array(curveSamples);
            for (let i = 0; i < curveSamples; i++) {
                let x = (i * 2) / curveSamples - 1;
                curve[i] = Math.tanh(x);
            }
            softClipper.curve = curve;

            lastNode.connect(masterLimiter);
            masterLimiter.connect(softClipper);
            softClipper.connect(offlineCtx.destination);

            sourceNode.start(0);
            return await offlineCtx.startRendering();
        }

        // =====================================================================
        // 3. Multi-Layer Canvas Compositor (Frame by Frame)
        // =====================================================================
        function compositeFrame(exportCanvas, exportCtx, targetW, targetH, multiplier) {
            // Fondo oscuro base de seguridad
            exportCtx.fillStyle = "#080a10";
            exportCtx.fillRect(0, 0, targetW, targetH);

            // 1. CAPA: Fondo (Imagen / Video / Color Sólido)
            if (typeof Background !== "undefined") {
                let isSolid = (typeof Background.isSolidColor === "function") && Background.isSolidColor();
                if (isSolid) {
                    let color = (typeof Background.getSolidColorHex === "function") ? Background.getSolidColorHex() : "#000000";
                    exportCtx.fillStyle = color;
                    exportCtx.fillRect(0, 0, targetW, targetH);
                } else {
                    let bgImg1 = document.getElementById("bgimg1");
                    let bgVid1 = document.getElementById("bgvideo1");
                    let mediaSource = (bgVid1 && bgVid1.style.display !== "none" && bgVid1.readyState >= 2) ? bgVid1 : (bgImg1 && bgImg1.complete ? bgImg1 : null);

                    if (mediaSource) {
                        let isMirrored = (typeof Background.isMirrored === "function") ? Background.isMirrored() : true;
                        let isBlur = (typeof Background.isBlur === "function") ? Background.isBlur() : false;

                        exportCtx.save();
                        if (isBlur) {
                            exportCtx.filter = "blur(18px)";
                        }

                        // Cálculo de Bass Zoom y Shake reactivo
                        let zoomScale = 1.0 + Math.min(0.08, multiplier * 0.05);
                        let shakeX = (Math.random() - 0.5) * multiplier * 8;
                        let shakeY = (Math.random() - 0.5) * multiplier * 8;

                        exportCtx.translate(targetW / 2 + shakeX, targetH / 2 + shakeY);
                        exportCtx.scale(zoomScale, zoomScale);
                        exportCtx.translate(-targetW / 2, -targetH / 2);

                        let sW = mediaSource.videoWidth || mediaSource.naturalWidth || 1920;
                        let sH = mediaSource.videoHeight || mediaSource.naturalHeight || 1080;

                        if (isMirrored) {
                            // Mitad Izquierda (Espejada)
                            let halfW = targetW / 2;
                            exportCtx.save();
                            exportCtx.translate(halfW, 0);
                            exportCtx.scale(-1, 1);
                            exportCtx.drawImage(mediaSource, 0, 0, sW, sH, 0, 0, halfW, targetH);
                            exportCtx.restore();

                            // Mitad Derecha (Normal)
                            exportCtx.drawImage(mediaSource, 0, 0, sW, sH, halfW, 0, halfW, targetH);
                        } else {
                            // Pantalla completa cubierta
                            exportCtx.drawImage(mediaSource, 0, 0, sW, sH, 0, 0, targetW, targetH);
                        }
                        exportCtx.restore();
                    }
                }

                // Atmósfera Canvas (Lluvia de neón / Polvo cósmico)
                let atmoCanvas = document.getElementById("bg-atmosphere-canvas");
                if (atmoCanvas && atmoCanvas.width > 0 && atmoCanvas.height > 0) {
                    exportCtx.drawImage(atmoCanvas, 0, 0, targetW, targetH);
                }

                // Viñeta Cinematográfica (Vignette)
                let grad = exportCtx.createRadialGradient(
                    targetW / 2, targetH / 2, targetW * 0.25,
                    targetW / 2, targetH / 2, targetW * 0.72
                );
                grad.addColorStop(0, "rgba(0, 0, 0, 0)");
                grad.addColorStop(0.70, "rgba(0, 0, 0, 0.40)");
                grad.addColorStop(1, "rgba(0, 0, 0, 0.88)");
                exportCtx.fillStyle = grad;
                exportCtx.fillRect(0, 0, targetW, targetH);
            }

            // 2. CAPA: Partículas 3D WebGL (Three.js)
            if (typeof Renderer !== "undefined" && Renderer.domElement) {
                exportCtx.drawImage(Renderer.domElement, 0, 0, targetW, targetH);
            }

            // 3. CAPA: Humo de Escenario (Stage Smoke)
            let smokeCanvas = document.getElementById("stage-smoke-canvas");
            if (smokeCanvas && smokeCanvas.width > 0 && smokeCanvas.height > 0) {
                exportCtx.drawImage(smokeCanvas, 0, 0, targetW, targetH);
            }

            // 4. CAPA: Espectro Reactivo 2D & Emblema Central
            if (typeof Canvas !== "undefined" && Canvas.canvas) {
                exportCtx.drawImage(Canvas.canvas, 0, 0, targetW, targetH);
            }

            // 5. CAPA: Efecto Retro VHS Overlay (si está activo)
            if (typeof Background !== "undefined" && Background.isVhsMode && Background.isVhsMode()) {
                drawVhsOverlay(exportCtx, targetW, targetH);
            }
        }

        function drawVhsOverlay(ctx, w, h) {
            // Scanlines horizontales
            ctx.fillStyle = "rgba(0, 0, 0, 0.15)";
            for (let y = 0; y < h; y += 4) {
                ctx.fillRect(0, y, w, 2);
            }

            // OSD Timecode (esquina superior derecha)
            let timeEl = document.getElementById("vhs-osd-time");
            let timeText = timeEl ? timeEl.textContent : "00:00:00:00";

            ctx.save();
            ctx.font = `bold ${Math.round(w * 0.016)}px "Courier New", monospace`;
            ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
            ctx.shadowColor = "rgba(0, 242, 254, 0.8)";
            ctx.shadowBlur = 8;
            ctx.textAlign = "right";
            ctx.fillText("▶ PLAY  SP", w - 40, 50);
            ctx.fillText(timeText, w - 40, 85);
            ctx.restore();
        }

        // =====================================================================
        // 4. Main Export Loop (Deterministic Frame by Frame)
        // =====================================================================
        this.startExport = async function () {
            if (this.isExporting) return;
            this.isExporting = true;
            shouldCancel = false;

            if (previewAudioTimer) {
                clearTimeout(previewAudioTimer);
                previewAudioTimer = null;
                let audio = document.getElementById("audio");
                if (audio) audio.pause();
            }

            const startTimePerf = performance.now();
            this.showStep('render');

            let progressFill = document.getElementById("export-progress-fill");
            let progressText = document.getElementById("export-progress-text");
            let frameCounterEl = document.getElementById("export-frame-counter");
            let etaEl = document.getElementById("export-eta-text");
            let speedEl = document.getElementById("export-speed-text");
            let previewCanvas = document.getElementById("export-preview-canvas");
            let previewCtx = previewCanvas ? previewCanvas.getContext("2d") : null;

            // Determinar dimensiones según orientación
            const baseRes = RESOLUTION_PRESETS[currentConfig.resKey] || RESOLUTION_PRESETS['4k'];
            const targetW = (currentConfig.orientation === '9:16') ? baseRes.height : baseRes.width;
            const targetH = (currentConfig.orientation === '9:16') ? baseRes.width : baseRes.height;
            const fps = currentConfig.fps;
            const format = currentConfig.format;
            const bitrate = currentConfig.bitrate;

            // 1. Obtener audio actual
            const audioEl = document.getElementById("audio");
            const audioSrc = audioEl ? (audioEl.currentSrc || audioEl.src) : null;
            if (!audioSrc) {
                alert("Por favor carga o selecciona una canción antes de exportar.");
                this.cancelExport();
                return;
            }

            if (progressText) progressText.textContent = "Decodificando y masterizando audio 808...";

            let decodedAudioBuffer;
            let masteredAudioBuffer;
            try {
                decodedAudioBuffer = await fetchAndDecodeAudio(audioSrc);
            } catch (err) {
                console.error("Error decoding audio:", err);
                alert("No se pudo decodificar el archivo de audio. Verifica que el archivo no esté protegido.");
                this.cancelExport();
                return;
            }

            const totalAudioDuration = decodedAudioBuffer.duration;
            let startSec = 0;
            let endSec = totalAudioDuration;

            if (currentConfig.timeRange === 'custom') {
                let startInp = parseFloat(document.getElementById("export-time-start").value) || 0;
                let endInp = parseFloat(document.getElementById("export-time-end").value) || totalAudioDuration;
                startSec = Math.max(0, Math.min(startInp, totalAudioDuration - 0.5));
                endSec = Math.max(startSec + 0.5, Math.min(endInp, totalAudioDuration));
            } else {
                startSec = 0;
                endSec = totalAudioDuration;
            }

            const exportDuration = endSec - startSec;
            const totalFrames = Math.ceil(exportDuration * fps);

            try {
                masteredAudioBuffer = await renderMasterAudioBuffer(decodedAudioBuffer, startSec, exportDuration);
            } catch (err) {
                console.warn("Could not apply master filters, using clean audio:", err);
                masteredAudioBuffer = decodedAudioBuffer;
            }

            // Preparar audio mono para análisis FFT
            const sampleRate = decodedAudioBuffer.sampleRate;
            const monoChannel = new Float32Array(decodedAudioBuffer.length);
            const ch0 = decodedAudioBuffer.getChannelData(0);
            const ch1 = (decodedAudioBuffer.numberOfChannels > 1) ? decodedAudioBuffer.getChannelData(1) : ch0;
            for (let i = 0; i < monoChannel.length; i++) {
                monoChannel[i] = (ch0[i] + ch1[i]) * 0.5;
            }

            // Instanciar motor FFT offline
            const offlineFFT = new OfflineFFT(2048, sampleRate);
            const freqByteData = new Uint8Array(offlineFFT.binCount);

            // Preparar Canvas de Composición Maestro
            const exportCanvas = document.createElement("canvas");
            exportCanvas.width = targetW;
            exportCanvas.height = targetH;
            const exportCtx = exportCanvas.getContext("2d", { alpha: false, desynchronized: true });

            // Inicializar Muxer (MP4 o WebM)
            if (typeof Mp4Muxer === "undefined" && typeof WebMMuxer === "undefined") {
                alert("Las librerías de codificación de video no están disponibles.");
                this.cancelExport();
                return;
            }

            let muxerTarget = (format === 'mp4') ? new Mp4Muxer.ArrayBufferTarget() : new WebMMuxer.ArrayBufferTarget();
            let muxer;

            // Determinar configuración de audio compatible de forma preventiva
            let audioConfig = null;
            if (typeof AudioEncoder !== "undefined") {
                let candidateAudio = [];
                if (format === 'mp4') {
                    // Windows Media Foundation AAC admite hasta 192 kbps estéreo
                    candidateAudio = [
                        { codec: 'mp4a.40.2', muxerCodec: 'aac', bitrate: 192_000 },
                        { codec: 'mp4a.40.2', muxerCodec: 'aac', bitrate: 160_000 },
                        { codec: 'mp4a.40.2', muxerCodec: 'aac', bitrate: 128_000 },
                        { codec: 'opus', muxerCodec: 'opus', bitrate: 192_000 },
                        { codec: 'opus', muxerCodec: 'opus', bitrate: 128_000 }
                    ];
                } else {
                    candidateAudio = [
                        { codec: 'opus', muxerCodec: 'A_OPUS', bitrate: 192_000 },
                        { codec: 'opus', muxerCodec: 'A_OPUS', bitrate: 128_000 }
                    ];
                }

                for (let cand of candidateAudio) {
                    try {
                        let isSup = await AudioEncoder.isConfigSupported({
                            codec: cand.codec,
                            numberOfChannels: 2,
                            sampleRate: sampleRate,
                            bitrate: cand.bitrate
                        });
                        if (isSup && isSup.supported) {
                            audioConfig = cand;
                            break;
                        }
                    } catch (e) {}
                }

                if (!audioConfig) {
                    audioConfig = (format === 'mp4')
                        ? { codec: 'mp4a.40.2', muxerCodec: 'aac', bitrate: 192_000 }
                        : { codec: 'opus', muxerCodec: 'A_OPUS', bitrate: 192_000 };
                }
            }

            if (format === 'mp4') {
                let mp4Opts = {
                    target: muxerTarget,
                    video: {
                        codec: 'avc',
                        width: targetW,
                        height: targetH
                    },
                    fastStart: 'in-memory',
                    firstTimestampBehavior: 'offset'
                };
                if (audioConfig) {
                    mp4Opts.audio = {
                        codec: audioConfig.muxerCodec,
                        numberOfChannels: 2,
                        sampleRate: sampleRate
                    };
                }
                muxer = new Mp4Muxer.Muxer(mp4Opts);
            } else {
                let webmOpts = {
                    target: muxerTarget,
                    video: {
                        codec: 'V_VP9',
                        width: targetW,
                        height: targetH,
                        frameRate: fps
                    },
                    firstTimestampBehavior: 'offset'
                };
                if (audioConfig) {
                    webmOpts.audio = {
                        codec: audioConfig.muxerCodec,
                        numberOfChannels: 2,
                        sampleRate: sampleRate
                    };
                }
                muxer = new WebMMuxer.Muxer(webmOpts);
            }

            // Inicializar WebCodecs VideoEncoder
            if (typeof VideoEncoder === "undefined") {
                alert("Tu sistema o navegador no soporta WebCodecs VideoEncoder para renderizado offline 4K.");
                this.cancelExport();
                return;
            }

            const frameDurationUs = Math.round((1 / fps) * 1_000_000);

            let videoEncoder = new VideoEncoder({
                output: (chunk, meta) => {
                    try {
                        let dur = (chunk.duration !== null && chunk.duration !== undefined && Number.isFinite(chunk.duration) && chunk.duration > 0)
                            ? chunk.duration
                            : frameDurationUs;

                        if (format === 'mp4') {
                            let chunkData = new Uint8Array(chunk.byteLength);
                            chunk.copyTo(chunkData);
                            muxer.addVideoChunkRaw(chunkData, chunk.type, chunk.timestamp, dur, meta);
                        } else {
                            muxer.addVideoChunk(chunk, meta);
                        }
                    } catch (mErr) {
                        console.error("Muxer video chunk error:", mErr);
                    }
                },
                error: (e) => {
                    console.error("VideoEncoder error:", e);
                }
            });

            // Configurar códec de video con fallback inteligente
            let videoCodecString = (format === 'mp4') ? 'avc1.640033' : 'vp09.00.10.08';
            if (format === 'mp4') {
                // Verificar perfiles H.264 compatibles para la resolución seleccionada
                let candidateCodecs = ['avc1.640033', 'avc1.64002a', 'avc1.4d002a', 'avc1.42001f'];
                for (let c of candidateCodecs) {
                    try {
                        let isSupported = await VideoEncoder.isConfigSupported({
                            codec: c,
                            width: targetW,
                            height: targetH,
                            bitrate: bitrate,
                            framerate: fps
                        });
                        if (isSupported && isSupported.supported) {
                            videoCodecString = c;
                            break;
                        }
                    } catch (e) {}
                }
            }

            videoEncoder.configure({
                codec: videoCodecString,
                width: targetW,
                height: targetH,
                bitrate: bitrate,
                framerate: fps,
                avc: (format === 'mp4') ? { format: 'avc' } : undefined
            });

            // Guardar estado original del renderizador y Canvas
            const originalCanvasW = Canvas.canvas ? Canvas.canvas.width : window.innerWidth;
            const originalCanvasH = Canvas.canvas ? Canvas.canvas.height : window.innerHeight;
            const originalResMult = Util.getResolutionMultiplier();
            const originalPerformanceNow = performance.now;
            const originalDateNow = Date.now;

            // Pausar el loop visual en vivo y notificar a Callbacks
            if (typeof Nodes !== "undefined" && Nodes.pauseVisualLoop) {
                Nodes.pauseVisualLoop();
            }
            if (typeof Callbacks !== "undefined" && Callbacks.setExporting) {
                Callbacks.setExporting(true);
            }

            // Adaptar Canvases al tamaño exacto de exportación para máxima nitidez (4K / 2K)
            const dprX = targetW / window.innerWidth;
            const dprY = targetH / window.innerHeight;

            if (Canvas.canvas) {
                Canvas.canvas.width = targetW;
                Canvas.canvas.height = targetH;
                if (Canvas.context) {
                    Canvas.context.setTransform(dprX, 0, 0, dprY, 0, 0);
                }
            }

            if (typeof Renderer !== "undefined" && Renderer.domElement) {
                Renderer.domElement.width = targetW;
                Renderer.domElement.height = targetH;
                let threeRenderer = (typeof THREE !== "undefined" && Renderer.domElement._threeRenderer) || null;
                if (typeof Scene !== "undefined" && Scene.glCamera) {
                    Scene.glCamera.aspect = targetW / targetH;
                    Scene.glCamera.updateProjectionMatrix();
                }
            }

            let smokeCanvas = document.getElementById("stage-smoke-canvas");
            if (smokeCanvas) {
                smokeCanvas.width = targetW;
                smokeCanvas.height = targetH;
                let sCtx = smokeCanvas.getContext("2d");
                if (sCtx) sCtx.setTransform(dprX, 0, 0, dprY, 0, 0);
            }

            let atmoCanvas = document.getElementById("bg-atmosphere-canvas");
            if (atmoCanvas) {
                atmoCanvas.width = targetW;
                atmoCanvas.height = targetH;
            }

            // Multiplicador de resolución para espectros vectoriales y glow
            Util.getResolutionMultiplier = () => (targetW / 1920);

            // =================================================================
            // Bucle Fotograma a Fotograma Determinista
            // =================================================================
            let currentFullMultiplier = 1.0;
            let fullBaseline = 0.25;

            for (let fIndex = 0; fIndex < totalFrames; fIndex++) {
                if (shouldCancel) {
                    break;
                }

                let currentSec = startSec + (fIndex / fps);
                let currentTimestampMs = currentSec * 1000;

                // Emular reloj determinista exacto para todos los shaders y partículas
                performance.now = () => currentTimestampMs;
                Date.now = () => Math.round(currentTimestampMs);

                // 1. Extraer muestra central y calcular FFT offline
                let centerSample = Math.floor(currentSec * sampleRate);
                offlineFFT.compute(monoChannel, centerSample, freqByteData);

                let spectrum = Transform.transform(freqByteData);
                let multiplier = Math.pow(Transform.multiplier(spectrum), 0.8);

                // Cálculo dinámico de Full Spectrum Multiplier (mismo que Nodes.js)
                let binHz = (sampleRate / 2) / freqByteData.length;
                let bBassEnd = Math.min(freqByteData.length - 1, Math.floor(150 / binHz));
                let bMidEnd = Math.min(freqByteData.length - 1, Math.floor(3500 / binHz));
                let bTrebleEnd = Math.min(freqByteData.length - 1, Math.floor(16000 / binHz));

                let bassPeak = 0, bassSum = 0, bassCount = 0;
                let bStart = Math.max(1, Math.floor(20 / binHz));
                for (let i = bStart; i <= bBassEnd; i++) {
                    let v = freqByteData[i];
                    if (v > bassPeak) bassPeak = v;
                    bassSum += v;
                    bassCount++;
                }
                let bassEnergy = bassCount > 0 ? (bassPeak * 0.60 + (bassSum / bassCount) * 0.40) / 255 : 0;

                let midPeak = 0, midSum = 0, midCount = 0;
                for (let i = bBassEnd + 1; i <= bMidEnd; i++) {
                    let v = freqByteData[i];
                    if (v > midPeak) midPeak = v;
                    midSum += v;
                    midCount++;
                }
                let midEnergy = midCount > 0 ? (midPeak * 0.65 + (midSum / midCount) * 0.35) / 255 : 0;

                let treblePeak = 0, trebleSum = 0, trebleCount = 0;
                for (let i = bMidEnd + 1; i <= bTrebleEnd; i++) {
                    let v = freqByteData[i];
                    if (v > treblePeak) treblePeak = v;
                    trebleSum += v;
                    trebleCount++;
                }
                let trebleEnergy = trebleCount > 0 ? (treblePeak * 0.70 + (trebleSum / trebleCount) * 0.30) / 255 : 0;

                let instantEnergy = Math.max(bassEnergy * 0.85, midEnergy * 0.95, trebleEnergy * 0.75) * 0.60 
                                  + (bassEnergy * 0.35 + midEnergy * 0.40 + trebleEnergy * 0.25) * 0.40;

                fullBaseline += (instantEnergy - fullBaseline) * 0.05;
                let onset = Math.max(0, instantEnergy - fullBaseline * 0.70);
                currentFullMultiplier = Math.min(2.0, 0.20 + onset * 2.2 + instantEnergy * 0.45);

                // 2. Invocar todos los visualizadores registrados del proyecto
                Callbacks.invokeCallbacks(spectrum, multiplier, currentFullMultiplier);

                // 3. Renderizar Three.js WebGL particles
                if (typeof Renderer !== "undefined" && Renderer.renderManual) {
                    Renderer.renderManual();
                }

                // 4. Componer todas las capas en exportCanvas
                compositeFrame(exportCanvas, exportCtx, targetW, targetH, multiplier);

                // 5. Entregar fotograma al codificador por hardware (WebCodecs)
                let frameTimestampUs = Math.round((fIndex / fps) * 1_000_000);
                let videoFrame = new VideoFrame(exportCanvas, {
                    timestamp: frameTimestampUs,
                    duration: frameDurationUs
                });
                let isKeyFrame = (fIndex % (fps * 2) === 0);
                videoEncoder.encode(videoFrame, { keyFrame: isKeyFrame });
                videoFrame.close();

                // Control de contrapresión del encoder para evitar saturación de memoria
                if (videoEncoder.encodeQueueSize > 8) {
                    await new Promise(r => setTimeout(r, 0));
                }

                // 6. Actualizar métricas y preview de UI cada 4 fotogramas
                if (fIndex % 4 === 0 || fIndex === totalFrames - 1) {
                    let pct = ((fIndex + 1) / totalFrames) * 100;
                    if (progressFill) progressFill.style.width = `${pct.toFixed(1)}%`;
                    if (progressText) progressText.textContent = `Renderizando ${currentConfig.resKey.toUpperCase()} 60 FPS (${pct.toFixed(1)}%)`;
                    if (frameCounterEl) frameCounterEl.textContent = `Fotograma: ${fIndex + 1} / ${totalFrames}`;
                    let realNow = originalPerformanceNow.call(performance);
                    let elapsedSec = Math.max(0.001, (realNow - startTimePerf) / 1000);
                    let currentRenderFps = (fIndex + 1) / elapsedSec;
                    if (speedEl) speedEl.textContent = `Velocidad: ${currentRenderFps.toFixed(1)} FPS (${(currentRenderFps / fps).toFixed(2)}x)`;

                    let remFrames = totalFrames - (fIndex + 1);
                    let remSec = remFrames / Math.max(0.1, currentRenderFps);
                    let remM = Math.floor(remSec / 60);
                    let remS = Math.floor(remSec % 60);
                    if (etaEl) etaEl.textContent = `Tiempo restante: ${remM}m ${remS < 10 ? '0' + remS : remS}s`;

                    // Miniatura en vivo del fotograma
                    if (previewCtx && previewCanvas) {
                        previewCtx.drawImage(exportCanvas, 0, 0, previewCanvas.width, previewCanvas.height);
                    }

                    // Ceder brevemente al micro-task loop para mantener la interfaz receptiva
                    await new Promise(r => setTimeout(r, 0));
                }
            }

            if (shouldCancel) {
                cleanupAfterExport(originalCanvasW, originalCanvasH, originalResMult, originalPerformanceNow, originalDateNow);
                return;
            }

            // =================================================================
            // Codificación de Pista de Audio de Alta Calidad (AAC / Opus)
            // =================================================================
            if (progressText) progressText.textContent = "Finalizando pista de video...";

            try {
                await videoEncoder.flush();
                videoEncoder.close();
            } catch (vErr) {
                console.warn("VideoEncoder flush notice:", vErr);
            }

            if (!shouldCancel && audioConfig && masteredAudioBuffer) {
                let kbps = Math.round(audioConfig.bitrate / 1000);
                if (progressText) progressText.textContent = `Codificando audio Master (${kbps} kbps)...`;

                try {
                    const audioChunkSize = 2048;
                    const defaultAudioChunkDurUs = Math.round((audioChunkSize / sampleRate) * 1_000_000);
                    let audioEncoder = new AudioEncoder({
                        output: (chunk, meta) => {
                            try {
                                let dur = (chunk.duration !== null && chunk.duration !== undefined && Number.isFinite(chunk.duration) && chunk.duration > 0)
                                    ? chunk.duration
                                    : defaultAudioChunkDurUs;

                                if (format === 'mp4') {
                                    let chunkData = new Uint8Array(chunk.byteLength);
                                    chunk.copyTo(chunkData);
                                    let cleanMeta = meta;
                                    if (audioConfig.muxerCodec === 'aac' && cleanMeta && cleanMeta.decoderConfig && !cleanMeta.decoderConfig.description) {
                                        cleanMeta = { ...cleanMeta };
                                        delete cleanMeta.decoderConfig;
                                    }
                                    muxer.addAudioChunkRaw(chunkData, chunk.type, chunk.timestamp, dur, cleanMeta);
                                } else {
                                    muxer.addAudioChunk(chunk, meta);
                                }
                            } catch (mErr) {
                                console.warn("Muxer audio chunk error:", mErr);
                            }
                        },
                        error: (e) => console.error("AudioEncoder error:", e)
                    });

                    audioEncoder.configure({
                        codec: audioConfig.codec,
                        numberOfChannels: 2,
                        sampleRate: sampleRate,
                        bitrate: audioConfig.bitrate
                    });

                    // Enviar audio en bloques de 2048 muestras a AudioEncoder
                    const totalAudioFrames = masteredAudioBuffer.length;
                    const leftData = masteredAudioBuffer.getChannelData(0);
                    const rightData = masteredAudioBuffer.numberOfChannels > 1 ? masteredAudioBuffer.getChannelData(1) : leftData;

                    for (let offset = 0; offset < totalAudioFrames; offset += audioChunkSize) {
                        if (shouldCancel) break;

                        let currentChunkSize = Math.min(audioChunkSize, totalAudioFrames - offset);
                        let planarData = new Float32Array(currentChunkSize * 2);
                        planarData.set(leftData.subarray(offset, offset + currentChunkSize), 0);
                        planarData.set(rightData.subarray(offset, offset + currentChunkSize), currentChunkSize);

                        let audioTimestampUs = Math.round((offset / sampleRate) * 1_000_000);
                        let audioData = new AudioData({
                            format: 'f32-planar',
                            sampleRate: sampleRate,
                            numberOfChannels: 2,
                            numberOfFrames: currentChunkSize,
                            timestamp: audioTimestampUs,
                            data: planarData
                        });

                        audioEncoder.encode(audioData);
                        audioData.close();

                        // Control de contrapresión del encoder para no desbordar la memoria
                        if (audioEncoder.encodeQueueSize > 12) {
                            await new Promise(r => setTimeout(r, 0));
                        }

                        // Actualizar porcentaje de codificación de audio en tiempo real
                        if (offset % (audioChunkSize * 80) === 0) {
                            let audioPct = Math.round((offset / totalAudioFrames) * 100);
                            if (progressText) progressText.textContent = `Codificando audio Master (${audioPct}%)...`;
                        }
                    }

                    await audioEncoder.flush();
                    audioEncoder.close();
                } catch (audioErr) {
                    console.error("Audio encoding error; continuing to package video:", audioErr);
                }
            }

            if (shouldCancel) {
                cleanupAfterExport(originalCanvasW, originalCanvasH, originalResMult, originalPerformanceNow, originalDateNow);
                return;
            }

            if (progressText) progressText.textContent = "Empaquetando archivo final...";

            try {
                muxer.finalize();
            } catch (muxErr) {
                console.error("Muxer finalize error:", muxErr);
            }

            const finalBuffer = muxerTarget.buffer;

            // Restaurar estado global
            cleanupAfterExport(originalCanvasW, originalCanvasH, originalResMult, originalPerformanceNow, originalDateNow);

            // Generar Blob
            const mimeType = (format === 'mp4') ? 'video/mp4' : 'video/webm';
            lastExportedBlob = new Blob([finalBuffer], { type: mimeType });

            // Nombre de archivo descriptivo estilo Trap Nation
            let artist = document.getElementById("gui-artist") ? document.getElementById("gui-artist").textContent : "Trap Nation";
            let title = document.getElementById("gui-title") ? document.getElementById("gui-title").textContent : "Track";
            let safeName = `${artist} - ${title} [${currentConfig.resKey.toUpperCase()} 60FPS]`.replace(/[\\/:*?"<>|]/g, '');
            lastExportedFileName = `${safeName}.${format}`;

            // Auto-guardado en Electron si está disponible
            if (window.electronAPI && window.electronAPI.saveVideoFile) {
                try {
                    let res = await window.electronAPI.saveVideoFile(lastExportedFileName, new Uint8Array(finalBuffer));
                    if (res && res.success) {
                        lastExportedFilePath = res.filePath;
                    }
                } catch (e) {
                    console.warn("Electron auto-save error:", e);
                }
            }

            // Mostrar pantalla de éxito
            this.showStep('success');
            let successNameEl = document.getElementById("export-success-filename");
            if (successNameEl) successNameEl.textContent = lastExportedFileName;

            let successResEl = document.getElementById("export-success-details");
            if (successResEl) {
                let sizeMb = (lastExportedBlob.size / (1024 * 1024)).toFixed(1);
                successResEl.textContent = `${targetW}×${targetH} @ 60 FPS • ${sizeMb} MB • Formato ${format.toUpperCase()}`;
            }

            let btnOpenFolder = document.getElementById("btn-export-open-folder");
            if (btnOpenFolder) {
                btnOpenFolder.style.display = (window.electronAPI && lastExportedFilePath) ? "inline-flex" : "none";
            }
        };

        function cleanupAfterExport(origW, origH, origResMult, origPerfNow, origDateNow) {
            VideoExporter.isExporting = false;

            // Restaurar funciones de tiempo
            performance.now = origPerfNow;
            Date.now = origDateNow;

            // Restaurar multiplicador de resolución
            Util.getResolutionMultiplier = () => origResMult;

            // Notificar a Callbacks y Nodes
            if (typeof Callbacks !== "undefined" && Callbacks.setExporting) {
                Callbacks.setExporting(false);
            }
            if (typeof Nodes !== "undefined" && Nodes.resumeVisualLoop) {
                Nodes.resumeVisualLoop();
            }

            // Restaurar tamaño de todos los canvases
            if (typeof Main !== "undefined" && Main.resizeCallback) {
                Main.resizeCallback();
            } else {
                if (Canvas.canvas) {
                    Canvas.canvas.width = origW;
                    Canvas.canvas.height = origH;
                }
                if (typeof Canvas !== "undefined" && Canvas.setStyling) {
                    Canvas.setStyling();
                }
            }
        }

        this.cancelExport = function () {
            shouldCancel = true;
            this.isExporting = false;
            this.showStep('config');
            if (typeof GuiWrapper !== "undefined" && GuiWrapper.showToast) {
                GuiWrapper.showToast("Exportación de video cancelada", "fa-ban");
            }
        };

        this.downloadExportedVideo = function () {
            if (!lastExportedBlob) return;
            const url = URL.createObjectURL(lastExportedBlob);
            const a = document.createElement("a");
            a.href = url;
            a.download = lastExportedFileName || "Trap_Nation_Video_4K_60FPS.mp4";
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            setTimeout(() => URL.revokeObjectURL(url), 4000);
        };

        this.openExportFolder = function () {
            if (window.electronAPI && window.electronAPI.showItemInFolder && lastExportedFilePath) {
                window.electronAPI.showItemInFolder(lastExportedFilePath);
            }
        };

    };

    window.VideoExporter = VideoExporter;

})(window);
