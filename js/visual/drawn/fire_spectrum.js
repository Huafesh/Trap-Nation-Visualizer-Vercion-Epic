/**
 * Trap Nation Visualizer - Modo Inferno (Living Organic Flames & Firestorm) 🔥🌋
 * Motor de visualización de fuego vivo orgánico de alta fidelidad:
 * - Siluetas de fuego continuas ultrasuaves (Smooth Cardinal Splines): CERO púas, CERO espinas
 * - Morfología de llamas vivas: vientre de fuego curvo, lóbulos de combustión y crestas ondulantes (Lenguas de Fuego)
 * - 3 Capas térmicas continuas entrelazadas:
 *     1. Manto Exterior: Fuego Carmesí salvaje y puntas lamiendo al viento
 *     2. Cuerpo Medio: Muro de llamas denso en naranja volcánico y oro puro
 *     3. Núcleo Incandescente: Plasma blanco solar adherido al borde del círculo
 * - Lenguas de fuego lamiendo hacia arriba (Upward Thermal Convection & Buoyancy)
 * - Convección física: El fuego SUBE, nunca apunta hacia abajo como estalactitas
 * - Reacción explosiva a los bajos 808 de Trap Nation
 * - Sistema de brasas y chispas volantes (Embers) ultra-liviano por lotes a 60+ FPS
 * - Ondas de choque ígneas expansivas en los drops
 * - Paletas: Inferno Clásico 🔥, Azul Plasma 💙, Fuego Tóxico 💚, Fuego Cósmico 💜, Camaleón 🦎 y Personalizado 🎨
 */

