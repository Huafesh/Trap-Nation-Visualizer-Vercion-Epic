/**
 * Trap Nation Visualizer - Aura Bounce (Silueta Reactiva & Glow) ⚡🌌
 * Nuevo Modo de Visualizador:
 * - Centro: Imagen reactiva que salta y rebota en el centro con la música y bajos 808
 * - Por defecto: Carátula oficial de la canción que suena (sin marco circular, preserva aspecto y transparencia PNG)
 * - En ajustes: Aura de Silueta Eléctrica / Plasma con contorno exacto activable
 * - Modos de color: Verde Plasma (como la referencia), Modo Camaleón 🦎, Tema Activo ✨,
 *   Cyber Cian 💎, Rosa Neón 💖, Trap Gold 👑 y Personalizado 🎨
 * - Permite también subir una silueta / personaje PNG personalizada opcional
 * - Física de rebote sísmico con bajos 808 y ondas de choque expansivas en drops
 */

let AuraSpectrum = new function () {

    // Claves de almacenamiento local
    const STORAGE_KEY_AURA_ENABLE = "tn_aura_enabled";
    const STORAGE_KEY_COLOR_MODE = "tn_aura_color_mode";
    const STORAGE_KEY_CUSTOM_COLOR = "tn_aura_custom_color";
    const STORAGE_KEY_AURA_THICKNESS = "tn_aura_thickness";
    const STORAGE_KEY_IMAGE_SCALE = "tn_aura_image_scale";
    const STORAGE_KEY_BOUNCE_STRENGTH = "tn_aura_bounce_strength";
    const STORAGE_KEY_SHOCKWAVES = "tn_aura_shockwaves_enabled";
    const STORAGE_KEY_PARTICLES = "tn_aura_particles";
    const STORAGE_KEY_USE_COVER = "tn_aura_use_song_cover";
    const STORAGE_KEY_FREQ_MODE = "tn_aura_freq_mode";
    const STORAGE_KEY_TILT_ENABLED = "tn_aura_tilt_enabled";
    const STORAGE_KEY_TILT_MODE = "tn_aura_tilt_mode";
    const STORAGE_KEY_TILT_ANGLE = "tn_aura_tilt_angle";
    const STORAGE_KEY_FLIP_H = "tn_aura_flip_h";
    const STORAGE_KEY_FISHEYE_ENABLED = "tn_aura_fisheye_enabled";
    const STORAGE_KEY_FISHEYE_STRENGTH = "tn_aura_fisheye_strength";
    const STORAGE_KEY_AURA_SPEED = "tn_aura_speed";
    const STORAGE_KEY_AURA_STYLE = "tn_aura_style";

    // Estado persistente
    // Por defecto el aura está DESACTIVADA (como en la primera captura del usuario: imagen limpia)
    let auraEnabled = localStorage.getItem(STORAGE_KEY_AURA_ENABLE) === "true"; // default false
    let auraStyle = localStorage.getItem(STORAGE_KEY_AURA_STYLE) || "flame"; // 'flame' (Fuego Vivo) o 'neon' (Neón Eléctrico)
    let colorMode = localStorage.getItem(STORAGE_KEY_COLOR_MODE) || "theme"; // 'theme' sincronizado automáticamente con la barra superior
    let customColor = localStorage.getItem(STORAGE_KEY_CUSTOM_COLOR) || "#00e676";
    let auraThickness = parseFloat(localStorage.getItem(STORAGE_KEY_AURA_THICKNESS)) || 1.0;
    let auraSpeed = parseFloat(localStorage.getItem(STORAGE_KEY_AURA_SPEED));
    if (isNaN(auraSpeed)) auraSpeed = 1.0;
    let imageScale = parseFloat(localStorage.getItem(STORAGE_KEY_IMAGE_SCALE)) || 1.0;
    let bounceStrength = parseFloat(localStorage.getItem(STORAGE_KEY_BOUNCE_STRENGTH));
    if (isNaN(bounceStrength)) bounceStrength = 1.0;
    let shockwavesEnabled = localStorage.getItem(STORAGE_KEY_SHOCKWAVES) === "true"; // default false (desactivado por defecto)
    let showParticles = localStorage.getItem(STORAGE_KEY_PARTICLES) === "true"; // default false (sin partículas atrás)
    let useSongCover = localStorage.getItem(STORAGE_KEY_USE_COVER) !== "false"; // default true
    let freqMode = localStorage.getItem(STORAGE_KEY_FREQ_MODE) || "bass"; // 'bass' (por defecto) | 'full' (toda la música)

    // Inclinación 3D (Tilt) y Espejo (Flip)
    let tiltEnabled = localStorage.getItem(STORAGE_KEY_TILT_ENABLED) !== "false"; // default true
    let tiltMode = localStorage.getItem(STORAGE_KEY_TILT_MODE) || "right"; // 'right' (+9°), 'left' (-9°), 'wobble', 'custom'
    let tiltAngle = parseFloat(localStorage.getItem(STORAGE_KEY_TILT_ANGLE));
    if (isNaN(tiltAngle)) tiltAngle = 9.0;
    let flipH = localStorage.getItem(STORAGE_KEY_FLIP_H) === "true";
    const STORAGE_KEY_AUTO_FLIP = "tn_aura_auto_flip";
    let autoFlip = localStorage.getItem(STORAGE_KEY_AUTO_FLIP) || "wobble"; // 'off' | 'wobble' | 'beat' | 'both'
    let currentFlipScale = 1.0;
    let targetFlipSign = 1.0;
    let lastBeatFlipTime = 0;

    // Lente Ojo de Pez Convexo 3D (Fisheye)
    let fisheyeEnabled = localStorage.getItem(STORAGE_KEY_FISHEYE_ENABLED) !== "false"; // default true
    let fisheyeStrength = parseFloat(localStorage.getItem(STORAGE_KEY_FISHEYE_STRENGTH));
    if (isNaN(fisheyeStrength)) fisheyeStrength = 0.22;

    // Medio personalizado opcional (PNG transparente o foto)
    let customAuraImg = null;
    let customAuraLoaded = false;
    let customAuraName = null;
    let customAuraUrl = null;

    // Variables de dinámica y física
    let smoothedMultiplier = 1.0;
    let prevMultiplier = 1.0;
    let shockwaves = [];
    let chameleonHue = 135; // Verde base
    let auraJitter = 0;

    // Buffers offscreen para teñir la silueta en GPU sin filtros costosos ni lag (60 FPS)
    let offscreenPlasma = null;
    let offscreenPlasmaCtx = null;
    let offscreenCore = null;
    let offscreenCoreCtx = null;
    let offscreenTraveling = null;
    let offscreenTravelingCtx = null;
    let offscreenFlameBody = null;
    let offscreenFlameBodyCtx = null;
    let offscreenFlameHeat = null;
    let offscreenFlameHeatCtx = null;
    let offscreenFlameOuter = null;
    let offscreenFlameOuterCtx = null;

    // Chispas, brasas y orbes espirituales flotantes para el Modo Fuego Vivo 🔥
    let flameEmbers = [];
    const MAX_FLAME_EMBERS = 42;

    // Renderizado Convexo 3D Fisheye (16 rebanadas ultra-optimizadas en GPU sin shadowBlur)
    function renderFisheyeSlice(targetCtx, img, dx, dy, dw, dh, strength, bounce) {
        if (!strength || strength <= 0) {
            targetCtx.drawImage(img, dx, dy, dw, dh);
            return;
        }
        let slices = 16;
        let sStep = (img.naturalHeight || img.videoHeight || img.height || 1) / slices;
        let dStep = dh / slices;
        let curve = strength * (1.0 + (bounce || 0) * 0.45);
        let srcW = (img.naturalWidth || img.videoWidth || img.width || 1);

        for (let i = 0; i < slices; i++) {
            let sy = i * sStep;
            let t = (i + 0.5) / slices; // 0..1
            let dome = Math.sin(t * Math.PI); // 0 en extremos, 1 en el centro
            let expFactor = 1.0 + dome * curve;
            let sliceW = dw * expFactor;
            let sliceX = dx + (dw - sliceW) / 2;
            let sliceY = dy + i * dStep;
            targetCtx.drawImage(img, 0, sy, srcW, sStep, sliceX, sliceY, sliceW, dStep + 0.6);
        }
    }

    function getSilhouetteBuffer(imgEl, w, h, type, auraColor, time) {
        let intW = Math.max(1, Math.round(w));
        let intH = Math.max(1, Math.round(h));
        let canvas, cCtx;

        if (type === "core") {
            if (!offscreenCore) {
                offscreenCore = document.createElement("canvas");
                offscreenCoreCtx = offscreenCore.getContext("2d");
            }
            canvas = offscreenCore;
            cCtx = offscreenCoreCtx;
        } else if (type === "travel") {
            if (!offscreenTraveling) {
                offscreenTraveling = document.createElement("canvas");
                offscreenTravelingCtx = offscreenTraveling.getContext("2d");
            }
            canvas = offscreenTraveling;
            cCtx = offscreenTravelingCtx;
        } else if (type === "flame-body") {
            if (!offscreenFlameBody) {
                offscreenFlameBody = document.createElement("canvas");
                offscreenFlameBodyCtx = offscreenFlameBody.getContext("2d");
            }
            canvas = offscreenFlameBody;
            cCtx = offscreenFlameBodyCtx;
        } else if (type === "flame-heat") {
            if (!offscreenFlameHeat) {
                offscreenFlameHeat = document.createElement("canvas");
                offscreenFlameHeatCtx = offscreenFlameHeat.getContext("2d");
            }
            canvas = offscreenFlameHeat;
            cCtx = offscreenFlameHeatCtx;
        } else if (type === "flame-outer") {
            if (!offscreenFlameOuter) {
                offscreenFlameOuter = document.createElement("canvas");
                offscreenFlameOuterCtx = offscreenFlameOuter.getContext("2d");
            }
            canvas = offscreenFlameOuter;
            cCtx = offscreenFlameOuterCtx;
        } else {
            if (!offscreenPlasma) {
                offscreenPlasma = document.createElement("canvas");
                offscreenPlasmaCtx = offscreenPlasma.getContext("2d");
            }
            canvas = offscreenPlasma;
            cCtx = offscreenPlasmaCtx;
        }

        let targetW = Math.max(canvas.width || 0, Math.ceil(intW / 64) * 64);
        let targetH = Math.max(canvas.height || 0, Math.ceil(intH / 64) * 64);
        if (canvas.width < targetW || canvas.height < targetH) {
            canvas.width = Math.max(512, targetW);
            canvas.height = Math.max(512, targetH);
        }
        cCtx.clearRect(0, 0, intW, intH);
        canvas.usedW = intW;
        canvas.usedH = intH;

        if (fisheyeEnabled) {
            renderFisheyeSlice(cCtx, imgEl, 0, 0, intW, intH, fisheyeStrength, 0);
        } else {
            cCtx.drawImage(imgEl, 0, 0, intW, intH);
        }
        cCtx.globalCompositeOperation = "source-in";

        if (type === "core") {
            cCtx.fillStyle = auraColor.core;
            cCtx.fillRect(0, 0, intW, intH);
        } else if (type === "plasma") {
            cCtx.fillStyle = auraColor.plasma;
            cCtx.fillRect(0, 0, intW, intH);
        } else if (type === "flame-body") {
            cCtx.fillStyle = auraColor.core || "#ff5500";
            cCtx.fillRect(0, 0, intW, intH);
        } else if (type === "flame-heat") {
            cCtx.fillStyle = auraColor.heat || "#ffffff";
            cCtx.fillRect(0, 0, intW, intH);
        } else if (type === "flame-outer") {
            cCtx.fillStyle = auraColor.outer || "rgba(0, 0, 0, 0.65)";
            cCtx.fillRect(0, 0, intW, intH);
        } else if (type === "travel") {
            // Gradiente cónico animado que pasea a lo largo de todo el perímetro a velocidad configurable
            let travelAngle = time * 1.5 * auraSpeed;
            let grad;
            if (typeof cCtx.createConicGradient === "function") {
                grad = cCtx.createConicGradient(travelAngle, intW / 2, intH / 2);
                grad.addColorStop(0.00, "#ffffff"); // Cabeza de plasma ultra brillante
                grad.addColorStop(0.08, auraColor.plasma);
                grad.addColorStop(0.22, auraColor.core);
                grad.addColorStop(0.40, "rgba(0, 0, 0, 0.0)");
                grad.addColorStop(0.50, auraColor.plasma); // Segundo pulso viajero
                grad.addColorStop(0.68, "rgba(0, 0, 0, 0.0)");
                grad.addColorStop(0.90, auraColor.core);
                grad.addColorStop(1.00, "#ffffff");
            } else {
                let lx = intW / 2 + Math.cos(travelAngle) * (intW / 2);
                let ly = intH / 2 + Math.sin(travelAngle) * (intH / 2);
                grad = cCtx.createRadialGradient(lx, ly, 0, lx, ly, Math.max(intW, intH) * 0.7);
                grad.addColorStop(0.0, "#ffffff");
                grad.addColorStop(0.35, auraColor.plasma);
                grad.addColorStop(1.0, auraColor.core);
            }
            cCtx.fillStyle = grad;
            cCtx.fillRect(0, 0, intW, intH);
        }

        cCtx.globalCompositeOperation = "source-over";
        return canvas;
    }

    this.setUp = function () {
        Callbacks.addCallback(drawCallback, Priority.EARLY);

        // Restaurar medio personalizado si existe en IndexedDB
        if (typeof CustomMediaStorage !== "undefined") {
            CustomMediaStorage.getMedia("custom_aura_img").then(result => {
                if (result && result.url) {
                    this.setCustomAuraImage(result.url, false, result.record.name);
                }
            }).catch(err => console.warn("Could not restore custom aura image:", err));
        }

        // Asegurar que el color del aura esté 100% sincronizado con la barra superior
        colorMode = "theme";
        try { 
            localStorage.removeItem(STORAGE_KEY_COLOR_MODE);
        } catch (e) {}

        this.updateUI();
        this.applyParticlesVisibility();

        if (auraEnabled) {
            if (typeof Canvas !== "undefined" && Canvas.setGlow) {
                Canvas.setGlow(false);
            }
        }
    };

    // Getters y Setters
    this.isAuraEnabled = function () { return auraEnabled; };
    this.setAuraEnabled = function (enabled) {
        auraEnabled = !!enabled;
        try { localStorage.setItem(STORAGE_KEY_AURA_ENABLE, auraEnabled ? "true" : "false"); } catch (e) {}
        this.updateUI();

        if (auraEnabled) {
            // Si se activa el Aura, desactivar el resplandor neón "G" para evitar conflicto y lag
            if (typeof Canvas !== "undefined" && Canvas.setGlow) {
                Canvas.setGlow(false);
            }
        }

        if (typeof SoundEffects !== "undefined" && SoundEffects.playClick) SoundEffects.playClick();
        if (typeof GuiWrapper !== "undefined" && GuiWrapper.showToast) {
            GuiWrapper.showToast(auraEnabled ? "Aura de Silueta: Activada ⚡" : "Aura de Silueta: Desactivada (Limpia) 🖼️", "fa-bolt-lightning");
        }
    };

    this.getColorMode = function () { return colorMode; };
    this.setColorMode = function (mode) {
        colorMode = mode;
        try { localStorage.setItem(STORAGE_KEY_COLOR_MODE, colorMode); } catch (e) {}
        this.updateUI();
        if (typeof SoundEffects !== "undefined" && SoundEffects.playClick) SoundEffects.playClick();
        if (typeof GuiWrapper !== "undefined" && GuiWrapper.showToast) {
            const labels = {
                green: "Color del Aura: Verde Plasma 💚",
                chameleon: "Color del Aura: Modo Camaleón 🦎",
                theme: "Color del Aura: Tema Activo ✨",
                cyan: "Color del Aura: Cyber Cian 💎",
                pink: "Color del Aura: Rosa Neón 💖",
                gold: "Color del Aura: Trap Gold 👑",
                custom: "Color del Aura: Personalizado 🎨"
            };
            GuiWrapper.showToast(labels[colorMode] || "Color del Aura", "fa-palette");
        }
    };

    this.onThemeChange = function (themeKey) {
        colorMode = "theme";
        this.updateUI();
    };

    this.getCustomColor = function () { return customColor; };
    this.setCustomColor = function (hex) {
        if (!hex || typeof hex !== "string") return;
        customColor = hex;
        colorMode = "custom";
        try {
            localStorage.setItem(STORAGE_KEY_CUSTOM_COLOR, customColor);
            localStorage.setItem(STORAGE_KEY_COLOR_MODE, "custom");
        } catch (e) {}
        this.updateUI();
    };

    this.getAuraThickness = function () { return auraThickness; };
    this.setAuraThickness = function (val) {
        let parsed = parseFloat(val);
        if (isNaN(parsed)) parsed = 1.0;
        auraThickness = Math.max(0.4, Math.min(2.5, parsed));
        try { localStorage.setItem(STORAGE_KEY_AURA_THICKNESS, auraThickness.toString()); } catch (e) {}
        this.updateUI();
    };

    this.resetAuraThickness = function () {
        this.setAuraThickness(1.0);
        if (typeof SoundEffects !== "undefined" && SoundEffects.playClick) SoundEffects.playClick();
        if (typeof GuiWrapper !== "undefined" && GuiWrapper.showToast) {
            GuiWrapper.showToast("Grosor del Aura: Predeterminado (100%) 🎯", "fa-rotate-left");
        }
    };

    this.getAuraSpeed = function () { return auraSpeed; };
    this.setAuraSpeed = function (val) {
        let parsed = parseFloat(val);
        if (isNaN(parsed)) parsed = 1.0;
        auraSpeed = Math.max(0.0, Math.min(3.5, parsed));
        try { localStorage.setItem(STORAGE_KEY_AURA_SPEED, auraSpeed.toString()); } catch (e) {}
        this.updateUI();
    };

    this.resetAuraSpeed = function () {
        this.setAuraSpeed(1.0);
        if (typeof SoundEffects !== "undefined" && SoundEffects.playClick) SoundEffects.playClick();
        if (typeof GuiWrapper !== "undefined" && GuiWrapper.showToast) {
            GuiWrapper.showToast("Velocidad del Aura: Normal (1.0x) ⚡", "fa-rotate-left");
        }
    };

    this.getAuraStyle = function () { return auraStyle; };
    this.setAuraStyle = function (style) {
        if (style !== "neon" && style !== "flame") style = "flame";
        auraStyle = style;
        try { localStorage.setItem(STORAGE_KEY_AURA_STYLE, auraStyle); } catch (e) {}
        this.updateUI();
        if (typeof SoundEffects !== "undefined" && SoundEffects.playClick) SoundEffects.playClick();
        if (typeof GuiWrapper !== "undefined" && GuiWrapper.showToast) {
            let label = (auraStyle === "flame") ? "Estilo de Aura: Fuego Vivo 🔥" : "Estilo de Aura: Neón Eléctrico ⚡";
            let icon = (auraStyle === "flame") ? "fa-fire" : "fa-bolt";
            GuiWrapper.showToast(label, icon);
        }
    };

    this.getImageScale = function () { return imageScale; };
    this.setImageScale = function (val) {
        let parsed = parseFloat(val);
        if (isNaN(parsed)) parsed = 1.0;
        imageScale = Math.max(0.3, Math.min(2.5, parsed));
        try { localStorage.setItem(STORAGE_KEY_IMAGE_SCALE, imageScale.toString()); } catch (e) {}
        this.updateUI();
    };

    this.resetImageScale = function () {
        this.setImageScale(1.0);
        if (typeof SoundEffects !== "undefined" && SoundEffects.playClick) SoundEffects.playClick();
        if (typeof GuiWrapper !== "undefined" && GuiWrapper.showToast) {
            GuiWrapper.showToast("Tamaño de imagen: Predeterminado (100%) 🔍", "fa-rotate-left");
        }
    };

    this.getBounceStrength = function () { return bounceStrength; };
    this.setBounceStrength = function (val) {
        let parsed = parseFloat(val);
        if (isNaN(parsed)) parsed = 1.0;
        bounceStrength = Math.max(0.0, Math.min(3.5, parsed));
        try { localStorage.setItem(STORAGE_KEY_BOUNCE_STRENGTH, bounceStrength.toString()); } catch (e) {}
        this.updateUI();
    };

    this.resetBounceStrength = function () {
        this.setBounceStrength(1.0);
        if (typeof SoundEffects !== "undefined" && SoundEffects.playClick) SoundEffects.playClick();
        if (typeof GuiWrapper !== "undefined" && GuiWrapper.showToast) {
            GuiWrapper.showToast("Expansión de Beat: Default (100%) 💥", "fa-rotate-left");
        }
    };

    // Modo de Frecuencias de Reacción ('bass' = Bajos/808 intacto | 'full' = Toda la música)
    this.getFrequencyMode = function () {
        if (typeof VisualizerFrequencyManager !== "undefined") {
            return VisualizerFrequencyManager.getMode();
        }
        return freqMode;
    };
    this.setFrequencyMode = function (mode) {
        if (typeof VisualizerFrequencyManager !== "undefined") {
            VisualizerFrequencyManager.setMode(mode);
            freqMode = VisualizerFrequencyManager.getMode();
            return;
        }
        freqMode = (mode === "full") ? "full" : "bass";
        try { localStorage.setItem(STORAGE_KEY_FREQ_MODE, freqMode); } catch (e) {}
        this.updateUI();
    };

    // --- Inclinación de la Silueta (Tilt 3D) ---
    this.isTiltEnabled = function () { return tiltEnabled; };
    this.setTiltEnabled = function (val) {
        tiltEnabled = !!val;
        try { localStorage.setItem(STORAGE_KEY_TILT_ENABLED, tiltEnabled.toString()); } catch (e) {}
        this.updateUI();
        if (typeof SoundEffects !== "undefined" && SoundEffects.playClick) SoundEffects.playClick();
        if (typeof GuiWrapper !== "undefined" && GuiWrapper.showToast) {
            GuiWrapper.showToast(tiltEnabled ? "Inclinación de Silueta: Activada 📐" : "Inclinación: Vertical 📏", "fa-italic");
        }
        return tiltEnabled;
    };

    this.getTiltMode = function () { return tiltMode; };
    this.setTiltMode = function (mode) {
        tiltMode = mode;
        if (mode === "right" && Math.abs(tiltAngle) < 1) tiltAngle = 9.0;
        if (mode === "left" && Math.abs(tiltAngle) < 1) tiltAngle = 9.0;
        try { localStorage.setItem(STORAGE_KEY_TILT_MODE, tiltMode); } catch (e) {}
        this.updateUI();
        if (typeof SoundEffects !== "undefined" && SoundEffects.playClick) SoundEffects.playClick();
        let labels = {
            right: "Inclinación: Derecha (+9°) ↘",
            left: "Inclinación: Izquierda (-9°) ↙",
            wobble: "Inclinación: Vaivén Flotante 🌊",
            custom: "Inclinación: Manual 📐"
        };
        if (typeof GuiWrapper !== "undefined" && GuiWrapper.showToast) {
            GuiWrapper.showToast(labels[mode] || "Inclinación", "fa-italic");
        }
        return tiltMode;
    };

    this.getTiltAngle = function () { return tiltAngle; };
    this.setTiltAngle = function (val) {
        let parsed = parseFloat(val);
        if (isNaN(parsed)) parsed = 9.0;
        tiltAngle = Math.max(-25, Math.min(25, parsed));
        tiltMode = "custom";
        try {
            localStorage.setItem(STORAGE_KEY_TILT_ANGLE, tiltAngle.toString());
            localStorage.setItem(STORAGE_KEY_TILT_MODE, "custom");
        } catch (e) {}
        this.updateUI();
        return tiltAngle;
    };

    this.resetTiltAngle = function () {
        tiltAngle = 9.0;
        tiltMode = "right";
        try {
            localStorage.setItem(STORAGE_KEY_TILT_ANGLE, "9.0");
            localStorage.setItem(STORAGE_KEY_TILT_MODE, "right");
        } catch (e) {}
        this.updateUI();
        if (typeof SoundEffects !== "undefined" && SoundEffects.playClick) SoundEffects.playClick();
        if (typeof GuiWrapper !== "undefined" && GuiWrapper.showToast) {
            GuiWrapper.showToast("Inclinación: Predeterminada (+9° Derecha) 📐", "fa-rotate-left");
        }
    };

    // --- Volteo Horizontal (Espejo) ---
    this.isFlipH = function () { return flipH; };
    this.setFlipH = function (val) {
        flipH = !!val;
        try { localStorage.setItem(STORAGE_KEY_FLIP_H, flipH.toString()); } catch (e) {}
        this.updateUI();
        if (typeof SoundEffects !== "undefined" && SoundEffects.playClick) SoundEffects.playClick();
        if (typeof GuiWrapper !== "undefined" && GuiWrapper.showToast) {
            GuiWrapper.showToast(flipH ? "Silueta: Invertida (Modo Espejo) ↔" : "Silueta: Orientación Normal", "fa-arrows-left-right");
        }
        return flipH;
    };
    this.toggleFlipH = function () {
        return this.setFlipH(!flipH);
    };

    // --- Auto-Volteo Dinámico al Moverse ---
    this.getAutoFlip = function () { return autoFlip; };
    this.setAutoFlip = function (mode) {
        if (!["off", "wobble", "beat", "both"].includes(mode)) mode = "off";
        autoFlip = mode;
        try { localStorage.setItem(STORAGE_KEY_AUTO_FLIP, autoFlip); } catch (e) {}
        this.updateUI();
        if (typeof SoundEffects !== "undefined" && SoundEffects.playClick) SoundEffects.playClick();
        let labels = {
            off: "Auto-Volteo: Desactivado 🛑",
            wobble: "Auto-Volteo: Con el Vaivén 🌊 (Izquierda / Derecha)",
            beat: "Auto-Volteo: En cada Beat ⚡",
            both: "Auto-Volteo: Vaivén + Beat 🔥"
        };
        if (typeof GuiWrapper !== "undefined" && GuiWrapper.showToast) {
            GuiWrapper.showToast(labels[mode] || "Auto-Volteo", "fa-repeat");
        }
        return autoFlip;
    };

    // --- Lente Ojo de Pez Convexo 3D (Fisheye) ---
    this.isFisheyeEnabled = function () { return fisheyeEnabled; };
    this.setFisheyeEnabled = function (enabled) {
        fisheyeEnabled = !!enabled;
        try { localStorage.setItem(STORAGE_KEY_FISHEYE_ENABLED, fisheyeEnabled ? "true" : "false"); } catch (e) {}
        this.updateUI();
        if (typeof SoundEffects !== "undefined" && SoundEffects.playClick) SoundEffects.playClick();
        if (typeof GuiWrapper !== "undefined" && GuiWrapper.showToast) {
            GuiWrapper.showToast(fisheyeEnabled ? "Lente Ojo de Pez 3D: Activado 👁️" : "Lente Ojo de Pez 3D: Desactivado 🛑", "fa-eye");
        }
    };
    this.getFisheyeStrength = function () { return fisheyeStrength; };
    this.setFisheyeStrength = function (val) {
        fisheyeStrength = Math.max(0.05, Math.min(0.50, parseFloat(val) || 0.22));
        try { localStorage.setItem(STORAGE_KEY_FISHEYE_STRENGTH, fisheyeStrength.toFixed(2)); } catch (e) {}
        this.updateUI();
    };
    this.resetFisheyeStrength = function () {
        this.setFisheyeStrength(0.22);
        if (typeof SoundEffects !== "undefined" && SoundEffects.playClick) SoundEffects.playClick();
        if (typeof GuiWrapper !== "undefined" && GuiWrapper.showToast) {
            GuiWrapper.showToast("Curvatura Fisheye restablecida al 22%", "fa-rotate-left");
        }
    };

    this.isShockwavesEnabled = function () { return shockwavesEnabled; };
    this.setShockwavesEnabled = function (enabled) {
        shockwavesEnabled = !!enabled;
        if (!shockwavesEnabled) {
            shockwaves = [];
        }
        try { localStorage.setItem(STORAGE_KEY_SHOCKWAVES, shockwavesEnabled ? "true" : "false"); } catch (e) {}
        this.updateUI();
        if (typeof SoundEffects !== "undefined" && SoundEffects.playClick) SoundEffects.playClick();
        if (typeof GuiWrapper !== "undefined" && GuiWrapper.showToast) {
            GuiWrapper.showToast(shockwavesEnabled ? "Ondas Circulares en Drops: Activadas 💫" : "Ondas Circulares: Desactivadas 🛑", "fa-circle-notch");
        }
    };

    this.getShowParticles = function () { return showParticles; };
    this.setShowParticles = function (show) {
        showParticles = !!show;
        try { localStorage.setItem(STORAGE_KEY_PARTICLES, showParticles ? "true" : "false"); } catch (e) {}
        this.updateUI();
        this.applyParticlesVisibility();
        if (typeof SoundEffects !== "undefined" && SoundEffects.playClick) SoundEffects.playClick();
        if (typeof GuiWrapper !== "undefined" && GuiWrapper.showToast) {
            GuiWrapper.showToast(showParticles ? "Partículas Aura: Activadas ✨" : "Partículas Aura: Desactivadas 🌌", "fa-sparkles");
        }
    };

    this.applyParticlesVisibility = function () {
        let isAura = (typeof VisualizerModeManager !== "undefined" && VisualizerModeManager.getMode() === "aura");
        if (isAura) {
            if (typeof Particles !== "undefined") {
                if (showParticles) {
                    if (typeof Particles.setEnabled === "function") {
                        Particles.setEnabled(true);
                    }
                    if (typeof Particles.setTriangleVisible === "function") {
                        Particles.setTriangleVisible(true);
                    }
                    if (typeof Particles.reseedParticles === "function") {
                        Particles.reseedParticles();
                    }
                } else {
                    if (typeof Particles.setTriangleVisible === "function") {
                        Particles.setTriangleVisible(false);
                    }
                    if (typeof Renderer !== "undefined" && typeof Renderer.clear === "function") {
                        Renderer.clear();
                    }
                }
            }
        }
    };

    // Soporte para silueta / imagen personalizada opcional
    this.isUseSongCover = function () { return useSongCover; };
    this.setUseSongCover = function (enabled) {
        useSongCover = !!enabled;
        try { localStorage.setItem(STORAGE_KEY_USE_COVER, useSongCover ? "true" : "false"); } catch (e) {}
        this.updateUI();
        if (typeof SoundEffects !== "undefined" && SoundEffects.playClick) SoundEffects.playClick();
        if (typeof GuiWrapper !== "undefined" && GuiWrapper.showToast) {
            GuiWrapper.showToast(useSongCover ? "Imagen: Carátula de la Canción 💿" : "Imagen: Silueta Personalizada 🖼️", "fa-image");
        }
    };

    this.hasCustomAuraImage = function () {
        return !!(customAuraImg && customAuraLoaded);
    };

    this.getCustomAuraImageName = function () {
        return customAuraName;
    };

    this.setCustomAuraImage = async function (fileOrUrl, saveToDb = true, optionalName = null) {
        let url = "";
        let name = optionalName || "Silueta Personalizada";

        if (fileOrUrl instanceof File || fileOrUrl instanceof Blob) {
            name = fileOrUrl.name || "silueta_personalizada";
            if (saveToDb && typeof CustomMediaStorage !== "undefined") {
                try {
                    let res = await CustomMediaStorage.saveMedia("custom_aura_img", fileOrUrl, { name: name });
                    url = res.url;
                } catch (e) {
                    url = URL.createObjectURL(fileOrUrl);
                }
            } else {
                url = URL.createObjectURL(fileOrUrl);
            }
        } else if (typeof fileOrUrl === "string") {
            url = fileOrUrl;
        }

        if (!url) return;

        customAuraUrl = url;
        customAuraName = name;
        customAuraLoaded = false;

        let img = new Image();
        img.onload = () => {
            customAuraLoaded = true;
            customAuraImg = img;
            useSongCover = false;
            try { localStorage.setItem(STORAGE_KEY_USE_COVER, "false"); } catch (e) {}
            this.updateUI();
            if (typeof Particles !== "undefined" && Particles.refreshAvatarTexture) {
                Particles.refreshAvatarTexture();
            }
            if (typeof GuiWrapper !== "undefined" && GuiWrapper.showToast) {
                GuiWrapper.showToast("Silueta personalizada cargada con éxito 👻", "fa-check");
            }
        };
        img.onerror = () => {
            customAuraLoaded = false;
            customAuraImg = null;
        };
        img.src = url;
    };

    this.clearCustomAuraImage = async function () {
        customAuraImg = null;
        customAuraLoaded = false;
        customAuraName = null;
        customAuraUrl = null;
        useSongCover = true;
        try { localStorage.setItem(STORAGE_KEY_USE_COVER, "true"); } catch (e) {}

        if (typeof CustomMediaStorage !== "undefined") {
            try {
                await CustomMediaStorage.deleteMedia("custom_aura_img");
            } catch (e) {}
        }

        this.updateUI();
        if (typeof Particles !== "undefined" && Particles.refreshAvatarTexture) {
            Particles.refreshAvatarTexture();
        }
        if (typeof GuiWrapper !== "undefined" && GuiWrapper.showToast) {
            GuiWrapper.showToast("Restaurado a carátula de la música 💿", "fa-rotate-left");
        }
    };

    // Sincronización con la interfaz de usuario
    this.updateUI = function () {
        const switchAura = document.getElementById("switch-aura-enabled");
        if (switchAura) switchAura.checked = auraEnabled;

        const auraSettingsBox = document.getElementById("aura-options-subgroup");
        if (auraSettingsBox) {
            auraSettingsBox.style.display = auraEnabled ? "flex" : "none";
        }

        const colorBtns = document.querySelectorAll(".aura-color-btn");
        colorBtns.forEach(btn => {
            const m = btn.getAttribute("data-acolor");
            btn.classList.toggle("active", m === colorMode);
        });

        const customPicker = document.getElementById("aura-custom-color-picker");
        if (customPicker) {
            customPicker.style.display = (colorMode === "custom") ? "flex" : "none";
        }
        const colorInput = document.getElementById("aura-custom-color-input");
        const colorLabel = document.getElementById("aura-custom-color-label");
        if (colorInput) colorInput.value = customColor;
        if (colorLabel) colorLabel.textContent = customColor.toUpperCase();

        const sliderScale = document.getElementById("slider-aura-scale");
        const labelScale = document.getElementById("val-aura-scale");
        if (sliderScale) sliderScale.value = Math.round(imageScale * 100);
        if (labelScale) labelScale.textContent = `${Math.round(imageScale * 100)}%`;

        const sliderBounce = document.getElementById("slider-aura-bounce");
        const labelBounce = document.getElementById("val-aura-bounce");
        if (sliderBounce) sliderBounce.value = Math.round(bounceStrength * 100);
        if (labelBounce) labelBounce.textContent = `${Math.round(bounceStrength * 100)}%`;

        const sliderThickness = document.getElementById("slider-aura-thickness");
        const labelThickness = document.getElementById("val-aura-thickness");
        if (sliderThickness) sliderThickness.value = Math.round(auraThickness * 100);
        if (labelThickness) labelThickness.textContent = `${Math.round(auraThickness * 100)}%`;

        const sliderSpeed = document.getElementById("slider-aura-speed");
        const labelSpeed = document.getElementById("val-aura-speed");
        if (sliderSpeed) sliderSpeed.value = Math.round(auraSpeed * 100);
        if (labelSpeed) {
            let pct = Math.round(auraSpeed * 100);
            let xMult = (auraSpeed).toFixed(1);
            if (pct === 0) {
                labelSpeed.textContent = "0% (Pausa ⏸️)";
            } else {
                labelSpeed.textContent = `${pct}% (${xMult}x)`;
            }
        }
        const speedChips = document.querySelectorAll(".aura-speed-chip");
        speedChips.forEach(chip => {
            let s = parseFloat(chip.getAttribute("data-speed"));
            chip.classList.toggle("active", Math.abs(s - auraSpeed) < 0.05);
        });

        // Chips de Estilo de Aura (Neón Eléctrico vs Fuego Vivo)
        const styleChips = document.querySelectorAll(".aura-style-chip");
        styleChips.forEach(chip => {
            const s = chip.getAttribute("data-style");
            chip.classList.toggle("active", s === auraStyle);
        });
        const valAuraStyle = document.getElementById("val-aura-style");
        if (valAuraStyle) {
            valAuraStyle.textContent = (auraStyle === "flame") ? "Fuego Vivo 🔥" : "Neón Eléctrico ⚡";
        }

        const switchShock = document.getElementById("switch-aura-shockwaves");
        if (switchShock) switchShock.checked = shockwavesEnabled;

        const switchParts = document.getElementById("switch-aura-particles");
        if (switchParts) switchParts.checked = showParticles;

        if (typeof Particles !== "undefined") {
            if (Particles.getMode) {
                let curPMode = Particles.getMode();
                let auraChips = document.querySelectorAll(".aura-particle-chip");
                auraChips.forEach(chip => {
                    let mode = chip.getAttribute("data-pmode");
                    chip.classList.toggle("active", mode === curPMode);
                });
            }
            if (Particles.updateUI) {
                Particles.updateUI();
            }
        }

        if (typeof Background !== "undefined" && Background.updateSolidColorUI) {
            Background.updateSolidColorUI();
        }
        if (typeof Background !== "undefined" && Background.updateVhsUI) {
            Background.updateVhsUI();
        }

        // Chips de modo de frecuencia (Bajos & 808 vs Toda la Música)
        if (typeof VisualizerFrequencyManager !== "undefined") {
            VisualizerFrequencyManager.updateUI();
        } else {
            const freqChips = document.querySelectorAll(".aura-freq-chip");
            freqChips.forEach(chip => {
                const m = chip.getAttribute("data-freqmode");
                chip.classList.toggle("active", m === freqMode);
            });
            const valFreq = document.getElementById("val-aura-freq-mode");
            if (valFreq) {
                valFreq.textContent = (freqMode === "full") ? "Toda la Música 🌐" : "Bajos & 808 🔊";
            }
        }

        // UI de silueta / medio personalizado
        const chipCustom = document.getElementById("custom-aura-status-chip");
        const nameCustom = document.getElementById("custom-aura-name");
        const btnResetCustom = document.getElementById("btn-clear-custom-aura");
        const thumbCustom = document.getElementById("custom-aura-thumb-img");
        const thumbCover = document.getElementById("custom-aura-thumb-cover");

        const hasCustom = !!(customAuraImg && customAuraLoaded);
        if (chipCustom) chipCustom.style.display = (hasCustom && !useSongCover) ? "inline-flex" : "none";
        if (btnResetCustom) btnResetCustom.style.display = hasCustom ? "inline-flex" : "none";
        if (nameCustom) {
            nameCustom.textContent = (!useSongCover && hasCustom) ? (customAuraName || "Silueta Activa") : "Carátula de la Canción (Predeterminado)";
        }
        if (thumbCustom && thumbCover) {
            if (!useSongCover && hasCustom && customAuraUrl) {
                thumbCustom.style.display = "block";
                thumbCover.style.display = "none";
                thumbCustom.src = customAuraUrl;
            } else {
                thumbCustom.style.display = "none";
                thumbCover.style.display = "flex";
            }
        }

        // Inclinación 3D (Tilt)
        const switchTilt = document.getElementById("switch-aura-tilt");
        if (switchTilt) switchTilt.checked = tiltEnabled;

        const tiltControls = document.getElementById("aura-tilt-controls");
        if (tiltControls) tiltControls.style.display = tiltEnabled ? "flex" : "none";

        const tiltChips = document.querySelectorAll(".aura-tilt-chip");
        tiltChips.forEach(chip => {
            const m = chip.getAttribute("data-tilt");
            chip.classList.toggle("active", m === tiltMode);
        });

        const sliderTiltAngle = document.getElementById("slider-aura-tilt-angle");
        const valTiltAngle = document.getElementById("val-aura-tilt-angle");
        if (sliderTiltAngle) sliderTiltAngle.value = Math.round(tiltAngle);
        if (valTiltAngle) {
            let rounded = Math.round(tiltAngle);
            valTiltAngle.textContent = rounded > 0 ? `+${rounded}°` : `${rounded}°`;
        }

        const chipFlip = document.getElementById("chip-aura-flip");
        if (chipFlip) chipFlip.classList.toggle("active", !!flipH);

        const autoFlipChips = document.querySelectorAll(".aura-autoflip-chip");
        autoFlipChips.forEach(chip => {
            const m = chip.getAttribute("data-autoflip");
            chip.classList.toggle("active", m === autoFlip);
        });
        const valAutoFlip = document.getElementById("val-aura-autoflip");
        if (valAutoFlip) {
            let labels = {
                off: "Desactivado 🛑",
                wobble: "Vaivén 🌊",
                beat: "En cada Beat ⚡",
                both: "Vaivén + Beat 🔥"
            };
            valAutoFlip.textContent = labels[autoFlip] || "Desactivado";
        }

        // Lente Ojo de Pez Convexo 3D (Fisheye)
        const switchFisheye = document.getElementById("switch-aura-fisheye");
        if (switchFisheye) switchFisheye.checked = fisheyeEnabled;

        const fisheyeControls = document.getElementById("aura-fisheye-controls");
        if (fisheyeControls) fisheyeControls.style.display = fisheyeEnabled ? "flex" : "none";

        const sliderFisheye = document.getElementById("slider-aura-fisheye");
        const valFisheye = document.getElementById("val-aura-fisheye");
        if (sliderFisheye) sliderFisheye.value = Math.round(fisheyeStrength * 100);
        if (valFisheye) valFisheye.textContent = `${Math.round(fisheyeStrength * 100)}%`;
    };

    // Obtener color activo del aura sincronizado con el tema / color custom de la app
    function getAuraColor() {
        let curKey = (typeof ThemePresets !== "undefined" && ThemePresets.getCurrentKey) ? ThemePresets.getCurrentKey() : "trap";
        if (curKey === "rainbow") {
            chameleonHue = (chameleonHue + 0.8) % 360;
            return {
                core: `hsl(${chameleonHue}, 100%, 65%)`,
                plasma: `hsl(${(chameleonHue + 35) % 360}, 100%, 75%)`,
                glow: `hsla(${chameleonHue}, 100%, 55%, 0.85)`
            };
        }
        let curTheme = (typeof ThemePresets !== "undefined" && ThemePresets.getCurrentTheme) ? ThemePresets.getCurrentTheme() : null;
        let primary = curTheme ? (curTheme.primary || "#00f2fe") : "#00f2fe";
        let secondary = curTheme ? (curTheme.secondary || "#ffffff") : "#ffffff";
        let glow = curTheme ? (curTheme.glow || primary) : "rgba(0, 242, 254, 0.85)";
        return {
            core: primary,
            plasma: secondary,
            glow: glow
        };
    }

    function hexToRgba(hex, alpha) {
        if (!hex || typeof hex !== "string") return `rgba(0, 230, 118, ${alpha})`;
        let clean = hex.replace("#", "");
        if (clean.length === 3) clean = clean.split("").map(c => c + c).join("");
        if (clean.length === 6) {
            let r = parseInt(clean.substring(0, 2), 16) || 0;
            let g = parseInt(clean.substring(2, 4), 16) || 230;
            let b = parseInt(clean.substring(4, 6), 16) || 118;
            return `rgba(${r}, ${g}, ${b}, ${alpha})`;
        }
        return hex;
    }

    function lightenColor(color, percent) {
        if (!color || typeof color !== "string") return "#ffffff";
        if (color.startsWith("rgb") || color.startsWith("hsl")) return "#ffffff";
        let clean = color.replace("#", "");
        if (clean.length === 3) clean = clean.split("").map(c => c + c).join("");
        let num = parseInt(clean, 16);
        if (isNaN(num)) return "#ffffff";
        let r = Math.min(255, Math.floor(((num >> 16) & 255) + (255 - ((num >> 16) & 255)) * (percent / 100)));
        let g = Math.min(255, Math.floor(((num >> 8) & 255) + (255 - ((num >> 8) & 255)) * (percent / 100)));
        let b = Math.min(255, Math.floor((num & 255) + (255 - (num & 255)) * (percent / 100)));
        return `rgb(${r}, ${g}, ${b})`;
    }

    function darkenColor(color, percent) {
        if (!color || typeof color !== "string") return "rgba(0, 0, 0, 0.65)";
        if (color.startsWith("rgb") || color.startsWith("hsl")) return "rgba(0, 0, 0, 0.65)";
        let clean = color.replace("#", "");
        if (clean.length === 3) clean = clean.split("").map(c => c + c).join("");
        let num = parseInt(clean, 16);
        if (isNaN(num)) return "rgba(0, 0, 0, 0.65)";
        let r = Math.max(0, Math.floor(((num >> 16) & 255) * (1 - percent / 100)));
        let g = Math.max(0, Math.floor(((num >> 8) & 255) * (1 - percent / 100)));
        let b = Math.max(0, Math.floor((num & 255) * (1 - percent / 100)));
        return `rgb(${r}, ${g}, ${b})`;
    }

    // Paleta de Fuego Vivo que adapta cualquier selección de color (Trap, Cian, Phonk, Custom, etc.)
    function getFlameColors(auraColor) {
        let curKey = (typeof ThemePresets !== "undefined" && ThemePresets.getCurrentKey) ? ThemePresets.getCurrentKey() : "trap";
        if (curKey === "rainbow") {
            let h = chameleonHue;
            return {
                core: `hsl(${h}, 100%, 58%)`,
                plasma: `hsl(${(h + 25) % 360}, 100%, 72%)`,
                heat: `hsl(${h}, 100%, 93%)`,
                outer: `hsl(${(h + 330) % 360}, 100%, 36%)`,
                glow: `hsla(${h}, 100%, 55%, 0.90)`,
                sparks: `hsl(${h}, 100%, 80%)`
            };
        }

        let hex = auraColor.core || "#00f2fe";
        // Si el tema activo es Trap Nation (#fffc00 amarillo base, #ff4800 secundario naranja)
        if (curKey === "trap" || (typeof hex === "string" && hex.toLowerCase() === "#fffc00")) {
            return {
                core: "#ff5500", // Fuego vivo Dragon Trap
                plasma: "#ffaa00",
                heat: "#ffffff",
                outer: "#8a0000",
                glow: "rgba(255, 85, 0, 0.85)",
                sparks: "#ffe600"
            };
        }

        return {
            core: hex,
            plasma: auraColor.plasma || lightenColor(hex, 30),
            heat: lightenColor(hex, 68), // blanco-incandescente
            outer: darkenColor(hex, 48), // profundidad oscura
            glow: auraColor.glow || hexToRgba(hex, 0.85),
            sparks: lightenColor(hex, 45)
        };
    }

    function initFlameEmbers() {
        flameEmbers = [];
        for (let i = 0; i < MAX_FLAME_EMBERS; i++) {
            flameEmbers.push(createFlameEmber(true));
        }
    }

    function createFlameEmber(randomAge) {
        let isBokeh = Math.random() < 0.28;
        let maxLife = 50 + Math.random() * 65;
        return {
            x: 0,
            y: 0,
            vx: (Math.random() - 0.5) * 1.6,
            vy: - (1.4 + Math.random() * 2.8),
            size: isBokeh ? (3.5 + Math.random() * 4.2) : (1.4 + Math.random() * 2.5),
            baseAlpha: isBokeh ? (0.28 + Math.random() * 0.32) : (0.55 + Math.random() * 0.40),
            life: randomAge ? Math.floor(Math.random() * maxLife) : 0,
            maxLife: maxLife,
            isBokeh: isBokeh,
            seed: Math.random() * 100,
            colorType: Math.random()
        };
    }

    function drawFlameEmbers(ctx, cx, cy, drawW, drawH, flameColors, bassBounce, resMult, time) {
        if (flameEmbers.length === 0) {
            initFlameEmbers();
        }

        ctx.save();
        ctx.globalCompositeOperation = "screen";

        let boundW = drawW * 0.95;
        let boundH = drawH * 0.95;

        for (let i = 0; i < flameEmbers.length; i++) {
            let e = flameEmbers[i];
            e.life++;

            if (e.life >= e.maxLife || e.y < -50 || e.x < -50 || e.x > window.innerWidth + 50) {
                e.life = 0;
                e.maxLife = 50 + Math.random() * 65;
                let angle = Math.random() * Math.PI * 2;
                let radX = (boundW / 2) * (0.75 + Math.random() * 0.42);
                let radY = (boundH / 2) * (0.70 + Math.random() * 0.45);
                e.x = cx + Math.cos(angle) * radX;
                e.y = cy + Math.sin(angle) * radY;
                e.vx = (Math.random() - 0.5) * 1.6 * resMult;
                e.vy = - (1.3 + Math.random() * 2.5 + bassBounce * 4.0) * resMult;
                e.seed = Math.random() * 100;
            }

            e.x += e.vx + Math.sin(time * 3.4 + e.seed) * 0.9 * resMult;
            e.y += e.vy * (1.0 + bassBounce * 0.55);

            let progress = e.life / e.maxLife;
            let fade = Math.sin(progress * Math.PI);
            let curAlpha = e.baseAlpha * fade * Math.min(1.0, 0.75 + bassBounce * 0.5);

            if (curAlpha <= 0.01) continue;

            let emberColor;
            if (e.colorType < 0.25) {
                emberColor = flameColors.heat;
            } else if (e.colorType < 0.65) {
                emberColor = flameColors.sparks;
            } else if (e.colorType < 0.88) {
                emberColor = flameColors.core;
            } else {
                emberColor = flameColors.plasma;
            }

            ctx.shadowColor = emberColor;
            ctx.shadowBlur = (e.isBokeh ? 14 : 7) * resMult;
            ctx.fillStyle = emberColor;
            ctx.globalAlpha = curAlpha;

            ctx.beginPath();
            ctx.arc(e.x, e.y, Math.max(1, e.size * resMult), 0, Math.PI * 2);
            ctx.fill();
        }

        ctx.restore();
    }

    let lastShockwaveTime = 0;
    // Disparar onda de choque en drops y beats fuertes
    function triggerShockwave(mult, cx, cy, baseRadius, color) {
        let now = performance.now();
        if (now - lastShockwaveTime < 160) return;
        lastShockwaveTime = now;
        if (shockwaves.length >= 6) return;
        shockwaves.push({
            cx: cx,
            cy: cy,
            radius: baseRadius * 0.95,
            maxRadius: baseRadius * 2.8,
            alpha: Math.min(0.90, 0.50 + (mult - 1.0) * 0.60),
            speed: (4.0 + mult * 5.0),
            color: color
        });
    }

    // Bucle Principal de Renderizado 60 FPS
    let drawCallback = function (spectrum, multiplier, fullMultiplier) {
        if (typeof VisualizerModeManager === "undefined" || VisualizerModeManager.getMode() !== "aura") {
            return;
        }

        let ctx = Canvas.context;
        if (!ctx) return;

        let w = window.innerWidth;
        let h = window.innerHeight;
        let minDim = Math.min(w, h);
        let resMult = (typeof Util !== "undefined" && Util.getResolutionMultiplier) ? Util.getResolutionMultiplier() : 1;

        // Selección de frecuencia: Bajos 808 (Predeterminado) o Toda la Música (Full Spectrum)
        let isFull = (typeof VisualizerFrequencyManager !== "undefined")
            ? VisualizerFrequencyManager.isFull()
            : (freqMode === "full");
        let rawMult = multiplier;
        if (isFull) {
            rawMult = (fullMultiplier !== undefined && fullMultiplier !== null)
                ? fullMultiplier
                : (typeof Nodes !== "undefined" && Nodes.getFullMultiplier ? Nodes.getFullMultiplier() : multiplier);
        }
        let targetMult = (rawMult !== undefined && rawMult !== null) ? rawMult : 1.0;
        smoothedMultiplier += (targetMult - smoothedMultiplier) * 0.35;

        let deltaMult = targetMult - prevMultiplier;
        prevMultiplier = targetMult;

        let auraColor = getAuraColor();

        // Rebote sísmico del tamaño de la imagen en el centro ("agrandarse con la música")
        // Ataque instantáneo en los golpes de beat/kick y mayor rango de expansión elástica
        let kickImpulse = Math.max(0, deltaMult) * (isFull ? 0.75 : 0.65);
        let threshold = isFull ? 0.28 : 0.26;
        let beatEnergy = Math.max(0, smoothedMultiplier - threshold);
        let punchCurve = Math.pow(beatEnergy, 1.15);
        let bassBounce = (punchCurve * 0.38 + kickImpulse) * bounceStrength;
        let currentScale = imageScale * (1.0 + bassBounce);

        // Centro fijo del visualizador (la imagen pulsa y se agranda desde el centro sin desplazarse)
        let cx = w / 2;
        let cy = h / 2;

        // Obtener la imagen actual a dibujar (carátula de la canción, silueta custom o emblema)
        let media = getActiveMedia();
        if (!media) return;

        // Calcular dimensiones preservando relación de aspecto (contain)
        let natW = media.isVid ? (media.el.videoWidth || 1) : (media.el.naturalWidth || media.el.width || 1);
        let natH = media.isVid ? (media.el.videoHeight || 1) : (media.el.naturalHeight || media.el.height || 1);
        let maxBoxSize = minDim * 0.48 * currentScale;

        let aspect = natW / natH;
        let drawW, drawH;
        if (aspect >= 1) {
            drawW = maxBoxSize;
            drawH = maxBoxSize / aspect;
        } else {
            drawH = maxBoxSize;
            drawW = maxBoxSize * aspect;
        }

        let x = cx - drawW / 2;
        let y = cy - drawH / 2;

        if (typeof Particles !== "undefined" && Particles.updateOccluder) {
            Particles.updateOccluder(media.el, drawW, drawH, false);
        }

        // Disparar ondas de choque en drops y beats fuertes (sensible y dinámico)
        let isHardHit = (deltaMult > 0.04 && targetMult > 1.07) || (targetMult > 1.20 && deltaMult > 0.02);
        if (shockwavesEnabled && isHardHit) {
            triggerShockwave(targetMult, cx, cy, Math.max(drawW, drawH) * 0.48, auraColor.core);
        }

        ctx.save();

        // 1. Ondas de Choque Expansivas
        if (shockwavesEnabled && shockwaves.length > 0) {
            drawShockwaves(ctx, resMult);
        }

        // 1. Inclinación 3D (Tilt)
        let currentTiltAngle = 0;
        if (tiltEnabled) {
            if (tiltMode === "wobble") {
                let t = performance.now() * 0.0018;
                currentTiltAngle = Math.sin(t) * Math.abs(tiltAngle) + Math.sin(t * 2.2) * (deltaMult * 12);
            } else if (tiltMode === "left") {
                currentTiltAngle = -Math.abs(tiltAngle);
            } else if (tiltMode === "right") {
                currentTiltAngle = Math.abs(tiltAngle);
            } else {
                currentTiltAngle = tiltAngle;
            }
        }

        // 2. Auto-Volteo Dinámico Izquierda / Derecha al Moverse
        if (autoFlip === "wobble" || autoFlip === "both") {
            if (tiltMode === "wobble") {
                // Cuando se inclina o se mueve hacia la derecha -> mirar a la derecha (+1)
                // Cuando se inclina o se mueve hacia la izquierda -> mirar a la izquierda (-1)
                if (currentTiltAngle > 0.6) {
                    targetFlipSign = 1.0;
                } else if (currentTiltAngle < -0.6) {
                    targetFlipSign = -1.0;
                }
            } else if (tiltMode === "left") {
                targetFlipSign = -1.0;
            } else if (tiltMode === "right") {
                targetFlipSign = 1.0;
            } else if (tiltMode === "custom") {
                if (tiltAngle < -1.0) targetFlipSign = -1.0;
                else if (tiltAngle > 1.0) targetFlipSign = 1.0;
            }
        }

        if (autoFlip === "beat" || autoFlip === "both") {
            let isBeatHit = (deltaMult > 0.045 && targetMult > 1.08) || (targetMult > 1.22 && deltaMult > 0.025);
            let now = performance.now();
            if (isBeatHit && (now - lastBeatFlipTime > 220)) {
                lastBeatFlipTime = now;
                targetFlipSign = -targetFlipSign;
            }
        }

        if (autoFlip === "off") {
            targetFlipSign = 1.0;
        }

        // Giro 3D suave y elástico
        currentFlipScale += (targetFlipSign - currentFlipScale) * 0.28;
        if (Math.abs(targetFlipSign - currentFlipScale) < 0.008) {
            currentFlipScale = targetFlipSign;
        }

        let effectiveScaleX = currentFlipScale * (flipH ? -1 : 1);
        let needsTransform = (currentTiltAngle !== 0) || (Math.abs(effectiveScaleX - 1.0) > 0.005);

        if (needsTransform) {
            ctx.save();
            ctx.translate(cx, cy);
            if (currentTiltAngle !== 0) {
                ctx.rotate((currentTiltAngle * Math.PI) / 180);
            }
            if (Math.abs(effectiveScaleX - 1.0) > 0.005) {
                ctx.scale(effectiveScaleX, 1);
            }
            ctx.translate(-cx, -cy);
        }

        // 2. Aura de Silueta: Fuego Vivo 🔥 o Neón Eléctrico ⚡ (si está activada en ajustes)
        if (auraEnabled) {
            if (auraStyle === "flame") {
                drawFlameSilhouetteAura(ctx, media.el, cx, cy, x, y, drawW, drawH, auraColor, bassBounce, resMult);
            } else {
                drawSilhouetteAura(ctx, media.el, cx, cy, x, y, drawW, drawH, auraColor, bassBounce, resMult);
            }
        }

        // 3. Dibujar la Imagen Central Limpia y Nítida (preservando transparencia si es PNG)
        ctx.save();
        ctx.filter = "none";
        ctx.globalCompositeOperation = "source-over";
        ctx.shadowColor = "transparent";
        ctx.shadowBlur = 0;
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = 0;
        ctx.globalAlpha = 1.0;
        if (fisheyeEnabled) {
            renderFisheyeSlice(ctx, media.el, x, y, drawW, drawH, fisheyeStrength, bassBounce);
        } else {
            ctx.drawImage(media.el, x, y, drawW, drawH);
        }
        ctx.restore();

        if (needsTransform) {
            ctx.restore();
        }

        ctx.restore();
    };

    // Obtener el medio actual: PRIORIZAR círculo personalizado si el usuario lo subió, o silueta de aura, o carátula
    function getActiveMedia() {
        let isVid = false;
        let el = null;

        // 1. PRIORIDAD MÁXIMA: Si el usuario configuró un Círculo Central Personalizado en ajustes
        if (typeof Emblem !== "undefined" && Emblem.hasCustomEmblem && Emblem.hasCustomEmblem()) {
            let custom = (typeof Emblem.getCustomEmblemMedia === "function") ? Emblem.getCustomEmblemMedia() : null;
            if (custom && custom.el) {
                return custom;
            }
            if (Emblem.customEmblemImg && (Emblem.customEmblemImg.naturalWidth > 0 || Emblem.customEmblemImg.complete)) {
                return { el: Emblem.customEmblemImg, isVid: false };
            }
            if (Emblem.customEmblemVideo && Emblem.customEmblemVideo.readyState >= 2) {
                return { el: Emblem.customEmblemVideo, isVid: true };
            }
        }

        // 2. Si el usuario configuró una silueta propia de Aura y la activó
        if (!useSongCover && customAuraImg && customAuraLoaded) {
            return { el: customAuraImg, isVid: false };
        }

        // 3. Por defecto: carátula de la música actual
        if (typeof Emblem !== "undefined") {
            if (Emblem.getCoverImage) {
                el = Emblem.getCoverImage();
            }
            if (!el && Emblem.defaultImage && Emblem.defaultImage.complete) {
                el = Emblem.defaultImage;
            }
        }

        if (el && (isVid || (el.complete && (el.naturalWidth > 0 || el.width > 0)))) {
            return { el, isVid };
        }
        return null;
    }
    this.getActiveMedia = getActiveMedia;

    // Caché de perfil de silueta por ray-marching exterior (72 rayos radiales)
    let contourProfileCache = new WeakMap();

    function getContourProfile(imgEl) {
        if (!imgEl) return null;
        if (contourProfileCache.has(imgEl)) {
            return contourProfileCache.get(imgEl);
        }

        let numRays = 72;
        let radii = new Float32Array(numRays);
        for (let i = 0; i < numRays; i++) radii[i] = 0.46;

        try {
            let sw = 96;
            let sh = 96;
            let c = document.createElement("canvas");
            c.width = sw;
            c.height = sh;
            let sctx = c.getContext("2d", { willReadFrequently: true });
            sctx.drawImage(imgEl, 0, 0, sw, sh);
            let imgData = sctx.getImageData(0, 0, sw, sh);
            let data = imgData.data;

            let cx = sw / 2;
            let cy = sh / 2;

            for (let i = 0; i < numRays; i++) {
                let angle = (i / numRays) * Math.PI * 2;
                let cosA = Math.cos(angle);
                let sinA = Math.sin(angle);
                let foundR = 0.16;

                // Escaneo desde el exterior hacia el centro para encontrar el borde exterior real del personaje
                let maxSteps = Math.floor(Math.min(sw, sh) * 0.49);
                for (let step = maxSteps; step >= 6; step--) {
                    let px = Math.round(cx + cosA * step);
                    let py = Math.round(cy + sinA * step);
                    if (px >= 0 && px < sw && py >= 0 && py < sh) {
                        let idx = (py * sw + px) * 4;
                        let alpha = data[idx + 3];
                        if (alpha > 40) {
                            foundR = step / (sw / 2);
                            break;
                        }
                    }
                }
                radii[i] = Math.max(0.18, Math.min(0.98, foundR));
            }
        } catch (e) {
            console.warn("Could not extract image contour profile, using fallback profile:", e);
        }

        contourProfileCache.set(imgEl, radii);
        return radii;
    }

    function sampleRadius(radii, angle) {
        if (!radii || radii.length === 0) return 0.46;
        let twoPi = Math.PI * 2;
        let norm = ((angle % twoPi) + twoPi) % twoPi;
        let idx = (norm / twoPi) * radii.length;
        let i0 = Math.floor(idx) % radii.length;
        let i1 = (i0 + 1) % radii.length;
        let frac = idx - Math.floor(idx);
        return radii[i0] * (1 - frac) + radii[i1] * frac;
    }

    // Traza un contorno fractal de fuego vivo que abraza la silueta completa a 60 FPS (cero lag)
    function traceFractalFlameContour(ctx, cx, cy, drawW, drawH, radii, baseReach, rippleAmp, time, phase, auraSpeed, resMult) {
        let numPoints = 144;
        let twoPi = Math.PI * 2;
        let t = time * auraSpeed;

        ctx.beginPath();
        for (let i = 0; i <= numPoints; i++) {
            let angle = (i % numPoints) * (twoPi / numPoints);
            let cosA = Math.cos(angle);
            let sinA = Math.sin(angle);

            let rBase = sampleRadius(radii, angle) * (drawW * 0.5);

            // 5 armónicos sinusoidales entrelazados que reproducen exactamente la textura de fuego líquido/fractal
            let w1 = Math.sin(angle * 7.0 + t * 4.2 + phase);
            let w2 = Math.cos(angle * 14.0 - t * 5.8 + phase * 1.4);
            let w3 = Math.sin(angle * 24.0 + t * 8.6);
            let w4 = Math.cos(angle * 42.0 - t * 12.5);
            let w5 = Math.sin(angle * 70.0 + t * 18.0);
            let noise = (w1 * 0.36 + w2 * 0.28 + w3 * 0.18 + w4 * 0.11 + w5 * 0.07);

            // Convección ascendente natural (el calor sube suavemente en cabeza y hombros sin deformar el contorno)
            let upward = (sinA < 0) ? (1.0 + Math.pow(-sinA, 1.25) * 0.45) : 0.82;
            let liftY = (sinA < 0) ? Math.pow(-sinA, 1.2) * (baseReach * 0.28) : 0;

            let dist = rBase + baseReach + (noise * rippleAmp * upward);
            let px = cx + cosA * dist;
            let py = cy + sinA * dist * (drawH / drawW) - liftY;

            if (i === 0) {
                ctx.moveTo(px, py);
            } else {
                ctx.lineTo(px, py);
            }
        }
        ctx.closePath();
    }

    // Dibujar el Aura de Fuego Vivo contorneando toda la silueta con su textura fractal hirviente a 60 FPS
    function drawFlameSilhouetteAura(ctx, imgEl, cx, cy, x, y, drawW, drawH, auraColor, bassBounce, resMult) {
        let time = performance.now() * 0.001;

        let flame = getFlameColors(auraColor);
        let radii = getContourProfile(imgEl);

        let coreSilhouette = getSilhouetteBuffer(imgEl, drawW, drawH, "core", auraColor, time);
        let uw = (coreSilhouette && coreSilhouette.usedW) ? coreSilhouette.usedW : drawW;
        let uh = (coreSilhouette && coreSilhouette.usedH) ? coreSilhouette.usedH : drawH;

        ctx.save();
        ctx.filter = "none";

        // =========================================================================
        // CAPA 1: Brillo Interior Suave (Asegura hendiduras transparentes como el interior de la aureola)
        // =========================================================================
        let innerRim = Math.max(1.5, (2.5 * auraThickness + bassBounce * 3.5) * resMult);
        ctx.globalCompositeOperation = "source-over";
        ctx.shadowColor = flame.glow || flame.core;
        ctx.shadowBlur = Math.max(8, (12 * auraThickness + bassBounce * 14) * resMult);
        ctx.globalAlpha = Math.min(0.85, 0.65 + bassBounce * 0.20);
        ctx.drawImage(coreSilhouette, 0, 0, uw, uh, x - innerRim, y, drawW, drawH);
        ctx.drawImage(coreSilhouette, 0, 0, uw, uh, x + innerRim, y, drawW, drawH);
        ctx.drawImage(coreSilhouette, 0, 0, uw, uh, x, y - innerRim, drawW, drawH);
        ctx.drawImage(coreSilhouette, 0, 0, uw, uh, x, y + innerRim, drawW, drawH);

        // =========================================================================
        // CAPA 2: Manto Exterior de Fuego Turbulento (Abraza el contorno completo sin picos gigantes)
        // =========================================================================
        let outBase = (11 * auraThickness + bassBounce * 16 * resMult);
        let outRipple = (6.0 * auraThickness + bassBounce * 8.5 * resMult);

        traceFractalFlameContour(ctx, cx, cy, drawW, drawH, radii, outBase, outRipple, time, 0, auraSpeed, resMult);
        ctx.fillStyle = flame.outer;
        ctx.shadowColor = flame.core;
        ctx.shadowBlur = Math.max(16, (22 * auraThickness + bassBounce * 24) * resMult);
        ctx.globalAlpha = Math.min(0.92, 0.78 + bassBounce * 0.18);
        ctx.fill();

        // =========================================================================
        // CAPA 3: Manto Intermedio de Fuego Neón Sólido (Color Primario Vibrante)
        // =========================================================================
        let midBase = (6.5 * auraThickness + bassBounce * 10 * resMult);
        let midRipple = (3.8 * auraThickness + bassBounce * 5.8 * resMult);

        traceFractalFlameContour(ctx, cx, cy, drawW, drawH, radii, midBase, midRipple, time, 1.8, auraSpeed, resMult);
        ctx.fillStyle = flame.core;
        ctx.shadowColor = flame.plasma;
        ctx.shadowBlur = Math.max(10, (14 * auraThickness + bassBounce * 16) * resMult);
        ctx.globalAlpha = Math.min(0.98, 0.88 + bassBounce * 0.15);
        ctx.fill();

        // =========================================================================
        // CAPA 4: Cresta / Línea de Fuego Incandescente (Borde blanco-calor micro-ondulado)
        // =========================================================================
        let heatBase = (3.0 * auraThickness + bassBounce * 5.0 * resMult);
        let heatRipple = (1.8 * auraThickness + bassBounce * 2.8 * resMult);

        traceFractalFlameContour(ctx, cx, cy, drawW, drawH, radii, heatBase, heatRipple, time, 3.6, auraSpeed, resMult);
        ctx.strokeStyle = flame.heat;
        ctx.lineWidth = Math.max(1.8, (2.6 * auraThickness + bassBounce * 2.2) * resMult);
        ctx.shadowColor = flame.heat;
        ctx.shadowBlur = 8 * resMult;
        ctx.globalAlpha = Math.min(0.95, 0.82 + bassBounce * 0.18);
        ctx.stroke();

        // =========================================================================
        // CAPA 5: Chispas y Orbes Bokeh Espirituales Flotantes ✨🔥
        // =========================================================================
        drawFlameEmbers(ctx, cx, cy, drawW, drawH, flame, bassBounce, resMult, time);

        ctx.restore();
    }

    // Dibujar el Aura de Silueta Eléctrica / Plasma que pasea por todo el contorno a 60 FPS
    function drawSilhouetteAura(ctx, imgEl, cx, cy, x, y, drawW, drawH, auraColor, bassBounce, resMult) {
        let time = performance.now() * 0.001;

        let coreSilhouette = getSilhouetteBuffer(imgEl, drawW, drawH, "core", auraColor, time);
        let travelSilhouette = getSilhouetteBuffer(imgEl, drawW, drawH, "travel", auraColor, time);

        let uw = (coreSilhouette && coreSilhouette.usedW) ? coreSilhouette.usedW : drawW;
        let uh = (coreSilhouette && coreSilhouette.usedH) ? coreSilhouette.usedH : drawH;

        ctx.save();
        ctx.filter = "none";

        // 1. Contorno Neón Base Ultranítido que abraza el cuerpo exacto (sin formas circulares)
        ctx.globalCompositeOperation = "source-over";
        let rimDist = Math.max(1, (1.8 * auraThickness + bassBounce * 2.2) * resMult);
        let rimBlur = Math.max(3, (5 * auraThickness + bassBounce * 8) * resMult);

        ctx.shadowColor = auraColor.core;
        ctx.shadowBlur = rimBlur;
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = 0;
        ctx.globalAlpha = Math.min(1.0, 0.88 + bassBounce * 0.25);

        // 4 direcciones cardinales para abrazar cada borde y hendidura transparente
        ctx.drawImage(coreSilhouette, 0, 0, uw, uh, x - rimDist, y, drawW, drawH);
        ctx.drawImage(coreSilhouette, 0, 0, uw, uh, x + rimDist, y, drawW, drawH);
        ctx.drawImage(coreSilhouette, 0, 0, uw, uh, x, y - rimDist, drawW, drawH);
        ctx.drawImage(coreSilhouette, 0, 0, uw, uh, x, y + rimDist, drawW, drawH);

        // 2. Haz de Luz Eléctrica que Pasea Continuamente por Todo el Contorno
        // El haz viaja dinámicamente alrededor de la silueta en tiempo real a velocidad configurable
        let travelAngle = time * 1.5 * auraSpeed;
        let leadDist = (3.5 * auraThickness + bassBounce * 7.0) * resMult;
        let leadX = Math.cos(travelAngle) * leadDist;
        let leadY = Math.sin(travelAngle) * leadDist;

        ctx.globalCompositeOperation = "screen";
        ctx.shadowColor = auraColor.plasma;
        ctx.shadowBlur = (14 * auraThickness + bassBounce * 16) * resMult;
        ctx.globalAlpha = Math.min(1.0, 0.92 + bassBounce * 0.30);

        let tuw = (travelSilhouette && travelSilhouette.usedW) ? travelSilhouette.usedW : drawW;
        let tuh = (travelSilhouette && travelSilhouette.usedH) ? travelSilhouette.usedH : drawH;

        // Haz principal que lidera el recorrido por el contorno
        ctx.drawImage(travelSilhouette, 0, 0, tuw, tuh, x + leadX, y + leadY, drawW, drawH);

        // Estela secundaria que acompaña el paseo del aura
        let trailAngle = travelAngle - 0.35;
        let trailDist = (2.0 * auraThickness + bassBounce * 4.0) * resMult;
        let trailX = Math.cos(trailAngle) * trailDist;
        let trailY = Math.sin(trailAngle) * trailDist;
        ctx.globalAlpha = Math.min(0.85, 0.65 + bassBounce * 0.25);
        ctx.drawImage(travelSilhouette, 0, 0, tuw, tuh, x + trailX, y + trailY, drawW, drawH);

        // Halo de destello sobre el centro del contorno
        ctx.globalAlpha = Math.min(0.70, 0.50 + bassBounce * 0.30);
        ctx.drawImage(travelSilhouette, 0, 0, tuw, tuh, x, y, drawW, drawH);

        ctx.restore();
    }

    // Ondas de choque circulares en drops
    function drawShockwaves(ctx, resMult) {
        ctx.save();
        ctx.filter = "none";
        for (let i = shockwaves.length - 1; i >= 0; i--) {
            let sw = shockwaves[i];
            sw.radius += sw.speed;
            sw.alpha *= 0.91;

            if (sw.alpha < 0.02 || sw.radius > sw.maxRadius) {
                shockwaves.splice(i, 1);
                continue;
            }

            let scx = (sw.cx !== undefined) ? sw.cx : (window.innerWidth / 2);
            let scy = (sw.cy !== undefined) ? sw.cy : (window.innerHeight / 2);

            ctx.beginPath();
            ctx.arc(scx, scy, sw.radius, 0, Math.PI * 2);
            ctx.strokeStyle = sw.color;
            ctx.globalAlpha = sw.alpha * 0.85;
            ctx.lineWidth = Math.max(2, 3.8 * resMult);
            ctx.shadowColor = sw.color;
            ctx.shadowBlur = 10 * resMult;
            ctx.stroke();
        }
        ctx.restore();
    }

};
