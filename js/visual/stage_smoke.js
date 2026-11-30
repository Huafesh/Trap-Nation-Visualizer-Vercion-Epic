// =========================================================================
// StageSmoke - Motor de Humo de Escenario / Niebla Ambiental Reactiva 🌫️
// Nivel de producción 60 FPS: Nubes volumétricas, dirección configurable,
// iluminación reactiva con el bajo 808 y selección de capa (detrás/frente).
// =========================================================================

let StageSmoke = new function () {

    const STORAGE_KEY_ENABLED = "tn_smoke_enabled";
    const STORAGE_KEY_LAYER = "tn_smoke_layer";
    const STORAGE_KEY_DIRECTION = "tn_smoke_direction";
    const STORAGE_KEY_COLOR_MODE = "tn_smoke_color_mode";
    const STORAGE_KEY_CUSTOM_COLOR = "tn_smoke_custom_color";
    const STORAGE_KEY_MAX_HEIGHT = "tn_smoke_max_height";
    const STORAGE_KEY_OPACITY = "tn_smoke_opacity";
    const STORAGE_KEY_DENSITY = "tn_smoke_density";
    const STORAGE_KEY_SPEED = "tn_smoke_speed";
    const STORAGE_KEY_BASS_REACT = "tn_smoke_bass_react";

    let smokeEnabled = true;
    let smokeLayer = "behind"; // 'behind' | 'front'
    let smokeDirection = "up"; // 'up' | 'up-right' | 'up-left' | 'down' | 'right' | 'left' | 'floating'
    let colorMode = "theme"; // 'theme' | 'white' | 'custom'
    let customColor = "#00e676";
    let smokeMaxHeight = 0.55; // 0.20 a 1.0 (55% = media pantalla / cintura)
    let smokeOpacity = 0.65; // 0.15 a 1.50 (65% = niebla translúcida y sedosa)
    let smokeDensity = 1.0; // 0.3 a 2.5
    let smokeSpeed = 1.0; // 0.2 a 3.0
    let smokeBassReact = 1.0; // 0.0 a 2.5

    let canvas = null;
    let ctx = null;
    let particles = [];
    const BASE_MAX_PARTICLES = 54;

    // Sprites maestros volumétricos (textura de nube de humo realista)
    let masterSprites = [];
    let tintedSprites = [];
    let lastTintKey = "";

    // Suavizado del audio
    let smoothedMult = 1.0;
    let prevMult = 1.0;
    let lastDropTime = 0;

    // Cargar ajustes guardados de localStorage
    try {
        let savedEn = localStorage.getItem(STORAGE_KEY_ENABLED);
        if (savedEn !== null) smokeEnabled = (savedEn === "true");

        let savedL = localStorage.getItem(STORAGE_KEY_LAYER);
        if (savedL === "front" || savedL === "behind") smokeLayer = savedL;

        let savedDir = localStorage.getItem(STORAGE_KEY_DIRECTION);
        if (savedDir) smokeDirection = savedDir;

        let savedCm = localStorage.getItem(STORAGE_KEY_COLOR_MODE);
        if (savedCm === "white" || savedCm === "custom" || savedCm === "theme") colorMode = savedCm;

        let savedCc = localStorage.getItem(STORAGE_KEY_CUSTOM_COLOR);
        if (savedCc) customColor = savedCc;

        let savedH = parseFloat(localStorage.getItem(STORAGE_KEY_MAX_HEIGHT));
        if (!isNaN(savedH) && savedH >= 0.20 && savedH <= 1.0) smokeMaxHeight = savedH;

        let savedOp = parseFloat(localStorage.getItem(STORAGE_KEY_OPACITY));
        if (!isNaN(savedOp) && savedOp >= 0.15 && savedOp <= 1.50) smokeOpacity = savedOp;

        let savedD = parseFloat(localStorage.getItem(STORAGE_KEY_DENSITY));
        if (!isNaN(savedD) && savedD >= 0.2 && savedD <= 2.5) smokeDensity = savedD;

        let savedS = parseFloat(localStorage.getItem(STORAGE_KEY_SPEED));
        if (!isNaN(savedS) && savedS >= 0.2 && savedS <= 3.0) smokeSpeed = savedS;

        let savedB = parseFloat(localStorage.getItem(STORAGE_KEY_BASS_REACT));
        if (!isNaN(savedB) && savedB >= 0.0 && savedB <= 2.5) smokeBassReact = savedB;
    } catch (e) {
        console.warn("StageSmoke: error loading localStorage settings:", e);
    }

    // =========================================================================
    // Generador de Sprites Volumétricos de Humo (Textura de Niebla de Escenario)
    // =========================================================================
    function createVolumetricPuffSprite(seed) {
        let size = 256;
        let c = document.createElement("canvas");
        c.width = size;
        c.height = size;
        let sctx = c.getContext("2d");

        let cx = size / 2;
        let cy = size / 2;

        // 1. Núcleo central suave, algodonoso y translúcido (niebla ligera y aireada)
        let grad = sctx.createRadialGradient(cx, cy, 0, cx, cy, size * 0.46);
        grad.addColorStop(0.00, "rgba(255, 255, 255, 0.55)");
        grad.addColorStop(0.25, "rgba(255, 255, 255, 0.38)");
        grad.addColorStop(0.55, "rgba(255, 255, 255, 0.15)");
        grad.addColorStop(0.80, "rgba(255, 255, 255, 0.04)");
        grad.addColorStop(1.00, "rgba(255, 255, 255, 0.00)");
        sctx.fillStyle = grad;
        sctx.beginPath();
        sctx.arc(cx, cy, size * 0.46, 0, Math.PI * 2);
        sctx.fill();

        // 2. Lóbulos satélite asimétricos con velo suave (bordes de niebla difusa)
        let lobes = 6;
        for (let i = 0; i < lobes; i++) {
            let angle = (i / lobes) * Math.PI * 2 + (seed * 1.5 + i * 0.8);
            let dist = (size * 0.16) + Math.sin(seed * 3.0 + i * 2.2) * (size * 0.08);
            let lx = cx + Math.cos(angle) * dist;
            let ly = cy + Math.sin(angle) * dist;
            let lRad = (size * 0.28) + Math.cos(seed * 2.0 + i) * (size * 0.06);

            let lGrad = sctx.createRadialGradient(lx, ly, 0, lx, ly, lRad);
            lGrad.addColorStop(0.00, "rgba(255, 255, 255, 0.26)");
            lGrad.addColorStop(0.40, "rgba(255, 255, 255, 0.12)");
            lGrad.addColorStop(0.75, "rgba(255, 255, 255, 0.03)");
            lGrad.addColorStop(1.00, "rgba(255, 255, 255, 0.00)");

            sctx.fillStyle = lGrad;
            sctx.beginPath();
            sctx.arc(lx, ly, lRad, 0, Math.PI * 2);
            sctx.fill();
        }

        return c;
    }

    function initMasterSprites() {
        masterSprites = [];
        masterSprites.push(createVolumetricPuffSprite(0.12));
        masterSprites.push(createVolumetricPuffSprite(1.85));
        masterSprites.push(createVolumetricPuffSprite(3.47));
    }

    // Obtener los sprites teñidos con el color activo (Theme / White / Custom)
    function getTintedSprites(colorHex) {
        if (tintedSprites.length === 3 && lastTintKey === colorHex) {
            return tintedSprites;
        }

        lastTintKey = colorHex;
        tintedSprites = [];

        for (let i = 0; i < masterSprites.length; i++) {
            let master = masterSprites[i];
            let c = document.createElement("canvas");
            c.width = master.width;
            c.height = master.height;
            let tctx = c.getContext("2d");

            // Dibujar silueta blanca maestra
            tctx.drawImage(master, 0, 0);

            if (colorHex && colorHex.toLowerCase() !== "#ffffff") {
                // Teñir respetando la luminancia volumétrica
                tctx.globalCompositeOperation = "source-in";
                tctx.fillStyle = colorHex;
                tctx.fillRect(0, 0, c.width, c.height);

                // Re-superponer una porción del centro blanco para brillo incandescente
                tctx.globalCompositeOperation = "screen";
                tctx.globalAlpha = 0.25;
                tctx.drawImage(master, 0, 0);
            }

            tintedSprites.push(c);
        }

        return tintedSprites;
    }

    // =========================================================================
    // Inicialización y Ciclo de Vida del Canvas y Partículas
    // =========================================================================
    this.setUp = function () {
        canvas = document.getElementById("stage-smoke-canvas");
        if (!canvas) {
            canvas = document.createElement("canvas");
            canvas.id = "stage-smoke-canvas";
            let content = document.getElementById("content");
            if (content) {
                content.appendChild(canvas);
            } else {
                document.body.appendChild(canvas);
            }
        }
        ctx = canvas.getContext("2d");

        initMasterSprites();
        this.updateSize();
        this.applyLayer();
        this.initParticles(true);

        window.addEventListener("resize", () => {
            this.updateSize();
        }, { passive: true });

        // Registrar en el loop principal de visualización
        if (typeof Callbacks !== "undefined" && Callbacks.addCallback) {
            Callbacks.addCallback(drawCallback, Priority.NORMAL);
        }

        this.updateUI();
    };

    this.updateSize = function () {
        if (!canvas) return;
        const maxDpr = (typeof window.MOBILE_MAX_DPR !== "undefined") ? window.MOBILE_MAX_DPR : 2;
        const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
        const w = window.innerWidth;
        const h = window.innerHeight;

        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
        canvas.style.width = w + "px";
        canvas.style.height = h + "px";

        if (ctx) {
            ctx.setTransform(1, 0, 0, 1, 0, 0);
            ctx.scale(dpr, dpr);
        }
    };

    this.applyLayer = function () {
        if (!canvas) return;
        if (smokeLayer === "front") {
            canvas.classList.add("smoke-layer-front");
            canvas.classList.remove("smoke-layer-behind");
            canvas.style.zIndex = "4"; // Al frente del círculo (#canvas z-index: 3)
        } else {
            canvas.classList.remove("smoke-layer-front");
            canvas.classList.add("smoke-layer-behind");
            canvas.style.zIndex = "2"; // Detrás del círculo (#canvas z-index: 3)
        }
    };

    // =========================================================================
    // Motor Físico de Partículas de Humo
    // =========================================================================
    function createSmokePuff(randomAge = false) {
        let w = window.innerWidth;
        let h = window.innerHeight;

        let maxLife = Math.floor(180 + Math.random() * 200);
        let life = randomAge ? Math.floor(Math.random() * maxLife) : 0;

        let p = {
            x: 0,
            y: 0,
            vx: 0,
            vy: 0,
            radius: 80 + Math.random() * 60,
            maxRadius: 220 + Math.random() * 160,
            growthRate: 0.75 + Math.random() * 0.85,
            angle: Math.random() * Math.PI * 2,
            spin: (Math.random() - 0.5) * 0.007,
            baseAlpha: (0.10 + Math.random() * 0.12) * smokeOpacity,
            opacity: 0,
            life: life,
            maxLife: maxLife,
            wobblePhase: Math.random() * Math.PI * 2,
            wobbleSpeed: 0.012 + Math.random() * 0.018,
            spriteIdx: Math.floor(Math.random() * 3)
        };

        spawnPuffAtSource(p, w, h, randomAge);
        return p;
    }

    function spawnPuffAtSource(p, w, h, randomAge = false) {
        let dir = smokeDirection;
        let spd = smokeSpeed;
        let maxRise = h * smokeMaxHeight;

        if (dir === "up") {
            // Suelo a techo: niebla de concierto
            p.x = Math.random() * (w + 160) - 80;
            if (randomAge) {
                p.y = h - Math.random() * maxRise * 0.85;
            } else {
                p.y = h + Math.random() * 60;
            }
            p.vx = (Math.random() - 0.5) * 1.4 * spd;
            p.vy = - (1.3 + Math.random() * 2.2) * spd;
        } else if (dir === "up-right") {
            // Suelo hacia la derecha
            p.x = Math.random() * (w * 0.85) - 80;
            if (randomAge) {
                p.y = h - Math.random() * maxRise * 0.85;
            } else {
                p.y = h + Math.random() * 60;
            }
            p.vx = (1.4 + Math.random() * 2.2) * spd;
            p.vy = - (1.1 + Math.random() * 1.8) * spd;
        } else if (dir === "up-left") {
            // Suelo hacia la izquierda
            p.x = w * 0.15 + Math.random() * (w * 0.85);
            if (randomAge) {
                p.y = h - Math.random() * maxRise * 0.85;
            } else {
                p.y = h + Math.random() * 60;
            }
            p.vx = - (1.4 + Math.random() * 2.2) * spd;
            p.vy = - (1.1 + Math.random() * 1.8) * spd;
        } else if (dir === "down") {
            // Cascada desde arriba
            let maxFall = h * smokeMaxHeight;
            p.x = Math.random() * (w + 160) - 80;
            if (randomAge) {
                p.y = Math.random() * maxFall * 0.85;
            } else {
                p.y = - Math.random() * 60;
            }
            p.vx = (Math.random() - 0.5) * 1.2 * spd;
            p.vy = (1.2 + Math.random() * 2.0) * spd;
        } else if (dir === "right") {
            // Viento lateral de izquierda a derecha (acotado por altura)
            let zoneTop = Math.max(0, h - maxRise);
            p.x = - Math.random() * 80;
            p.y = zoneTop + Math.random() * (h - zoneTop + 40);
            p.vx = (1.8 + Math.random() * 2.6) * spd;
            p.vy = (Math.random() - 0.5) * 0.9 * spd;
        } else if (dir === "left") {
            // Viento lateral de derecha a izquierda (acotado por altura)
            let zoneTop = Math.max(0, h - maxRise);
            p.x = w + Math.random() * 80;
            p.y = zoneTop + Math.random() * (h - zoneTop + 40);
            p.vx = - (1.8 + Math.random() * 2.6) * spd;
            p.vy = (Math.random() - 0.5) * 0.9 * spd;
        } else if (dir === "side-right" || dir === "corner-bottom-right") {
            // Humo de Esquina Inferior Derecha (Exacto como en la Captura):
            // Nace espeso en la esquina de abajo a la derecha, formando una bancada de niebla
            // que rueda suavemente hacia el centro y la base del personaje
            let cornerYMin = h * 0.62;
            let cornerYMax = h + 40;
            if (randomAge) {
                p.x = w * 0.48 + Math.random() * (w * 0.52 + 50);
                p.y = cornerYMin + Math.random() * (cornerYMax - cornerYMin);
            } else {
                p.x = w * 0.70 + Math.random() * (w * 0.30 + 60);
                p.y = h * 0.68 + Math.random() * (h * 0.32 + 40);
            }
            p.vx = - (0.85 + Math.random() * 1.5) * spd;
            p.vy = - (0.35 + Math.random() * 0.75) * spd;
            p.radius = 120 + Math.random() * 90;
            p.maxRadius = 300 + Math.random() * 180;
            p.growthRate = 0.85 + Math.random() * 0.95;
        } else if (dir === "side-left" || dir === "corner-bottom-left") {
            // Humo de Esquina Inferior Izquierda:
            let cornerYMin = h * 0.62;
            let cornerYMax = h + 40;
            if (randomAge) {
                p.x = -40 + Math.random() * (w * 0.52 + 40);
                p.y = cornerYMin + Math.random() * (cornerYMax - cornerYMin);
            } else {
                p.x = -60 + Math.random() * (w * 0.30);
                p.y = h * 0.68 + Math.random() * (h * 0.32 + 40);
            }
            p.vx = (0.85 + Math.random() * 1.5) * spd;
            p.vy = - (0.35 + Math.random() * 0.75) * spd;
            p.radius = 120 + Math.random() * 90;
            p.maxRadius = 300 + Math.random() * 180;
            p.growthRate = 0.85 + Math.random() * 0.95;
        } else if (dir === "side-both" || dir === "corners-bottom-both") {
            // Ambas Esquinas Inferiores:
            let isRight = Math.random() < 0.5;
            let cornerYMin = h * 0.62;
            let cornerYMax = h + 40;
            if (isRight) {
                if (randomAge) {
                    p.x = w * 0.48 + Math.random() * (w * 0.52 + 50);
                } else {
                    p.x = w * 0.70 + Math.random() * (w * 0.30 + 60);
                }
                p.vx = - (0.85 + Math.random() * 1.5) * spd;
            } else {
                if (randomAge) {
                    p.x = -40 + Math.random() * (w * 0.52 + 40);
                } else {
                    p.x = -60 + Math.random() * (w * 0.30);
                }
                p.vx = (0.85 + Math.random() * 1.5) * spd;
            }
            p.y = cornerYMin + Math.random() * (cornerYMax - cornerYMin);
            p.vy = - (0.35 + Math.random() * 0.75) * spd;
            p.radius = 120 + Math.random() * 90;
            p.maxRadius = 300 + Math.random() * 180;
            p.growthRate = 0.85 + Math.random() * 0.95;
        } else {
            // Flotante / Libre (acotado por altura)
            let zoneTop = Math.max(0, h - maxRise);
            p.x = Math.random() * w;
            p.y = zoneTop + Math.random() * (h - zoneTop);
            p.vx = (Math.random() - 0.5) * 1.2 * spd;
            p.vy = (Math.random() - 0.5) * 1.0 * spd;
        }
    }

    this.initParticles = function (randomAge = true) {
        particles = [];
        let count = Math.round(BASE_MAX_PARTICLES * smokeDensity);
        for (let i = 0; i < count; i++) {
            particles.push(createSmokePuff(randomAge));
        }
    };

    // Obtener color activo para el humo
    function getEffectiveSmokeColor() {
        if (colorMode === "white") {
            return {
                hex: "#ffffff",
                glow: "rgba(255, 255, 255, 0.75)"
            };
        }
        if (colorMode === "custom") {
            return {
                hex: customColor,
                glow: hexToRgba(customColor, 0.75)
            };
        }

        // Modo 'theme': Sincronizado automáticamente con el tema activo
        let curKey = (typeof ThemePresets !== "undefined" && ThemePresets.getCurrentKey) ? ThemePresets.getCurrentKey() : "trap";
        let curTheme = (typeof ThemePresets !== "undefined" && ThemePresets.getCurrentTheme) ? ThemePresets.getCurrentTheme() : null;

        if (curKey === "rainbow") {
            let h = (typeof AuraSpectrum !== "undefined" && AuraSpectrum.getChameleonHue) ? AuraSpectrum.getChameleonHue() : 180;
            let qh = Math.floor(h / 4) * 4;
            return {
                hex: `hsl(${qh}, 100%, 65%)`,
                glow: `hsla(${qh}, 100%, 60%, 0.85)`
            };
        }

        let primary = curTheme ? (curTheme.primary || "#00f2fe") : "#00f2fe";
        let glow = curTheme ? (curTheme.glow || primary) : primary;

        // Si el tema es Trap Nation (#fffc00 amarillo base), usar fuego/humo de concierto
        if (curKey === "trap" || primary.toLowerCase() === "#fffc00") {
            return {
                hex: "#ff5500",
                glow: "rgba(255, 85, 0, 0.85)"
            };
        }

        return {
            hex: primary,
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

    // =========================================================================
    // Bucle Principal de Renderizado 60 FPS
    // =========================================================================
    let drawCallback = function (spectrum, multiplier, fullMultiplier) {
        if (!smokeEnabled || !ctx || !canvas) return;

        let w = window.innerWidth;
        let h = window.innerHeight;
        let resMult = (typeof Util !== "undefined" && Util.getResolutionMultiplier) ? Util.getResolutionMultiplier() : 1;

        // Análisis del Beat & Bajos 808
        let targetMult = (multiplier !== undefined && multiplier !== null) ? multiplier : 1.0;
        smoothedMult += (targetMult - smoothedMult) * 0.32;
        let delta = targetMult - prevMult;
        prevMult = targetMult;

        let bassEnergy = Math.max(0, smoothedMult - 0.28);
        let bassPulse = Math.pow(bassEnergy, 1.2) * smokeBassReact;

        // Iluminación reactiva con el bajo (como focos de escenario iluminando la niebla en el drop)
        let isBeatHit = (delta > 0.038 && targetMult > 1.08) || (targetMult > 1.20 && delta > 0.02);
        let now = performance.now();

        if (isBeatHit && (now - lastDropTime > 260)) {
            lastDropTime = now;
            // Generar una ráfaga de bocanadas frescas en el drop
            let burstCount = Math.min(4, Math.floor(2 + bassPulse * 3));
            for (let b = 0; b < burstCount; b++) {
                if (particles.length < BASE_MAX_PARTICLES * smokeDensity * 1.35) {
                    particles.push(createSmokePuff(false));
                }
            }
        }

        ctx.clearRect(0, 0, w, h);

        let color = getEffectiveSmokeColor();
        let sprites = getTintedSprites(color.hex);

        ctx.save();
        ctx.globalCompositeOperation = "source-over";

        for (let i = particles.length - 1; i >= 0; i--) {
            let p = particles[i];
            p.life++;

            // Límites de altura y disipación natural
            let isPastCeiling = false;
            let isCornerRight = (smokeDirection === "side-right" || smokeDirection === "corner-bottom-right");
            let isCornerLeft = (smokeDirection === "side-left" || smokeDirection === "corner-bottom-left");
            let isCornerBoth = (smokeDirection === "side-both" || smokeDirection === "corners-bottom-both");

            if (isCornerRight || isCornerLeft || isCornerBoth) {
                // En modo esquina de abajo, el humo se concentra en el tercio inferior (no sube a la mitad superior)
                let cornerCeiling = h * (0.35 * smokeMaxHeight + 0.44);
                if (p.y < cornerCeiling - 40) isPastCeiling = true;
                if (isCornerRight && p.x < w * 0.20) isPastCeiling = true;
                if (isCornerLeft && p.x > w * 0.80) isPastCeiling = true;
            } else if (smokeMaxHeight < 0.98) {
                if (smokeDirection === "down") {
                    let maxFall = h * smokeMaxHeight;
                    if (p.y > maxFall + 40) isPastCeiling = true;
                } else {
                    let maxRise = h * smokeMaxHeight;
                    let ceilingY = h - maxRise;
                    if (p.y < ceilingY - 40) isPastCeiling = true;
                }
            }

            if (p.life >= p.maxLife || isPastCeiling || p.x < -200 || p.x > w + 200 || p.y < -200 || p.y > h + 200) {
                // Si la densidad bajó, eliminar; de lo contrario, reciclar
                if (particles.length > Math.round(BASE_MAX_PARTICLES * smokeDensity)) {
                    particles.splice(i, 1);
                    continue;
                }
                p.life = 0;
                p.maxLife = Math.floor(180 + Math.random() * 200);
                p.radius = 80 + Math.random() * 60;
                p.wobblePhase = Math.random() * Math.PI * 2;
                spawnPuffAtSource(p, w, h, false);
            }

            // Expansión volumétrica
            if (p.radius < p.maxRadius) {
                p.radius += p.growthRate * (1.0 + bassPulse * 0.45);
            }

            // Movimiento fluido con vaivén armónico de aire
            p.wobblePhase += p.wobbleSpeed;
            let wobbleX = Math.sin(p.wobblePhase) * 0.65;
            let wobbleY = Math.cos(p.wobblePhase * 0.85) * 0.50;

            let curVx = (p.vx + wobbleX) * (1.0 + bassPulse * 0.35);
            let curVy = (p.vy + wobbleY) * (1.0 + bassPulse * 0.40);

            p.x += curVx;
            p.y += curVy;
            p.angle += p.spin;

            // 🌀 Interacción Física con Lente Gravitacional (si está activo)
            if (typeof GravitationalLens !== "undefined" && GravitationalLens.isEnabled && GravitationalLens.isEnabled()) {
                let lens = GravitationalLens.getLensInfo();
                if (lens && lens.active) {
                    let gdx = lens.x - p.x;
                    let gdy = lens.y - p.y;
                    let gdist = Math.hypot(gdx, gdy);
                    let effectRadius = lens.radius * 1.5;
                    if (gdist < effectRadius && gdist > 14) {
                        let pullNorm = 1.0 - (gdist / effectRadius);
                        let pullForce = (lens.gravity / (gdist + 40)) * (0.85 + bassPulse * 0.65) * pullNorm;
                        // Fuerza radial hacia el centro del lente
                        p.x += (gdx / gdist) * pullForce * 16.0;
                        p.y += (gdy / gdist) * pullForce * 16.0;
                        // Fuerza de arrastre orbital / vortex swirl
                        let spin = lens.spin || 1.0;
                        p.x += (-gdy / gdist) * pullForce * 12.0 * spin;
                        p.y += (gdx / gdist) * pullForce * 12.0 * spin;
                    }
                }
            }

            // Curva de opacidad: Fade In suave (25%) -> Meseta densa -> Fade Out suave (30%)
            let progress = p.life / p.maxLife;
            let fade = 1.0;
            if (progress < 0.25) {
                fade = progress / 0.25;
            } else if (progress > 0.70) {
                fade = (1.0 - progress) / 0.30;
            }

            // Atenuación suave al aproximarse a la altura máxima configurada
            let heightFade = 1.0;
            if (isCornerRight || isCornerLeft || isCornerBoth) {
                let cornerCeiling = h * (0.35 * smokeMaxHeight + 0.44);
                if (p.y < cornerCeiling) {
                    let ratio = Math.max(0, p.y - (cornerCeiling - 70)) / 70;
                    heightFade = Math.pow(Math.min(1.0, ratio), 1.35);
                }
            } else if (smokeMaxHeight < 0.98) {
                if (smokeDirection === "down") {
                    let maxFall = h * smokeMaxHeight;
                    let currentFall = Math.max(0, p.y);
                    let ratio = currentFall / Math.max(1, maxFall);
                    if (ratio > 0.45) {
                        heightFade = Math.pow(Math.max(0, (1.0 - ratio) / 0.55), 1.35);
                    }
                } else {
                    let maxRise = h * smokeMaxHeight;
                    let currentRise = Math.max(0, h - p.y);
                    let ratio = currentRise / Math.max(1, maxRise);
                    if (ratio > 0.45) {
                        heightFade = Math.pow(Math.max(0, (1.0 - ratio) / 0.55), 1.35);
                    }
                }
            }

            // Atenuación lateral natural para humo de esquina de abajo (como en la captura)
            let sideFade = 1.0;
            if (isCornerRight) {
                // Se difumina suavemente conforme avanza hacia el lado izquierdo pasadas las 45% de la pantalla
                let edgeThreshold = w * 0.46;
                if (p.x < edgeThreshold) {
                    sideFade = Math.max(0, Math.min(1.0, (p.x - w * 0.18) / (edgeThreshold - w * 0.18)));
                }
            } else if (isCornerLeft) {
                let edgeThreshold = w * 0.54;
                if (p.x > edgeThreshold) {
                    sideFade = Math.max(0, Math.min(1.0, (w * 0.82 - p.x) / (w * 0.82 - edgeThreshold)));
                }
            }

            // Iluminación por el golpe del bajo y atenuación de altura y flanco
            let curAlpha = p.baseAlpha * fade * heightFade * sideFade * (0.85 + bassPulse * 0.65);
            if (curAlpha <= 0.008) continue;

            let sprite = sprites[p.spriteIdx] || sprites[0];
            let drawSize = p.radius * 2;

            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.rotate(p.angle);
            ctx.globalAlpha = Math.min(0.85, curAlpha);

            // 1. Capa base de humo volumétrico translúcido (cero lag)
            ctx.drawImage(sprite, -p.radius, -p.radius, drawSize, drawSize);

            // 2. Resplandor e iluminación de escenario en los bajos (Modo Aditivo / Screen - CERO LAG, 100% GPU)
            if (bassPulse > 0.12) {
                ctx.globalCompositeOperation = "screen";
                ctx.globalAlpha = Math.min(0.65, curAlpha * (bassPulse * 0.60));
                let glowR = p.radius * 1.12;
                ctx.drawImage(sprite, -glowR, -glowR, glowR * 2, glowR * 2);
            }

            ctx.restore();
        }

        ctx.restore();
    };

    // =========================================================================
    // API Pública y Métodos de Configuración
    // =========================================================================
    this.isEnabled = function () { return smokeEnabled; };
    this.setEnabled = function (val) {
        smokeEnabled = !!val;
        try { localStorage.setItem(STORAGE_KEY_ENABLED, smokeEnabled ? "true" : "false"); } catch (e) {}
        this.updateUI();
        if (!smokeEnabled && ctx && canvas) {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
        }
        if (typeof SoundEffects !== "undefined" && SoundEffects.playClick) SoundEffects.playClick();
        if (typeof GuiWrapper !== "undefined" && GuiWrapper.showToast) {
            GuiWrapper.showToast(smokeEnabled ? "Humo de Escenario: Activado 🌫️" : "Humo de Escenario: Desactivado 🚫", "fa-smog");
        }
    };

    this.getLayer = function () { return smokeLayer; };
    this.setLayer = function (layer) {
        if (layer !== "behind" && layer !== "front") layer = "behind";
        smokeLayer = layer;
        try { localStorage.setItem(STORAGE_KEY_LAYER, smokeLayer); } catch (e) {}
        this.applyLayer();
        this.updateUI();
        if (typeof SoundEffects !== "undefined" && SoundEffects.playClick) SoundEffects.playClick();
        if (typeof GuiWrapper !== "undefined" && GuiWrapper.showToast) {
            let label = (smokeLayer === "front") ? "Humo: Al Frente de la Imagen 🌫️" : "Humo: Detrás de la Imagen 🛡️";
            GuiWrapper.showToast(label, "fa-layer-group");
        }
    };

    this.getDirection = function () { return smokeDirection; };
    this.setDirection = function (dir) {
        let validDirs = ["up", "up-right", "up-left", "down", "right", "left", "floating", "side-right", "side-left", "side-both", "corner-bottom-right", "corner-bottom-left", "corners-bottom-both"];
        if (!validDirs.includes(dir)) dir = "up";
        smokeDirection = dir;
        try { localStorage.setItem(STORAGE_KEY_DIRECTION, smokeDirection); } catch (e) {}
        this.initParticles(true);
        this.updateUI();
        if (typeof SoundEffects !== "undefined" && SoundEffects.playClick) SoundEffects.playClick();
        let labels = {
            "up": "Dirección: Suelo hacia Arriba ⬆️",
            "up-right": "Dirección: Suelo hacia la Derecha ↗️",
            "up-left": "Dirección: Suelo hacia la Izquierda ↖️",
            "down": "Dirección: Cascada hacia Abajo ⬇️",
            "right": "Dirección: Flujo a la Derecha ➡️",
            "left": "Dirección: Flujo a la Izquierda ⬅️",
            "floating": "Dirección: Flotante Ambiental 🌊",
            "side-right": "Dirección: Esquina Inferior Derecha (Como en la Captura) 📸↘️",
            "corner-bottom-right": "Dirección: Esquina Inferior Derecha (Como en la Captura) 📸↘️",
            "side-left": "Dirección: Esquina Inferior Izquierda ↙️🌫️",
            "corner-bottom-left": "Dirección: Esquina Inferior Izquierda ↙️🌫️",
            "side-both": "Dirección: Ambas Esquinas Inferiores ↙️🌫️↘️",
            "corners-bottom-both": "Dirección: Ambas Esquinas Inferiores ↙️🌫️↘️"
        };
        if (typeof GuiWrapper !== "undefined" && GuiWrapper.showToast) {
            GuiWrapper.showToast(labels[dir] || "Dirección de Humo", "fa-wind");
        }
    };

    this.getColorMode = function () { return colorMode; };
    this.setColorMode = function (mode) {
        if (mode !== "white" && mode !== "custom" && mode !== "theme") mode = "theme";
        colorMode = mode;
        try { localStorage.setItem(STORAGE_KEY_COLOR_MODE, colorMode); } catch (e) {}
        lastTintKey = ""; // forzar recreación de tintes
        this.updateUI();
        if (typeof SoundEffects !== "undefined" && SoundEffects.playClick) SoundEffects.playClick();
        let labels = {
            "theme": "Color del Humo: Sincronizado con Tema 🎨",
            "white": "Color del Humo: Blanco Clásico de Concierto ☁️",
            "custom": "Color del Humo: Personalizado 🌈"
        };
        if (typeof GuiWrapper !== "undefined" && GuiWrapper.showToast) {
            GuiWrapper.showToast(labels[mode] || "Color de Humo", "fa-palette");
        }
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
        lastTintKey = "";
        this.updateUI();
    };

    this.getMaxHeight = function () { return smokeMaxHeight; };
    this.setMaxHeight = function (val) {
        let parsed = parseFloat(val);
        if (isNaN(parsed)) parsed = 0.55;
        smokeMaxHeight = Math.max(0.20, Math.min(1.0, parsed));
        try { localStorage.setItem(STORAGE_KEY_MAX_HEIGHT, smokeMaxHeight.toString()); } catch (e) {}
        this.updateUI();
        if (typeof SoundEffects !== "undefined" && SoundEffects.playClick) SoundEffects.playClick();
        let hPercent = Math.round(smokeMaxHeight * 100);
        let tag = (hPercent <= 38) ? "Suelo 🌫️" : (hPercent <= 60) ? "Media pantalla 🎚️" : (hPercent <= 80) ? "Hombros 🕴️" : "Completo 🌌";
        if (typeof GuiWrapper !== "undefined" && GuiWrapper.showToast) {
            GuiWrapper.showToast(`Altura del Humo: ${hPercent}% (${tag})`, "fa-arrows-up-to-line");
        }
    };
    this.resetMaxHeight = function () {
        this.setMaxHeight(0.55);
        if (typeof SoundEffects !== "undefined" && SoundEffects.playClick) SoundEffects.playClick();
        if (typeof GuiWrapper !== "undefined" && GuiWrapper.showToast) {
            GuiWrapper.showToast("Altura de Humo: 55% (Media Pantalla) 🎚️", "fa-rotate-left");
        }
    };

    this.getOpacity = function () { return smokeOpacity; };
    this.setOpacity = function (val) {
        let parsed = parseFloat(val);
        if (isNaN(parsed)) parsed = 0.65;
        smokeOpacity = Math.max(0.15, Math.min(1.50, parsed));
        try { localStorage.setItem(STORAGE_KEY_OPACITY, smokeOpacity.toString()); } catch (e) {}
        // Actualizar partículas activas al instante
        particles.forEach(p => {
            p.baseAlpha = (0.10 + Math.random() * 0.12) * smokeOpacity;
        });
        this.updateUI();
    };
    this.resetOpacity = function () {
        this.setOpacity(0.65);
        if (typeof SoundEffects !== "undefined" && SoundEffects.playClick) SoundEffects.playClick();
        if (typeof GuiWrapper !== "undefined" && GuiWrapper.showToast) {
            GuiWrapper.showToast("Opacidad de Humo: 65% (Sedoso) ☁️", "fa-rotate-left");
        }
    };

    this.getDensity = function () { return smokeDensity; };
    this.setDensity = function (val) {
        let parsed = parseFloat(val);
        if (isNaN(parsed)) parsed = 1.0;
        smokeDensity = Math.max(0.3, Math.min(2.5, parsed));
        try { localStorage.setItem(STORAGE_KEY_DENSITY, smokeDensity.toString()); } catch (e) {}
        this.initParticles(false);
        this.updateUI();
    };
    this.resetDensity = function () {
        this.setDensity(1.0);
        if (typeof SoundEffects !== "undefined" && SoundEffects.playClick) SoundEffects.playClick();
        if (typeof GuiWrapper !== "undefined" && GuiWrapper.showToast) {
            GuiWrapper.showToast("Densidad de Humo: Normal (100%) ☁️", "fa-rotate-left");
        }
    };

    this.getSpeed = function () { return smokeSpeed; };
    this.setSpeed = function (val) {
        let parsed = parseFloat(val);
        if (isNaN(parsed)) parsed = 1.0;
        smokeSpeed = Math.max(0.2, Math.min(3.0, parsed));
        try { localStorage.setItem(STORAGE_KEY_SPEED, smokeSpeed.toString()); } catch (e) {}
        this.updateUI();
    };
    this.resetSpeed = function () {
        this.setSpeed(1.0);
        if (typeof SoundEffects !== "undefined" && SoundEffects.playClick) SoundEffects.playClick();
        if (typeof GuiWrapper !== "undefined" && GuiWrapper.showToast) {
            GuiWrapper.showToast("Velocidad de Humo: Normal (1.0x) ⚡", "fa-rotate-left");
        }
    };

    this.getBassReact = function () { return smokeBassReact; };
    this.setBassReact = function (val) {
        let parsed = parseFloat(val);
        if (isNaN(parsed)) parsed = 1.0;
        smokeBassReact = Math.max(0.0, Math.min(2.5, parsed));
        try { localStorage.setItem(STORAGE_KEY_BASS_REACT, smokeBassReact.toString()); } catch (e) {}
        this.updateUI();
    };
    this.resetBassReact = function () {
        this.setBassReact(1.0);
        if (typeof SoundEffects !== "undefined" && SoundEffects.playClick) SoundEffects.playClick();
        if (typeof GuiWrapper !== "undefined" && GuiWrapper.showToast) {
            GuiWrapper.showToast("Reacción al Bajo: Normal (100%) 💥", "fa-rotate-left");
        }
    };

    this.getCanvas = function () { return canvas; };

    // Sincronización con la Interfaz de Usuario
    this.updateUI = function () {
        const sw = document.getElementById("switch-stage-smoke-enabled");
        if (sw) sw.checked = smokeEnabled;

        const subGroup = document.getElementById("stage-smoke-options-subgroup");
        if (subGroup) {
            subGroup.style.display = smokeEnabled ? "flex" : "none";
        }

        // Chips de Capa (Detrás vs Al Frente)
        const layerChips = document.querySelectorAll(".smoke-layer-chip");
        layerChips.forEach(chip => {
            const l = chip.getAttribute("data-layer");
            chip.classList.toggle("active", l === smokeLayer);
        });

        // Chips y Slider de Altura Máxima
        const heightChips = document.querySelectorAll(".smoke-height-chip");
        heightChips.forEach(chip => {
            const hVal = parseFloat(chip.getAttribute("data-h"));
            chip.classList.toggle("active", Math.abs(hVal - smokeMaxHeight) < 0.06);
        });

        const sliderHeight = document.getElementById("slider-smoke-height");
        const labelHeight = document.getElementById("val-smoke-height");
        let hPercent = Math.round(smokeMaxHeight * 100);
        if (sliderHeight) sliderHeight.value = hPercent;
        if (labelHeight) {
            let hTag = (hPercent <= 38) ? " (Suelo)" : (hPercent <= 60) ? " (Media)" : (hPercent <= 80) ? " (Hombros)" : " (Completo)";
            labelHeight.textContent = `${hPercent}%${hTag}`;
        }

        // Chips de Dirección
        const dirChips = document.querySelectorAll(".smoke-dir-chip");
        dirChips.forEach(chip => {
            const d = chip.getAttribute("data-dir");
            let isActive = (d === smokeDirection) ||
                (d === "side-right" && smokeDirection === "corner-bottom-right") ||
                (d === "corner-bottom-right" && smokeDirection === "side-right") ||
                (d === "side-left" && smokeDirection === "corner-bottom-left") ||
                (d === "corner-bottom-left" && smokeDirection === "side-left") ||
                (d === "side-both" && smokeDirection === "corners-bottom-both") ||
                (d === "corners-bottom-both" && smokeDirection === "side-both");
            chip.classList.toggle("active", isActive);
        });

        // Chips de Color
        const colorChips = document.querySelectorAll(".smoke-color-chip");
        colorChips.forEach(chip => {
            const m = chip.getAttribute("data-cmode");
            chip.classList.toggle("active", m === colorMode);
        });

        const customPicker = document.getElementById("smoke-custom-color-picker");
        if (customPicker) {
            customPicker.style.display = (colorMode === "custom") ? "flex" : "none";
        }
        const colorInput = document.getElementById("smoke-custom-color-input");
        const colorLabel = document.getElementById("smoke-custom-color-label");
        if (colorInput) colorInput.value = customColor;
        if (colorLabel) colorLabel.textContent = customColor.toUpperCase();

        // Sliders
        const sliderOpacity = document.getElementById("slider-smoke-opacity");
        const labelOpacity = document.getElementById("val-smoke-opacity");
        if (sliderOpacity) sliderOpacity.value = Math.round(smokeOpacity * 100);
        if (labelOpacity) labelOpacity.textContent = `${Math.round(smokeOpacity * 100)}%`;

        const sliderDensity = document.getElementById("slider-smoke-density");
        const labelDensity = document.getElementById("val-smoke-density");
        if (sliderDensity) sliderDensity.value = Math.round(smokeDensity * 100);
        if (labelDensity) labelDensity.textContent = `${Math.round(smokeDensity * 100)}%`;

        const sliderSpeed = document.getElementById("slider-smoke-speed");
        const labelSpeed = document.getElementById("val-smoke-speed");
        if (sliderSpeed) sliderSpeed.value = Math.round(smokeSpeed * 100);
        if (labelSpeed) labelSpeed.textContent = `${smokeSpeed.toFixed(1)}x`;

        const sliderBass = document.getElementById("slider-smoke-bass");
        const labelBass = document.getElementById("val-smoke-bass");
        if (sliderBass) sliderBass.value = Math.round(smokeBassReact * 100);
        if (labelBass) labelBass.textContent = `${Math.round(smokeBassReact * 100)}%`;
    };

};
