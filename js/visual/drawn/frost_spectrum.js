/**
 * Trap Nation Visualizer - Modo Frost Flow (Glacier & Ice Crystals) ❄️🧊
 * Motor de visualización de hielo y cristales glaciares de alta fidelidad:
 * - Espectro radial 360° compuesto por cristales y espinas de hielo facetadas en 3D
 * - Morfología de diamante y prisma glacial con refracción y destellos especulares
 * - Manto de Aurora Boreal Polar subyacente que respira armónicamente con los agudos
 * - Anillo de Permafrost con runas y diamantes de hielo orbitantes reactivos a bajos 808
 * - Ondas de choque de congelación expansivas en los drops (Frost Shockwaves)
 * - Sistema de ventisca ligera con copos hexagonales y diamantes flotantes (Blizzard)
 * - 6 Paletas gélidas: Glaciar Ártico ❄️, Diamante Puro 💎, Aurora Boreal 🌌, Hielo Cósmico 🔮, Cero Absoluto 🧊, Camaleón 🦎 y Personalizado 🎨
 */

let FrostSpectrum = new function () {

    // Claves de almacenamiento local
    const STORAGE_KEY_PALETTE = "tn_frost_palette";
    const STORAGE_KEY_CUSTOM_COLOR = "tn_frost_custom_color";
    const STORAGE_KEY_LENGTH = "tn_frost_crystal_length";
    const STORAGE_KEY_SHARPNESS = "tn_frost_sharpness";
    const STORAGE_KEY_SHOW_AURORA = "tn_frost_show_aurora";
    const STORAGE_KEY_SHOW_SHOCKWAVES = "tn_frost_show_shockwaves";
    const STORAGE_KEY_SHOW_HALO = "tn_frost_show_halo";
    const STORAGE_KEY_SHOW_BLIZZARD = "tn_frost_show_blizzard";
    const STORAGE_KEY_SHOW_PARTICLES = "tn_frost_show_particles";

    // Estado persistente
    let colorPalette = localStorage.getItem(STORAGE_KEY_PALETTE) || "arctic";
    let customColor = localStorage.getItem(STORAGE_KEY_CUSTOM_COLOR) || "#00f2fe";
    let crystalLengthMult = parseFloat(localStorage.getItem(STORAGE_KEY_LENGTH)) || 1.25;
    let sharpnessMult = parseFloat(localStorage.getItem(STORAGE_KEY_SHARPNESS)) || 1.0;
    let showAurora = localStorage.getItem(STORAGE_KEY_SHOW_AURORA) !== "false";
    let showShockwaves = localStorage.getItem(STORAGE_KEY_SHOW_SHOCKWAVES) !== "false";
    let showHalo = localStorage.getItem(STORAGE_KEY_SHOW_HALO) !== "false";
    let showBlizzard = localStorage.getItem(STORAGE_KEY_SHOW_BLIZZARD) !== "false";
    let showParticles = localStorage.getItem(STORAGE_KEY_SHOW_PARTICLES) !== "false";

    // Número de espinas/cristales en la corona glacial (potencia de 2 para simetría FFT)
    const CRYSTAL_COUNT = 64;
    let smoothedSpectrum = new Float32Array(CRYSTAL_COUNT);
    let smoothedMultiplier = 1.0;
    let prevMultiplier = 1.0;
    let frostTime = 0;
    let orbitAngle = 0;

    // Ondas de choque de congelación
    let frostShockwaves = [];

    // Pool de partículas de ventisca (Blizzard Snow & Ice Shards)
    const MAX_BLIZZARD_FLAKES = 40;
    let blizzardFlakes = [];

    this.setUp = function () {
        initBlizzardPool();
        Callbacks.addCallback(drawCallback, Priority.EARLY);
        this.updateUI();
        this.applyParticlesVisibility();
    };

    function initBlizzardPool() {
        blizzardFlakes = [];
        let w = window.innerWidth || 1920;
        let h = window.innerHeight || 1080;
        for (let i = 0; i < MAX_BLIZZARD_FLAKES; i++) {
            blizzardFlakes.push({
                x: Math.random() * w,
                y: Math.random() * h,
                vx: (Math.random() - 0.5) * 1.0,
                vy: 0.4 + Math.random() * 1.3,
                size: 2.0 + Math.random() * 3.0,
                alpha: 0.3 + Math.random() * 0.6,
                rotation: Math.random() * Math.PI * 2,
                rotSpeed: (Math.random() - 0.5) * 0.04,
                isDiamond: Math.random() > 0.45,
                seed: Math.random() * 100
            });
        }
    }

    // ==========================================
    // Paletas de Color y Gradientes Glaciares
    // ==========================================

    const PALETTES = {
        arctic: {
            name: "Glaciar Ártico ❄️",
            primary: "#00f2fe",
            secondary: "#4facfe",
            highlight: "#ffffff",
            glow: "rgba(0, 242, 254, 0.85)",
            aurora: "#00b4d8",
            dark: "#03045e"
        },
        diamond: {
            name: "Diamante Puro 💎",
            primary: "#38bdf8",
            secondary: "#bae6fd",
            highlight: "#ffffff",
            glow: "rgba(226, 232, 240, 0.9)",
            aurora: "#7dd3fc",
            dark: "#0f172a"
        },
        aurora: {
            name: "Aurora Boreal 🌌",
            primary: "#00ffcc",
            secondary: "#00b4d8",
            highlight: "#e0f7fa",
            glow: "rgba(0, 255, 204, 0.85)",
            aurora: "#06d6a0",
            dark: "#03045e"
        },
        cosmic: {
            name: "Hielo Cósmico 🔮",
            primary: "#c77dff",
            secondary: "#48cae4",
            highlight: "#ffffff",
            glow: "rgba(199, 125, 255, 0.85)",
            aurora: "#9d4edd",
            dark: "#240046"
        },
        cobalt: {
            name: "Cero Absoluto 🧊",
            primary: "#0077b6",
            secondary: "#90e0ef",
            highlight: "#ffffff",
            glow: "rgba(0, 119, 182, 0.85)",
            aurora: "#0096c7",
            dark: "#03045e"
        }
    };

    this.getCurrentColors = function () {
        if (colorPalette === "chameleon") {
            let curTheme = (typeof ThemePresets !== "undefined" && ThemePresets.getCurrentTheme) ? ThemePresets.getCurrentTheme() : null;
            let p = curTheme ? (curTheme.primary || "#00f2fe") : "#00f2fe";
            let s = curTheme ? (curTheme.secondary || "#4facfe") : "#4facfe";
            let g = curTheme ? (curTheme.glow || "rgba(0, 242, 254, 0.8)") : "rgba(0, 242, 254, 0.8)";
            return {
                primary: p,
                secondary: s,
                highlight: "#ffffff",
                glow: g,
                aurora: s,
                dark: darkenColor(p, 50)
            };
        }

        if (colorPalette === "custom") {
            let base = customColor || "#00f2fe";
            return {
                primary: base,
                secondary: lightenColor(base, 25),
                highlight: "#ffffff",
                glow: hexToRgba(base, 0.85),
                aurora: lightenColor(base, 15),
                dark: darkenColor(base, 50)
            };
        }

        return PALETTES[colorPalette] || PALETTES.arctic;
    };

    function hexToRgba(hex, alpha = 1) {
        let clean = hex.replace("#", "");
        if (clean.length === 3) clean = clean.split("").map(c => c + c).join("");
        let num = parseInt(clean, 16);
        let r = (num >> 16) & 255;
        let g = (num >> 8) & 255;
        let b = num & 255;
        return `rgba(${r}, ${g}, ${b}, ${alpha})`;
    }

    function lightenColor(hex, percent) {
        let clean = hex.replace("#", "");
        if (clean.length === 3) clean = clean.split("").map(c => c + c).join("");
        let num = parseInt(clean, 16);
        let r = Math.min(255, Math.floor(((num >> 16) & 255) + (255 - ((num >> 16) & 255)) * (percent / 100)));
        let g = Math.min(255, Math.floor(((num >> 8) & 255) + (255 - ((num >> 8) & 255)) * (percent / 100)));
        let b = Math.min(255, Math.floor((num & 255) + (255 - (num & 255)) * (percent / 100)));
        return `rgb(${r}, ${g}, ${b})`;
    }

    function darkenColor(hex, percent) {
        let clean = hex.replace("#", "");
        if (clean.length === 3) clean = clean.split("").map(c => c + c).join("");
        let num = parseInt(clean, 16);
        let r = Math.max(0, Math.floor(((num >> 16) & 255) * (1 - percent / 100)));
        let g = Math.max(0, Math.floor(((num >> 8) & 255) * (1 - percent / 100)));
        let b = Math.max(0, Math.floor((num & 255) * (1 - percent / 100)));
        return `rgb(${r}, ${g}, ${b})`;
    }

    // ==========================================
    // Bucle Principal de Renderizado (Ultra-Fluido a 60+ FPS sin lag)
    // ==========================================

    let drawCallback = function (spectrum, multiplier) {
        if (typeof VisualizerModeManager === "undefined" || VisualizerModeManager.getMode() !== "frost") {
            return;
        }

        let ctx = Canvas.context;
        if (!ctx) return;

        let w = window.innerWidth;
        let h = window.innerHeight;
        let centerX = w / 2;
        let centerY = h / 2;
        let minDim = Math.min(w, h);

        let targetMult = multiplier || 1.0;
        smoothedMultiplier += (targetMult - smoothedMultiplier) * 0.35;

        // Detección de Kick/Drop para Ondas de Choque Glaciares y Ventisca
        let deltaMult = targetMult - prevMultiplier;
        prevMultiplier = targetMult;

        if (deltaMult > 0.11 && targetMult > 1.25) {
            // Onda de choque de escarcha expansiva (máx 2 simultáneas para rendimiento pico)
            if (showShockwaves && frostShockwaves.length < 2) {
                frostShockwaves.push({
                    radius: minDim * 0.15,
                    maxRadius: minDim * 0.65,
                    alpha: 0.9,
                    speed: minDim * 0.026 * targetMult,
                    sides: 8 // Prisma octogonal cristalino
                });
            }

            // Impulso cinético de ventisca en el drop
            if (showBlizzard) {
                for (let i = 0; i < blizzardFlakes.length; i++) {
                    let f = blizzardFlakes[i];
                    let dx = f.x - centerX;
                    let dy = f.y - centerY;
                    let dist = Math.sqrt(dx * dx + dy * dy) || 1;
                    let push = (3.5 + Math.random() * 4.5) * targetMult;
                    f.vx += (dx / dist) * push;
                    f.vy += (dy / dist) * push;
                }
            }
        }

        // Tiempos de animación
        frostTime += 0.025 + (smoothedMultiplier - 1.0) * 0.03;
        orbitAngle += 0.008 + (smoothedMultiplier - 1.0) * 0.015;

        let colors = FrostSpectrum.getCurrentColors();
        let baseRadius = (typeof Emblem !== "undefined" && Emblem.calcRadius) ? Emblem.calcRadius(multiplier) : (minDim * 0.15);
        let resMult = (typeof Util !== "undefined" && Util.getResolutionMultiplier) ? Util.getResolutionMultiplier() : 1;

        // Suavizado del espectro de audio (Distribuido simétricamente)
        let specLen = spectrum ? spectrum.length : 0;
        if (specLen > 0) {
            let halfCount = CRYSTAL_COUNT / 2;
            for (let i = 0; i < CRYSTAL_COUNT; i++) {
                let normPos = i < halfCount ? i / halfCount : (CRYSTAL_COUNT - i) / halfCount;
                let specIdx = Math.floor(Math.pow(normPos, 1.15) * Math.min(48, Math.max(1, specLen - 1)));
                let raw = spectrum[specIdx] || 0;
                let normVal = Math.min(1.0, Math.max(0, raw > 1.0 ? raw / 255.0 : raw));

                // Ataque ágil y caída cristalina suave
                if (normVal > smoothedSpectrum[i]) {
                    smoothedSpectrum[i] += (normVal - smoothedSpectrum[i]) * 0.6;
                } else {
                    smoothedSpectrum[i] += (normVal - smoothedSpectrum[i]) * 0.18;
                }
            }
        }

        ctx.save();

        // 1. Ondas de Choque Glaciares (Polígonos Octogonales de Escarcha en GPU)
        if (showShockwaves && frostShockwaves.length > 0) {
            ctx.save();
            ctx.globalCompositeOperation = "lighter";
            for (let s = frostShockwaves.length - 1; s >= 0; s--) {
                let sw = frostShockwaves[s];
                sw.radius += sw.speed;
                sw.alpha *= 0.91;

                ctx.beginPath();
                for (let k = 0; k < sw.sides; k++) {
                    let a = (k / sw.sides) * Math.PI * 2 + (sw.radius * 0.01);
                    let px = centerX + Math.cos(a) * sw.radius;
                    let py = centerY + Math.sin(a) * sw.radius;
                    if (k === 0) ctx.moveTo(px, py);
                    else ctx.lineTo(px, py);
                }
                ctx.closePath();
                ctx.lineWidth = Math.max(1.5, 3.0 * sw.alpha * resMult);
                ctx.strokeStyle = hexToRgba(colors.primary, sw.alpha * 0.85);
                ctx.stroke();

                if (sw.alpha < 0.03 || sw.radius >= sw.maxRadius) {
                    frostShockwaves.splice(s, 1);
                }
            }
            ctx.restore();
        }

        // 2. Manto de Aurora Boreal Polar (Glow Etéreo Ondulante en GPU)
        if (showAurora) {
            ctx.save();
            ctx.globalCompositeOperation = "lighter";
            let aurRadius = baseRadius + 110 * resMult * crystalLengthMult * Math.min(1.4, smoothedMultiplier);
            let auroraGrad = ctx.createRadialGradient(
                centerX, centerY, baseRadius * 0.92,
                centerX, centerY, aurRadius
            );
            auroraGrad.addColorStop(0, hexToRgba(colors.dark, 0.35));
            auroraGrad.addColorStop(0.38, hexToRgba(colors.primary, 0.22 * Math.min(1.3, smoothedMultiplier)));
            auroraGrad.addColorStop(0.75, hexToRgba(colors.aurora, 0.1));
            auroraGrad.addColorStop(1, "rgba(0, 0, 0, 0)");

            ctx.beginPath();
            let auroraPoints = 36;
            for (let a = 0; a <= auroraPoints; a++) {
                let theta = (a / auroraPoints) * Math.PI * 2;
                let waveA = Math.sin(theta * 4 + frostTime * 2.0) * 14 * resMult;
                let waveB = Math.cos(theta * 7 - frostTime * 2.3) * 8 * resMult;
                let aurRad = baseRadius + 40 * resMult + (waveA + waveB) * smoothedMultiplier;
                let ax = centerX + Math.cos(theta) * aurRad;
                let ay = centerY + Math.sin(theta) * aurRad;
                if (a === 0) ctx.moveTo(ax, ay);
                else ctx.lineTo(ax, ay);
            }
            ctx.closePath();
            ctx.fillStyle = auroraGrad;
            ctx.fill();
            ctx.restore();
        }

        // 3. Anillo de Permafrost & Diamantes Rúnicos Orbitantes
        if (showHalo) {
            ctx.save();
            // Anillo principal brillante
            ctx.beginPath();
            ctx.arc(centerX, centerY, baseRadius + 3 * resMult, 0, Math.PI * 2);
            ctx.lineWidth = 2.0 * resMult;
            ctx.strokeStyle = hexToRgba(colors.primary, 0.65);
            ctx.stroke();

            // Anillo exterior segmentado
            ctx.beginPath();
            ctx.arc(centerX, centerY, baseRadius + 9 * resMult, 0, Math.PI * 2);
            ctx.lineWidth = 1.0 * resMult;
            ctx.setLineDash([5 * resMult, 8 * resMult]);
            ctx.lineDashOffset = -orbitAngle * 35;
            ctx.strokeStyle = hexToRgba(colors.secondary, 0.45);
            ctx.stroke();
            ctx.setLineDash([]);

            // 6 Diamantes de hielo orbitantes (calculados en un solo path sin save/restore por diamante)
            const RUNE_COUNT = 6;
            ctx.beginPath();
            for (let r = 0; r < RUNE_COUNT; r++) {
                let rAngle = orbitAngle + (r / RUNE_COUNT) * Math.PI * 2;
                let rDist = baseRadius + 11 * resMult;
                let rx = centerX + Math.cos(rAngle) * rDist;
                let ry = centerY + Math.sin(rAngle) * rDist;
                let dSize = (3.5 + (smoothedMultiplier - 1.0) * 3.0) * resMult;
                let cosA = Math.cos(rAngle);
                let sinA = Math.sin(rAngle);

                ctx.moveTo(rx - sinA * dSize, ry + cosA * dSize);
                ctx.lineTo(rx + cosA * dSize * 0.7, ry + sinA * dSize * 0.7);
                ctx.lineTo(rx + sinA * dSize, ry - cosA * dSize);
                ctx.lineTo(rx - cosA * dSize * 0.7, ry - sinA * dSize * 0.7);
                ctx.closePath();
            }
            ctx.fillStyle = colors.highlight;
            ctx.fill();
            ctx.restore();
        }

        // ========================================================
        // 4. CORONA DE CRISTALES DE HIELO FACETADOS 3D (Renderizado por Lotes a 60 FPS)
        // CERO asignaciones de gradientes en bucle. CERO shadowBlur costoso.
        // ========================================================
        let angleStep = (Math.PI * 2) / CRYSTAL_COUNT;
        let halfStep = angleStep * 0.46;
        let crystals = [];
        let maxTipR = baseRadius + 30 * resMult;
        let baseR = baseRadius + 2 * resMult;

        for (let i = 0; i < CRYSTAL_COUNT; i++) {
            let theta = i * angleStep - Math.PI / 2;
            let audioVal = smoothedSpectrum[i];

            // Variación armónica cristalina dinámica
            let crystalJitter = Math.sin(i * 3.7 + frostTime * 1.6) * 5 * resMult;
            let spikeLen = Math.max(10 * resMult, (14 + audioVal * 135 * crystalLengthMult + crystalJitter) * resMult * sharpnessMult);
            let tipR = baseRadius + spikeLen;
            if (tipR > maxTipR) maxTipR = tipR;

            let leftTheta = theta - halfStep;
            let rightTheta = theta + halfStep;

            crystals.push({
                theta: theta,
                audioVal: audioVal,
                tipX: centerX + Math.cos(theta) * tipR,
                tipY: centerY + Math.sin(theta) * tipR,
                leftX: centerX + Math.cos(leftTheta) * baseR,
                leftY: centerY + Math.sin(leftTheta) * baseR,
                rightX: centerX + Math.cos(rightTheta) * baseR,
                rightY: centerY + Math.sin(rightTheta) * baseR,
                midBaseX: centerX + Math.cos(theta) * (baseR + 4 * resMult),
                midBaseY: centerY + Math.sin(theta) * (baseR + 4 * resMult)
            });
        }

        // Dos Gradientes Maestros Radiales únicos por fotograma (ultra-rápidos en GPU)
        let gradLeft = ctx.createRadialGradient(centerX, centerY, baseRadius * 0.98, centerX, centerY, maxTipR);
        gradLeft.addColorStop(0, hexToRgba(colors.dark, 0.85));
        gradLeft.addColorStop(0.55, hexToRgba(colors.primary, 0.85));
        gradLeft.addColorStop(1, hexToRgba(colors.highlight, 0.95));

        let gradRight = ctx.createRadialGradient(centerX, centerY, baseRadius * 0.98, centerX, centerY, maxTipR);
        gradRight.addColorStop(0, hexToRgba(colors.primary, 0.7));
        gradRight.addColorStop(0.5, hexToRgba(colors.secondary, 0.9));
        gradRight.addColorStop(1, "#ffffff");

        // --- Lote 1: Facetas Izquierdas (Sombra & Profundidad Crystalline) ---
        ctx.beginPath();
        for (let i = 0; i < CRYSTAL_COUNT; i++) {
            let c = crystals[i];
            ctx.moveTo(c.leftX, c.leftY);
            ctx.lineTo(c.tipX, c.tipY);
            ctx.lineTo(c.midBaseX, c.midBaseY);
            ctx.closePath();
        }
        ctx.fillStyle = gradLeft;
        ctx.fill();

        // --- Lote 2: Facetas Derechas (Reflejo Especular Diamantado) ---
        ctx.beginPath();
        for (let i = 0; i < CRYSTAL_COUNT; i++) {
            let c = crystals[i];
            ctx.moveTo(c.rightX, c.rightY);
            ctx.lineTo(c.tipX, c.tipY);
            ctx.lineTo(c.midBaseX, c.midBaseY);
            ctx.closePath();
        }
        ctx.fillStyle = gradRight;
        ctx.fill();

        // --- Lote 3: Crestas Centrales y Aristas Afiladas de Hielo Puro ---
        ctx.beginPath();
        for (let i = 0; i < CRYSTAL_COUNT; i++) {
            let c = crystals[i];
            // Cresta central del prisma
            ctx.moveTo(c.midBaseX, c.midBaseY);
            ctx.lineTo(c.tipX, c.tipY);
            // Bordes exteriores afilados
            ctx.moveTo(c.leftX, c.leftY);
            ctx.lineTo(c.tipX, c.tipY);
            ctx.lineTo(c.rightX, c.rightY);
        }
        ctx.lineWidth = Math.max(1.0, 1.3 * resMult);
        ctx.strokeStyle = "rgba(255, 255, 255, 0.78)";
        ctx.stroke();

        // --- Lote 4: Brillo Neón Glaciar Acelerado por GPU (Additive Blend) ---
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.beginPath();
        for (let i = 0; i < CRYSTAL_COUNT; i++) {
            let c = crystals[i];
            if (c.audioVal > 0.25) {
                ctx.moveTo(c.midBaseX, c.midBaseY);
                ctx.lineTo(c.tipX, c.tipY);
            }
        }
        ctx.lineWidth = Math.max(1.5, 3.2 * resMult);
        ctx.strokeStyle = hexToRgba(colors.primary, 0.45);
        ctx.stroke();

        // --- Lote 5: Destellos de Diamante en Puntas de Alta Energía ---
        ctx.beginPath();
        for (let i = 0; i < CRYSTAL_COUNT; i++) {
            let c = crystals[i];
            if (c.audioVal > 0.48 || (i % 4 === 0 && smoothedMultiplier > 1.15)) {
                let sparkR = (2.0 + c.audioVal * 3.5) * resMult;
                ctx.moveTo(c.tipX + sparkR, c.tipY);
                ctx.arc(c.tipX, c.tipY, sparkR, 0, Math.PI * 2);
            }
        }
        ctx.fillStyle = "#ffffff";
        ctx.fill();
        ctx.restore();

        // ========================================================
        // 5. Partículas de Ventisca de Nieve (Lotes Ultralivianos a 60 FPS)
        // ========================================================
        if (showBlizzard) {
            let bw = window.innerWidth;
            let bh = window.innerHeight;

            ctx.save();
            let diamondPath = false;
            let flakePath = false;

            // Lote A: Diamantes de Hielo Flotantes
            ctx.beginPath();
            for (let i = 0; i < blizzardFlakes.length; i++) {
                let f = blizzardFlakes[i];
                f.x += f.vx + Math.sin(frostTime + f.seed) * 0.6;
                f.y += f.vy;
                f.rotation += f.rotSpeed;
                f.vx *= 0.97;

                if (f.y > bh + 20) { f.y = -20; f.x = Math.random() * bw; }
                if (f.x < -20) f.x = bw + 20;
                if (f.x > bw + 20) f.x = -20;

                if (f.isDiamond) {
                    let cosR = Math.cos(f.rotation);
                    let sinR = Math.sin(f.rotation);
                    let s = f.size * resMult;
                    let sH = s * 0.6;
                    ctx.moveTo(f.x - sinR * s, f.y + cosR * s);
                    ctx.lineTo(f.x + cosR * sH, f.y + sinR * sH);
                    ctx.lineTo(f.x + sinR * s, f.y - cosR * s);
                    ctx.lineTo(f.x - cosR * sH, f.y - sinR * sH);
                    ctx.closePath();
                    diamondPath = true;
                }
            }
            if (diamondPath) {
                ctx.fillStyle = hexToRgba(colors.highlight, 0.7);
                ctx.fill();
            }

            // Lote B: Copos de Escarcha Cruzados
            ctx.beginPath();
            for (let i = 0; i < blizzardFlakes.length; i++) {
                let f = blizzardFlakes[i];
                if (!f.isDiamond) {
                    let cosR = Math.cos(f.rotation);
                    let sinR = Math.sin(f.rotation);
                    let s = f.size * resMult;
                    ctx.moveTo(f.x - cosR * s, f.y - sinR * s);
                    ctx.lineTo(f.x + cosR * s, f.y + sinR * s);
                    ctx.moveTo(f.x + sinR * s, f.y - cosR * s);
                    ctx.lineTo(f.x - sinR * s, f.y + cosR * s);
                    flakePath = true;
                }
            }
            if (flakePath) {
                ctx.lineWidth = 1.1 * resMult;
                ctx.strokeStyle = hexToRgba(colors.secondary, 0.55);
                ctx.stroke();
            }
            ctx.restore();
        }

        ctx.restore();
    };

    // ==========================================
    // Controles y Métodos de Configuración
    // ==========================================

    this.setColorPalette = function (paletteKey) {
        if (PALETTES[paletteKey] || paletteKey === "chameleon" || paletteKey === "custom") {
            colorPalette = paletteKey;
            localStorage.setItem(STORAGE_KEY_PALETTE, colorPalette);
            this.updateUI();
            if (typeof ThemePresets !== "undefined" && ThemePresets.applySongCoverPalette) {
                // Notificar refresco de estilizado si es necesario
            }
            if (typeof VisualizerModeManager !== "undefined" && VisualizerModeManager.getMode() === "frost") {
                this.applyParticlesVisibility();
            }
        }
    };

    this.getColorPalette = function () {
        return colorPalette;
    };

    this.setCustomColor = function (hex) {
        customColor = hex;
        localStorage.setItem(STORAGE_KEY_CUSTOM_COLOR, customColor);
        colorPalette = "custom";
        localStorage.setItem(STORAGE_KEY_PALETTE, "custom");
        this.updateUI();
        if (typeof VisualizerModeManager !== "undefined" && VisualizerModeManager.getMode() === "frost") {
            this.applyParticlesVisibility();
        }
    };

    this.getCustomColor = function () {
        return customColor;
    };

    this.setCrystalLength = function (val) {
        crystalLengthMult = Math.max(0.5, Math.min(2.5, parseFloat(val) || 1.25));
        localStorage.setItem(STORAGE_KEY_LENGTH, crystalLengthMult.toString());
        let label = document.getElementById("val-frost-length");
        if (label) label.textContent = `${Math.round(crystalLengthMult * 100)}%`;
    };

    this.getCrystalLength = function () {
        return crystalLengthMult;
    };

    this.setSharpness = function (val) {
        sharpnessMult = Math.max(0.5, Math.min(2.0, parseFloat(val) || 1.0));
        localStorage.setItem(STORAGE_KEY_SHARPNESS, sharpnessMult.toString());
        let label = document.getElementById("val-frost-sharpness");
        if (label) label.textContent = `${Math.round(sharpnessMult * 100)}%`;
    };

    this.getSharpness = function () {
        return sharpnessMult;
    };

    this.setShowAurora = function (val) {
        showAurora = !!val;
        localStorage.setItem(STORAGE_KEY_SHOW_AURORA, showAurora.toString());
    };

    this.getShowAurora = function () {
        return showAurora;
    };

    this.setShowShockwaves = function (val) {
        showShockwaves = !!val;
        localStorage.setItem(STORAGE_KEY_SHOW_SHOCKWAVES, showShockwaves.toString());
    };

    this.getShowShockwaves = function () {
        return showShockwaves;
    };

    this.setShowHalo = function (val) {
        showHalo = !!val;
        localStorage.setItem(STORAGE_KEY_SHOW_HALO, showHalo.toString());
    };

    this.getShowHalo = function () {
        return showHalo;
    };

    this.setShowBlizzard = function (val) {
        showBlizzard = !!val;
        localStorage.setItem(STORAGE_KEY_SHOW_BLIZZARD, showBlizzard.toString());
    };

    this.getShowBlizzard = function () {
        return showBlizzard;
    };

    this.setShowParticles = function (val) {
        showParticles = !!val;
        localStorage.setItem(STORAGE_KEY_SHOW_PARTICLES, showParticles.toString());
        this.applyParticlesVisibility();
    };

    this.getShowParticles = function () {
        return showParticles;
    };

    this.applyParticlesVisibility = function () {
        if (typeof VisualizerModeManager === "undefined" || VisualizerModeManager.getMode() !== "frost") return;

        if (typeof Particles !== "undefined" && Particles.setTriangleVisible) {
            Particles.setTriangleVisible(showParticles);
        }
        if (typeof Particles !== "undefined" && Particles.setThemeColor) {
            let colors = this.getCurrentColors();
            let hexStr = (colors.primary || "#00f2fe").replace("#", "");
            let colNum = parseInt(hexStr, 16);
            if (!isNaN(colNum)) {
                Particles.setThemeColor(colNum);
            }
        }
    };

    this.updateUI = function () {
        // 1. Botones de paleta
        let btns = document.querySelectorAll(".frost-color-btn");
        btns.forEach(b => {
            let p = b.getAttribute("data-fpalette");
            b.classList.toggle("active", p === colorPalette);
        });

        // 2. Picker custom
        let pickerBox = document.getElementById("frost-custom-color-picker");
        if (pickerBox) {
            pickerBox.style.display = (colorPalette === "custom") ? "flex" : "none";
        }
        let colorInput = document.getElementById("frost-custom-color-input");
        if (colorInput) colorInput.value = customColor;
        let colorLabel = document.getElementById("frost-custom-color-label");
        if (colorLabel) colorLabel.textContent = customColor.toUpperCase();

        // 3. Sliders
        let sliderLen = document.getElementById("slider-frost-length");
        if (sliderLen) sliderLen.value = Math.round(crystalLengthMult * 100);
        let labelLen = document.getElementById("val-frost-length");
        if (labelLen) labelLen.textContent = `${Math.round(crystalLengthMult * 100)}%`;

        let sliderSharp = document.getElementById("slider-frost-sharpness");
        if (sliderSharp) sliderSharp.value = Math.round(sharpnessMult * 100);
        let labelSharp = document.getElementById("val-frost-sharpness");
        if (labelSharp) labelSharp.textContent = `${Math.round(sharpnessMult * 100)}%`;

        // 4. Switches
        let swAurora = document.getElementById("switch-frost-aurora");
        if (swAurora) swAurora.checked = showAurora;

        let swShock = document.getElementById("switch-frost-shockwaves");
        if (swShock) swShock.checked = showShockwaves;

        let swHalo = document.getElementById("switch-frost-halo");
        if (swHalo) swHalo.checked = showHalo;

        let swBlizzard = document.getElementById("switch-frost-blizzard");
        if (swBlizzard) swBlizzard.checked = showBlizzard;

        let swPart = document.getElementById("switch-frost-particles");
        if (swPart) swPart.checked = showParticles;
    };

};
