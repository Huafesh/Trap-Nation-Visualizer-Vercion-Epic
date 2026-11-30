/**
 * Sad Nation Visualizer - Hybrid Epic Engine
 * Specially tailored for melancholic, sad, acoustic & lo-fi music.
 * 
 * Features:
 * 1. Liquid Ring Membrane (Around Central Emblem):
 *    - Fluid organic water wave wrapping around the central circle.
 *    - Reacts smoothly to melodic instruments (piano, acoustic guitar, vocals).
 *    - Dual harmonic glowing ribbons (inner brilliant white/cyan core + outer liquid water membrane).
 *    - Water Ripple Rings that smoothly detach and expand outward with notes.
 *    - Orbiting light tears / floating droplets around the perimeter.
 * 
 * 2. Floating Aurora Wave (Near Bottom Horizon):
 *    - Sleek, transparent audio aurora floating above the player dock.
 *    - ZERO opaque background blocks — preserves 100% of the wallpaper.
 *    - 2 multi-frequency harmonic neon lines with soft transparent ambient glow.
 */

let SadSpectrum = new function () {
    // Configuración de pulsares / anillos de agua (Modo Sad)
    let savedRippleMode = localStorage.getItem('tn_sad_ripple_mode');
    let rippleMode = (savedRippleMode === 'gentle' || savedRippleMode === 'intense' || savedRippleMode === 'off') ? savedRippleMode : 'flow';

    let savedMaxRipples = parseInt(localStorage.getItem('tn_sad_max_ripples'), 10);
    let maxRipples = (!isNaN(savedMaxRipples) && savedMaxRipples >= 1 && savedMaxRipples <= 8) ? savedMaxRipples : 4;

    let ripples = [];
    let lastRippleEnergy = 0;
    let lastRippleTime = 0;
    let liquidPhase = 0;
    let wavePhase = 0;

    const RING_POINTS = 64;
    let ringSmoothed = new Float32Array(RING_POINTS);
    let baseSmoothed = new Float32Array(48);

    // Orbiting light tears
    const TEARS_COUNT = 6;
    let tears = [];
    for (let t = 0; t < TEARS_COUNT; t++) {
        tears.push({
            angle: (t / TEARS_COUNT) * Math.PI * 2,
            speed: 0.008 + (t % 3) * 0.005,
            radiusOffset: 8 + (t % 2) * 12,
            size: 2.2 + (t % 3) * 0.8,
            alpha: 0.4 + (t % 4) * 0.15
        });
    }

    this.setUp = function () {
        Callbacks.addCallback(drawCallback, Priority.EARLY);
        this.updateUI();
    };

    this.getRippleMode = function () {
        return rippleMode;
    };

    this.setRippleMode = function (mode) {
        if (mode === 'flow' || mode === 'gentle' || mode === 'intense' || mode === 'off') {
            rippleMode = mode;
            localStorage.setItem('tn_sad_ripple_mode', rippleMode);
            if (rippleMode === 'gentle') {
                maxRipples = 2;
            } else if (rippleMode === 'flow') {
                maxRipples = 4;
            } else if (rippleMode === 'intense') {
                maxRipples = 6;
            } else if (rippleMode === 'off') {
                ripples = [];
            }
            localStorage.setItem('tn_sad_max_ripples', maxRipples);
            this.updateUI();
        }
        return rippleMode;
    };

    this.getMaxRipples = function () {
        return maxRipples;
    };

    this.setMaxRipples = function (val) {
        let num = parseInt(val, 10);
        if (!isNaN(num)) {
            maxRipples = Math.max(1, Math.min(8, num));
            localStorage.setItem('tn_sad_max_ripples', maxRipples);
            let valLabel = document.getElementById("sad-max-ripples-val");
            if (valLabel) valLabel.textContent = maxRipples;
        }
        return maxRipples;
    };

    this.updateUI = function () {
        let chipFlow = document.getElementById("chip-ripple-flow");
        let chipGentle = document.getElementById("chip-ripple-gentle");
        let chipIntense = document.getElementById("chip-ripple-intense");
        let chipOff = document.getElementById("chip-ripple-off");

        if (chipFlow) chipFlow.classList.toggle("active", rippleMode === 'flow');
        if (chipGentle) chipGentle.classList.toggle("active", rippleMode === 'gentle');
        if (chipIntense) chipIntense.classList.toggle("active", rippleMode === 'intense');
        if (chipOff) chipOff.classList.toggle("active", rippleMode === 'off');

        let slider = document.getElementById("slider-sad-max-ripples");
        let valLabel = document.getElementById("sad-max-ripples-val");
        if (slider) slider.value = maxRipples;
        if (valLabel) valLabel.textContent = maxRipples;
    };

    this.draw = function (spectrum, multiplier) {
        drawCallback(spectrum, multiplier);
    };

    let drawCallback = function (spectrum, multiplier) {
        if (typeof VisualizerModeManager === "undefined" || VisualizerModeManager.getMode() !== "sad") {
            return;
        }

        let ctx = Canvas.context;
        if (!ctx) return;

        let w = window.innerWidth;
        let h = window.innerHeight;
        let centerX = w / 2;
        let centerY = h / 2;

        let baseRad = (typeof Emblem !== "undefined" && Emblem.getRadius) ? Emblem.getRadius() : 100;
        let resMult = (typeof Util !== "undefined" && Util.getResolutionMultiplier) ? Util.getResolutionMultiplier() : 1;

        // Leer dinámicamente el tema actual (Camaleón, Rainbow, Trap, House, Chill, Bass, Rap, Custom)
        let currentTheme = (typeof ThemePresets !== "undefined" && ThemePresets.getCurrentTheme) ? ThemePresets.getCurrentTheme() : null;
        let primaryColor = currentTheme ? (currentTheme.primary || "#00f2fe") : "#00f2fe";
        let glowColor = currentTheme ? (currentTheme.glow || "rgba(0, 242, 254, 0.75)") : "rgba(0, 242, 254, 0.75)";
        let secondaryColor = currentTheme ? (currentTheme.secondary || primaryColor) : "#4facfe";

        liquidPhase += 0.024;
        wavePhase += 0.018;

        ctx.save();

        // 1. Water Ripple Shockwaves emanating outward from emblem
        updateAndDrawWaterRipples(ctx, centerX, centerY, baseRad, spectrum, multiplier, glowColor, primaryColor);

        // 2. Liquid Ring Spectrum Membrane around Central Circle
        drawLiquidRingMembrane(ctx, centerX, centerY, baseRad, spectrum, multiplier, resMult, primaryColor, glowColor, secondaryColor);

        // 3. Orbiting Tears of Light around the liquid ring
        drawOrbitingTears(ctx, centerX, centerY, baseRad, resMult, primaryColor);

        // 4. Floating Aurora Wave at the bottom (pure transparent, no opaque blocks)
        drawBottomAuroraWave(ctx, spectrum, multiplier, w, h, primaryColor, glowColor, secondaryColor);

        ctx.restore();
    };

    // =========================================================================
    // 1. Liquid Ring Membrane (Around Central Emblem)
    // =========================================================================
    function drawLiquidRingMembrane(ctx, centerX, centerY, baseRad, spectrum, multiplier, resMult, primaryColor, glowColor, secondaryColor) {
        let specLen = spectrum ? spectrum.length : 0;
        let ringCoords = [];
        let innerCoords = [];

        let maxRingHeight = 55 * resMult;

        // Subtle bass breathing for the liquid body
        let bassEnergy = 0;
        if (specLen > 4) {
            let b0 = spectrum[1] || 0;
            let b1 = spectrum[2] || 0;
            let rawBass = (b0 + b1) / 2;
            bassEnergy = Math.max(0, Math.min(1.0, rawBass > 1.0 ? rawBass / 255.0 : rawBass));
        }
        let bassBreath = bassEnergy * 14 * resMult;

        for (let i = 0; i < RING_POINTS; i++) {
            let theta = (i / RING_POINTS) * Math.PI * 2 - Math.PI / 2;

            // Symmetric audio mapping around circle (mirrored left and right)
            let normPhi = Math.abs(((i / RING_POINTS) * 2) - 1);
            let specIdx = Math.floor(Math.pow(normPhi, 0.8) * Math.min(32, Math.max(1, specLen - 1)));

            let val = specLen > 0 ? (spectrum[specIdx] || 0) : 0;
            let normVal = Math.max(0, Math.min(1.0, val > 1.0 ? (val / 255.0) : val));

            // Smooth value across frames for silky organic water fluidity
            ringSmoothed[i] += (normVal - ringSmoothed[i]) * 0.22;

            // Organic water undulating breathing motion
            let wobble = Math.sin(liquidPhase * 1.5 + theta * 3) * (3.8 * resMult) +
                         Math.cos(liquidPhase * 0.9 + theta * 5) * (2.4 * resMult);

            let amp = bassBreath + (ringSmoothed[i] * maxRingHeight) + wobble;
            let r = Math.max(baseRad * 0.9, baseRad + amp);
            let x = centerX + Math.cos(theta) * r;
            let y = centerY + Math.sin(theta) * r;

            ringCoords.push({ x, y });

            // Slightly inset secondary harmonic line
            let rInner = Math.max(baseRad * 0.88, baseRad + (amp * 0.62) - (2.5 * resMult));
            innerCoords.push({
                x: centerX + Math.cos(theta) * rInner,
                y: centerY + Math.sin(theta) * rInner
            });
        }

        // --- Layer A: Fluid Ambient Water Aura Fill ---
        ctx.save();
        ctx.beginPath();
        drawSmoothClosedCurve(ctx, ringCoords);
        let auraGrad = ctx.createRadialGradient(
            centerX, centerY, baseRad * 0.92,
            centerX, centerY, baseRad + (maxRingHeight * 1.35)
        );
        auraGrad.addColorStop(0, toRgba(primaryColor, 0.28));
        auraGrad.addColorStop(0.45, toRgba(secondaryColor, 0.14));
        auraGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = auraGrad;
        ctx.fill();
        ctx.restore();

        // --- Layer B: Secondary Liquid Harmonic Membrane ---
        ctx.save();
        ctx.beginPath();
        drawSmoothClosedCurve(ctx, innerCoords);
        ctx.lineWidth = 1.8 * resMult;
        ctx.strokeStyle = toRgba(secondaryColor, 0.55);
        ctx.shadowColor = glowColor;
        ctx.shadowBlur = 10 * resMult;
        ctx.stroke();
        ctx.restore();

        // --- Layer C: Main Glowing Water Crest Ribbon ---
        ctx.save();
        ctx.beginPath();
        drawSmoothClosedCurve(ctx, ringCoords);

        let strokeGrad = ctx.createLinearGradient(
            centerX - baseRad, centerY - baseRad,
            centerX + baseRad, centerY + baseRad
        );
        strokeGrad.addColorStop(0, "#ffffff");
        strokeGrad.addColorStop(0.3, primaryColor);
        strokeGrad.addColorStop(0.7, secondaryColor);
        strokeGrad.addColorStop(1, "#ffffff");

        ctx.strokeStyle = strokeGrad;
        ctx.lineWidth = 3.2 * resMult;
        ctx.shadowColor = glowColor;
        ctx.shadowBlur = 22 * resMult;
        ctx.stroke();

        // Core white hairline for electric brilliance
        ctx.lineWidth = 1.2 * resMult;
        ctx.strokeStyle = "rgba(255, 255, 255, 0.92)";
        ctx.shadowBlur = 4 * resMult;
        ctx.stroke();
        ctx.restore();
    }

    // =========================================================================
    // 2. Water Ripple Rings (Expanding from Circle - Ultra-Fast Anti-Lag Engine)
    // =========================================================================
    function updateAndDrawWaterRipples(ctx, centerX, centerY, baseRad, spectrum, multiplier, glowColor, primaryColor) {
        if (rippleMode === 'off' || maxRipples <= 0) {
            if (ripples.length > 0) ripples = [];
            return;
        }

        let now = Date.now();
        let specLen = spectrum ? spectrum.length : 0;

        // Acoustic & beat energy calculation
        let acousticEnergy = 0;
        if (specLen > 12) {
            acousticEnergy = ((spectrum[2] || 0) + (spectrum[5] || 0) + (spectrum[9] || 0) + (spectrum[14] || 0)) / 4;
            if (acousticEnergy > 1.0) acousticEnergy /= 255.0;
        } else {
            acousticEnergy = Math.max(0, multiplier - 1.0);
        }

        let energyDelta = acousticEnergy - lastRippleEnergy;
        lastRippleEnergy = acousticEnergy;

        let activeLimit = (rippleMode === 'gentle') ? 2 : maxRipples;
        let cooldown = (rippleMode === 'gentle') ? 520 : (rippleMode === 'flow' ? 400 : 320);

        // Detección inteligente de transitorios: en música con flow, solo dispara en impactos reales de beat/kick
        let isHardHit = (energyDelta > 0.065 && acousticEnergy > 0.18) || (multiplier > 1.35 && energyDelta > 0.045);
        let isMelodicNote = (energyDelta > 0.042 || acousticEnergy > 0.35);

        let shouldSpawn = (isHardHit || isMelodicNote) && (now - lastRippleTime > cooldown);

        if (shouldSpawn && (ripples.length < activeLimit || (isHardHit && ripples.length <= activeLimit + 1))) {
            // Si ya alcanzamos el límite activo de anillos, acelerar la disipación del más antiguo para no sobrecargar
            if (ripples.length >= activeLimit && ripples.length > 0) {
                ripples[0].alpha *= 0.55;
                ripples[0].speed *= 1.35;
            }

            ripples.push({
                radius: baseRad * 1.02,
                maxRadius: baseRad * (rippleMode === 'flow' ? 2.5 : 2.8),
                alpha: Math.min(0.85, 0.42 + acousticEnergy * 0.75),
                speed: (2.2 + acousticEnergy * 2.0) * (rippleMode === 'flow' ? 1.15 : 1.0),
                color: primaryColor
            });
            lastRippleTime = now;
        }

        // Renderizado Dual-Stroke ultra optimizado a 60/120 FPS sin lag
        let ripplesCount = ripples.length;
        for (let i = ripples.length - 1; i >= 0; i--) {
            let r = ripples[i];
            r.radius += r.speed;

            let progress = (r.radius - baseRad) / (r.maxRadius - baseRad);
            let currentAlpha = Math.max(0, r.alpha * (1 - progress));

            if (currentAlpha <= 0.01 || r.radius >= r.maxRadius) {
                ripples.splice(i, 1);
                continue;
            }

            ctx.save();
            ctx.beginPath();
            ctx.arc(centerX, centerY, r.radius, 0, Math.PI * 2);

            // Solo aplicamos shadowBlur pesado si hay 1 o 2 anillos y el anillo es muy joven
            if (progress < 0.22 && ripplesCount <= 2) {
                ctx.lineWidth = Math.max(1.2, 3.0 * (1 - progress));
                ctx.strokeStyle = `rgba(255, 255, 255, ${currentAlpha * 0.9})`;
                ctx.shadowBlur = 12 * (1 - progress);
                ctx.shadowColor = glowColor;
                ctx.stroke();

                ctx.beginPath();
                ctx.arc(centerX, centerY, r.radius + 2, 0, Math.PI * 2);
                ctx.lineWidth = 1;
                ctx.strokeStyle = r.color;
                ctx.globalAlpha = currentAlpha * 0.55;
                ctx.stroke();
            } else {
                // Técnica Dual-Stroke con blending de hardware: idéntico resplandor neón pero sin coste GPU
                // 1. Halo difuso exterior con color del tema
                ctx.lineWidth = Math.max(2.0, 4.8 * (1 - progress));
                ctx.strokeStyle = r.color;
                ctx.globalAlpha = currentAlpha * 0.48;
                ctx.stroke();

                // 2. Línea central brillante nítida
                ctx.beginPath();
                ctx.arc(centerX, centerY, r.radius, 0, Math.PI * 2);
                ctx.lineWidth = Math.max(1.0, 1.8 * (1 - progress));
                ctx.strokeStyle = `rgba(255, 255, 255, ${currentAlpha * 0.88})`;
                ctx.globalAlpha = 1.0;
                ctx.stroke();
            }
            ctx.restore();
        }
    }

    // =========================================================================
    // 3. Orbiting Tears of Light
    // =========================================================================
    function drawOrbitingTears(ctx, centerX, centerY, baseRad, resMult, primaryColor) {
        ctx.save();
        for (let i = 0; i < tears.length; i++) {
            let t = tears[i];
            t.angle += t.speed;

            let dist = baseRad + (t.radiusOffset * resMult) + Math.sin(liquidPhase * 1.5 + i) * 6;
            let tx = centerX + Math.cos(t.angle) * dist;
            let ty = centerY + Math.sin(t.angle) * dist;

            // Glowing orb
            let tearGrad = ctx.createRadialGradient(tx, ty, 0, tx, ty, t.size * 3.5);
            tearGrad.addColorStop(0, "rgba(255, 255, 255, 1.0)");
            tearGrad.addColorStop(0.35, primaryColor);
            tearGrad.addColorStop(1, "rgba(0, 0, 0, 0)");

            ctx.beginPath();
            ctx.arc(tx, ty, t.size * 3.5, 0, Math.PI * 2);
            ctx.fillStyle = tearGrad;
            ctx.globalAlpha = t.alpha;
            ctx.fill();

            // Core speck
            ctx.beginPath();
            ctx.arc(tx, ty, t.size * 0.8, 0, Math.PI * 2);
            ctx.fillStyle = "#ffffff";
            ctx.globalAlpha = Math.min(1.0, t.alpha * 1.5);
            ctx.fill();
        }
        ctx.restore();
    }

    // =========================================================================
    // 4. Floating Aurora Wave (Near Bottom Horizon, 100% Transparent Background)
    // =========================================================================
    function drawBottomAuroraWave(ctx, spectrum, multiplier, w, h, primaryColor, glowColor, secondaryColor) {
        let specLen = spectrum ? spectrum.length : 0;
        let horizonY = h - 68; // Floating comfortably above the dock
        let viewportW = Math.max(w, window.innerWidth, (document.documentElement && document.documentElement.clientWidth) || 0);
        let marginX = 160; // Extend significantly past both edges so screen shake or DPR never reveals the ends
        let startX = -marginX;
        let endX = viewportW + marginX;
        let totalSpan = endX - startX;

        let numPoints = 48;
        let stepX = totalSpan / (numPoints - 1);
        let maxWaveAmp = Math.min(46, h * 0.08);

        let wavePoints = [];
        for (let i = 0; i < numPoints; i++) {
            let specIdx = Math.floor((i / numPoints) * Math.min(48, Math.max(1, specLen - 1)));
            let val = specLen > 0 ? (spectrum[specIdx] || 0) : 0;
            let normVal = Math.max(0, Math.min(1.0, val > 1.0 ? (val / 255.0) : val));

            baseSmoothed[i] += (normVal - baseSmoothed[i]) * 0.18;

            let curX = startX + i * stepX;
            let screenRatio = Math.max(0, Math.min(1, curX / viewportW));
            let normX = screenRatio * 2 - 1; // -1 to +1 across screen
            let bell = Math.cos(normX * (Math.PI / 2.08));
            if (bell < 0) bell = 0;

            let sineWave = (Math.sin(wavePhase + i * 0.26) * 5.5 + Math.cos(wavePhase * 0.7 + i * 0.14) * 2.8) * Math.max(0.2, bell);
            let amp = (baseSmoothed[i] * maxWaveAmp * 1.4 * bell) + sineWave;

            let x = curX;
            let y = horizonY - amp;
            wavePoints.push({ x, y, amp });
        }

        ctx.save();
        ctx.lineCap = "round";
        ctx.lineJoin = "round";

        // Primary Glowing Aurora Ribbon
        ctx.beginPath();
        ctx.moveTo(wavePoints[0].x, wavePoints[0].y);
        for (let i = 0; i < wavePoints.length - 1; i++) {
            let p0 = wavePoints[i];
            let p1 = wavePoints[i + 1];
            let midX = (p0.x + p1.x) / 2;
            let midY = (p0.y + p1.y) / 2;
            ctx.quadraticCurveTo(p0.x, p0.y, midX, midY);
        }
        ctx.lineTo(wavePoints[wavePoints.length - 1].x, wavePoints[wavePoints.length - 1].y);

        let auroraGrad = ctx.createLinearGradient(0, horizonY - maxWaveAmp, viewportW, horizonY + maxWaveAmp);
        auroraGrad.addColorStop(0, toRgba(primaryColor, 0.45));
        auroraGrad.addColorStop(0.2, toRgba(primaryColor, 0.85));
        auroraGrad.addColorStop(0.5, "rgba(255, 255, 255, 0.95)");
        auroraGrad.addColorStop(0.8, toRgba(secondaryColor, 0.85));
        auroraGrad.addColorStop(1, toRgba(secondaryColor, 0.45));

        ctx.strokeStyle = auroraGrad;
        ctx.lineWidth = 2.4;
        ctx.shadowColor = glowColor;
        ctx.shadowBlur = 14;
        ctx.stroke();

        // Secondary soft ghost line - completely connected from start to end!
        ctx.beginPath();
        ctx.moveTo(wavePoints[0].x, wavePoints[0].y + 3);
        for (let i = 0; i < wavePoints.length - 1; i++) {
            let p0 = wavePoints[i];
            let p1 = wavePoints[i + 1];
            let midX = (p0.x + p1.x) / 2;
            let midY = ((p0.y + p1.y) / 2) + 3;
            ctx.quadraticCurveTo(p0.x, p0.y + 3, midX, midY);
        }
        ctx.lineTo(wavePoints[wavePoints.length - 1].x, wavePoints[wavePoints.length - 1].y + 3);
        ctx.lineWidth = 1.0;
        ctx.strokeStyle = toRgba(secondaryColor, 0.42);
        ctx.shadowBlur = 6;
        ctx.stroke();

        ctx.restore();
    }

    // Color conversion helper for rgba transparency
    function toRgba(color, alpha) {
        if (!color) return `rgba(0, 242, 254, ${alpha})`;
        if (color.startsWith('rgba')) {
            return color.replace(/[\d\.]+\)$/, `${alpha})`);
        }
        if (color.startsWith('rgb(')) {
            return color.replace('rgb(', 'rgba(').replace(')', `, ${alpha})`);
        }
        if (color.startsWith('hsla')) {
            return color.replace(/[\d\.]+\)$/, `${alpha})`);
        }
        if (color.startsWith('hsl(')) {
            return color.replace('hsl(', 'hsla(').replace(')', `, ${alpha})`);
        }
        if (color.startsWith('#')) {
            let hex = color.replace('#', '');
            if (hex.length === 3) hex = hex.split('').map(c => c + c).join('');
            let num = parseInt(hex, 16);
            let r = (num >> 16) & 255;
            let g = (num >> 8) & 255;
            let b = num & 255;
            return `rgba(${r}, ${g}, ${b}, ${alpha})`;
        }
        return color;
    }

    this.toRgba = toRgba;

    // Helper: Draw smooth closed quadratic Bézier curve through points
    function drawSmoothClosedCurve(ctx, points) {
        let len = points.length;
        if (len < 3) return;

        let firstMidX = (points[0].x + points[1].x) / 2;
        let firstMidY = (points[0].y + points[1].y) / 2;
        ctx.moveTo(firstMidX, firstMidY);

        for (let i = 1; i < len; i++) {
            let next = (i + 1) % len;
            let midX = (points[i].x + points[next].x) / 2;
            let midY = (points[i].y + points[next].y) / 2;
            ctx.quadraticCurveTo(points[i].x, points[i].y, midX, midY);
        }

        ctx.quadraticCurveTo(points[0].x, points[0].y, firstMidX, firstMidY);
        ctx.closePath();
    }
};

if (typeof window !== "undefined") {
    window.SadSpectrum = SadSpectrum;
}
