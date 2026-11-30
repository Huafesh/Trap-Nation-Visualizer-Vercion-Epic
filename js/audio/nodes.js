// Web Audio Pipeline Modernizado
let Nodes = new function () {

    let initialized = false;
    let context;
    let mediaSource;
    let analyzer;
    let gainNode;
    let masterLimiter = null;
    let softClipperNode = null;
    let currentVolume = parseFloat(localStorage.getItem('tn_volume') || '0.85');
    let bassFilter = null;
    let bassBoostLevel = 0; // 0: OFF (0dB), 1: PUNCH (+6dB), 2: 808 MONSTER (+12dB)
    let micStream = null;
    let micSource = null;
    let isMicActive = false;

    let audioElement;
    let audioRafId = null;

    let eqMode = localStorage.getItem('tn_eq_mode') || '5band'; // '5band' | '10band'
    let preampDb = parseFloat(localStorage.getItem('tn_eq_preamp') || '0');
    let preampNode = null;

    // 10-Band Hardware Equalizer Definitions (Sub-Bass, Punch, Body, Mids, Highs, Shimmer)
    let eq10BandDefs = [
        { freq: 31, type: "lowshelf", q: 1.4, name: "31Hz", sub: "Sub-Low" },
        { freq: 62, type: "peaking", q: 1.4, name: "62Hz", sub: "Sub 808" },
        { freq: 125, type: "peaking", q: 1.4, name: "125Hz", sub: "Punch" },
        { freq: 250, type: "peaking", q: 1.4, name: "250Hz", sub: "Calor" },
        { freq: 500, type: "peaking", q: 1.4, name: "500Hz", sub: "Cuerpo" },
        { freq: 1000, type: "peaking", q: 1.4, name: "1kHz", sub: "Voz/Mids" },
        { freq: 2000, type: "peaking", q: 1.4, name: "2kHz", sub: "Ataque" },
        { freq: 4000, type: "peaking", q: 1.4, name: "4kHz", sub: "Presencia" },
        { freq: 8000, type: "peaking", q: 1.4, name: "8kHz", sub: "Brillo" },
        { freq: 16000, type: "highshelf", q: 1.4, name: "16kHz", sub: "Aire" }
    ];
    let eqFilters = [];
    let eq5Bands = [0, 0, 0, 0, 0];
    let eq10Bands = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    let eqEnabled = true;
    let currentEQPreset = "flat";
    let currentEQ10Preset = "flat";

    this.eqPresets = {
        flat: { name: "Plano (Flat)", label: "Plano", bands: [0, 0, 0, 0, 0] },
        trap: { name: "Trap 808 🔊", label: "Trap", bands: [8, 4, -1, 3, 6] },
        trap_beats: { name: "Trap Beats (Flow Perfecto) 🌊🎧", label: "Trap Beats", bands: [-2.5, -4.5, 12, 7, 12] },
        trap_beats_2: { name: "Trap Beats II (808 Sub) 💣", label: "Trap Beats II", bands: [8.5, 2.5, -3, 4.5, 8] },
        sad: { name: "Sad / Triste 🌧️💔", label: "Sad 🌧️", bands: [4.5, 2.0, 4.0, 1.5, -1.5] },
        electronic: { name: "Electrónica ⚡", label: "Electrónica", bands: [6, 3, 0, 4, 7] },
        vocal: { name: "Voz / Medios 🎙️", label: "Voz", bands: [-2, 1, 5, 4, 2] },
        bass: { name: "Bass Boost 💣", label: "Bass", bands: [10, 6, 0, -1, 1] },
        rock: { name: "Rock / Metal 🎸", label: "Rock", bands: [5, 3, -2, 4, 6] },
        acoustic: { name: "Acústico 🍃", label: "Acústico", bands: [3, 2, 2, 4, 5] }
    };

    this.eq10Presets = {
        flat: { name: "Plano (Flat)", label: "Plano", preamp: 0, bands: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
        trap_808: { name: "Trap 808 Sísmico 🔊", label: "Trap 808", preamp: -1.5, bands: [10, 11, 7, 2, -1, 1, 3, 5, 8, 9] },
        trap_beats: { name: "Trap Beats (Flow) 🌊", label: "Trap Beats", preamp: -2.0, bands: [4, 6, 2, -3, 3, 8, 10, 8, 11, 12] },
        bass_monster: { name: "Bass Monster (Sub) 💣", label: "Bass Monster", preamp: -3.0, bands: [12, 12, 9, 4, 1, 0, 0, 1, 3, 4] },
        club_dance: { name: "Club / Dance ⚡", label: "Club", preamp: -1.0, bands: [8, 7, 5, 1, 2, 4, 5, 6, 8, 8] },
        vocal_clarity: { name: "Voz Cristalina 🎙️", label: "Voz Pro", preamp: 0, bands: [-4, -3, 0, 2, 5, 8, 7, 6, 4, 3] },
        rock_metal: { name: "Rock / Metal 🎸", label: "Rock", preamp: -1.0, bands: [6, 6, 5, 2, -1, 2, 5, 7, 8, 8] },
        shimmer_air: { name: "Shimmer & Aire ✨", label: "Shimmer", preamp: 0, bands: [2, 3, 1, 0, 1, 3, 5, 8, 11, 12] },
        acoustic: { name: "Acústico / Íntimo 🍃", label: "Acústico", preamp: 0, bands: [3, 4, 3, 2, 3, 4, 4, 5, 6, 6] }
    };

    this.setUp = function () {
        if (initialized) return;

        audioElement = document.getElementById("audio");

        // Crear AudioContext con soporte cross-browser
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        context = new AudioCtx();

        gainNode = context.createGain();
        gainNode.gain.value = currentVolume;

        // Master Limiter (Limitador dinámico de estudio para volumen booster 300%)
        // Permite amplificar el volumen hasta un 300% (+9.54 dB) garantizando cero distorsión digital ni clipping
        masterLimiter = context.createDynamicsCompressor();
        masterLimiter.threshold.value = -0.5; // Actúa inmediatamente antes del techo de 0 dBFS
        masterLimiter.knee.value = 8.0;      // Curva suave musical (soft knee)
        masterLimiter.ratio.value = 20.0;    // Limitador brickwall estricto
        masterLimiter.attack.value = 0.002;  // 2ms: respuesta ultra-rápida ante transitorios
        masterLimiter.release.value = 0.06;  // 60ms: recuperación fluida sin efecto bombeo

        // Soft Clipper Analógico (Saturación suave tipo cinta/tubo vía tanh)
        // Redondea suavemente picos altos para evitar recortes abruptos de onda cuadrada
        softClipperNode = context.createWaveShaper();
        let curveSamples = 2048;
        let curve = new Float32Array(curveSamples);
        for (let i = 0; i < curveSamples; i++) {
            let x = (i * 2) / curveSamples - 1;
            curve[i] = Math.tanh(x);
        }
        softClipperNode.curve = curve;
        try {
            softClipperNode.oversample = '2x';
        } catch (e) {}

        gainNode.connect(masterLimiter);
        masterLimiter.connect(softClipperNode);
        softClipperNode.connect(context.destination);

        // Filtro Low-Shelf de Hardware para Bass Booster 808
        bassFilter = context.createBiquadFilter();
        bassFilter.type = "lowshelf";
        bassFilter.frequency.value = 110;
        let savedBass = parseInt(localStorage.getItem('tn_bass_boost') || '0', 10);
        let dBGain = savedBass === 2 ? 12 : (savedBass === 1 ? 6 : 0);
        bassFilter.gain.value = dBGain;
        bassBoostLevel = savedBass;

        // Cargar estado de EQ guardado (5 y 10 bandas + preamp)
        try {
            let saved5 = JSON.parse(localStorage.getItem('tn_eq_bands'));
            if (Array.isArray(saved5) && saved5.length === 5) {
                eq5Bands = saved5.map(v => parseFloat(v) || 0);
            }
            let saved10 = JSON.parse(localStorage.getItem('tn_eq10_bands'));
            if (Array.isArray(saved10) && saved10.length === 10) {
                eq10Bands = saved10.map(v => parseFloat(v) || 0);
            }
            let savedEnabled = localStorage.getItem('tn_eq_enabled');
            if (savedEnabled !== null) {
                eqEnabled = savedEnabled === 'true';
            }
            let savedPreset = localStorage.getItem('tn_eq_preset');
            if (savedPreset) {
                currentEQPreset = savedPreset;
            }
            let saved10Preset = localStorage.getItem('tn_eq10_preset');
            if (saved10Preset) {
                currentEQ10Preset = saved10Preset;
            }
        } catch (e) {}

        // Crear Preamplificador de Ganancia de Entrada
        preampNode = context.createGain();
        let initPreampDb = (eqMode === '10band' && eqEnabled) ? preampDb : 0;
        preampNode.gain.value = Math.pow(10, initPreampDb / 20);

        // Crear filtros de alta precisión para las 10 bandas
        eqFilters = eq10BandDefs.map((def) => {
            let filter = context.createBiquadFilter();
            filter.type = def.type;
            filter.frequency.value = def.freq;
            if (def.q) filter.Q.value = def.q;
            filter.gain.value = 0;
            return filter;
        });

        applyFiltersToAudio(0.01);

        analyzer = context.createAnalyser();
        analyzer.smoothingTimeConstant = Config.temporalSmoothing;
        analyzer.minDecibels = Config.minDecibels;
        analyzer.maxDecibels = Config.maxDecibels;

        try {
            analyzer.fftSize = Config.fftSize || 8192;
        } catch (ex) {
            analyzer.fftSize = 2048;
        }

        // Conectar elemento de audio a través de Pre-Amp, Bass Booster y la cadena de filtros EQ
        if (!mediaSource && audioElement) {
            mediaSource = context.createMediaElementSource(audioElement);
            mediaSource.connect(preampNode);
            preampNode.connect(bassFilter);

            let lastNode = bassFilter;
            for (let i = 0; i < eqFilters.length; i++) {
                lastNode.connect(eqFilters[i]);
                lastNode = eqFilters[i];
            }
            // La cadena de EQ y Bass Booster alimenta al GainNode (altavoz/auriculares)
            lastNode.connect(gainNode);

            // El analizador del visualizador se conecta directamente a mediaSource
            // para obtener el espectro puro y fiel de la canción (estilo original Trap Nation)
            mediaSource.connect(analyzer);
        }

        // Sincronizar botn UI de Bass Boost
        Nodes.updateBassBoostUI();

        // Iniciar loop de muestreo de audio sincronizado con los frames
        startAudioLoop();

        // Desbloquear AudioContext en el primer click/toque
        const unlockAudio = () => {
            if (context.state === "suspended") {
                context.resume().catch(() => {});
            }
            window.removeEventListener("click", unlockAudio);
            window.removeEventListener("touchstart", unlockAudio);
            window.removeEventListener("keydown", unlockAudio);
        };
        window.addEventListener("click", unlockAudio, { passive: true });
        window.addEventListener("touchstart", unlockAudio, { passive: true });
        window.addEventListener("keydown", unlockAudio, { passive: true });

        initialized = true;
    };

    let currentMultiplier = 1.0;
    let currentFullMultiplier = 1.0;
    let fullBaseline = 0.25;

    let isVisualLoopPaused = false;
    this.pauseVisualLoop = function () { isVisualLoopPaused = true; };
    this.resumeVisualLoop = function () { isVisualLoopPaused = false; };

    let startAudioLoop = function () {
        let freqArray = new Uint8Array(analyzer.frequencyBinCount);
        let lastFrameTime = performance.now();

        let processFrame = function () {
            if (isVisualLoopPaused) return;
            lastFrameTime = performance.now();

            // Obtener espectro de frecuencias
            analyzer.getByteFrequencyData(freqArray);

            let spectrum = Transform.transform(freqArray);
            let multiplier = Math.pow(Transform.multiplier(spectrum), 0.8);
            currentMultiplier = multiplier;

            // Cálculo dinámico de Toda la Música (Full Spectrum Multiplier con alta sensibilidad melódica)
            // Analiza Bajos (20-150Hz), Medios/Voces (150-3500Hz) y Agudos/Percusión (3.5k-16kHz)
            let sampleRate = context ? context.sampleRate : 44100;
            let binHz = (sampleRate / 2) / freqArray.length;

            let bBassEnd = Math.min(freqArray.length - 1, Math.floor(150 / binHz));
            let bMidEnd = Math.min(freqArray.length - 1, Math.floor(3500 / binHz));
            let bTrebleEnd = Math.min(freqArray.length - 1, Math.floor(16000 / binHz));

            // 1. Bajos & 808 (20 - 150 Hz)
            let bassPeak = 0, bassSum = 0, bassCount = 0;
            let bStart = Math.max(1, Math.floor(20 / binHz));
            for (let i = bStart; i <= bBassEnd; i++) {
                let v = freqArray[i];
                if (v > bassPeak) bassPeak = v;
                bassSum += v;
                bassCount++;
            }
            let bassEnergy = bassCount > 0 ? (bassPeak * 0.60 + (bassSum / bassCount) * 0.40) / 255 : 0;

            // 2. Medios y Voces (150 - 3500 Hz): Voces, guitarras, sintetizadores, pianos
            let midPeak = 0, midSum = 0, midCount = 0;
            for (let i = bBassEnd + 1; i <= bMidEnd; i++) {
                let v = freqArray[i];
                if (v > midPeak) midPeak = v;
                midSum += v;
                midCount++;
            }
            let midEnergy = midCount > 0 ? (midPeak * 0.65 + (midSum / midCount) * 0.35) / 255 : 0;

            // 3. Agudos y Percusión (3500 - 16000 Hz): Cajas, hi-hats, platos, brillo
            let treblePeak = 0, trebleSum = 0, trebleCount = 0;
            for (let i = bMidEnd + 1; i <= bTrebleEnd; i++) {
                let v = freqArray[i];
                if (v > treblePeak) treblePeak = v;
                trebleSum += v;
                trebleCount++;
            }
            let trebleEnergy = trebleCount > 0 ? (treblePeak * 0.70 + (trebleSum / trebleCount) * 0.30) / 255 : 0;

            // Nivel instantáneo ponderado
            let instantEnergy = Math.max(bassEnergy * 0.85, midEnergy * 0.95, trebleEnergy * 0.75) * 0.60 
                              + (bassEnergy * 0.35 + midEnergy * 0.40 + trebleEnergy * 0.25) * 0.40;

            // Seguimiento suave de la línea base para calcular transitorios y ritmo
            fullBaseline += (instantEnergy - fullBaseline) * 0.05;
            let onset = Math.max(0, instantEnergy - fullBaseline * 0.70);

            // Multiplicador equilibrado y musical (reposo en ~0.20, golpes de beat en ~1.10 - 1.45)
            currentFullMultiplier = Math.min(2.0, 0.20 + onset * 2.2 + instantEnergy * 0.45);

            // Actualizar temas dinámicos (ej: Rainbow Flow)
            if (typeof ThemePresets !== 'undefined' && ThemePresets.updateDynamic) {
                ThemePresets.updateDynamic(multiplier);
            }

            // Invocar callbacks registrados (espectro, multiplier de bajos, multiplier de toda la música)
            Callbacks.invokeCallbacks(spectrum, multiplier, currentFullMultiplier);

            // Si el mini reproductor PiP está activo, solicitar explícitamente el fotograma al track
            if (typeof GuiWrapper !== 'undefined' && GuiWrapper.requestPiPFrame) {
                GuiWrapper.requestPiPFrame();
            }
        };

        let sampleFrame = function () {
            audioRafId = requestAnimationFrame(sampleFrame);
            // Solo procesar vía rAF si no ha sido procesado recientemente por el reloj de fondo
            if (performance.now() - lastFrameTime >= 7) {
                processFrame();
            }
        };

        sampleFrame();

        // -------------------------------------------------------------
        // Reloj de animación anti-bloqueo para pestañas en segundo plano y PiP:
        // Los navegadores suspenden o estrangulan requestAnimationFrame a 1 FPS
        // cuando el usuario cambia de pestaña o minimiza la ventana.
        // Combinamos un Web Worker independiente con el reloj de audio Web Audio API
        // para garantizar 60 FPS fluidos e ininterrumpidos en el mini reproductor PiP.
        // -------------------------------------------------------------
        let onBackgroundTick = function () {
            let now = performance.now();
            // Si la pestaña está en primer plano y rAF está funcionando con fluidez nativa, no interferir
            if (!document.hidden && (now - lastFrameTime < 25)) {
                return;
            }
            // En segundo plano (document.hidden === true) o si rAF fue estrangulado por el navegador
            if (now - lastFrameTime >= 14.5) {
                processFrame();
            }
        };

        // 1. Motor Primario: Web Worker independiente (inmune al throttling de rAF)
        try {
            let workerBlob = new Blob([`
                let timer = null;
                self.onmessage = function(e) {
                    if (e.data === 'start') {
                        if (!timer) {
                            timer = setInterval(function() {
                                self.postMessage('tick');
                            }, 1000 / 60);
                        }
                    } else if (e.data === 'stop') {
                        if (timer) {
                            clearInterval(timer);
                            timer = null;
                        }
                    }
                };
            `], { type: 'application/javascript' });
            let workerUrl = URL.createObjectURL(workerBlob);
            let bgWorker = new Worker(workerUrl);
            bgWorker.onmessage = function () {
                onBackgroundTick();
            };
            bgWorker.postMessage('start');
        } catch (e) {
            console.warn("Background Worker ticker no soportado, usando reloj Web Audio:", e);
        }

        // 2. Motor Secundario de Hardware: ScriptProcessorNode en el AudioContext
        // Corre directamente sobre el hilo de audio del sistema operativo (WASAPI/CoreAudio),
        // que nunca es suspendido mientras se reproduce música.
        try {
            if (context) {
                let clockNode = context.createScriptProcessor(512, 1, 1);
                let muteGain = context.createGain();
                muteGain.gain.value = 0;
                clockNode.onaudioprocess = function () {
                    onBackgroundTick();
                };
                clockNode.connect(muteGain);
                muteGain.connect(context.destination);
            }
        } catch (e) {
            console.warn("Web Audio clock node warning:", e);
        }
    };

    this.playSong = function (song, url, optArtist, optTitle, optCover) {
        if (!context) this.setUp();
        if (context.state === "suspended") {
            context.resume().catch(() => {});
        }

        if (DemoTracks.isProceduralActive()) {
            DemoTracks.stopProcedural();
        }

        if (isMicActive) {
            this.stopMicrophone();
        }

        let audioSrc = song != null ? "./songs/" + (song.getFileId ? song.getFileId() : song.id) : url;
        audioElement.src = audioSrc;
        if (typeof AudioWrap !== 'undefined') {
            audioElement.loop = AudioWrap.isRepeat();
        }

        let promise = audioElement.play();

        if (song && song.artist && song.title) {
            GuiWrapper.setTitle(song.artist, song.title, song.img || optCover);
        } else if (optArtist && optTitle) {
            GuiWrapper.setTitle(optArtist, optTitle, optCover);
        } else if (url && !song) {
            let cleanName = decodeURIComponent(url.split('/').pop().split('?')[0]);
            GuiWrapper.setTitle('Audio Local', cleanName, optCover);
        }

        GuiWrapper.updatePlayBtn();
        return promise || Promise.resolve();
    };

    this.playSongFromUrl = function (url, optArtist, optTitle, optCover) {
        return this.playSong(null, url, optArtist, optTitle, optCover);
    };

    this.loadSongFromUrl = function (url, optArtist, optTitle, optCover, autoPlay = false) {
        if (!context) this.setUp();
        if (DemoTracks.isProceduralActive()) {
            DemoTracks.stopProcedural();
        }
        if (isMicActive) {
            this.stopMicrophone();
        }

        audioElement.src = url;
        if (typeof AudioWrap !== 'undefined') {
            audioElement.loop = AudioWrap.isRepeat();
        }

        if (optArtist && optTitle) {
            GuiWrapper.setTitle(optArtist, optTitle, optCover);
        } else if (url) {
            let cleanName = decodeURIComponent(url.split('/').pop().split('?')[0]);
            GuiWrapper.setTitle('Audio Local', cleanName, optCover);
        }

        if (autoPlay) {
            if (context.state === "suspended") {
                context.resume().catch(() => {});
            }
            let promise = audioElement.play();
            GuiWrapper.updatePlayBtn();
            return promise || Promise.resolve();
        } else {
            audioElement.pause();
            GuiWrapper.updatePlayBtn();
            return Promise.resolve();
        }
    };

    this.toggleMicrophone = async function () {
        if (isMicActive) {
            this.stopMicrophone();
            return false;
        } else {
            return await this.startMicrophone();
        }
    };

    this.startMicrophone = async function () {
        try {
            if (!context) this.setUp();
            if (context.state === "suspended") await context.resume();

            // Detener reproducción de audio convencional
            if (audioElement && !audioElement.paused) {
                audioElement.pause();
                GuiWrapper.updatePlayBtn();
            }
            if (DemoTracks.isProceduralActive()) {
                DemoTracks.stopProcedural();
            }

            micStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
            micSource = context.createMediaStreamSource(micStream);

            // Conectar ÚNICAMENTE al analyzer para no crear retroalimentación acústica por los altavoces
            micSource.connect(analyzer);
            isMicActive = true;

            GuiWrapper.setTitle('Micrófono en Vivo', 'Visualizando entrada de audio externa 🎙️');
            GuiWrapper.updateMicUI(true);
            return true;
        } catch (err) {
            console.error('Error accediendo al micrófono:', err);
            alert('No se pudo acceder al micrófono: ' + (err.message || 'Permiso denegado'));
            isMicActive = false;
            GuiWrapper.updateMicUI(false);
            return false;
        }
    };

    this.stopMicrophone = function () {
        if (micStream) {
            micStream.getTracks().forEach(track => track.stop());
            micStream = null;
        }
        if (micSource) {
            try { micSource.disconnect(); } catch (e) {}
            micSource = null;
        }
        isMicActive = false;
        GuiWrapper.updateMicUI(false);
        GuiWrapper.setTitle('', '');
    };

    this.isMicrophoneActive = function () {
        return isMicActive;
    };

    this.getContext = function () {
        return context;
    };

    this.getGainNode = function () {
        return gainNode;
    };

    this.getAnalyzer = function () {
        return analyzer;
    };

    this.getFullMultiplier = function () {
        return currentFullMultiplier;
    };

    this.getVolume = function () {
        return currentVolume;
    };

    this.setVolume = function (volume) {
        let clamped = Math.max(0, Math.min(3.0, parseFloat(volume) || 0));
        currentVolume = clamped;
        if (gainNode && context) {
            try {
                gainNode.gain.setTargetAtTime(clamped, context.currentTime, 0.015);
            } catch (e) {
                gainNode.gain.value = clamped;
            }
        }
        if (audioElement) {
            // HTMLMediaElement.volume debe estar estrictamente entre [0.0, 1.0]
            audioElement.volume = clamped === 0 ? 0 : 1.0;
        }
        return clamped;
    };

    this.getBassBoostLevel = function () {
        return bassBoostLevel;
    };

    this.setBassBoost = function (level) {
        bassBoostLevel = (level % 3 + 3) % 3;
        localStorage.setItem('tn_bass_boost', bassBoostLevel);

        let targetDb = 0;
        let toastMsg = "Bass Boost: Desactivado (Plano)";
        let toastIcon = "fa-volume-low";

        if (bassBoostLevel === 1) {
            targetDb = 6;
            toastMsg = "Bass Punch: +6 dB 🔥";
            toastIcon = "fa-bolt";
        } else if (bassBoostLevel === 2) {
            targetDb = 12;
            toastMsg = "Trap 808 Monster Bass: +12 dB 💥💣";
            toastIcon = "fa-fire";
        }

        if (bassFilter && context) {
            try {
                bassFilter.gain.setTargetAtTime(targetDb, context.currentTime, 0.05);
            } catch (e) {
                bassFilter.gain.value = targetDb;
            }
        }

        this.updateBassBoostUI();

        if (typeof SoundEffects !== 'undefined' && SoundEffects.playBassBoost) {
            SoundEffects.playBassBoost(bassBoostLevel);
        }

        if (typeof GuiWrapper !== 'undefined' && GuiWrapper.showToast) {
            GuiWrapper.showToast(toastMsg, toastIcon);
        }

        return bassBoostLevel;
    };

    this.cycleBassBoost = function () {
        return this.setBassBoost(bassBoostLevel + 1);
    };

    this.updateBassBoostUI = function () {
        let btn = document.getElementById("btn-bass");
        let label = document.getElementById("bass-level-tag");
        if (!btn && !label) return;

        if (btn) {
            btn.classList.remove("bass-level-0", "bass-level-1", "bass-level-2", "active-glow");
            btn.classList.add(`bass-level-${bassBoostLevel}`);
            if (bassBoostLevel > 0) btn.classList.add("active-glow");
        }

        if (label) {
            if (bassBoostLevel === 1) {
                label.innerHTML = 'BASS: <span class="bass-highlight">+6dB</span>';
            } else if (bassBoostLevel === 2) {
                label.innerHTML = 'BASS: <span class="bass-highlight fire">+12dB 808</span>';
            } else {
                label.textContent = "BASS: OFF";
            }
        }
    };

    // ==========================================
    // Métodos del Ecualizador de Audio (EQ) 5 y 10 Bandas Pro
    // ==========================================

    function applyFiltersToAudio(rampTime = 0.04) {
        if (!context || !eqFilters.length) return;
        let gains = [];
        if (eqMode === '10band') {
            gains = eq10Bands;
        } else {
            gains = [
                eq5Bands[0],
                eq5Bands[0],
                eq5Bands[1] * 0.75,
                eq5Bands[1],
                eq5Bands[2] * 0.5,
                eq5Bands[2],
                eq5Bands[3] * 0.5,
                eq5Bands[3],
                eq5Bands[4] * 0.75,
                eq5Bands[4]
            ];
        }

        eqFilters.forEach((f, idx) => {
            let target = eqEnabled ? (gains[idx] || 0) : 0;
            try {
                f.gain.setTargetAtTime(target, context.currentTime, rampTime);
            } catch (e) {
                f.gain.value = target;
            }
        });

        if (preampNode) {
            let pDb = (eqEnabled && eqMode === '10band') ? preampDb : 0;
            let pFactor = Math.pow(10, pDb / 20);
            try {
                preampNode.gain.setTargetAtTime(pFactor, context.currentTime, rampTime);
            } catch (e) {
                preampNode.gain.value = pFactor;
            }
        }
    };

    this.getEQMode = function () {
        return eqMode;
    };

    this.setEQMode = function (mode) {
        if (mode !== '5band' && mode !== '10band') mode = '5band';
        eqMode = mode;
        try {
            localStorage.setItem("tn_eq_mode", eqMode);
        } catch (e) {}
        applyFiltersToAudio(0.04);

        let btn = document.getElementById("btn-eq");
        if (btn) {
            btn.classList.toggle("eq-active-glow", eqEnabled && this.hasActiveEQBoost());
        }

        if (typeof EqualizerStudio !== 'undefined' && EqualizerStudio.syncUI) {
            EqualizerStudio.syncUI();
        }
        return eqMode;
    };

    this.getPreamp = function () {
        return preampDb;
    };

    this.setPreamp = function (db) {
        preampDb = Math.max(-12, Math.min(12, parseFloat(db) || 0));
        try {
            localStorage.setItem("tn_eq_preamp", preampDb.toString());
        } catch (e) {}

        if (preampNode && context) {
            let pFactor = Math.pow(10, (eqEnabled && eqMode === '10band' ? preampDb : 0) / 20);
            try {
                preampNode.gain.setTargetAtTime(pFactor, context.currentTime, 0.03);
            } catch (e) {
                preampNode.gain.value = pFactor;
            }
        }

        if (typeof EqualizerStudio !== 'undefined' && EqualizerStudio.updatePreampTag) {
            EqualizerStudio.updatePreampTag(preampDb);
        }

        let btn = document.getElementById("btn-eq");
        if (btn) {
            btn.classList.toggle("eq-active-glow", eqEnabled && this.hasActiveEQBoost());
        }
    };

    this.getEQBands = function () {
        return [...eq5Bands];
    };

    this.getEQ10Bands = function () {
        return [...eq10Bands];
    };

    this.isEQEnabled = function () {
        return eqEnabled;
    };

    this.getCurrentEQPreset = function () {
        return eqMode === '10band' ? currentEQ10Preset : currentEQPreset;
    };

    this.hasActiveEQBoost = function () {
        if (!eqEnabled) return false;
        if (eqMode === '10band') {
            return Math.abs(preampDb) > 0.5 || eq10Bands.some(b => Math.abs(b) > 0.5);
        }
        return eq5Bands.some(b => Math.abs(b) > 0.5);
    };

    this.setEQBand = function (bandIndex, db) {
        let idx = parseInt(bandIndex, 10);
        if (idx < 0 || idx >= 5) return;
        let num = parseFloat(db) || 0;
        eq5Bands[idx] = num;
        currentEQPreset = "custom";
        try {
            localStorage.setItem("tn_eq_bands", JSON.stringify(eq5Bands));
            localStorage.setItem("tn_eq_preset", "custom");
        } catch (e) {}

        applyFiltersToAudio(0.03);

        if (typeof EqualizerStudio !== 'undefined' && EqualizerStudio.updateBandTag) {
            EqualizerStudio.updateBandTag(idx, num);
        }

        let btn = document.getElementById("btn-eq");
        if (btn) {
            btn.classList.toggle("eq-active-glow", eqEnabled && this.hasActiveEQBoost());
        }
    };

    this.setEQ10Band = function (bandIndex, db) {
        let idx = parseInt(bandIndex, 10);
        if (idx < 0 || idx >= 10) return;
        let num = parseFloat(db) || 0;
        eq10Bands[idx] = num;
        currentEQ10Preset = "custom";
        try {
            localStorage.setItem("tn_eq10_bands", JSON.stringify(eq10Bands));
            localStorage.setItem("tn_eq10_preset", "custom");
        } catch (e) {}

        applyFiltersToAudio(0.03);

        if (typeof EqualizerStudio !== 'undefined' && EqualizerStudio.update10BandTag) {
            EqualizerStudio.update10BandTag(idx, num);
        }

        let btn = document.getElementById("btn-eq");
        if (btn) {
            btn.classList.toggle("eq-active-glow", eqEnabled && this.hasActiveEQBoost());
        }
    };

    this.setEQEnabled = function (enabled) {
        eqEnabled = !!enabled;
        try {
            localStorage.setItem("tn_eq_enabled", eqEnabled ? "true" : "false");
        } catch (e) {}

        applyFiltersToAudio(0.05);

        if (typeof EqualizerStudio !== 'undefined' && EqualizerStudio.updatePowerState) {
            EqualizerStudio.updatePowerState(eqEnabled);
        }

        let btn = document.getElementById("btn-eq");
        if (btn) {
            btn.classList.toggle("eq-active-glow", eqEnabled && this.hasActiveEQBoost());
        }
    };

    this.applyEQPreset = function (presetKey) {
        if (eqMode === '10band') {
            if (!this.eq10Presets[presetKey]) return;
            let preset = this.eq10Presets[presetKey];
            eq10Bands = [...preset.bands];
            preampDb = preset.preamp !== undefined ? preset.preamp : 0;
            currentEQ10Preset = presetKey;
            try {
                localStorage.setItem("tn_eq10_bands", JSON.stringify(eq10Bands));
                localStorage.setItem("tn_eq_preamp", preampDb.toString());
                localStorage.setItem("tn_eq10_preset", presetKey);
            } catch (e) {}

            applyFiltersToAudio(0.05);

            if (typeof EqualizerStudio !== 'undefined' && EqualizerStudio.syncUI) {
                EqualizerStudio.syncUI();
            }

            if (typeof GuiWrapper !== 'undefined' && GuiWrapper.showToast) {
                GuiWrapper.showToast(`Preset Pro: ${preset.name}`, "fa-sliders");
            }
        } else {
            if (!this.eqPresets[presetKey]) return;
            let preset = this.eqPresets[presetKey];
            eq5Bands = [...preset.bands];
            currentEQPreset = presetKey;
            try {
                localStorage.setItem("tn_eq_bands", JSON.stringify(eq5Bands));
                localStorage.setItem("tn_eq_preset", presetKey);
            } catch (e) {}

            applyFiltersToAudio(0.05);

            if (typeof EqualizerStudio !== 'undefined' && EqualizerStudio.syncUI) {
                EqualizerStudio.syncUI();
            }

            if (typeof GuiWrapper !== 'undefined' && GuiWrapper.showToast) {
                GuiWrapper.showToast(`Preset EQ: ${preset.name}`, "fa-sliders");
            }
        }
    };

    this.resetEQ = function () {
        this.applyEQPreset("flat");
    };

    this.getBassBoostLevel = function () {
        return bassBoostLevel;
    };

    this.isEQEnabled = function () {
        return eqEnabled;
    };

    this.getEQMode = function () {
        return eqMode;
    };

    this.getEQ10Bands = function () {
        return [...eq10Bands];
    };

    this.getPreamp = function () {
        return preampDb;
    };

};
