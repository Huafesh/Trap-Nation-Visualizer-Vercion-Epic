/**
 * Trap Nation Visualizer - Cyber Triangle (Prisma Neón Épico)
 * Visualizador geométrico de alta precisión e impacto visual:
 * - Triángulos concéntricos equiláteros de gran porte e imponente presencia escénica
 * - Espectro audio-reactivo calibrado con alta sensibilidad a graves, medios y agudos
 * - Modulación de onda tipo osciloscopio eléctrico con amplias crestas y valles reactivos
 * - Núcleo láser blanco incandescente (White-Hot Laser Core) con resplandor neón exterior
 * - Rebote de bajo (Bass Bounce) sísmico y enérgico
 * - Modos de color: Tema actual, Camaleón 🦎 y Personalizado 🎨
 */

let TriangleSpectrum = new function () {

    // Configuración y estado persistente
    const STORAGE_KEY_COLOR_MODE = "tn_triangle_color_mode";
    const STORAGE_KEY_CUSTOM_COLOR = "tn_triangle_custom_color";
    const STORAGE_KEY_LAYERS = "tn_triangle_layer_count";
    const STORAGE_KEY_AMPLITUDE = "tn_triangle_wave_amplitude";
    const STORAGE_KEY_SHOW_EMBLEM = "tn_triangle_show_emblem";
    const STORAGE_KEY_SHOW_PARTICLES = "tn_triangle_show_particles";

    let colorMode = localStorage.getItem(STORAGE_KEY_COLOR_MODE) || "default"; // 'default' | 'chameleon' | 'custom'
    let customColor = localStorage.getItem(STORAGE_KEY_CUSTOM_COLOR) || "#ff007f";
    let layerCount = parseInt(localStorage.getItem(STORAGE_KEY_LAYERS), 10) || 3;
    let waveAmplitude = parseFloat(localStorage.getItem(STORAGE_KEY_AMPLITUDE)) || 1.0;
    let showCenterEmblem = localStorage.getItem(STORAGE_KEY_SHOW_EMBLEM) === "true";
    let showParticles = localStorage.getItem(STORAGE_KEY_SHOW_PARTICLES) !== "false"; // default true

    // Física y suavizado
    let smoothedMultiplier = 1.0;
    let prevMultiplier = 1.0;
    let shockwaves = [];
    let vertexSparks = [];
    let chameleonHue = 320;

    // Física de rotación orgánica en su propio eje y flotación espacial
    let currentRotation = 0;       // Ángulo actual en radianes
    let angularVelocity = 0;       // Velocidad angular con inercia
    let currentFloatX = 0;         // Desplazamiento flotante X
    let currentFloatY = 0;         // Desplazamiento flotante Y

    this.setUp = function () {
        Callbacks.addCallback(drawCallback, Priority.EARLY);
        this.updateUI();
        this.applyParticlesVisibility();
    };

    // Getters y Setters
    this.getColorMode = function () { return colorMode; };
    this.setColorMode = function (mode) {
        if (mode !== "default" && mode !== "chameleon" && mode !== "custom") mode = "default";
        colorMode = mode;
        try { localStorage.setItem(STORAGE_KEY_COLOR_MODE, colorMode); } catch (e) {}
        this.updateUI();
        if (typeof SoundEffects !== "undefined" && SoundEffects.playClick) SoundEffects.playClick();
        if (typeof GuiWrapper !== "undefined" && GuiWrapper.showToast) {
            const labels = {
                default: "Color del Triángulo: Tema Activo ✨",
                chameleon: "Color del Triángulo: Modo Camaleón 🦎",
                custom: "Color del Triángulo: Personalizado 🎨"
            };
            GuiWrapper.showToast(labels[colorMode] || "Color actualizado", "fa-palette");
        }
    };

    this.getCustomColor = function () { return customColor; };
    this.setCustomColor = function (color) {
        if (!color || typeof color !== "string") return;
        customColor = color;
        colorMode = "custom";
        try {
            localStorage.setItem(STORAGE_KEY_CUSTOM_COLOR, customColor);
            localStorage.setItem(STORAGE_KEY_COLOR_MODE, "custom");
        } catch (e) {}
        this.updateUI();
    };

    this.getLayerCount = function () { return layerCount; };
    this.setLayerCount = function (count) {
        layerCount = Math.max(2, Math.min(5, parseInt(count, 10) || 3));
        try { localStorage.setItem(STORAGE_KEY_LAYERS, layerCount); } catch (e) {}
        this.updateUI();
    };

    this.getWaveAmplitude = function () { return waveAmplitude; };
    this.setWaveAmplitude = function (amp) {
        waveAmplitude = Math.max(0.2, Math.min(2.5, parseFloat(amp) || 1.0));
        try { localStorage.setItem(STORAGE_KEY_AMPLITUDE, waveAmplitude); } catch (e) {}
        this.updateUI();
    };

    this.getShowCenterEmblem = function () { return showCenterEmblem; };
    this.setShowCenterEmblem = function (show) {
        showCenterEmblem = !!show;
        try { localStorage.setItem(STORAGE_KEY_SHOW_EMBLEM, showCenterEmblem); } catch (e) {}
        this.updateUI();
    };

    this.getShowParticles = function () { return showParticles; };
    this.setShowParticles = function (show) {
        showParticles = !!show;
        try { localStorage.setItem(STORAGE_KEY_SHOW_PARTICLES, showParticles); } catch (e) {}
        this.updateUI();
        this.applyParticlesVisibility();
        if (typeof SoundEffects !== "undefined" && SoundEffects.playClick) SoundEffects.playClick();
        if (typeof GuiWrapper !== "undefined" && GuiWrapper.showToast) {
            GuiWrapper.showToast(showParticles ? "Partículas para el Triángulo: Activadas ✨" : "Partículas para el Triángulo: Desactivadas (Minimalista) 🌌", "fa-sparkles");
        }
    };

    this.applyParticlesVisibility = function () {
        let isTriangle = (typeof VisualizerModeManager !== "undefined" && VisualizerModeManager.getMode() === "triangle");
        if (isTriangle) {
            if (typeof Particles !== "undefined" && typeof Particles.setTriangleVisible === "function") {
                Particles.setTriangleVisible(showParticles);
            }
            if (typeof Renderer !== "undefined" && !showParticles) {
                if (typeof Renderer.clear === "function") Renderer.clear();
            }
        }
    };

    this.getRotation = function () { return currentRotation; };

    // Coordenada Y del centro geométrico ajustado para centrado visual perfecto con flotación
    this.getCenterY = function () {
        let h = window.innerHeight;
        let w = window.innerWidth;
        let minDim = Math.min(w, h);
        let baseR = minDim * 0.32;
        return (h / 2) + (baseR * 0.18) + currentFloatY;
    };

    // Sincronización con la interfaz de usuario
    this.updateUI = function () {
        const chipDefault = document.getElementById("chip-triangle-color-default");
        const chipChameleon = document.getElementById("chip-triangle-color-chameleon");
        const chipCustom = document.getElementById("chip-triangle-color-custom");

        if (chipDefault) chipDefault.classList.toggle("active", colorMode === "default");
        if (chipChameleon) chipChameleon.classList.toggle("active", colorMode === "chameleon");
        if (chipCustom) chipCustom.classList.toggle("active", colorMode === "custom");

        const customPicker = document.getElementById("triangle-custom-color-picker");
        if (customPicker) {
            customPicker.style.display = (colorMode === "custom") ? "flex" : "none";
        }

        const colorInput = document.getElementById("triangle-custom-color-input");
        const colorLabel = document.getElementById("triangle-custom-color-label");
        if (colorInput) colorInput.value = customColor;
        if (colorLabel) colorLabel.textContent = customColor.toUpperCase();

        const sliderAmp = document.getElementById("slider-triangle-amplitude");
        const labelAmp = document.getElementById("triangle-amplitude-val");
        if (sliderAmp) sliderAmp.value = Math.round(waveAmplitude * 100);
        if (labelAmp) labelAmp.textContent = `${Math.round(waveAmplitude * 100)}%`;

        const sliderLayers = document.getElementById("slider-triangle-layers");
        const labelLayers = document.getElementById("triangle-layers-val");
        if (sliderLayers) sliderLayers.value = layerCount;
        if (labelLayers) labelLayers.textContent = `${layerCount} Capas`;

        const switchEmblem = document.getElementById("switch-triangle-show-emblem");
        if (switchEmblem) switchEmblem.checked = showCenterEmblem;

        const switchParticles = document.getElementById("switch-triangle-show-particles");
        if (switchParticles) switchParticles.checked = showParticles;
    };

    // Obtener colores activos para renderizado
    function getActiveColors(multiplier) {
        let primary = "#ff007f";
        let secondary = "#00f2fe";
        let glow = "rgba(255, 0, 127, 0.75)";

        if (colorMode === "custom") {
            primary = customColor;
            secondary = "#ffffff";
            glow = hexToRgba(customColor, 0.85);
        } else if (colorMode === "chameleon") {
            let chamTheme = (typeof ThemePresets !== "undefined" && ThemePresets.themes && ThemePresets.themes.chameleon) ? ThemePresets.themes.chameleon : null;
            if (chamTheme && chamTheme.primary) {
                primary = chamTheme.primary;
                secondary = chamTheme.secondary || chamTheme.primary;
                glow = chamTheme.glow || hexToRgba(primary, 0.85);
            } else {
                primary = "#00f0ff";
                secondary = "#ffffff";
                glow = "rgba(0, 240, 255, 0.85)";
            }
        } else {
            let currentTheme = (typeof ThemePresets !== "undefined" && ThemePresets.getCurrentTheme) ? ThemePresets.getCurrentTheme() : null;
            if (currentTheme) {
                primary = currentTheme.primary || "#ff007f";
                secondary = currentTheme.secondary || currentTheme.primary || "#ffffff";
                glow = currentTheme.glow || hexToRgba(primary, 0.85);
            }
        }

        return { primary, secondary, glow };
    }

    function hexToRgba(hex, alpha) {
        if (!hex || typeof hex !== "string") return `rgba(255, 0, 127, ${alpha})`;
        let clean = hex.replace("#", "");
        if (clean.length === 3) {
            clean = clean.split("").map(c => c + c).join("");
        }
        if (clean.length === 6) {
            let r = parseInt(clean.substring(0, 2), 16) || 255;
            let g = parseInt(clean.substring(2, 4), 16) || 0;
            let b = parseInt(clean.substring(4, 6), 16) || 127;
            return `rgba(${r}, ${g}, ${b}, ${alpha})`;
        }
        return hex;
    }

    // Bucle Principal de Renderizado
    let drawCallback = function (spectrum, multiplier) {
        if (typeof VisualizerModeManager === "undefined" || VisualizerModeManager.getMode() !== "triangle") {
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
        smoothedMultiplier += (targetMult - smoothedMultiplier) * 0.32;

        // Detección de Kick/Drop para ondas expansivas
        let deltaMult = targetMult - prevMultiplier;
        prevMultiplier = targetMult;

        // Escala base majestuosa (~32% de la dimensión menor)
        // En los drops potentes, el triángulo rebota firmemente con un impulso de hasta +12%
        let bassBounce = Math.max(0, Math.min(1.0, (smoothedMultiplier - 1.0) / 0.65));
        let baseRadius = (minDim * 0.32) * (1.0 + bassBounce * 0.12);

        let timeNow = Date.now();
        let timeSec = timeNow * 0.001;

        // 1. Dinámica de Rotación Pseudo-Aleatoria sobre su propio eje:
        // Armónicos no conmensurables para que el vaivén angular nunca sea monótono
        let noiseTargetAngle = (Math.sin(timeSec * 0.65) * 0.034) + 
                               (Math.sin(timeSec * 1.12) * 0.022) + 
                               (Math.cos(timeSec * 0.38) * 0.016);

        // 2. Impulso físico de torsión reactiva en drops/kicks fuertes
        if (deltaMult > 0.22 && targetMult > 1.22) {
            let kickDir = (Math.random() < 0.5 ? -1 : 1);
            let torque = kickDir * (0.008 + (targetMult - 1.0) * 0.012);
            angularVelocity += torque;
        }

        // 3. Física de resorte amortiguado para una rotación suave, orgánica y contenida
        // Rango máximo acotado a ±0.070 rad (~±4.0 grados)
        let springForce = (noiseTargetAngle - currentRotation) * 0.055;
        angularVelocity = (angularVelocity + springForce) * 0.88;
        currentRotation += angularVelocity;
        currentRotation = Math.max(-0.070, Math.min(0.070, currentRotation));

        // 4. Flotación espacial suave en X e Y (prisma flotando en el espacio)
        let targetFloatX = (Math.sin(timeSec * 0.72) * 3.5 + Math.cos(timeSec * 1.30) * 2.0) * resMult;
        let targetFloatY = (Math.cos(timeSec * 0.58) * 4.0 + Math.sin(timeSec * 1.02) * 2.0) * resMult;
        currentFloatX += (targetFloatX - currentFloatX) * 0.08;
        currentFloatY += (targetFloatY - currentFloatY) * 0.08;

        // Centro visualmente equilibrado del triángulo equilátero con micro-flotación
        let cx = (w / 2) + currentFloatX;
        let cy = (h / 2) + (baseRadius * 0.18) + currentFloatY;
        let tilt = currentRotation;

        if (deltaMult > 0.22 && targetMult > 1.22) {
            triggerShockwave(targetMult, cx, cy, baseRadius, tilt);
        }

        ctx.save();

        let colors = getActiveColors(smoothedMultiplier);

        // 1. Dibujar Ondas de Choque Triangulares de fondo (Shockwaves)
        drawShockwaves(ctx, cx, cy, tilt, resMult);

        // 2. Dibujar Triángulos Concéntricos Audio-Reactivos con Núcleo Láser Neón
        drawConcentricTriangles(ctx, cx, cy, baseRadius, tilt, spectrum, colors, resMult, isGlow);

        // 3. Dibujar Chispas de Energía en Vértices
        drawVertexSparks(ctx, resMult);

        ctx.restore();
    };

    // Disparar onda de choque triangular en drop
    function triggerShockwave(mult, cx, cy, baseRadius, rotation) {
        if (shockwaves.length >= 4) return;
        let colors = getActiveColors(mult);
        let rot = rotation || 0;
        shockwaves.push({
            scale: 1.0,
            alpha: Math.min(0.85, 0.45 + (mult - 1.0) * 0.40),
            lineWidth: Math.min(5.5, 3.0 + (mult - 1.0) * 2.5),
            color: colors.primary,
            cx: cx,
            cy: cy,
            baseRadius: baseRadius,
            rotation: rot
        });

        if (!showParticles) return;

        // Crear chispas que irradian desde los 3 vértices rotados
        for (let i = 0; i < 3; i++) {
            let baseAngle = -Math.PI / 2 + (i * 2 * Math.PI / 3) + rot;
            let vx = cx + baseRadius * Math.cos(baseAngle);
            let vy = cy + baseRadius * Math.sin(baseAngle);

            for (let k = 0; k < 4; k++) {
                let pAngle = baseAngle + (Math.random() - 0.5) * 0.85;
                let speed = (2.0 + Math.random() * 4.5) * mult;
                vertexSparks.push({
                    x: vx,
                    y: vy,
                    vx: Math.cos(pAngle) * speed,
                    vy: Math.sin(pAngle) * speed,
                    alpha: 1.0,
                    size: 2.2 + Math.random() * 2.5,
                    color: colors.primary
                });
            }
        }
    }

    // Dibujar ondas expansivas triangulares
    function drawShockwaves(ctx, cx, cy, tilt, resMult) {
        for (let i = shockwaves.length - 1; i >= 0; i--) {
            let sw = shockwaves[i];
            sw.scale += 0.032;
            sw.alpha *= 0.91;

            if (sw.alpha < 0.02 || sw.scale > 1.55) {
                shockwaves.splice(i, 1);
                continue;
            }

            let r = sw.baseRadius * sw.scale;
            let shockRotation = (sw.rotation !== undefined) ? sw.rotation : tilt;
            let vertices = getEquilateralVertices(sw.cx, sw.cy, r, shockRotation);

            ctx.save();
            ctx.beginPath();
            ctx.moveTo(vertices[0].x, vertices[0].y);
            ctx.lineTo(vertices[1].x, vertices[1].y);
            ctx.lineTo(vertices[2].x, vertices[2].y);
            ctx.closePath();

            ctx.strokeStyle = sw.color;
            ctx.globalAlpha = sw.alpha;
            ctx.lineWidth = Math.max(1.5, sw.lineWidth * resMult);
            ctx.shadowColor = sw.color;
            ctx.shadowBlur = 18 * resMult;
            ctx.stroke();
            ctx.restore();
        }
    }

    // Dibujar partículas/chispas de los vértices
    function drawVertexSparks(ctx, resMult) {
        if (!showParticles) {
            vertexSparks.length = 0;
            return;
        }
        for (let i = vertexSparks.length - 1; i >= 0; i--) {
            let p = vertexSparks[i];
            p.x += p.vx;
            p.y += p.vy;
            p.alpha *= 0.90;

            if (p.alpha < 0.02) {
                vertexSparks.splice(i, 1);
                continue;
            }

            ctx.save();
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size * resMult, 0, Math.PI * 2);
            ctx.fillStyle = p.color;
            ctx.globalAlpha = p.alpha;
            ctx.shadowColor = p.color;
            ctx.shadowBlur = 10 * resMult;
            ctx.fill();
            ctx.restore();
        }
    }

    // Cálculo de los 3 vértices de un triángulo equilátero apuntando hacia arriba (delta)
    function getEquilateralVertices(cx, cy, radius, rotation) {
        let v = [];
        for (let i = 0; i < 3; i++) {
            let angle = -Math.PI / 2 + (i * 2 * Math.PI / 3) + rotation;
            v.push({
                x: cx + radius * Math.cos(angle),
                y: cy + radius * Math.sin(angle),
                angle: angle
            });
        }
        return v;
    }

    // Dibujar las capas de triángulos concéntricos
    function drawConcentricTriangles(ctx, cx, cy, baseRadius, tilt, spectrum, colors, resMult, isGlow) {
        // Escalas concéntricas con amplio espacio entre capas para ondas visibles
        let layerScales;
        if (layerCount === 2) {
            layerScales = [1.0, 0.68];
        } else if (layerCount === 4) {
            layerScales = [1.0, 0.78, 0.58, 0.40];
        } else if (layerCount === 5) {
            layerScales = [1.0, 0.80, 0.64, 0.48, 0.34];
        } else {
            // Predeterminado: 3 capas con separación amplia (idéntico a la referencia)
            layerScales = [1.0, 0.74, 0.50];
        }

        let specLen = (spectrum && spectrum.length) ? spectrum.length : 40;
        let timeNow = Date.now();
        let timeSec = timeNow * 0.001;

        layerScales.forEach((scale, layerIdx) => {
            let r = baseRadius * scale;
            let vertices = getEquilateralVertices(cx, cy, r, tilt);

            let isOuter = (layerIdx === 0);
            let layerAlpha = isOuter ? 0.98 : Math.max(0.70, 0.92 - layerIdx * 0.10);
            let strokeColor = isOuter ? colors.primary : (layerIdx % 2 === 1 ? colors.secondary : colors.primary);

            // Generar los puntos del camino para trazado dual (Neón + Núcleo Blanco)
            let pathPoints = [];

            // Amplitud de onda calibrada: 32px en la capa exterior para gran visibilidad y dinamismo
            let maxDisp = (32 * resMult * waveAmplitude) * (1.0 - layerIdx * 0.12);

            for (let side = 0; side < 3; side++) {
                let startV = vertices[side];
                let endV = vertices[(side + 1) % 3];

                let dx = endV.x - startV.x;
                let dy = endV.y - startV.y;
                let sideLen = Math.sqrt(dx * dx + dy * dy);
                if (sideLen < 1) continue;

                let ux = dx / sideLen;
                let uy = dy / sideLen;
                let nx = -uy;
                let ny = ux;

                // Asegurar que la normal apunte hacia el exterior geométrico
                let midX = (startV.x + endV.x) / 2;
                let midY = (startV.y + endV.y) / 2;
                if ((nx * (midX - cx) + ny * (midY - cy)) < 0) {
                    nx = -nx;
                    ny = -ny;
                }

                // 44 subdivisiones por lado para curvas de onda suaves y detalladas
                let segments = 44;
                if (side === 0) {
                    pathPoints.push({ x: startV.x, y: startV.y });
                }

                for (let step = 1; step <= segments; step++) {
                    let t = step / segments;
                    let baseX = startV.x + ux * (sideLen * t);
                    let baseY = startV.y + uy * (sideLen * t);

                    // Muestreo armónico y reactivo de frecuencias del espectro:
                    let fIdx = 0;
                    if (side === 1) {
                        // Lado inferior (base): Sub-bajo y graves en el centro, extendiéndose a medios-bajos
                        let distFromCenter = 1.0 - Math.abs(t - 0.5) * 2.0; // 1 en centro, 0 en esquinas
                        fIdx = Math.floor((1.0 - distFromCenter) * 8 + distFromCenter * 2); // Bins 2 a 8
                    } else if (side === 0) {
                        // Lado derecho (arriba hacia abajo): agudos arriba (bins 20-36), medios abajo (bins 6-15)
                        fIdx = Math.floor((1.0 - t) * (specLen - 4) * 0.85 + t * 5);
                    } else {
                        // Lado izquierdo (abajo hacia arriba): espejo simétrico del lado derecho
                        fIdx = Math.floor(t * (specLen - 4) * 0.85 + (1.0 - t) * 5);
                    }

                    fIdx = Math.max(0, Math.min(specLen - 1, fIdx));

                    // Sensibilidad dinámica mejorada: mapea el rango sonoro habitual (40-160) de forma viva y vibrante
                    let rawByte = (spectrum && spectrum[fIdx] != null) ? spectrum[fIdx] : 0;
                    let normAudio = Math.min(1.15, Math.pow(Math.max(0, rawByte) / 135.0, 0.85));

                    // Ventana parabólica suave que fija con precisión los 3 vértices
                    let windowFactor = Math.pow(Math.sin(Math.PI * t), 1.15);

                    // Ondulaciones tipo osciloscopio eléctrico ricas en armónicos
                    let wave1 = Math.sin((t * Math.PI * 10) + (timeSec * 6.5) + (layerIdx * 1.5)) * 0.50;
                    let wave2 = Math.sin((t * Math.PI * 22) - (timeSec * 10.0) + (layerIdx * 0.8)) * 0.28;
                    let jitter = wave1 + wave2;

                    // Empuje de bajo exterior + oscilación de onda:
                    let bassPush = normAudio * 0.42;
                    let waveOsc = jitter * (0.32 + normAudio * 0.68);
                    let totalDisp = (bassPush + waveOsc) * windowFactor * maxDisp;

                    let finalX = baseX + nx * totalDisp;
                    let finalY = baseY + ny * totalDisp;

                    pathPoints.push({ x: finalX, y: finalY });
                }
            }

            if (pathPoints.length < 3) return;

            function tracePath() {
                ctx.beginPath();
                ctx.moveTo(pathPoints[0].x, pathPoints[0].y);
                for (let p = 1; p < pathPoints.length; p++) {
                    ctx.lineTo(pathPoints[p].x, pathPoints[p].y);
                }
                ctx.closePath();
            }

            // Pinte 1: Resplandor Neón Lleno de Color y Brillo Intenso
            ctx.save();
            ctx.globalAlpha = layerAlpha;
            ctx.strokeStyle = strokeColor;
            ctx.lineWidth = Math.max(1.8, (isOuter ? 4.2 : 3.0) * resMult);

            if (isGlow) {
                ctx.shadowColor = isOuter ? colors.glow : strokeColor;
                ctx.shadowBlur = (isOuter ? 26 : 14) * resMult;
            } else {
                ctx.shadowBlur = 0;
            }

            tracePath();
            ctx.stroke();

            // Relleno ambiental translúcido en el interior del triángulo exterior
            if (isOuter) {
                let grad = ctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r * 0.95);
                grad.addColorStop(0, "rgba(0, 0, 0, 0)");
                grad.addColorStop(0.65, hexToRgba(colors.primary, 0.04));
                grad.addColorStop(1, hexToRgba(colors.primary, 0.15));
                ctx.fillStyle = grad;
                ctx.fill();
            }
            ctx.restore();

            // Pinte 2: Núcleo Láser Blanco Brillante (White-Hot Laser Core)
            ctx.save();
            ctx.globalAlpha = Math.min(1.0, layerAlpha * 0.95);
            ctx.strokeStyle = "#ffffff";
            ctx.lineWidth = Math.max(1.2, (isOuter ? 1.8 : 1.3) * resMult);
            ctx.shadowColor = "#ffffff";
            ctx.shadowBlur = (isGlow ? 3 : 0) * resMult;
            tracePath();
            ctx.stroke();
            ctx.restore();

            // Nodos Luminosos en los Vértices del triángulo exterior
            if (isOuter) {
                drawVertexNodes(ctx, vertices, colors, resMult, isGlow);
            }
        });
    }

    // Dibujar nodos de energía en los 3 vértices
    function drawVertexNodes(ctx, vertices, colors, resMult, isGlow) {
        let nodeRadius = Math.max(3.2, 4.5 * resMult * (0.85 + (smoothedMultiplier - 1.0) * 0.40));

        vertices.forEach((v) => {
            ctx.save();
            ctx.beginPath();
            ctx.arc(v.x, v.y, nodeRadius, 0, Math.PI * 2);
            ctx.fillStyle = "#ffffff";
            if (isGlow) {
                ctx.shadowColor = colors.primary;
                ctx.shadowBlur = 18 * resMult;
            }
            ctx.fill();

            // Anillo exterior de plasma
            ctx.beginPath();
            ctx.arc(v.x, v.y, nodeRadius * 1.6, 0, Math.PI * 2);
            ctx.strokeStyle = colors.primary;
            ctx.lineWidth = 1.4 * resMult;
            ctx.globalAlpha = 0.70;
            ctx.stroke();
            ctx.restore();
        });
    }

};
