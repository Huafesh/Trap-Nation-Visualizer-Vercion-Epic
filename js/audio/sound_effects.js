// Sound Effects Engine (Web Audio API Synthesized SFX)
// Diseñado exclusivamente para Trap Nation Visualizer (0 KB externos, latencia cero, offline total)

let SoundEffects = new function () {

    let ctx = null;
    let sfxMasterGain = null;
    let isEnabled = true;
    let sfxVolume = 0.35;
    let initialized = false;
    let lastSliderTickTime = 0;

    this.init = function () {
        if (initialized) return;

        // Cargar preferencias del usuario
        let savedEnabled = localStorage.getItem("tn_sfx_enabled");
        isEnabled = savedEnabled !== null ? (savedEnabled === "true") : true;

        let savedVol = localStorage.getItem("tn_sfx_volume");
        if (savedVol !== null) {
            sfxVolume = Math.max(0, Math.min(1, parseFloat(savedVol) || 0.35));
        }

        // Crear contexto o reutilizar el de Nodes
        this.ensureContext();

        // Desbloquear AudioContext en la primera interacción del usuario
        let unlockHandler = () => {
            this.ensureContext();
            if (ctx && ctx.state === "suspended") {
                ctx.resume().catch(() => {});
            }
            window.removeEventListener("click", unlockHandler);
            window.removeEventListener("keydown", unlockHandler);
            window.removeEventListener("touchstart", unlockHandler);
        };
        window.addEventListener("click", unlockHandler, { once: true });
        window.addEventListener("keydown", unlockHandler, { once: true });
        window.addEventListener("touchstart", unlockHandler, { once: true });

        // Auto-delegación de eventos en la UI
        this.attachGlobalListeners();

        initialized = true;
    };

    this.ensureContext = function () {
        if (!ctx) {
            if (typeof Nodes !== "undefined" && Nodes.getContext) {
                ctx = Nodes.getContext();
            }
            if (!ctx) {
                const AudioCtx = window.AudioContext || window.webkitAudioContext;
                if (AudioCtx) {
                    ctx = new AudioCtx();
                }
            }
        }

        if (ctx && !sfxMasterGain) {
            try {
                sfxMasterGain = ctx.createGain();
                sfxMasterGain.gain.setValueAtTime(sfxVolume, ctx.currentTime);
                sfxMasterGain.connect(ctx.destination);
            } catch (e) {
                console.warn("Error creating SFX gain node:", e);
            }
        }

        return ctx;
    };

    this.isEnabled = function () {
        return isEnabled;
    };

    this.setEnabled = function (enabled) {
        isEnabled = !!enabled;
        localStorage.setItem("tn_sfx_enabled", isEnabled ? "true" : "false");
        let toggleEl = document.getElementById("switch-ui-sfx");
        if (toggleEl) toggleEl.checked = isEnabled;
    };

    this.getVolume = function () {
        return sfxVolume;
    };

    this.setVolume = function (vol) {
        sfxVolume = Math.max(0, Math.min(1, parseFloat(vol) || 0));
        localStorage.setItem("tn_sfx_volume", sfxVolume.toString());
        if (sfxMasterGain && ctx) {
            sfxMasterGain.gain.setValueAtTime(sfxVolume, ctx.currentTime);
        }
        let slider = document.getElementById("slider-sfx-volume");
        if (slider) slider.value = Math.round(sfxVolume * 100);
        let valText = document.getElementById("sfx-volume-val");
        if (valText) valText.textContent = `${Math.round(sfxVolume * 100)}%`;
    };

    /**
     * Micro-clic táctil mecánico/digital
     * Frecuencia: 1500Hz -> 380Hz en 32ms
     */
    this.playClick = function () {
        if (!isEnabled) return;
        let c = this.ensureContext();
        if (!c || !sfxMasterGain) return;
        if (c.state === "suspended") c.resume().catch(() => {});

        try {
            let t = c.currentTime;
            let osc = c.createOscillator();
            let gain = c.createGain();

            osc.type = "sine";
            osc.frequency.setValueAtTime(1500, t);
            osc.frequency.exponentialRampToValueAtTime(380, t + 0.032);

            gain.gain.setValueAtTime(0.7, t);
            gain.gain.exponentialRampToValueAtTime(0.001, t + 0.032);

            osc.connect(gain);
            gain.connect(sfxMasterGain);

            osc.start(t);
            osc.stop(t + 0.035);
        } catch (e) {}
    };

    /**
     * Micro-conmutador digital cibernético
     * On: doble bip ascendente (800Hz -> 1400Hz)
     * Off: doble bip descendente (1400Hz -> 650Hz)
     */
    this.playToggle = function (state = true) {
        if (!isEnabled) return;
        let c = this.ensureContext();
        if (!c || !sfxMasterGain) return;
        if (c.state === "suspended") c.resume().catch(() => {});

        try {
            let t = c.currentTime;
            let f1 = state ? 800 : 1350;
            let f2 = state ? 1450 : 650;

            // Pulso 1
            let osc1 = c.createOscillator();
            let gain1 = c.createGain();
            osc1.type = "triangle";
            osc1.frequency.setValueAtTime(f1, t);
            gain1.gain.setValueAtTime(0.55, t);
            gain1.gain.exponentialRampToValueAtTime(0.001, t + 0.024);
            osc1.connect(gain1);
            gain1.connect(sfxMasterGain);
            osc1.start(t);
            osc1.stop(t + 0.026);

            // Pulso 2
            let osc2 = c.createOscillator();
            let gain2 = c.createGain();
            osc2.type = "sine";
            osc2.frequency.setValueAtTime(f2, t + 0.028);
            gain2.gain.setValueAtTime(0.65, t + 0.028);
            gain2.gain.exponentialRampToValueAtTime(0.001, t + 0.058);
            osc2.connect(gain2);
            gain2.connect(sfxMasterGain);
            osc2.start(t + 0.028);
            osc2.stop(t + 0.060);
        } catch (e) {}
    };

    /**
     * Golpe Zap 808 Sub-Bass para el activador de Bass Booster
     */
    this.playBassBoost = function (level = 1) {
        if (!isEnabled) return;
        let c = this.ensureContext();
        if (!c || !sfxMasterGain) return;
        if (c.state === "suspended") c.resume().catch(() => {});

        try {
            let t = c.currentTime;

            // Capa 1: Sub-bass punchy sweep (180Hz -> 42Hz)
            let osc = c.createOscillator();
            let gain = c.createGain();

            osc.type = "sine";
            let startFreq = level === 2 ? 210 : (level === 1 ? 175 : 120);
            let endFreq = level === 2 ? 38 : (level === 1 ? 46 : 60);

            osc.frequency.setValueAtTime(startFreq, t);
            osc.frequency.exponentialRampToValueAtTime(endFreq, t + 0.18);

            gain.gain.setValueAtTime(0.01, t);
            gain.gain.linearRampToValueAtTime(0.9, t + 0.008);
            gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);

            osc.connect(gain);
            gain.connect(sfxMasterGain);

            osc.start(t);
            osc.stop(t + 0.23);

            // Capa 2: Click transitorio metálico
            let clickOsc = c.createOscillator();
            let clickGain = c.createGain();
            clickOsc.type = "triangle";
            clickOsc.frequency.setValueAtTime(850, t);
            clickOsc.frequency.exponentialRampToValueAtTime(200, t + 0.018);
            clickGain.gain.setValueAtTime(0.6, t);
            clickGain.gain.exponentialRampToValueAtTime(0.001, t + 0.02);
            clickOsc.connect(clickGain);
            clickGain.connect(sfxMasterGain);
            clickOsc.start(t);
            clickOsc.stop(t + 0.022);
        } catch (e) {}
    };

    /**
     * Swoosh / Acorde digital etéreo al abrir modales
     */
    this.playModalOpen = function () {
        if (!isEnabled) return;
        let c = this.ensureContext();
        if (!c || !sfxMasterGain) return;
        if (c.state === "suspended") c.resume().catch(() => {});

        try {
            let t = c.currentTime;
            let notes = [523.25, 783.99]; // Acorde C5 + G5

            notes.forEach((freq, idx) => {
                let osc = c.createOscillator();
                let gain = c.createGain();

                osc.type = "sine";
                osc.frequency.setValueAtTime(freq, t);
                osc.frequency.exponentialRampToValueAtTime(freq * 1.08, t + 0.13);

                gain.gain.setValueAtTime(0.01, t);
                gain.gain.linearRampToValueAtTime(0.38 / (idx + 1), t + 0.012);
                gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);

                osc.connect(gain);
                gain.connect(sfxMasterGain);

                osc.start(t);
                osc.stop(t + 0.15);
            });
        } catch (e) {}
    };

    /**
     * Barrido digital suave al cerrar modales
     */
    this.playModalClose = function () {
        if (!isEnabled) return;
        let c = this.ensureContext();
        if (!c || !sfxMasterGain) return;
        if (c.state === "suspended") c.resume().catch(() => {});

        try {
            let t = c.currentTime;
            let osc = c.createOscillator();
            let gain = c.createGain();

            osc.type = "sine";
            osc.frequency.setValueAtTime(720, t);
            osc.frequency.exponentialRampToValueAtTime(260, t + 0.09);

            gain.gain.setValueAtTime(0.38, t);
            gain.gain.exponentialRampToValueAtTime(0.001, t + 0.10);

            osc.connect(gain);
            gain.connect(sfxMasterGain);

            osc.start(t);
            osc.stop(t + 0.11);
        } catch (e) {}
    };

    /**
     * Alerta sonora de advertencia / peligro cibernético
     */
    this.playPurgeAlert = function () {
        if (!isEnabled) return;
        let c = this.ensureContext();
        if (!c || !sfxMasterGain) return;
        if (c.state === "suspended") c.resume().catch(() => {});

        try {
            let t = c.currentTime;

            // Pulso 1 de alerta
            let osc1 = c.createOscillator();
            let gain1 = c.createGain();
            osc1.type = "sawtooth";
            osc1.frequency.setValueAtTime(540, t);
            osc1.frequency.exponentialRampToValueAtTime(880, t + 0.07);

            let filter = c.createBiquadFilter();
            filter.type = "lowpass";
            filter.frequency.value = 1400;

            gain1.gain.setValueAtTime(0.45, t);
            gain1.gain.exponentialRampToValueAtTime(0.001, t + 0.08);

            osc1.connect(filter);
            filter.connect(gain1);
            gain1.connect(sfxMasterGain);

            osc1.start(t);
            osc1.stop(t + 0.085);

            // Pulso 2 de alerta
            let osc2 = c.createOscillator();
            let gain2 = c.createGain();
            osc2.type = "sawtooth";
            osc2.frequency.setValueAtTime(420, t + 0.09);
            osc2.frequency.exponentialRampToValueAtTime(220, t + 0.18);

            gain2.gain.setValueAtTime(0.45, t + 0.09);
            gain2.gain.exponentialRampToValueAtTime(0.001, t + 0.19);

            osc2.connect(filter);
            filter.connect(gain2);
            gain2.connect(sfxMasterGain);

            osc2.start(t + 0.09);
            osc2.stop(t + 0.195);
        } catch (e) {}
    };

    /**
     * Ping armónico al seleccionar pista o preset
     */
    this.playTrackSelect = function () {
        if (!isEnabled) return;
        let c = this.ensureContext();
        if (!c || !sfxMasterGain) return;
        if (c.state === "suspended") c.resume().catch(() => {});

        try {
            let t = c.currentTime;
            let osc = c.createOscillator();
            let gain = c.createGain();

            osc.type = "sine";
            osc.frequency.setValueAtTime(980, t);
            osc.frequency.exponentialRampToValueAtTime(1480, t + 0.06);

            gain.gain.setValueAtTime(0.01, t);
            gain.gain.linearRampToValueAtTime(0.45, t + 0.008);
            gain.gain.exponentialRampToValueAtTime(0.001, t + 0.08);

            osc.connect(gain);
            gain.connect(sfxMasterGain);

            osc.start(t);
            osc.stop(t + 0.085);
        } catch (e) {}
    };

    /**
     * Tick ultrasuave al mover sliders (con limitador de frecuencia)
     */
    this.playSliderTick = function () {
        if (!isEnabled) return;
        let now = Date.now();
        if (now - lastSliderTickTime < 60) return; // Limitar a máximo ~16 ticks por segundo
        lastSliderTickTime = now;

        let c = this.ensureContext();
        if (!c || !sfxMasterGain) return;

        try {
            let t = c.currentTime;
            let osc = c.createOscillator();
            let gain = c.createGain();

            osc.type = "sine";
            osc.frequency.setValueAtTime(1800, t);

            gain.gain.setValueAtTime(0.22, t);
            gain.gain.exponentialRampToValueAtTime(0.001, t + 0.012);

            osc.connect(gain);
            gain.connect(sfxMasterGain);

            osc.start(t);
            osc.stop(t + 0.014);
        } catch (e) {}
    };

    /**
     * Escuchadores automáticos en la interfaz
     */
    this.attachGlobalListeners = function () {
        document.addEventListener("click", (e) => {
            let target = e.target;
            if (!target) return;

            // Exclusiones explícitas
            if (target.closest("[data-no-sfx]")) return;

            // Switches / Toggles
            let toggle = target.closest("input[type='checkbox']");
            if (toggle) {
                this.playToggle(toggle.checked);
                return;
            }

            // Botón Bass Booster (tiene su propio zap)
            if (target.closest(".btn-bass-boost, #btn-bass-boost")) {
                return; // manejado en Nodes.cycleBassBoost
            }

            // Botones interactivos estándar
            let btn = target.closest("button, .btn-player, .btn-dock-action, .theme-chip, .atmosphere-chip, .particle-dir-chip, .settings-tab-btn, .btn-row-action, .btn-close-modal, .btn-confirm-secondary");
            if (btn) {
                this.playClick();
                return;
            }

            // Filas de pistas en la biblioteca
            let songRow = target.closest(".song-row");
            if (songRow && !target.closest(".btn-del, .thumb-edit-overlay")) {
                this.playTrackSelect();
                return;
            }
        }, true);

        // Sliders
        document.addEventListener("input", (e) => {
            if (e.target && e.target.matches("input[type='range']")) {
                this.playSliderTick();
            }
        }, true);
    };

};

window.SoundEffects = SoundEffects;

// Inicializar cuando el DOM esté listo
if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => SoundEffects.init());
} else {
    SoundEffects.init();
}
