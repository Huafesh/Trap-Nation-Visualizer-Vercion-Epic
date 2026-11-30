/**
 * Trap Nation Visualizer - Avee Triangle (Estrella de Barras & Destello Anamórfico) 🔯✨
 * Motor de Alto Rendimiento 60/120 FPS Zero-Lag:
 * - Renderizado 100% por lotes (Batch Rendering: 1 stroke() y 1 fill() por lado)
 * - Caché de gradientes y texturas offscreen para Destello Anamórfico y Halo de Cristal
 * - Crestas continuas y orgánicas (1 sola cumbre fluida y majestuosa por lado, sin divisiones)
 * - Mapeo acústico calibrado para bajos 808, bombos y agudos Trap
 * - Proyección bidireccional suave: hacia afuera en el espacio y hacia adentro hasta el círculo
 * - Marco triangular neón de precisión y centro de carátula con bisel metálico
 */

let AveeTriangleSpectrum = new function () {

    // Claves de almacenamiento local
    const STORAGE_KEY_PALETTE = "tn_avee_color_mode";
    const STORAGE_KEY_CUSTOM_COLOR = "tn_avee_custom_color";
    const STORAGE_KEY_BAR_HEIGHT = "tn_avee_bar_height";
    const STORAGE_KEY_BAR_COUNT = "tn_avee_bar_count";
    const STORAGE_KEY_LENS_FLARE = "tn_avee_lens_flare";
    const STORAGE_KEY_FLARE_INTENSITY = "tn_avee_flare_intensity";
    const STORAGE_KEY_BIDIRECTIONAL = "tn_avee_bidirectional";
    const STORAGE_KEY_SHOW_EMBLEM = "tn_avee_show_emblem";
    const STORAGE_KEY_GLASS_HALO = "tn_avee_glass_halo";
    const STORAGE_KEY_BASS_BOUNCE = "tn_avee_bass_bounce";
    const STORAGE_KEY_SHOW_PARTICLES = "tn_avee_show_particles";

    // Estado persistente
    let colorPalette = localStorage.getItem(STORAGE_KEY_PALETTE) || "tri_color"; // 'tri_color' | 'theme' | 'chameleon' | 'cyber' | 'toxic' | 'gold' | 'custom'
    let customColor = localStorage.getItem(STORAGE_KEY_CUSTOM_COLOR) || "#00f2fe";
    let barHeightMultiplier = parseFloat(localStorage.getItem(STORAGE_KEY_BAR_HEIGHT)) || 1.15;
    let barCount = parseInt(localStorage.getItem(STORAGE_KEY_BAR_COUNT), 10) || 36;
    let lensFlareEnabled = localStorage.getItem(STORAGE_KEY_LENS_FLARE) !== "false"; // default true
    let flareIntensity = parseFloat(localStorage.getItem(STORAGE_KEY_FLARE_INTENSITY)) || 1.0;
    let bidirectionalBars = localStorage.getItem(STORAGE_KEY_BIDIRECTIONAL) !== "false"; // default true
    let showEmblem = localStorage.getItem(STORAGE_KEY_SHOW_EMBLEM) !== "false"; // default true
    let glassHaloEnabled = localStorage.getItem(STORAGE_KEY_GLASS_HALO) !== "false"; // default true
    let bassBounceEnabled = localStorage.getItem(STORAGE_KEY_BASS_BOUNCE) !== "false"; // default true
    let showParticles = localStorage.getItem(STORAGE_KEY_SHOW_PARTICLES) !== "false"; // default true

    // Variables de dinámica y física
    let smoothedMultiplier = 1.0;
    let prevMultiplier = 1.0;
    let shockwaves = [];
    let chameleonHue = 180;
    let flarePulse = 1.0;

    // Arreglos de suavizado temporal para las barras (3 lados x máx 48 barras)
    const MAX_BARS = 48;
    let smoothedOutBars = [
        new Float32Array(MAX_BARS),
        new Float32Array(MAX_BARS),
        new Float32Array(MAX_BARS)
    ];
    let smoothedInBars = [
        new Float32Array(MAX_BARS),
        new Float32Array(MAX_BARS),
        new Float32Array(MAX_BARS)
    ];

    // Texturas Offscreen pre-renderizadas para máxima aceleración GPU (Zero-Lag)
    let flareCanvas = null;
    let haloCanvas = null;
    let lastHaloRadius = 0;

    this.setUp = function () {
        initOffscreenTextures();
        Callbacks.addCallback(drawCallback, Priority.EARLY);
        this.updateUI();
        this.applyParticlesVisibility();
    };

    // Pre-renderizar el destello anamórfico una sola vez en un canvas fuera de pantalla
    function initOffscreenTextures() {
        // 1. Textura del Destello Anamórfico (1024 x 128)
        flareCanvas = document.createElement("canvas");
        flareCanvas.width = 1024;
        flareCanvas.height = 128;
        let fCtx = flareCanvas.getContext("2d");
        let fcx = 512;
        let fcy = 64;

        // Capa A: Resplandor horizontal difuso verde-azulado a cian
        let gradA = fCtx.createRadialGradient(fcx, fcy, 10, fcx, fcy, 500);
        gradA.addColorStop(0, "rgba(0, 242, 254, 0.70)");
        gradA.addColorStop(0.18, "rgba(0, 230, 118, 0.45)");
        gradA.addColorStop(0.55, "rgba(0, 242, 254, 0.15)");
        gradA.addColorStop(1, "rgba(0, 0, 0, 0)");

        fCtx.save();
        fCtx.scale(1, 0.14);
        fCtx.beginPath();
        fCtx.arc(fcx, fcy / 0.14, 500, 0, Math.PI * 2);
        fCtx.fillStyle = gradA;
        fCtx.fill();
        fCtx.restore();

        // Capa B: Haz láser horizontal blanco incandescente
        let laserGrad = fCtx.createLinearGradient(0, fcy, 1024, fcy);
        laserGrad.addColorStop(0, "rgba(0, 242, 254, 0)");
        laserGrad.addColorStop(0.25, "rgba(0, 242, 254, 0.65)");
        laserGrad.addColorStop(0.44, "rgba(255, 255, 255, 0.95)");
        laserGrad.addColorStop(0.5, "#ffffff");
        laserGrad.addColorStop(0.56, "rgba(255, 255, 255, 0.95)");
        laserGrad.addColorStop(0.75, "rgba(0, 230, 118, 0.65)");
        laserGrad.addColorStop(1, "rgba(0, 230, 118, 0)");

        fCtx.beginPath();
        fCtx.moveTo(0, fcy);
        fCtx.lineTo(1024, fcy);
        fCtx.strokeStyle = laserGrad;
        fCtx.lineWidth = 3.5;
        fCtx.stroke();

        // Capa C: Nodos de Lente (Lens Glare Nodes) a izquierda y derecha del centro
        let nodeDist = 140;
        [-nodeDist, nodeDist].forEach(ox => {
            let nx = fcx + ox;
            let nGrad = fCtx.createRadialGradient(nx, fcy, 1, nx, fcy, 28);
            nGrad.addColorStop(0, "#ffffff");
            nGrad.addColorStop(0.35, "rgba(0, 242, 254, 0.85)");
            nGrad.addColorStop(0.7, "rgba(0, 230, 118, 0.35)");
            nGrad.addColorStop(1, "rgba(0, 0, 0, 0)");

            fCtx.beginPath();
            fCtx.arc(nx, fcy, 28, 0, Math.PI * 2);
            fCtx.fillStyle = nGrad;
            fCtx.fill();

            // Púa vertical en el nodo
            fCtx.beginPath();
            fCtx.moveTo(nx, fcy - 48);
            fCtx.lineTo(nx, fcy + 48);
            fCtx.strokeStyle = "rgba(0, 242, 254, 0.75)";
            fCtx.lineWidth = 2.0;
            fCtx.stroke();
        });
    }

    function getHaloTexture(radius) {
        let size = Math.ceil(radius * 2);
        if (!haloCanvas || Math.abs(lastHaloRadius - radius) > 15) {
            lastHaloRadius = radius;
            if (!haloCanvas) haloCanvas = document.createElement("canvas");
            haloCanvas.width = size;
            haloCanvas.height = size;
            let hCtx = haloCanvas.getContext("2d");
            let hc = size / 2;

            let grad = hCtx.createRadialGradient(hc, hc, radius * 0.15, hc, hc, radius);
            grad.addColorStop(0, "rgba(0, 0, 0, 0.65)");
            grad.addColorStop(0.72, "rgba(3, 6, 12, 0.50)");
            grad.addColorStop(0.96, "rgba(5, 10, 20, 0.18)");
            grad.addColorStop(1, "rgba(0, 0, 0, 0)");

            hCtx.beginPath();
            hCtx.arc(hc, hc, radius, 0, Math.PI * 2);
            hCtx.fillStyle = grad;
            hCtx.fill();

            hCtx.beginPath();
            hCtx.arc(hc, hc, radius * 0.98, 0, Math.PI * 2);
            hCtx.strokeStyle = "rgba(255, 255, 255, 0.09)";
            hCtx.lineWidth = 1.4;
            hCtx.stroke();
        }
        return haloCanvas;
    }

    // Getters y Setters
    this.getColorPalette = function () { return colorPalette; };
    this.setColorPalette = function (palette) {
        colorPalette = palette;
        try { localStorage.setItem(STORAGE_KEY_PALETTE, colorPalette); } catch (e) {}
        this.updateUI();
        if (typeof SoundEffects !== "undefined" && SoundEffects.playClick) SoundEffects.playClick();
        if (typeof GuiWrapper !== "undefined" && GuiWrapper.showToast) {
            const labels = {
                tri_color: "Paleta Avee: Tri-Color Original 🌈",
                theme: "Paleta Avee: Tema Activo ✨",
                chameleon: "Paleta Avee: Camaleón Dinámico 🦎",
                cyber: "Paleta Avee: Cyber Neón 💖",
                toxic: "Paleta Avee: Verde Tóxico 💚",
                gold: "Paleta Avee: Gold Trap 👑",
                custom: "Paleta Avee: Color Personalizado 🎨"
            };
            GuiWrapper.showToast(labels[colorPalette] || "Paleta Avee", "fa-palette");
        }
    };

    this.onThemeChange = function (themeKey) {
        if (colorPalette === "theme") {
            this.updateUI();
        }
    };

    this.getCustomColor = function () { return customColor; };
    this.setCustomColor = function (hex) {
        if (!hex || typeof hex !== "string") return;
        customColor = hex;
        colorPalette = "custom";
        try {
            localStorage.setItem(STORAGE_KEY_CUSTOM_COLOR, customColor);
            localStorage.setItem(STORAGE_KEY_PALETTE, "custom");
        } catch (e) {}
        this.updateUI();
    };

    this.getBarHeightMultiplier = function () { return barHeightMultiplier; };
    this.setBarHeightMultiplier = function (val) {
        let parsed = parseFloat(val);
        if (isNaN(parsed)) parsed = 1.15;
        barHeightMultiplier = Math.max(0.4, Math.min(2.5, parsed));
        try { localStorage.setItem(STORAGE_KEY_BAR_HEIGHT, barHeightMultiplier.toString()); } catch (e) {}
        this.updateUI();
    };

    this.getBarCount = function () { return barCount; };
    this.setBarCount = function (count) {
        let parsed = parseInt(count, 10);
        if (isNaN(parsed)) parsed = 36;
        barCount = Math.max(20, Math.min(MAX_BARS, parsed));
        try { localStorage.setItem(STORAGE_KEY_BAR_COUNT, barCount.toString()); } catch (e) {}
        this.updateUI();
    };

    this.isLensFlareEnabled = function () { return lensFlareEnabled; };
    this.setLensFlareEnabled = function (enabled) {
        lensFlareEnabled = !!enabled;
        try { localStorage.setItem(STORAGE_KEY_LENS_FLARE, lensFlareEnabled ? "true" : "false"); } catch (e) {}
        this.updateUI();
        if (typeof SoundEffects !== "undefined" && SoundEffects.playClick) SoundEffects.playClick();
        if (typeof GuiWrapper !== "undefined" && GuiWrapper.showToast) {
            GuiWrapper.showToast(lensFlareEnabled ? "Destello Anamórfico: Activado ✨" : "Destello Anamórfico: Desactivado 🚫", "fa-bolt");
        }
    };

    this.getFlareIntensity = function () { return flareIntensity; };
    this.setFlareIntensity = function (val) {
        let parsed = parseFloat(val);
        if (isNaN(parsed)) parsed = 1.0;
        flareIntensity = Math.max(0.3, Math.min(2.2, parsed));
        try { localStorage.setItem(STORAGE_KEY_FLARE_INTENSITY, flareIntensity.toString()); } catch (e) {}
        this.updateUI();
    };

    this.isBidirectional = function () { return bidirectionalBars; };
    this.setBidirectional = function (enabled) {
        bidirectionalBars = !!enabled;
        try { localStorage.setItem(STORAGE_KEY_BIDIRECTIONAL, bidirectionalBars ? "true" : "false"); } catch (e) {}
        this.updateUI();
        if (typeof SoundEffects !== "undefined" && SoundEffects.playClick) SoundEffects.playClick();
        if (typeof GuiWrapper !== "undefined" && GuiWrapper.showToast) {
            GuiWrapper.showToast(bidirectionalBars ? "Barras Bidireccionales: Activadas 🔯" : "Barras: Solo Exterior 🔺", "fa-arrows-left-right");
        }
    };

    this.getShowEmblem = function () { return showEmblem; };
    this.setShowEmblem = function (show) {
        showEmblem = !!show;
        try { localStorage.setItem(STORAGE_KEY_SHOW_EMBLEM, showEmblem ? "true" : "false"); } catch (e) {}
        this.updateUI();
        if (typeof SoundEffects !== "undefined" && SoundEffects.playClick) SoundEffects.playClick();
    };

    this.getGlassHalo = function () { return glassHaloEnabled; };
    this.setGlassHalo = function (enabled) {
        glassHaloEnabled = !!enabled;
        try { localStorage.setItem(STORAGE_KEY_GLASS_HALO, glassHaloEnabled ? "true" : "false"); } catch (e) {}
        this.updateUI();
    };

    this.getBassBounce = function () { return bassBounceEnabled; };
    this.setBassBounce = function (enabled) {
        bassBounceEnabled = !!enabled;
        try { localStorage.setItem(STORAGE_KEY_BASS_BOUNCE, bassBounceEnabled ? "true" : "false"); } catch (e) {}
        this.updateUI();
    };

    this.getShowParticles = function () { return showParticles; };
    this.setShowParticles = function (show) {
        showParticles = !!show;
        try { localStorage.setItem(STORAGE_KEY_SHOW_PARTICLES, showParticles ? "true" : "false"); } catch (e) {}
        this.updateUI();
        this.applyParticlesVisibility();
        if (typeof SoundEffects !== "undefined" && SoundEffects.playClick) SoundEffects.playClick();
        if (typeof GuiWrapper !== "undefined" && GuiWrapper.showToast) {
            GuiWrapper.showToast(showParticles ? "Partículas Avee: Activadas ✨" : "Partículas Avee: Desactivadas 🌌", "fa-sparkles");
        }
    };

    this.applyParticlesVisibility = function () {
        let isAvee = (typeof VisualizerModeManager !== "undefined" && VisualizerModeManager.getMode() === "avee");
        if (isAvee) {
            if (typeof Particles !== "undefined" && typeof Particles.setTriangleVisible === "function") {
                Particles.setTriangleVisible(showParticles);
            }
            if (typeof Renderer !== "undefined" && !showParticles) {
                if (typeof Renderer.clear === "function") Renderer.clear();
            }
        }
    };

    // Sincronización con la interfaz de usuario
    this.updateUI = function () {
        const palButtons = document.querySelectorAll(".avee-palette-btn");
        palButtons.forEach(btn => {
            const p = btn.getAttribute("data-apalette");
            btn.classList.toggle("active", p === colorPalette);
        });

        const customPicker = document.getElementById("avee-custom-color-picker");
        if (customPicker) {
            customPicker.style.display = (colorPalette === "custom") ? "flex" : "none";
        }
        const colorInput = document.getElementById("avee-custom-color-input");
        const colorLabel = document.getElementById("avee-custom-color-label");
        if (colorInput) colorInput.value = customColor;
        if (colorLabel) colorLabel.textContent = customColor.toUpperCase();

        const sliderHeight = document.getElementById("slider-avee-height");
        const labelHeight = document.getElementById("val-avee-height");
        if (sliderHeight) sliderHeight.value = Math.round(barHeightMultiplier * 100);
        if (labelHeight) labelHeight.textContent = `${Math.round(barHeightMultiplier * 100)}%`;

        const sliderBars = document.getElementById("slider-avee-bars");
        const labelBars = document.getElementById("val-avee-bars");
        if (sliderBars) sliderBars.value = barCount;
        if (labelBars) labelBars.textContent = `${barCount} barras/lado`;

        const sliderFlare = document.getElementById("slider-avee-flare");
        const labelFlare = document.getElementById("val-avee-flare");
        if (sliderFlare) sliderFlare.value = Math.round(flareIntensity * 100);
        if (labelFlare) labelFlare.textContent = `${Math.round(flareIntensity * 100)}%`;

        const switchFlare = document.getElementById("switch-avee-lens-flare");
        if (switchFlare) switchFlare.checked = lensFlareEnabled;

        const switchBidir = document.getElementById("switch-avee-bidirectional");
        if (switchBidir) switchBidir.checked = bidirectionalBars;

        const switchEmblem = document.getElementById("switch-avee-emblem");
        if (switchEmblem) switchEmblem.checked = showEmblem;

        const switchHalo = document.getElementById("switch-avee-glass-halo");
        if (switchHalo) switchHalo.checked = glassHaloEnabled;

        const switchBounce = document.getElementById("switch-avee-bass-bounce");
        if (switchBounce) switchBounce.checked = bassBounceEnabled;

        const switchParticles = document.getElementById("switch-avee-particles");
        if (switchParticles) switchParticles.checked = showParticles;
    };

    // Paletas de color para los 3 lados
    function getSideColors() {
        if (colorPalette === "tri_color") {
            // Paleta idéntica a la imagen de referencia original:
            // Lado 0 (Arriba Derecha): Blanco Hielo con toque cian
            // Lado 1 (Abajo): Verde Lima Neón a Cian
            // Lado 2 (Arriba Izquierda): Cian a Azul y Magenta
            return [
                { tip: "#ffffff", mid: "#c8f7fc", base: "#00e5ff", glow: "#00e5ff" },
                { tip: "#b9f6ca", mid: "#00e676", base: "#00b0ff", glow: "#00e676" },
                { tip: "#00f0ff", mid: "#3b82f6", base: "#ff007f", glow: "#ff007f" }
            ];
        } else if (colorPalette === "theme") {
            let curTheme = (typeof ThemePresets !== "undefined" && ThemePresets.getCurrentTheme) ? ThemePresets.getCurrentTheme() : null;
            let primary = curTheme ? (curTheme.primary || "#00f2fe") : "#00f2fe";
            let secondary = curTheme ? (curTheme.secondary || "#ff007f") : "#ffffff";
            let sideTheme = { tip: "#ffffff", mid: primary, base: secondary, glow: primary };
            return [sideTheme, sideTheme, sideTheme];
        } else if (colorPalette === "chameleon") {
            chameleonHue = (chameleonHue + 0.45) % 360;
            function makeHsl(h) {
                return {
                    tip: `hsl(${h}, 100%, 88%)`,
                    mid: `hsl(${h}, 100%, 55%)`,
                    base: `hsl(${(h + 40) % 360}, 100%, 50%)`,
                    glow: `hsl(${h}, 100%, 50%)`
                };
            }
            return [makeHsl(chameleonHue), makeHsl((chameleonHue + 120) % 360), makeHsl((chameleonHue + 240) % 360)];
        } else if (colorPalette === "cyber") {
            let cian = { tip: "#ffffff", mid: "#00f2fe", base: "#0077ff", glow: "#00f2fe" };
            let pink = { tip: "#ffffff", mid: "#ff007f", base: "#9d00ff", glow: "#ff007f" };
            return [cian, pink, cian];
        } else if (colorPalette === "toxic") {
            let lime = { tip: "#ffffff", mid: "#00e676", base: "#10b981", glow: "#00e676" };
            let acid = { tip: "#f1f8e9", mid: "#76ff03", base: "#00c853", glow: "#76ff03" };
            return [lime, acid, lime];
        } else if (colorPalette === "gold") {
            let gold = { tip: "#ffffff", mid: "#ffe600", base: "#ff9100", glow: "#ffe600" };
            return [gold, gold, gold];
        } else {
            // Personalizado
            let customSide = { tip: "#ffffff", mid: customColor, base: customColor, glow: customColor };
            return [customSide, customSide, customSide];
        }
    }

    // Disparar onda de choque triangular en drop
    function triggerShockwave(mult, cx, cy, baseRadius) {
        if (shockwaves.length >= 3) return;
        let sideColors = getSideColors();
        shockwaves.push({
            scale: 1.0,
            alpha: Math.min(0.85, 0.45 + (mult - 1.0) * 0.40),
            color: sideColors[0].mid,
            cx: cx,
            cy: cy,
            baseRadius: baseRadius
        });
    }

    // Bucle Principal de Renderizado 60 FPS
    let drawCallback = function (spectrum, multiplier) {
        if (typeof VisualizerModeManager === "undefined" || VisualizerModeManager.getMode() !== "avee") {
            return;
        }

        let ctx = Canvas.context;
        if (!ctx) return;

        let w = window.innerWidth;
        let h = window.innerHeight;
        let minDim = Math.min(w, h);
        let resMult = (typeof Util !== "undefined" && Util.getResolutionMultiplier) ? Util.getResolutionMultiplier() : 1;
        let isGlow = (typeof Canvas !== "undefined" && Canvas.isGlow) ? Canvas.isGlow() : true;

        // Suavizado cinemático de bajo (enérgico y reactivo)
        let targetMult = multiplier || 1.0;
        smoothedMultiplier += (targetMult - smoothedMultiplier) * 0.35;

        let deltaMult = targetMult - prevMultiplier;
        prevMultiplier = targetMult;

        if (deltaMult > 0.20 && targetMult > 1.20) {
            flarePulse = Math.min(1.85, 1.0 + (targetMult - 1.0) * 1.3);
            triggerShockwave(targetMult, w / 2, h / 2, minDim * 0.36);
        } else {
            flarePulse += (1.0 - flarePulse) * 0.10;
        }

        let bounce = bassBounceEnabled ? (1.0 + Math.max(0, (smoothedMultiplier - 1.0) * 0.12)) : 1.0;

        let cx = w / 2;
        let cy = h / 2;

        // Triángulo de proporciones imponentes (idéntico a la imagen)
        let R = minDim * 0.36 * bounce;
        let rEdge = R * 0.5;
        let rCircle = rEdge * 0.88;

        // Vértices del triángulo equilátero (Apex arriba)
        let V0 = { x: cx, y: cy - R };
        let V1 = { x: cx + R * Math.cos(Math.PI / 6), y: cy + R * Math.sin(Math.PI / 6) };
        let V2 = { x: cx - R * Math.cos(Math.PI / 6), y: cy + R * Math.sin(Math.PI / 6) };

        let sideColors = getSideColors();

        ctx.save();

        // 1. Halo de cristal oscuro trasero (Vignette pre-renderizado: 0 lag)
        if (glassHaloEnabled) {
            let haloTex = getHaloTexture(R * 1.25);
            let haloSize = R * 2.5;
            ctx.drawImage(haloTex, cx - haloSize / 2, cy - haloSize / 2, haloSize, haloSize);
        }

        // 2. Ondas de choque en drops
        if (shockwaves.length > 0) {
            drawShockwaves(ctx, resMult);
        }

        // 3. Espectro de Barras Perpendiculares en los 3 Lados (Renderizado 100% Batched / Zero-Lag)
        drawOptimizedSpectrum(ctx, cx, cy, [V0, V1, V2], rCircle, spectrum, sideColors, resMult);

        // 4. Marco Triangular Neón y Vértices Luminosos
        drawTriangleWireframe(ctx, [V0, V1, V2], sideColors, resMult, isGlow);

        // 5. Destello Horizontal Anamórfico (Offscreen Pre-renderizado: GPU 60 FPS)
        if (lensFlareEnabled && flareCanvas) {
            let flareMult = flarePulse * flareIntensity;
            let flareW = Math.min(w * 1.2, (rCircle * 8.5) * (1.0 + (smoothedMultiplier - 1.0) * 0.35));
            let flareH = (70 * flareMult) * resMult;

            ctx.save();
            ctx.globalCompositeOperation = "screen";
            ctx.drawImage(flareCanvas, cx - flareW / 2, cy - flareH / 2, flareW, flareH);
            ctx.restore();
        }

        // 6. Círculo Central con Carátula / Emblema y Bisel Metálico
        if (showEmblem) {
            drawCenterEmblem(ctx, cx, cy, rCircle, resMult, sideColors, isGlow);
        }

        ctx.restore();
    };

    // Ondas de Choque Triangulares
    function drawShockwaves(ctx, resMult) {
        ctx.save();
        for (let i = shockwaves.length - 1; i >= 0; i--) {
            let sw = shockwaves[i];
            sw.scale += 0.035;
            sw.alpha *= 0.90;

            if (sw.alpha < 0.02 || sw.scale > 1.6) {
                shockwaves.splice(i, 1);
                continue;
            }

            let r = sw.baseRadius * sw.scale;
            let p0 = { x: sw.cx, y: sw.cy - r };
            let p1 = { x: sw.cx + r * Math.cos(Math.PI / 6), y: sw.cy + r * Math.sin(Math.PI / 6) };
            let p2 = { x: sw.cx - r * Math.cos(Math.PI / 6), y: sw.cy + r * Math.sin(Math.PI / 6) };

            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y);
            ctx.lineTo(p1.x, p1.y);
            ctx.lineTo(p2.x, p2.y);
            ctx.closePath();
            ctx.strokeStyle = sw.color;
            ctx.globalAlpha = sw.alpha * 0.75;
            ctx.lineWidth = Math.max(1.5, 3.0 * resMult);
            ctx.stroke();
        }
        ctx.restore();
    }

    // 3. Espectro de Barras Perpendiculares en Lote (1 Stroke + 1 Fill por Lado = Cero Lag)
    function drawOptimizedSpectrum(ctx, cx, cy, vertices, rCircle, spectrum, sideColors, resMult) {
        let V0 = vertices[0];
        let V1 = vertices[1];
        let V2 = vertices[2];

        let specLen = (spectrum && spectrum.length) ? spectrum.length : 40;

        // Calcular energía pura de bajos (bins 3 al 10 donde vive el sub-bajo y bombo)
        let bassEnergy = 0;
        if (spectrum && specLen >= 10) {
            bassEnergy = (spectrum[3] + spectrum[5] + spectrum[7] + spectrum[9]) * 0.25;
        }

        let sides = [
            { start: V0, end: V1, colors: sideColors[0] }, // Arriba Derecha
            { start: V1, end: V2, colors: sideColors[1] }, // Inferior Horizontal
            { start: V2, end: V0, colors: sideColors[2] }  // Arriba Izquierda
        ];

        let N = barCount;

        sides.forEach((side, sideIdx) => {
            let startV = side.start;
            let endV = side.end;
            let colors = side.colors;

            let dx = endV.x - startV.x;
            let dy = endV.y - startV.y;
            let sideLen = Math.hypot(dx, dy);
            if (sideLen < 1) return;

            let ux = dx / sideLen;
            let uy = dy / sideLen;

            // Normal unitaria hacia el exterior geométrico
            let nx = -uy;
            let ny = ux;
            let midX = (startV.x + endV.x) / 2;
            let midY = (startV.y + endV.y) / 2;
            if ((nx * (midX - cx) + ny * (midY - cy)) < 0) {
                nx = -nx;
                ny = -ny;
            }

            let barThickness = Math.max(2.0, (sideLen / N) * 0.56 * resMult);

            // Coordenadas acumuladas para trazado único
            let pStarts = [];
            let pEnds = [];

            for (let i = 0; i < N; i++) {
                let t = (i + 0.5) / N;

                let baseX = startV.x + ux * (sideLen * t);
                let baseY = startV.y + uy * (sideLen * t);

                // Ventana de campana suave centrada: alcanza el máximo absoluto de 1.0 en t = 0.5
                // Esto garantiza una cumbre limpia, fluida y sin grietas en el centro de cada lado
                let windowFactor = Math.pow(Math.sin(Math.PI * t), 1.25);

                // Muestreo armónico:
                // En el centro (t = 0.5): máxima concentración de bajos pesados y kicks
                // En los laterales: frecuencias de transición reactivas
                let distFromCenter = 1.0 - Math.abs(t - 0.5) * 2.0; // 1 en centro, 0 en esquinas

                let fIdx = Math.floor((1.0 - distFromCenter) * 18 + distFromCenter * 4);
                fIdx = Math.max(0, Math.min(specLen - 1, fIdx));

                let specVal = (spectrum && spectrum[fIdx] != null) ? spectrum[fIdx] : 0;
                // Combinar la frecuencia específica con la energía de bajo para un empuje sólido
                let audioVal = specVal * 0.45 + bassEnergy * 0.55;
                let normAudio = Math.min(1.45, Math.pow(Math.max(0, audioVal) / 130.0, 0.88));

                // Altura de proyección hacia el EXTERIOR (Cresta de montaña majestuosa)
                let targetOutHeight = (5 + normAudio * 82 * barHeightMultiplier) * windowFactor * resMult;

                // Suavizado temporal para fluidez líquida a 60 FPS
                smoothedOutBars[sideIdx][i] += (targetOutHeight - smoothedOutBars[sideIdx][i]) * 0.48;
                let currentOutHeight = smoothedOutBars[sideIdx][i];

                // Altura de proyección hacia el INTERIOR (hasta tocar el disco central)
                let currentInHeight = 0;
                if (bidirectionalBars) {
                    let distToCentroid = Math.hypot(baseX - cx, baseY - cy);
                    let maxInwardDist = Math.max(0, distToCentroid - rCircle * 0.94);
                    let targetInHeight = Math.min(maxInwardDist, (3 + normAudio * 48 * barHeightMultiplier) * windowFactor * resMult);
                    smoothedInBars[sideIdx][i] += (targetInHeight - smoothedInBars[sideIdx][i]) * 0.48;
                    currentInHeight = smoothedInBars[sideIdx][i];
                }

                pStarts.push({
                    x: baseX - nx * currentInHeight,
                    y: baseY - ny * currentInHeight
                });

                pEnds.push({
                    x: baseX + nx * currentOutHeight,
                    y: baseY + ny * currentOutHeight
                });
            }

            // --- RENDERIZADO POR LOTE (BATCHED STROKE: 1 SOLO STROKE PARA LAS 36 BARRAS) ---
            // Crear gradiente direccional único para todo el lado
            let gradStart = { x: midX - nx * 20, y: midY - ny * 20 };
            let gradEnd = { x: midX + nx * 85 * barHeightMultiplier * resMult, y: midY + ny * 85 * barHeightMultiplier * resMult };
            let sideGrad = ctx.createLinearGradient(gradStart.x, gradStart.y, gradEnd.x, gradEnd.y);
            sideGrad.addColorStop(0, colors.base);
            sideGrad.addColorStop(0.55, colors.mid);
            sideGrad.addColorStop(1, colors.tip);

            ctx.save();
            ctx.beginPath();
            for (let i = 0; i < N; i++) {
                ctx.moveTo(pStarts[i].x, pStarts[i].y);
                ctx.lineTo(pEnds[i].x, pEnds[i].y);
            }
            ctx.strokeStyle = sideGrad;
            ctx.lineWidth = barThickness;
            ctx.lineCap = "round";
            ctx.stroke();

            // Puntas luminosas exteriores (1 solo fill() acumulado)
            ctx.beginPath();
            for (let i = 0; i < N; i++) {
                if (smoothedOutBars[sideIdx][i] > 8 * resMult) {
                    let pe = pEnds[i];
                    ctx.moveTo(pe.x + barThickness * 0.65, pe.y);
                    ctx.arc(pe.x, pe.y, barThickness * 0.65, 0, Math.PI * 2);
                }
            }
            ctx.fillStyle = colors.tip;
            ctx.fill();
            ctx.restore();
        });
    }

    // 4. Marco Triangular Neón y Vértices Luminosos
    function drawTriangleWireframe(ctx, vertices, sideColors, resMult, isGlow) {
        let V0 = vertices[0];
        let V1 = vertices[1];
        let V2 = vertices[2];

        ctx.save();

        // Línea neón exterior
        ctx.beginPath();
        ctx.moveTo(V0.x, V0.y);
        ctx.lineTo(V1.x, V1.y);
        ctx.lineTo(V2.x, V2.y);
        ctx.closePath();
        ctx.strokeStyle = sideColors[0].mid;
        ctx.lineWidth = Math.max(2.2, 3.8 * resMult);
        if (isGlow) {
            ctx.shadowColor = sideColors[0].glow;
            ctx.shadowBlur = 18 * resMult;
        }
        ctx.stroke();

        // Línea láser blanca interior incandescente
        ctx.beginPath();
        ctx.moveTo(V0.x, V0.y);
        ctx.lineTo(V1.x, V1.y);
        ctx.lineTo(V2.x, V2.y);
        ctx.closePath();
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = Math.max(1.2, 1.8 * resMult);
        ctx.shadowBlur = 0;
        ctx.stroke();

        // Nodos en los 3 vértices
        let nodeR = Math.max(3.5, 5.0 * resMult * (0.9 + (smoothedMultiplier - 1.0) * 0.35));
        vertices.forEach((v, idx) => {
            let col = sideColors[idx] ? sideColors[idx].mid : "#ffffff";
            ctx.beginPath();
            ctx.arc(v.x, v.y, nodeR * 1.7, 0, Math.PI * 2);
            ctx.strokeStyle = col;
            ctx.lineWidth = 1.4 * resMult;
            ctx.globalAlpha = 0.65;
            ctx.stroke();

            ctx.beginPath();
            ctx.arc(v.x, v.y, nodeR, 0, Math.PI * 2);
            ctx.fillStyle = "#ffffff";
            ctx.globalAlpha = 1.0;
            ctx.fill();
        });

        ctx.restore();
    }

    // 6. Círculo Central con Carátula / Emblema y Bisel Metálico
    function drawCenterEmblem(ctx, cx, cy, radius, resMult, sideColors, isGlow) {
        ctx.save();

        // 1. Fondo base oscuro del disco
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.fillStyle = "#06080e";
        ctx.fill();

        // 2. Carátula o medio personalizado
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, radius - 2 * resMult, 0, Math.PI * 2);
        ctx.clip();

        let drawnMedia = null;
        let isVid = false;

        if (typeof Emblem !== "undefined") {
            if (Emblem.hasCustomEmblem && Emblem.hasCustomEmblem()) {
                let custom = (typeof Emblem.getCustomEmblemMedia === "function") ? Emblem.getCustomEmblemMedia() : null;
                if (custom && custom.el) {
                    drawnMedia = custom.el;
                    isVid = custom.isVid;
                } else if (Emblem.customEmblemImg) {
                    drawnMedia = Emblem.customEmblemImg;
                } else if (Emblem.customEmblemVideo) {
                    drawnMedia = Emblem.customEmblemVideo;
                    isVid = true;
                }
            } else if (Emblem.getCoverImage) {
                drawnMedia = Emblem.getCoverImage();
            }
        }

        if (drawnMedia) {
            let diam = (radius - 2 * resMult) * 2;
            let natW = isVid ? (drawnMedia.videoWidth || 1) : (drawnMedia.naturalWidth || drawnMedia.width || 1);
            let natH = isVid ? (drawnMedia.videoHeight || 1) : (drawnMedia.naturalHeight || drawnMedia.height || 1);
            let sSize = Math.min(natW, natH);
            let sx = (natW - sSize) / 2;
            let sy = (natH - sSize) / 2;

            ctx.drawImage(drawnMedia, sx, sy, sSize, sSize, cx - diam / 2, cy - diam / 2, diam, diam);
        } else {
            // Fondo de vinilo con gradiente radial
            let vinylGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, radius);
            vinylGrad.addColorStop(0, "#0c1524");
            vinylGrad.addColorStop(0.65, "#060912");
            vinylGrad.addColorStop(1, "#020306");
            ctx.fillStyle = vinylGrad;
            ctx.fill();

            if (typeof Emblem !== "undefined" && Emblem.defaultImage && Emblem.defaultImage.complete) {
                let logoSize = radius * 1.35;
                ctx.drawImage(Emblem.defaultImage, cx - logoSize / 2, cy - logoSize / 2, logoSize, logoSize);
            } else {
                ctx.fillStyle = "#00f2fe";
                ctx.font = `bold ${Math.round(radius * 0.75)}px "Font Awesome 6 Free", sans-serif`;
                ctx.textAlign = "center";
                ctx.textBaseline = "middle";
                ctx.fillText("\uf001", cx, cy);
            }
        }

        // Brillo especular de vinilo
        let sheenGrad = ctx.createLinearGradient(cx - radius, cy - radius, cx + radius, cy + radius);
        sheenGrad.addColorStop(0, "rgba(255, 255, 255, 0.28)");
        sheenGrad.addColorStop(0.48, "transparent");
        sheenGrad.addColorStop(0.52, "transparent");
        sheenGrad.addColorStop(1, "rgba(255, 255, 255, 0.12)");
        ctx.fillStyle = sheenGrad;
        ctx.fill();

        ctx.restore(); // Deshacer clip

        // 3. Bisel metálico y anillo perimetral brillante
        ctx.beginPath();
        ctx.arc(cx, cy, radius - 1 * resMult, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(255, 255, 255, 0.25)";
        ctx.lineWidth = 1.8 * resMult;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.strokeStyle = sideColors[0].mid;
        ctx.lineWidth = Math.max(1.8, 2.6 * resMult);
        if (isGlow) {
            ctx.shadowColor = sideColors[0].glow;
            ctx.shadowBlur = 12 * resMult;
        }
        ctx.stroke();

        ctx.restore();
    }

};