let FireSpectrum = new function () {

    // Claves de almacenamiento local
    const STORAGE_KEY_PALETTE = "tn_fire_color_palette";
    const STORAGE_KEY_CUSTOM_COLOR = "tn_fire_custom_color";
    const STORAGE_KEY_HEIGHT = "tn_fire_flame_height";
    const STORAGE_KEY_TURBULENCE = "tn_fire_turbulence";
    const STORAGE_KEY_SHOW_EMBERS = "tn_fire_show_embers";
    const STORAGE_KEY_SHOW_SHOCKWAVES = "tn_fire_show_shockwaves";
    const STORAGE_KEY_SHOW_PARTICLES = "tn_fire_show_particles";
    const STORAGE_KEY_MAGMA_RING = "tn_fire_magma_ring";

    // Estado persistente
    let colorPalette = localStorage.getItem(STORAGE_KEY_PALETTE) || "classic";
    let customColor = localStorage.getItem(STORAGE_KEY_CUSTOM_COLOR) || "#ff4500";
    let flameHeightMult = parseFloat(localStorage.getItem(STORAGE_KEY_HEIGHT)) || 1.25;
    let turbulenceMult = parseFloat(localStorage.getItem(STORAGE_KEY_TURBULENCE)) || 1.0;
    let showEmbers = localStorage.getItem(STORAGE_KEY_SHOW_EMBERS) !== "false";
    let showShockwaves = localStorage.getItem(STORAGE_KEY_SHOW_SHOCKWAVES) !== "false";
    let showParticles = localStorage.getItem(STORAGE_KEY_SHOW_PARTICLES) !== "false";
    let showMagmaRing = localStorage.getItem(STORAGE_KEY_MAGMA_RING) !== "false";

    // Número de puntos para la silueta continua de fuego ultrasuave
    const FLAME_POINTS = 96;
    let smoothedSpectrum = new Float32Array(FLAME_POINTS);
    let smoothedMultiplier = 1.0;
    let prevMultiplier = 1.0;
    let flameTime = 0;

    // Ondas de choque de fuego
    let fireShockwaves = [];

    // Pool de partículas de brasas (Embers)
    const MAX_EMBERS = 75;
    let embers = [];

    this.setUp = function () {
        initEmberPool();
        Callbacks.addCallback(drawCallback, Priority.EARLY);
        this.updateUI();
        this.applyParticlesVisibility();
    };

    /**
     * Inicializa el pool de brasas incandescentes
     */
    function initEmberPool() {
        embers = [];
        for (let i = 0; i < MAX_EMBERS; i++) {
            embers.push({
                active: false,
                x: 0,
                y: 0,
                vx: 0,
                vy: 0,
                size: 2.0,
                currentSize: 2.0,
                life: 0,
                maxLife: 60,
                colorType: 0, // 0: hot white, 1: orange fire, 2: dark ruby ember
                wobbleSpeed: 3.5,
                wobblePhase: 0
            });
        }
    }

    /**
     * Spawnea una brasa ardiente
     */
    function spawnEmber(x, y, vx, vy, size, maxLife) {
        if (!showEmbers) return;
        let e = embers.find(item => !item.active);
        if (!e) return;

        e.active = true;
        e.x = x;
        e.y = y;
        e.vx = vx;
        e.vy = vy;
        e.size = size || (1.6 + Math.random() * 2.2);
        e.currentSize = e.size;
        e.life = 0;
        e.maxLife = maxLife || (40 + Math.random() * 35);
        e.colorType = Math.random() < 0.28 ? 0 : (Math.random() < 0.72 ? 1 : 2);
        e.wobbleSpeed = 2.5 + Math.random() * 3.5;
        e.wobblePhase = Math.random() * Math.PI * 2;
    }

    // ==========================================
    // Paletas de Color y Gradientes
    // ==========================================

    this.getCurrentColors = function () {
        if (colorPalette === "blue") {
            return {
                core: "#ffffff",
                inner: "#66ffff",
                mid: "#0088ff",
                outer: "#001899",
                glow: "rgba(0, 140, 255, 0.85)",
                smoke: "rgba(0, 15, 60, 0.2)"
            };
        } else if (colorPalette === "green") {
            return {
                core: "#ffffff",
                inner: "#b4ff00",
                mid: "#00e640",
                outer: "#005514",
                glow: "rgba(0, 230, 90, 0.85)",
                smoke: "rgba(5, 40, 15, 0.2)"
            };
        } else if (colorPalette === "violet") {
            return {
                core: "#ffffff",
                inner: "#ff70f5",
                mid: "#aa00ff",
                outer: "#450088",
                glow: "rgba(180, 0, 255, 0.85)",
                smoke: "rgba(30, 5, 50, 0.2)"
            };
        } else if (colorPalette === "chameleon") {
            let curTheme = (typeof ThemePresets !== "undefined" && ThemePresets.getCurrentTheme) ? ThemePresets.getCurrentTheme() : null;
            let p = curTheme ? (curTheme.primary || "#fffc00") : "#fffc00";
            let s = curTheme ? (curTheme.secondary || "#ff4800") : "#ff4800";
            let g = curTheme ? (curTheme.glow || "rgba(255, 252, 0, 0.85)") : "rgba(255, 252, 0, 0.85)";
            return {
                core: "#ffffff",
                inner: p,
                mid: s,
                outer: "#3b0000",
                glow: g,
                smoke: "rgba(35, 5, 5, 0.2)"
            };
        } else if (colorPalette === "custom") {
            let hex = customColor || "#ff4500";
            return {
                core: "#ffffff",
                inner: lightenColor(hex, 45),
                mid: hex,
                outer: darkenColor(hex, 52),
                glow: hexToRgba(hex, 0.85),
                smoke: "rgba(25, 5, 5, 0.2)"
            };
        } else {
            // 'classic' Inferno Clásico
            return {
                core: "#ffffff",
                inner: "#ffea00",
                mid: "#ff5500",
                outer: "#b30000",
                glow: "rgba(255, 75, 0, 0.85)",
                smoke: "rgba(45, 10, 5, 0.2)"
            };
        }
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
    // Bucle Principal de Renderizado (Orgánico y Fluido a 60+ FPS)
    // ==========================================

    let drawCallback = function (spectrum, multiplier) {
        if (typeof VisualizerModeManager === "undefined" || VisualizerModeManager.getMode() !== "fire") {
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

        // Detección de Kick/Drop para Llamarada Explosiva y Ondas de Choque
        let deltaMult = targetMult - prevMultiplier;
        prevMultiplier = targetMult;

        if (deltaMult > 0.12 && targetMult > 1.25) {
            // Onda de choque ígnea expansiva
            if (showShockwaves && fireShockwaves.length < 3) {
                fireShockwaves.push({
                    radius: minDim * 0.14,
                    maxRadius: minDim * 0.60,
                    alpha: 0.85,
                    speed: minDim * 0.024 * targetMult
                });
            }

            // Erupción de chispas en el drop
            if (showEmbers) {
                let burstCount = Math.floor(6 + targetMult * 6);
                for (let b = 0; b < burstCount; b++) {
                    let angle = Math.random() * Math.PI * 2;
                    let speed = (3.0 + Math.random() * 5.0) * targetMult;
                    let vx = Math.cos(angle) * speed;
                    let vy = Math.sin(angle) * speed - 2.0; // Fuerte impulso ascendente
                    let spawnR = minDim * 0.14;
                    spawnEmber(centerX + Math.cos(angle) * spawnR, centerY + Math.sin(angle) * spawnR, vx, vy, 1.8 + Math.random() * 2.2);
                }
            }
        }

        // Reloj de turbulencia térmica
        flameTime += 0.034 * turbulenceMult + (smoothedMultiplier - 1.0) * 0.045;

        let colors = FireSpectrum.getCurrentColors();
        let baseRadius = (typeof Emblem !== "undefined" && Emblem.calcRadius) ? Emblem.calcRadius(multiplier) : (minDim * 0.15);
        let resMult = (typeof Util !== "undefined" && Util.getResolutionMultiplier) ? Util.getResolutionMultiplier() : 1;

        // 1. Mapeo simétrico del espectro de audio
        // Los bajos 808 golpean en la cúspide (top = -PI/2) y flancos superiores,
        // mientras la base inferior actúa como lecho de brasas tranquilo
        let specLen = spectrum ? spectrum.length : 0;
        if (specLen > 0) {
            for (let i = 0; i < FLAME_POINTS; i++) {
                let theta = (i / FLAME_POINTS) * Math.PI * 2 - Math.PI / 2;
                // Distancia angular desde la cúspide (top = -PI/2) en [0, 1]
                let normAngle = Math.abs(theta - (-Math.PI / 2));
                if (normAngle > Math.PI) normAngle = Math.PI * 2 - normAngle;
                let distNorm = normAngle / Math.PI; // 0 en el tope (bajos), 1 abajo (lecho de fuego)

                // Mapeo: bajos y subbajos en el tope, medios y agudos en los costados
                let specIdx = Math.floor(Math.pow(distNorm, 0.85) * Math.min(48, Math.max(1, specLen - 1)));
                let raw = spectrum[specIdx] || 0;
                let normVal = Math.min(1.0, Math.max(0, raw > 1.0 ? raw / 255.0 : raw));

                // Ataque rápido, caída suave para fluidez orgánica
                if (normVal > smoothedSpectrum[i]) {
                    smoothedSpectrum[i] += (normVal - smoothedSpectrum[i]) * 0.45;
                } else {
                    smoothedSpectrum[i] += (normVal - smoothedSpectrum[i]) * 0.16;
                }
            }
        }

        ctx.save();

        // 2. Ondas de Choque Ígneas Expansivas en Drops
        if (showShockwaves && fireShockwaves.length > 0) {
            for (let s = fireShockwaves.length - 1; s >= 0; s--) {
                let sw = fireShockwaves[s];
                sw.radius += sw.speed;
                sw.alpha *= 0.92;

                ctx.beginPath();
                ctx.arc(centerX, centerY, sw.radius, 0, Math.PI * 2);
                ctx.lineWidth = Math.max(1.5, 3.5 * sw.alpha * resMult);
                ctx.strokeStyle = hexToRgba(colors.mid, sw.alpha * 0.75);
                ctx.stroke();

                if (sw.alpha < 0.03 || sw.radius >= sw.maxRadius) {
                    fireShockwaves.splice(s, 1);
                }
            }
        }

        // ==========================================
        // 3. GENERACIÓN DE SILUETAS DE FUEGO VIVO (3 Capas Entrelazadas)
        // CERO púas: Calculamos curvas cerradas continuas mediante Splines Cuadráticos
        // ==========================================
        let layer1Points = [];
        let layer2Points = [];
        let layer3Points = [];
        let maxFlameRadius = baseRadius + 30 * resMult;

        for (let i = 0; i < FLAME_POINTS; i++) {
            let theta = (i / FLAME_POINTS) * Math.PI * 2 - Math.PI / 2;
            let audioVal = smoothedSpectrum[i];

            // Convección física: El fuego sube (-sin(theta) > 0).
            // En la parte inferior amortiguamos la altura para que NO cuelguen espinas hacia abajo
            let sinVal = Math.sin(theta);
            let bottomDamping = 0.38 + 0.62 * Math.max(0, -sinVal);
            let upwardLift = Math.pow(Math.max(0, -sinVal), 1.25) * (34 * flameHeightMult * smoothedMultiplier);

            // --- Morfología de la Capa 1 (Llamas Exteriores Carmesí) ---
            // Usamos potencias de seno |sin|^1.6 para generar lóbulos de llamas orgánicas (Lenguas de fuego)
            let lobe1A = Math.pow(Math.abs(Math.sin(6 * theta + flameTime * 3.2)), 1.6);
            let lobe1B = Math.pow(Math.abs(Math.cos(10 * theta - flameTime * 4.4)), 1.4) * 0.48;
            let turb1 = Math.sin(18 * theta + flameTime * 6.5) * (0.22 * turbulenceMult);
            let wave1 = (lobe1A + lobe1B + turb1) * 32 * flameHeightMult;

            let flameLen1 = Math.max(18 * resMult, (20 + audioVal * 95 * flameHeightMult + wave1 + upwardLift) * resMult * bottomDamping);
            let r1 = baseRadius + flameLen1;
            if (r1 > maxFlameRadius) maxFlameRadius = r1;

            layer1Points.push({
                x: centerX + Math.cos(theta) * r1,
                y: centerY + Math.sin(theta) * r1
            });

            // --- Morfología de la Capa 2 (Cuerpo de Llamas Naranja & Oro) ---
            // Armónicos diferentes (7 y 12) y desfase para que baile en los huecos de la Capa 1
            let lobe2A = Math.pow(Math.abs(Math.sin(7 * theta - flameTime * 3.8 + 1.2)), 1.6);
            let lobe2B = Math.pow(Math.abs(Math.cos(12 * theta + flameTime * 4.8)), 1.4) * 0.45;
            let turb2 = Math.sin(21 * theta - flameTime * 7.5) * (0.18 * turbulenceMult);
            let wave2 = (lobe2A + lobe2B + turb2) * 25 * flameHeightMult;

            let flameLen2 = Math.max(14 * resMult, (16 + audioVal * 70 * flameHeightMult + wave2 + upwardLift * 0.72) * resMult * bottomDamping * 0.74);
            let r2 = baseRadius + flameLen2;

            layer2Points.push({
                x: centerX + Math.cos(theta) * r2,
                y: centerY + Math.sin(theta) * r2
            });

            // --- Morfología de la Capa 3 (Núcleo Blanco Incandescente) ---
            // Núcleo caliente que abraza el círculo y pulsa con fuerza al bombo
            let lobe3 = Math.pow(Math.abs(Math.sin(9 * theta + flameTime * 5.0 + 2.4)), 1.5) * 16 * flameHeightMult;
            let turb3 = Math.sin(25 * theta + flameTime * 9.0) * (0.15 * turbulenceMult);

            let flameLen3 = Math.max(8 * resMult, (10 + audioVal * 42 * flameHeightMult + (lobe3 + turb3) + upwardLift * 0.4) * resMult * bottomDamping * 0.42);
            let r3 = baseRadius + flameLen3;

            layer3Points.push({
                x: centerX + Math.cos(theta) * r3,
                y: centerY + Math.sin(theta) * r3
            });

            // Spawneo de micro-brasas desde las crestas de fuego ascendentes
            if (showEmbers && Math.random() < 0.08 && -sinVal > 0.1 && audioVal > 0.2) {
                let tx = centerX + Math.cos(theta) * r1;
                let ty = centerY + Math.sin(theta) * r1;
                let driftVx = (Math.random() - 0.5) * 1.5 + Math.cos(theta) * 0.7;
                let driftVy = -1.8 - Math.random() * 2.2;
                spawnEmber(tx, ty, driftVx, driftVy, 1.4 + Math.random() * 2.0);
            }
        }

        // 4. Resplandor Ambiental de Calor (Suave y sin niebla)
        let auraRadius = maxFlameRadius * 1.06;
        let auraGrad = ctx.createRadialGradient(centerX, centerY, baseRadius * 0.95, centerX, centerY, auraRadius);
        auraGrad.addColorStop(0, hexToRgba(colors.inner, 0.14));
        auraGrad.addColorStop(0.40, hexToRgba(colors.mid, 0.07));
        auraGrad.addColorStop(0.85, hexToRgba(colors.outer, 0.02));
        auraGrad.addColorStop(1, "rgba(0,0,0,0)");

        ctx.beginPath();
        ctx.arc(centerX, centerY, auraRadius, 0, Math.PI * 2);
        ctx.fillStyle = auraGrad;
        ctx.fill();

        // ==========================================
        // DIBUJO CAPA 1: LLAMAS EXTERIORES (Carmesí Salvaje & Puntas Lamiendo)
        // Silueta continua ultrasuave mediante Cardinal Spline
        // ==========================================
        let outerGrad = ctx.createRadialGradient(centerX, centerY, baseRadius * 0.96, centerX, centerY, maxFlameRadius);
        outerGrad.addColorStop(0, colors.mid);
        outerGrad.addColorStop(0.42, colors.outer);
        outerGrad.addColorStop(0.88, hexToRgba(colors.outer, 0.55));
        outerGrad.addColorStop(1, hexToRgba(colors.outer, 0));

        ctx.beginPath();
        drawSmoothClosedCurve(ctx, layer1Points);
        ctx.fillStyle = outerGrad;
        ctx.fill();

        // ==========================================
        // DIBUJO CAPA 2: CUERPO DE FUEGO MEDIO (Oro Fundido y Naranja Ígneo)
        // ==========================================
        let midMaxR = baseRadius + (maxFlameRadius - baseRadius) * 0.74;
        let midGrad = ctx.createRadialGradient(centerX, centerY, baseRadius * 0.96, centerX, centerY, midMaxR);
        midGrad.addColorStop(0, colors.inner);
        midGrad.addColorStop(0.55, colors.mid);
        midGrad.addColorStop(0.92, hexToRgba(colors.mid, 0.5));
        midGrad.addColorStop(1, hexToRgba(colors.mid, 0));

        ctx.beginPath();
        drawSmoothClosedCurve(ctx, layer2Points);
        ctx.fillStyle = midGrad;
        ctx.fill();

        // ==========================================
        // DIBUJO CAPA 3: NÚCLEO BLANCO INCANDESCENTE (Plasma Solar)
        // ==========================================
        let coreMaxR = baseRadius + (maxFlameRadius - baseRadius) * 0.42;
        let coreGrad = ctx.createRadialGradient(centerX, centerY, baseRadius * 0.96, centerX, centerY, coreMaxR);
        coreGrad.addColorStop(0, "#ffffff");
        coreGrad.addColorStop(0.52, colors.inner);
        coreGrad.addColorStop(0.90, hexToRgba(colors.inner, 0.45));
        coreGrad.addColorStop(1, hexToRgba(colors.inner, 0));

        ctx.beginPath();
        drawSmoothClosedCurve(ctx, layer3Points);
        ctx.fillStyle = coreGrad;
        ctx.fill();

        // ==========================================
        // 5. LENGUAS DE FUEGO LAMIENDO HACIA ARRIBA (Sinuous Upward Licking Flames)
        // Dibujadas con vientre redondeado de pétalo/gota (CERO agujas rectas)
        // ==========================================
        const LICKING_TONGUES = 9;
        ctx.save();
        for (let t = 0; t < LICKING_TONGUES; t++) {
            // Distribuidas únicamente en el hemisferio superior (de -PI a 0)
            let baseAngle = -Math.PI + ((t + 0.5) / LICKING_TONGUES) * Math.PI;
            let normDist = Math.abs(baseAngle - (-Math.PI / 2)) / (Math.PI / 2); // 0 en la cúspide
            let audioIdx = Math.floor(normDist * 16);
            let audioEnergy = (smoothedSpectrum[audioIdx] || 0) * flameHeightMult;

            // Ondeado y oscilación de la punta (Flame Lick Flutter)
            let sway = Math.sin(flameTime * 3.6 + t * 1.4) * (0.12 * turbulenceMult);
            let tipAngle = baseAngle + sway;

            let tongueLen = (28 + audioEnergy * 80 + Math.sin(flameTime * 4.0 + t) * 12) * resMult * (1.1 - normDist * 0.35);
            let tipR = baseRadius + tongueLen;

            let tipX = centerX + Math.cos(tipAngle) * tipR;
            let tipY = centerY + Math.sin(tipAngle) * tipR;

            // Base de la lengua de fuego
            let spread = 0.16;
            let bLX = centerX + Math.cos(baseAngle - spread) * baseRadius;
            let bLY = centerY + Math.sin(baseAngle - spread) * baseRadius;
            let bRX = centerX + Math.cos(baseAngle + spread) * baseRadius;
            let bRY = centerY + Math.sin(baseAngle + spread) * baseRadius;

            // Puntos de control que ensanchan el vientre de la llama (Vientre de gota)
            let bellyR = baseRadius + tongueLen * 0.48;
            let ctrlLX = centerX + Math.cos(baseAngle - spread * 0.85 + sway * 0.4) * bellyR;
            let ctrlLY = centerY + Math.sin(baseAngle - spread * 0.85 + sway * 0.4) * bellyR;
            let ctrlRX = centerX + Math.cos(baseAngle + spread * 0.85 + sway * 0.4) * bellyR;
            let ctrlRY = centerY + Math.sin(baseAngle + spread * 0.85 + sway * 0.4) * bellyR;

            // Trazo con vientre suave
            ctx.beginPath();
            ctx.moveTo(bLX, bLY);
            ctx.quadraticCurveTo(ctrlLX, ctrlLY, tipX, tipY);
            ctx.quadraticCurveTo(ctrlRX, ctrlRY, bRX, bRY);
            ctx.arc(centerX, centerY, baseRadius, baseAngle + spread, baseAngle - spread, true);
            ctx.closePath();

            let lickGrad = ctx.createLinearGradient(centerX + Math.cos(baseAngle) * baseRadius, centerY + Math.sin(baseAngle) * baseRadius, tipX, tipY);
            lickGrad.addColorStop(0, colors.inner);
            lickGrad.addColorStop(0.55, hexToRgba(colors.mid, 0.75));
            lickGrad.addColorStop(0.92, hexToRgba(colors.outer, 0.4));
            lickGrad.addColorStop(1, "rgba(0,0,0,0)");
            ctx.fillStyle = lickGrad;
            ctx.fill();
        }
        ctx.restore();

        // ==========================================
        // 6. Filamento de Magma en el Emblema (Limpio y Nítido, Sin Halo Cegador)
        // ==========================================
        if (showMagmaRing) {
            ctx.beginPath();
            ctx.arc(centerX, centerY, baseRadius, 0, Math.PI * 2);
            ctx.lineWidth = 2.5 * resMult;
            ctx.strokeStyle = colors.inner;
            ctx.stroke();

            // Sutil borde interior incandescente
            ctx.beginPath();
            ctx.arc(centerX, centerY, baseRadius * 0.985, 0, Math.PI * 2);
            ctx.lineWidth = 1.2 * resMult;
            ctx.strokeStyle = "rgba(255, 255, 255, 0.75)";
            ctx.stroke();
        }

        // ==========================================
        // 7. Renderizado de Brasas por Lotes (Embers Ultra-Livianos)
        // ==========================================
        if (showEmbers) {
            // Actualizar física: ascienden suavemente con resistencia del aire
            for (let k = 0; k < embers.length; k++) {
                let em = embers[k];
                if (!em.active) continue;

                em.life++;
                if (em.life >= em.maxLife) {
                    em.active = false;
                    continue;
                }

                em.wobblePhase += 0.07;
                em.x += em.vx + Math.sin(flameTime * em.wobbleSpeed + em.wobblePhase) * 0.65;
                em.y += em.vy;
                em.vy *= 0.985;
                em.vx *= 0.98;

                let progress = em.life / em.maxLife;
                em.currentSize = Math.max(0.6, em.size * (1.0 - progress * 0.5));
            }

            // Pase 1: Brasas Blancas Incandescentes
            ctx.beginPath();
            for (let k = 0; k < embers.length; k++) {
                let em = embers[k];
                if (!em.active || em.colorType !== 0) continue;
                ctx.moveTo(em.x + em.currentSize, em.y);
                ctx.arc(em.x, em.y, em.currentSize, 0, Math.PI * 2);
            }
            ctx.fillStyle = "rgba(255, 255, 235, 0.88)";
            ctx.fill();

            // Pase 2: Brasas Naranjas Brillantes
            ctx.beginPath();
            for (let k = 0; k < embers.length; k++) {
                let em = embers[k];
                if (!em.active || em.colorType !== 1) continue;
                ctx.moveTo(em.x + em.currentSize, em.y);
                ctx.arc(em.x, em.y, em.currentSize, 0, Math.PI * 2);
            }
            ctx.fillStyle = hexToRgba(colors.mid, 0.82);
            ctx.fill();

            // Pase 3: Cenizas Carmesí
            ctx.beginPath();
            for (let k = 0; k < embers.length; k++) {
                let em = embers[k];
                if (!em.active || em.colorType !== 2) continue;
                ctx.moveTo(em.x + em.currentSize, em.y);
                ctx.arc(em.x, em.y, em.currentSize, 0, Math.PI * 2);
            }
            ctx.fillStyle = hexToRgba(colors.outer, 0.75);
            ctx.fill();
        }

        ctx.restore();
    };

    /**
     * Dibuja una curva cerrada ultrasuave (Cardinal Spline) conectando los puntos
     * a través de sus puntos medios con quadraticCurveTo para eliminar cualquier arista o púa
     */
    function drawSmoothClosedCurve(ctx, points) {
        let len = points.length;
        if (len < 3) return;

        let p0 = points[0];
        let p1 = points[1];
        let startMidX = (p0.x + p1.x) * 0.5;
        let startMidY = (p0.y + p1.y) * 0.5;

        ctx.moveTo(startMidX, startMidY);

        for (let i = 1; i < len; i++) {
            let curr = points[i];
            let next = points[(i + 1) % len];
            let midX = (curr.x + next.x) * 0.5;
            let midY = (curr.y + next.y) * 0.5;
            ctx.quadraticCurveTo(curr.x, curr.y, midX, midY);
        }

        let last = points[0];
        ctx.quadraticCurveTo(last.x, last.y, startMidX, startMidY);
        ctx.closePath();
    }

    // ==========================================
    // Métodos Públicos de Configuración
    // ==========================================

    this.setColorPalette = function (palette) {
        if (!["classic", "blue", "green", "violet", "chameleon", "custom"].includes(palette)) return;
        colorPalette = palette;
        localStorage.setItem(STORAGE_KEY_PALETTE, colorPalette);
        this.updateUI();

        if (typeof GuiWrapper !== "undefined" && GuiWrapper.showToast) {
            let labels = {
                classic: "Paleta Fuego: Inferno Clásico 🔥",
                blue: "Paleta Fuego: Azul Plasma 💙",
                green: "Paleta Fuego: Fuego Tóxico 💚",
                violet: "Paleta Fuego: Fuego Cósmico 💜",
                chameleon: "Paleta Fuego: Camaleón 🦎",
                custom: "Paleta Fuego: Personalizado 🎨"
            };
            GuiWrapper.showToast(labels[palette] || "Paleta de Fuego", "fa-fire-flame-curved");
        }
    };

    this.getColorPalette = function () {
        return colorPalette;
    };

    this.setCustomColor = function (color) {
        customColor = color;
        localStorage.setItem(STORAGE_KEY_CUSTOM_COLOR, customColor);
        this.setColorPalette("custom");
    };

    this.getCustomColor = function () {
        return customColor;
    };

    this.setFlameHeight = function (val) {
        flameHeightMult = Math.max(0.5, Math.min(2.5, parseFloat(val) || 1.25));
        localStorage.setItem(STORAGE_KEY_HEIGHT, flameHeightMult.toString());
        let valEl = document.getElementById("val-fire-height");
        if (valEl) valEl.textContent = `${Math.round(flameHeightMult * 100)}%`;
    };

    this.getFlameHeight = function () {
        return flameHeightMult;
    };

    this.setTurbulence = function (val) {
        turbulenceMult = Math.max(0.3, Math.min(2.2, parseFloat(val) || 1.0));
        localStorage.setItem(STORAGE_KEY_TURBULENCE, turbulenceMult.toString());
        let valEl = document.getElementById("val-fire-turbulence");
        if (valEl) valEl.textContent = `${Math.round(turbulenceMult * 100)}%`;
    };

    this.getTurbulence = function () {
        return turbulenceMult;
    };

    this.setShowEmbers = function (enabled) {
        showEmbers = !!enabled;
        localStorage.setItem(STORAGE_KEY_SHOW_EMBERS, showEmbers ? "true" : "false");
        if (!showEmbers) {
            embers.forEach(e => e.active = false);
        }
        if (typeof GuiWrapper !== "undefined" && GuiWrapper.showToast) {
            GuiWrapper.showToast(
                showEmbers ? "Brasas y Chispas Volantes: Activadas ✨" : "Brasas y Chispas: Desactivadas 🛑",
                showEmbers ? "fa-wand-magic-sparkles" : "fa-ban"
            );
        }
    };

    this.getShowEmbers = function () {
        return showEmbers;
    };

    this.setShowShockwaves = function (enabled) {
        showShockwaves = !!enabled;
        localStorage.setItem(STORAGE_KEY_SHOW_SHOCKWAVES, showShockwaves ? "true" : "false");
        if (!showShockwaves) {
            fireShockwaves = [];
        }
        if (typeof GuiWrapper !== "undefined" && GuiWrapper.showToast) {
            GuiWrapper.showToast(
                showShockwaves ? "Ondas de Choque Ígneas: Activadas 🌊" : "Ondas de Choque: Desactivadas 🛑",
                showShockwaves ? "fa-burst" : "fa-ban"
            );
        }
    };

    this.getShowShockwaves = function () {
        return showShockwaves;
    };

    this.setShowParticles = function (enabled) {
        showParticles = !!enabled;
        localStorage.setItem(STORAGE_KEY_SHOW_PARTICLES, showParticles ? "true" : "false");
        this.applyParticlesVisibility();
        if (typeof GuiWrapper !== "undefined" && GuiWrapper.showToast) {
            GuiWrapper.showToast(
                showParticles ? "Partículas 3D Espaciales: Activadas 🌌" : "Partículas 3D: Desactivadas 🛑",
                showParticles ? "fa-atom" : "fa-ban"
            );
        }
    };

    this.getShowParticles = function () {
        return showParticles;
    };

    this.setMagmaRing = function (enabled) {
        showMagmaRing = !!enabled;
        localStorage.setItem(STORAGE_KEY_MAGMA_RING, showMagmaRing ? "true" : "false");
        if (typeof GuiWrapper !== "undefined" && GuiWrapper.showToast) {
            GuiWrapper.showToast(
                showMagmaRing ? "Anillo de Magma en Núcleo: Activado 🌋" : "Anillo de Magma: Desactivado 👻",
                showMagmaRing ? "fa-circle-dot" : "fa-ghost"
            );
        }
    };

    this.getMagmaRing = function () {
        return showMagmaRing;
    };

    this.applyParticlesVisibility = function () {
        if (typeof VisualizerModeManager === "undefined" || VisualizerModeManager.getMode() !== "fire") return;
        if (typeof Particles !== "undefined" && typeof Particles.setTriangleVisible === "function") {
            Particles.setTriangleVisible(showParticles);
        }
    };

    /**
     * Sincroniza controles del modal de Ajustes
     */
    this.updateUI = function () {
        let paletteBtns = document.querySelectorAll(".fire-color-btn");
        paletteBtns.forEach(btn => {
            let p = btn.getAttribute("data-fpalette");
            btn.classList.toggle("active", p === colorPalette);
        });

        let customBox = document.getElementById("fire-custom-color-picker");
        if (customBox) customBox.style.display = (colorPalette === "custom") ? "flex" : "none";
        let customInput = document.getElementById("fire-custom-color-input");
        if (customInput) customInput.value = customColor;
        let customLabel = document.getElementById("fire-custom-color-label");
        if (customLabel) customLabel.textContent = customColor.toUpperCase();

        let heightSlider = document.getElementById("slider-fire-height");
        let heightVal = document.getElementById("val-fire-height");
        if (heightSlider) heightSlider.value = Math.round(flameHeightMult * 100);
        if (heightVal) heightVal.textContent = `${Math.round(flameHeightMult * 100)}%`;

        let turbSlider = document.getElementById("slider-fire-turbulence");
        let turbVal = document.getElementById("val-fire-turbulence");
        if (turbSlider) turbSlider.value = Math.round(turbulenceMult * 100);
        if (turbVal) turbVal.textContent = `${Math.round(turbulenceMult * 100)}%`;

        let embersSwitch = document.getElementById("switch-fire-embers");
        if (embersSwitch) embersSwitch.checked = showEmbers;

        let shockSwitch = document.getElementById("switch-fire-shockwaves");
        if (shockSwitch) shockSwitch.checked = showShockwaves;

        let magmaSwitch = document.getElementById("switch-fire-magma-ring");
        if (magmaSwitch) magmaSwitch.checked = showMagmaRing;

        let partSwitch = document.getElementById("switch-fire-particles");
        if (partSwitch) partSwitch.checked = showParticles;
    };

};

window.FireSpectrum = FireSpectrum;
