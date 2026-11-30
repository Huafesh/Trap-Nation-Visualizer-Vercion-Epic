// =========================================================================
// GravitationalLens - Motor de Lente Gravitacional Cósmico & Distorsión 🌀
// Distorsión del espacio-tiempo al estilo Agujero Negro / Lente de Einstein:
// - Pasa de vez en cuando cruzando el humo, el visualizador o la escena completa
// - Reacciona al bajo 808 con pulsos de curvatura y ondas gravitacionales
// - Afecta selectivamente: Todo (Escena Global), Visualizador + Humo, Solo Humo,
//   Solo Visualizador o Solo Fondo
// =========================================================================

let GravitationalLens = new function () {

    const STORAGE_KEY_ENABLED = "tn_lens_enabled";
    const STORAGE_KEY_TARGET = "tn_lens_target";
    const STORAGE_KEY_MODE = "tn_lens_mode";
    const STORAGE_KEY_STRENGTH = "tn_lens_strength";
    const STORAGE_KEY_RADIUS = "tn_lens_radius";
    const STORAGE_KEY_SPEED = "tn_lens_speed";
    const STORAGE_KEY_BASS_REACT = "tn_lens_bass_react";
    const STORAGE_KEY_INTERVAL = "tn_lens_interval";
    const STORAGE_KEY_GLOW = "tn_lens_glow";
    const STORAGE_KEY_CHROMATIC = "tn_lens_chromatic";
    const STORAGE_KEY_HORIZON = "tn_lens_horizon";

    // Opciones y Estado
    let lensEnabled = false;
    let lensTarget = "all"; // 'all' | 'visualizer-smoke' | 'smoke' | 'visualizer' | 'background'
    let lensMode = "pass"; // 'pass' (de vez en cuando) | 'beat' (reactivo al beat) | 'continuous' (órbita) | 'cursor' (ratón)
    let lensStrength = 1.0; // 0.2 a 2.5 (fuerza de curvatura / Einstein radius)
    let lensRadius = 220; // 100 a 450 px (radio de influencia)
    let lensSpeed = 1.0; // 0.2 a 3.0 (velocidad de paso / crucero)
    let lensBassReact = 1.2; // 0.0 a 2.5 (reactividad con el bajo 808)
    let lensInterval = 18; // 8 a 60 s (tiempo entre pasadas en modo 'pass')
    let lensGlow = true; // Anillo de fotones / Einstein ring
    let lensChromatic = 1.0; // 0.0 a 2.0 (aberración cromática)
    let lensHorizon = 0.35; // 0.0 a 1.0 (sombra de horizonte de sucesos / núcleo)

    // Canvas y WebGL
    let canvas = null;
    let gl = null;
    let isWebGLSupported = false;
    let program = null;
    let quadBuffer = null;
    let texture = null;

    // Offscreen Canvas para capturar la región afectada
    let offscreenCanvas = null;
    let offscreenCtx = null;

    // Estado físico del lente en pantalla
    let lensX = -500;
    let lensY = -500;
    let currentRadius = 220;
    let currentStrength = 1.0;
    let isActiveOnScreen = false;
    let spinAngle = 0;

    // Control de Movimiento y Pasadas (Flyby Engine)
    let passState = "idle"; // 'idle' | 'approaching' | 'cruising' | 'exiting'
    let passProgress = 0.0;
    let passStartX = 0, passStartY = 0;
    let passMidX = 0, passMidY = 0;
    let passEndX = 0, passEndY = 0;
    let passDuration = 4500; // ms
    let passStartTime = 0;
    let lastPassEndTime = performance.now();
    let currentTrajectoryType = 0;

    // Control de Ondas Gravitacionales (Gravitational Waves en Drops)
    let ripplePhase = 0;
    let rippleIntensity = 0;
    let prevMultiplier = 1.0;
    let smoothedMult = 1.0;

    // Control de Cursor
    let cursorX = window.innerWidth * 0.5;
    let cursorY = window.innerHeight * 0.5;
    let hasCursorMoved = false;

    // Cargar ajustes guardados
    try {
        let savedEn = localStorage.getItem(STORAGE_KEY_ENABLED);
        if (savedEn !== null) lensEnabled = (savedEn === "true");

        let savedT = localStorage.getItem(STORAGE_KEY_TARGET);
        let validTargets = ["all", "visualizer-smoke", "smoke", "visualizer", "background"];
        if (validTargets.includes(savedT)) lensTarget = savedT;

        let savedM = localStorage.getItem(STORAGE_KEY_MODE);
        let validModes = ["pass", "beat", "continuous", "cursor"];
        if (validModes.includes(savedM)) lensMode = savedM;

        let savedStr = parseFloat(localStorage.getItem(STORAGE_KEY_STRENGTH));
        if (!isNaN(savedStr) && savedStr >= 0.2 && savedStr <= 2.5) lensStrength = savedStr;

        let savedRad = parseFloat(localStorage.getItem(STORAGE_KEY_RADIUS));
        if (!isNaN(savedRad) && savedRad >= 100 && savedRad <= 450) lensRadius = savedRad;

        let savedSpd = parseFloat(localStorage.getItem(STORAGE_KEY_SPEED));
        if (!isNaN(savedSpd) && savedSpd >= 0.2 && savedSpd <= 3.0) lensSpeed = savedSpd;

        let savedB = parseFloat(localStorage.getItem(STORAGE_KEY_BASS_REACT));
        if (!isNaN(savedB) && savedB >= 0.0 && savedB <= 2.5) lensBassReact = savedB;

        let savedInt = parseFloat(localStorage.getItem(STORAGE_KEY_INTERVAL));
        if (!isNaN(savedInt) && savedInt >= 8 && savedInt <= 60) lensInterval = savedInt;

        let savedG = localStorage.getItem(STORAGE_KEY_GLOW);
        if (savedG !== null) lensGlow = (savedG === "true");

        let savedChr = parseFloat(localStorage.getItem(STORAGE_KEY_CHROMATIC));
        if (!isNaN(savedChr) && savedChr >= 0.0 && savedChr <= 2.0) lensChromatic = savedChr;

        let savedH = parseFloat(localStorage.getItem(STORAGE_KEY_HORIZON));
        if (!isNaN(savedH) && savedH >= 0.0 && savedH <= 1.0) lensHorizon = savedH;
    } catch (e) {
        console.warn("GravitationalLens: error loading localStorage settings:", e);
    }

    // =========================================================================
    // Shaders de WebGL: Deformación Relativista de Espacio-Tiempo (Schwarzschild)
    // =========================================================================
    const VERTEX_SHADER_SRC = `
        attribute vec2 a_position;
        varying vec2 v_uv;
        void main() {
            v_uv = (a_position + 1.0) * 0.5;
            gl_Position = vec4(a_position, 0.0, 1.0);
        }
    `;

    const FRAGMENT_SHADER_SRC = `
        precision highp float;
        varying vec2 v_uv;

        uniform sampler2D u_image;
        uniform vec2 u_resolution;
        uniform vec2 u_lensCenter;
        uniform float u_lensRadius;
        uniform float u_einsteinRadius;
        uniform float u_strength;
        uniform float u_chromatic;
        uniform float u_eventHorizon;
        uniform float u_glow;
        uniform vec3 u_ringColor;
        uniform float u_ripplePhase;
        uniform float u_rippleIntensity;

        void main() {
            vec2 pixelCoord = v_uv * u_resolution;
            vec2 d = pixelCoord - u_lensCenter;
            float dist = length(d);

            if (dist > u_lensRadius) {
                // Fuera del radio de influencia no hay distorsión
                gl_FragColor = texture2D(u_image, v_uv);
                return;
            }

            // Normalización de distancia (0 en el centro, 1 en el límite)
            float normDist = dist / u_lensRadius;
            // Atenuación suave hacia el borde para transición 100% invisible
            float falloff = smoothstep(1.0, 0.40, normDist);

            // Fórmula de Deflexión Gravitacional de Einstein (desviación ~ r_E^2 / dist)
            float rE = u_einsteinRadius * u_strength;
            float rE2 = rE * rE;
            float displacement = (rE2 / max(dist, 14.0)) * falloff;

            // Onda gravitacional expansiva tras impacto de bajo
            if (u_rippleIntensity > 0.01) {
                float waveDist = abs(dist - u_ripplePhase * u_lensRadius);
                float ripple = sin(waveDist * 0.18) * exp(-waveDist * 0.04) * u_rippleIntensity * 16.0;
                displacement += ripple * falloff;
            }

            vec2 dir = (dist > 0.001) ? normalize(d) : vec2(0.0);
            vec2 warpedCoord = pixelCoord - dir * displacement;
            vec2 warpedUv = warpedCoord / u_resolution;
            warpedUv = clamp(warpedUv, 0.001, 0.999);

            vec4 color;
            // Aberración Cromática (los diferentes canales refractan con desfase espectral)
            if (u_chromatic > 0.05) {
                float chrOffset = u_chromatic * 4.5 * (rE / max(dist, 24.0)) * falloff;
                vec2 uvR = clamp((pixelCoord - dir * (displacement + chrOffset)) / u_resolution, 0.001, 0.999);
                vec2 uvB = clamp((pixelCoord - dir * (displacement - chrOffset)) / u_resolution, 0.001, 0.999);

                float r = texture2D(u_image, uvR).r;
                float g = texture2D(u_image, warpedUv).g;
                float b = texture2D(u_image, uvB).b;
                float a = texture2D(u_image, warpedUv).a;
                color = vec4(r, g, b, a);
            } else {
                color = texture2D(u_image, warpedUv);
            }

            // Anillo de Fotones / Einstein Ring (Resplandor en la órbita de fotones)
            if (u_glow > 0.01) {
                float ringDist = abs(dist - rE);
                float ring = exp(-(ringDist * ringDist) / (50.0 * max(0.5, u_strength))) * u_glow;
                color.rgb += u_ringColor * ring * falloff;
            }

            // Horizonte de Sucesos / Núcleo Sombrío (Sombra central de agujero negro)
            if (u_eventHorizon > 0.01) {
                float horizonR = rE * 0.42 * u_eventHorizon;
                float shadow = smoothstep(horizonR * 0.70, horizonR * 1.35, dist);
                color.rgb *= mix(shadow, 1.0, 1.0 - u_eventHorizon);
            }

            // Difuminado alfa en los bordes para fusión periférica perfecta
            float edgeAlpha = smoothstep(1.0, 0.88, normDist);
            color.a *= (1.0 - edgeAlpha);

            gl_FragColor = color;
        }
    `;

    // =========================================================================
    // Inicialización del Motor y Contexto WebGL
    // =========================================================================
    this.setUp = function () {
        canvas = document.getElementById("gravitational-lens-canvas");
        if (!canvas) {
            canvas = document.createElement("canvas");
            canvas.id = "gravitational-lens-canvas";
            canvas.style.position = "fixed";
            canvas.style.top = "0";
            canvas.style.left = "0";
            canvas.style.width = "100%";
            canvas.style.height = "100%";
            canvas.style.pointerEvents = "none";
            canvas.style.display = "none";
            let content = document.getElementById("content") || document.body;
            content.appendChild(canvas);
        }

        offscreenCanvas = document.createElement("canvas");
        offscreenCtx = offscreenCanvas.getContext("2d");

        initWebGL();
        this.updateSize();
        this.applyZIndex();

        window.addEventListener("resize", () => {
            this.updateSize();
        }, { passive: true });

        // Seguimiento del cursor para modo 'cursor'
        window.addEventListener("pointermove", (e) => {
            cursorX = e.clientX;
            cursorY = e.clientY;
            hasCursorMoved = true;
        }, { passive: true });

        // Registrar en el loop de callbacks de animación a prioridad LAST (tras render de todo)
        if (typeof Callbacks !== "undefined" && Callbacks.addCallback) {
            Callbacks.addCallback(drawCallback, Priority.LAST);
        }

        this.updateUI();
    };

    function initWebGL() {
        if (!canvas) return;
        try {
            gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: false }) ||
                 canvas.getContext("experimental-webgl", { alpha: true, premultipliedAlpha: false });
            if (!gl) {
                console.warn("GravitationalLens: WebGL no disponible, usando fallback 2D.");
                isWebGLSupported = false;
                return;
            }

            let vertShader = createShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER_SRC);
            let fragShader = createShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER_SRC);
            program = gl.createProgram();
            gl.attachShader(program, vertShader);
            gl.attachShader(program, fragShader);
            gl.linkProgram(program);

            if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
                console.error("GravitationalLens shader error:", gl.getProgramInfoLog(program));
                isWebGLSupported = false;
                return;
            }

            // Quad buffer (-1 to +1)
            quadBuffer = gl.createBuffer();
            gl.bindBuffer(gl.ARRAY_BUFFER, quadBuffer);
            let vertices = new Float32Array([
                -1.0, -1.0,
                 1.0, -1.0,
                -1.0,  1.0,
                -1.0,  1.0,
                 1.0, -1.0,
                 1.0,  1.0
            ]);
            gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);

            texture = gl.createTexture();
            gl.bindTexture(gl.TEXTURE_2D, texture);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

            isWebGLSupported = true;
        } catch (e) {
            console.warn("GravitationalLens: Falló inicialización WebGL:", e);
            isWebGLSupported = false;
        }
    }

    function createShader(glCtx, type, source) {
        let shader = glCtx.createShader(type);
        glCtx.shaderSource(shader, source);
        glCtx.compileShader(shader);
        if (!glCtx.getShaderParameter(shader, gl.COMPILE_STATUS)) {
            console.error("Shader compile error:", glCtx.getShaderInfoLog(shader));
            glCtx.deleteShader(shader);
            return null;
        }
        return shader;
    }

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

        if (gl && isWebGLSupported) {
            gl.viewport(0, 0, canvas.width, canvas.height);
        }
    };

    this.applyZIndex = function () {
        if (!canvas) return;
        // Ajustar el z-index de acuerdo al objetivo seleccionado
        if (lensTarget === "background") {
            canvas.style.zIndex = "2"; // Entre fondo y humo/círculo
        } else if (lensTarget === "smoke") {
            let smokeL = (typeof StageSmoke !== "undefined" && StageSmoke.getLayer) ? StageSmoke.getLayer() : "behind";
            canvas.style.zIndex = (smokeL === "front") ? "5" : "2.5";
        } else if (lensTarget === "visualizer") {
            canvas.style.zIndex = "3.8"; // Justo sobre #canvas
        } else if (lensTarget === "visualizer-smoke") {
            canvas.style.zIndex = "5"; // Sobre círculo y humo
        } else {
            // 'all': Todo completo
            canvas.style.zIndex = "6"; // Sobre todo el escenario
        }
    };

    // =========================================================================
    // Motor de Trayectorias y Cinemática del Lente ("De vez en cuando pasa")
    // =========================================================================
    function startFlybyPass() {
        let w = window.innerWidth;
        let h = window.innerHeight;
        passStartTime = performance.now();
        passState = "cruising";
        passProgress = 0.0;
        currentTrajectoryType = (currentTrajectoryType + 1) % 4;

        let spdMult = Math.max(0.2, lensSpeed);
        passDuration = Math.round((4800 + Math.random() * 1400) / spdMult);

        let r = lensRadius;

        if (currentTrajectoryType === 0) {
            // Trayectoria 1: Flanco Derecho a Izquierdo cruzando la zona del Humo Lateral
            passStartX = w + r + 40;
            passStartY = h * (0.60 + Math.random() * 0.25);
            passMidX = w * 0.50;
            passMidY = h * (0.50 + (Math.random() - 0.5) * 0.20);
            passEndX = -r - 40;
            passEndY = h * (0.35 + Math.random() * 0.35);
        } else if (currentTrajectoryType === 1) {
            // Trayectoria 2: Diagonal Cósmica desde Superior Derecha a Inferior Izquierda
            passStartX = w * 0.85 + Math.random() * (w * 0.25);
            passStartY = -r - 30;
            passMidX = w * (0.45 + (Math.random() - 0.5) * 0.20);
            passMidY = h * 0.50;
            passEndX = -r - 40;
            passEndY = h * (0.65 + Math.random() * 0.35);
        } else if (currentTrajectoryType === 2) {
            // Trayectoria 3: Slingshot alrededor del Círculo Central / Carátula
            passStartX = -r - 40;
            passStartY = h * 0.30;
            passMidX = w * 0.52;
            passMidY = h * 0.62; // Roza la base del círculo y el humo
            passEndX = w + r + 40;
            passEndY = h * 0.40;
        } else {
            // Trayectoria 4: Barrido a Ras de Suelo en el Humo de Concierto
            passStartX = w + r + 40;
            passStartY = h * (0.75 + Math.random() * 0.18);
            passMidX = w * 0.50;
            passMidY = h * 0.80;
            passEndX = -r - 40;
            passEndY = h * (0.72 + Math.random() * 0.18);
        }
    }

    this.triggerFlyby = function () {
        startFlybyPass();
        if (typeof SoundEffects !== "undefined" && SoundEffects.playClick) SoundEffects.playClick();
        if (typeof GuiWrapper !== "undefined" && GuiWrapper.showToast) {
            GuiWrapper.showToast("Lente Gravitacional: Pasada Cósmica Iniciada 🌀🚀", "fa-meteor");
        }
    };

    // Color del anillo de fotones sincronizado con el tema activo
    function getRingColor() {
        let curTheme = (typeof ThemePresets !== "undefined" && ThemePresets.getCurrentTheme) ? ThemePresets.getCurrentTheme() : null;
        let primary = curTheme ? (curTheme.glow || curTheme.primary || "#00f2fe") : "#00f2fe";

        // Mapear hex a vec3 RGB
        let clean = primary.replace("#", "");
        if (clean.length === 3) clean = clean.split("").map(c => c + c).join("");
        if (clean.length === 6) {
            let r = (parseInt(clean.substring(0, 2), 16) || 0) / 255;
            let g = (parseInt(clean.substring(2, 4), 16) || 242) / 255;
            let b = (parseInt(clean.substring(4, 6), 16) || 254) / 255;
            return [r, g, b];
        }
        return [0.0, 0.95, 1.0];
    }

    // =========================================================================
    // Loop de Renderizado Principal 60 FPS
    // =========================================================================
    let drawCallback = function (spectrum, multiplier, fullMultiplier) {
        if (!lensEnabled || !canvas) {
            if (canvas && canvas.style.display !== "none") {
                canvas.style.display = "none";
            }
            isActiveOnScreen = false;
            return;
        }

        let w = window.innerWidth;
        let h = window.innerHeight;
        let now = performance.now();

        // Análisis del Beat & Reactividad
        let targetMult = (multiplier !== undefined && multiplier !== null) ? multiplier : 1.0;
        smoothedMult += (targetMult - smoothedMult) * 0.35;
        let delta = targetMult - prevMultiplier;
        prevMultiplier = targetMult;

        let bassEnergy = Math.max(0, smoothedMult - 0.28);
        let bassPulse = Math.pow(bassEnergy, 1.3) * lensBassReact;

        // Disparo de ondas gravitacionales en drops fuertes
        let isBeatHit = (delta > 0.040 && targetMult > 1.10) || (targetMult > 1.25 && delta > 0.025);
        if (isBeatHit && rippleIntensity < 0.2) {
            rippleIntensity = 1.0;
            ripplePhase = 0.0;
        }

        if (rippleIntensity > 0.01) {
            ripplePhase += 0.028;
            rippleIntensity *= 0.94;
        } else {
            rippleIntensity = 0.0;
        }

        spinAngle += 0.015 * lensSpeed;

        // =====================================================================
        // Actualización de Posición según Modo
        // =====================================================================
        if (lensMode === "pass") {
            // Modo "Paso Periódico / De vez en cuando"
            if (passState === "idle") {
                let elapsedSinceLast = (now - lastPassEndTime) * 0.001;
                // Disparo por temporizador de intervalo o por drop musical fuerte
                let shouldTrigger = (elapsedSinceLast >= lensInterval) ||
                                    (isBeatHit && elapsedSinceLast >= Math.max(6, lensInterval * 0.45));
                if (shouldTrigger) {
                    startFlybyPass();
                } else {
                    isActiveOnScreen = false;
                    canvas.style.display = "none";
                    return;
                }
            }

            if (passState === "cruising") {
                let elapsed = now - passStartTime;
                passProgress = Math.min(1.0, elapsed / passDuration);

                // Curva de Bézier cuadrática para vuelo orbital suave
                let t = passProgress;
                let invT = 1.0 - t;
                lensX = invT * invT * passStartX + 2.0 * invT * t * passMidX + t * t * passEndX;
                lensY = invT * invT * passStartY + 2.0 * invT * t * passMidY + t * t * passEndY;

                if (passProgress >= 1.0) {
                    passState = "idle";
                    lastPassEndTime = now;
                    isActiveOnScreen = false;
                    canvas.style.display = "none";
                    return;
                }
            }
        } else if (lensMode === "beat") {
            // Modo "Reactivo al Beat / Drop"
            // Se posiciona elegantemente en la zona del humo/escenario y palpita
            let targetX = w * 0.62 + Math.sin(now * 0.0012) * (w * 0.12);
            let targetY = h * 0.65 + Math.cos(now * 0.0015) * (h * 0.08);
            lensX = targetX;
            lensY = targetY;
        } else if (lensMode === "continuous") {
            // Modo "Órbita Continua" (curva armónica infinita cruzando humo y visualizador)
            let t = now * 0.0006 * lensSpeed;
            lensX = w * 0.50 + Math.cos(t) * (w * 0.38) + Math.sin(t * 2.1) * (w * 0.08);
            lensY = h * 0.55 + Math.sin(t * 1.4) * (h * 0.28);
        } else if (lensMode === "cursor") {
            // Modo "Interactivo con Cursor"
            if (!hasCursorMoved) {
                cursorX = w * 0.50;
                cursorY = h * 0.55;
            }
            lensX += (cursorX - lensX) * 0.18;
            lensY += (cursorY - lensY) * 0.18;
        }

        // Parámetros dinámicos del Lente con reactividad
        currentRadius = lensRadius * (1.0 + bassPulse * 0.32);
        currentStrength = lensStrength * (1.0 + bassPulse * 0.55);

        // Comprobar si está visible en pantalla
        let margin = currentRadius + 50;
        if (lensX < -margin || lensX > w + margin || lensY < -margin || lensY > h + margin) {
            isActiveOnScreen = false;
            canvas.style.display = "none";
            return;
        }

        isActiveOnScreen = true;
        canvas.style.display = "block";

        // =====================================================================
        // Captura de Capas Objetivo en Offscreen Buffer
        // =====================================================================
        captureTargetLayers(w, h);

        // =====================================================================
        // Renderizado de Distorsión Gravitacional (WebGL)
        // =====================================================================
        if (isWebGLSupported && gl && program) {
            renderWebGL(w, h, bassPulse);
        } else {
            render2DFallback(w, h, bassPulse);
        }
    };

    function captureTargetLayers(w, h) {
        if (!offscreenCanvas || !offscreenCtx) return;
        if (offscreenCanvas.width !== w || offscreenCanvas.height !== h) {
            offscreenCanvas.width = w;
            offscreenCanvas.height = h;
        }

        offscreenCtx.clearRect(0, 0, w, h);

        // 1. Fondo (si objetivo incluye background o all)
        if (lensTarget === "all" || lensTarget === "background") {
            let bgImg1 = document.getElementById("bgimg1");
            let bgImg2 = document.getElementById("bgimg2");
            let bgVid1 = document.getElementById("bgvideo1");
            let bgVid2 = document.getElementById("bgvideo2");

            try {
                if (bgVid1 && bgVid1.style.display !== "none" && bgVid1.readyState >= 2) {
                    offscreenCtx.drawImage(bgVid1, 0, 0, w, h);
                } else if (bgImg1 && bgImg1.complete && bgImg1.naturalWidth > 0 && bgImg1.style.display !== "none") {
                    offscreenCtx.drawImage(bgImg1, 0, 0, w, h);
                } else if (bgImg2 && bgImg2.complete && bgImg2.naturalWidth > 0) {
                    offscreenCtx.drawImage(bgImg2, 0, 0, w, h);
                } else {
                    offscreenCtx.fillStyle = "#080a10";
                    offscreenCtx.fillRect(0, 0, w, h);
                }
            } catch (e) {}

            let bgAtmo = document.getElementById("bg-atmosphere-canvas");
            if (bgAtmo) {
                try { offscreenCtx.drawImage(bgAtmo, 0, 0, w, h); } catch (e) {}
            }
        }

        // 2. Humo de Escenario (si objetivo incluye smoke, visualizer-smoke o all)
        let includeSmoke = (lensTarget === "all" || lensTarget === "visualizer-smoke" || lensTarget === "smoke");
        let smokeCanvas = (typeof StageSmoke !== "undefined" && StageSmoke.getCanvas) ? StageSmoke.getCanvas() : document.getElementById("stage-smoke-canvas");
        let smokeLayer = (typeof StageSmoke !== "undefined" && StageSmoke.getLayer) ? StageSmoke.getLayer() : "behind";

        if (includeSmoke && smokeCanvas && smokeLayer === "behind") {
            try { offscreenCtx.drawImage(smokeCanvas, 0, 0, w, h); } catch (e) {}
        }

        // 3. Visualizador Central (si objetivo incluye visualizer, visualizer-smoke o all)
        let includeVis = (lensTarget === "all" || lensTarget === "visualizer-smoke" || lensTarget === "visualizer");
        let visCanvas = document.getElementById("canvas");
        let glCanvas = document.getElementById("canvas-gl");

        if (includeVis) {
            if (glCanvas) {
                try { offscreenCtx.drawImage(glCanvas, 0, 0, w, h); } catch (e) {}
            }
            if (visCanvas) {
                try { offscreenCtx.drawImage(visCanvas, 0, 0, w, h); } catch (e) {}
            }
        }

        // Humo al frente (si la capa configurada es 'front')
        if (includeSmoke && smokeCanvas && smokeLayer === "front") {
            try { offscreenCtx.drawImage(smokeCanvas, 0, 0, w, h); } catch (e) {}
        }
    }

    function renderWebGL(w, h, bassPulse) {
        const maxDpr = (typeof window.MOBILE_MAX_DPR !== "undefined") ? window.MOBILE_MAX_DPR : 2;
        const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);

        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.clearColor(0.0, 0.0, 0.0, 0.0);
        gl.clear(gl.COLOR_BUFFER_BIT);

        gl.useProgram(program);

        // Subir textura del offscreen buffer
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, offscreenCanvas);

        // Uniforms
        let uImageLoc = gl.getUniformLocation(program, "u_image");
        let uResLoc = gl.getUniformLocation(program, "u_resolution");
        let uCenterLoc = gl.getUniformLocation(program, "u_lensCenter");
        let uRadLoc = gl.getUniformLocation(program, "u_lensRadius");
        let uEinLoc = gl.getUniformLocation(program, "u_einsteinRadius");
        let uStrLoc = gl.getUniformLocation(program, "u_strength");
        let uChrLoc = gl.getUniformLocation(program, "u_chromatic");
        let uHorLoc = gl.getUniformLocation(program, "u_eventHorizon");
        let uGlowLoc = gl.getUniformLocation(program, "u_glow");
        let uColorLoc = gl.getUniformLocation(program, "u_ringColor");
        let uRipPhLoc = gl.getUniformLocation(program, "u_ripplePhase");
        let uRipInLoc = gl.getUniformLocation(program, "u_rippleIntensity");

        gl.uniform1i(uImageLoc, 0);
        gl.uniform2f(uResLoc, w * dpr, h * dpr);
        // Coordenada Y invertida en WebGL (de abajo hacia arriba)
        gl.uniform2f(uCenterLoc, lensX * dpr, (h - lensY) * dpr);
        gl.uniform1f(uRadLoc, currentRadius * dpr);
        gl.uniform1f(uEinLoc, (currentRadius * 0.44) * dpr);
        gl.uniform1f(uStrLoc, currentStrength);
        gl.uniform1f(uChrLoc, lensChromatic);
        gl.uniform1f(uHorLoc, lensHorizon);
        gl.uniform1f(uGlowLoc, lensGlow ? (1.0 + bassPulse * 1.4) : 0.0);

        let ringRgb = getRingColor();
        gl.uniform3f(uColorLoc, ringRgb[0], ringRgb[1], ringRgb[2]);
        gl.uniform1f(uRipPhLoc, ripplePhase);
        gl.uniform1f(uRipInLoc, rippleIntensity);

        // Enlazar Quad y dibujar
        gl.bindBuffer(gl.ARRAY_BUFFER, quadBuffer);
        let aPosLoc = gl.getAttribLocation(program, "a_position");
        gl.enableVertexAttribArray(aPosLoc);
        gl.vertexAttribPointer(aPosLoc, 2, gl.FLOAT, false, 0, 0);

        gl.drawArrays(gl.TRIANGLES, 0, 6);
    }

    function render2DFallback(w, h, bassPulse) {
        let ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.clearRect(0, 0, w, h);

        let r = currentRadius;
        ctx.save();
        ctx.beginPath();
        ctx.arc(lensX, lensY, r, 0, Math.PI * 2);
        ctx.clip();

        // Efecto lente de aumento esférico con escala polar
        ctx.translate(lensX, lensY);
        let zoom = 1.0 + currentStrength * 0.35;
        ctx.scale(zoom, zoom);
        ctx.translate(-lensX, -lensY);
        ctx.drawImage(offscreenCanvas, 0, 0);
        ctx.restore();

        // Anillo de fotones exterior
        if (lensGlow) {
            ctx.save();
            let grad = ctx.createRadialGradient(lensX, lensY, r * 0.38, lensX, lensY, r * 0.52);
            let rgb = getRingColor();
            let col = `rgba(${Math.round(rgb[0]*255)}, ${Math.round(rgb[1]*255)}, ${Math.round(rgb[2]*255)}, ${0.75 + bassPulse * 0.25})`;
            grad.addColorStop(0, "rgba(255,255,255,0)");
            grad.addColorStop(0.5, col);
            grad.addColorStop(1, "rgba(255,255,255,0)");
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(lensX, lensY, r * 0.52, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }
    }

    // =========================================================================
    // API Pública y Métodos de Configuración
    // =========================================================================
    this.isEnabled = function () { return lensEnabled; };
    this.setEnabled = function (val) {
        lensEnabled = !!val;
        try { localStorage.setItem(STORAGE_KEY_ENABLED, lensEnabled ? "true" : "false"); } catch (e) {}
        this.updateUI();
        if (!lensEnabled && canvas) {
            canvas.style.display = "none";
            isActiveOnScreen = false;
        } else if (lensEnabled && lensMode === "pass") {
            startFlybyPass();
        }
        if (typeof SoundEffects !== "undefined" && SoundEffects.playClick) SoundEffects.playClick();
        if (typeof GuiWrapper !== "undefined" && GuiWrapper.showToast) {
            GuiWrapper.showToast(lensEnabled ? "Lente Gravitacional: Activado 🌀" : "Lente Gravitacional: Desactivado 🚫", "fa-circle-notch");
        }
    };

    this.toggle = function () {
        this.setEnabled(!lensEnabled);
        return lensEnabled;
    };

    this.getTarget = function () { return lensTarget; };
    this.setTarget = function (target) {
        let validTargets = ["all", "visualizer-smoke", "smoke", "visualizer", "background"];
        if (!validTargets.includes(target)) target = "all";
        lensTarget = target;
        try { localStorage.setItem(STORAGE_KEY_TARGET, lensTarget); } catch (e) {}
        this.applyZIndex();
        this.updateUI();
        if (typeof SoundEffects !== "undefined" && SoundEffects.playClick) SoundEffects.playClick();
        let labels = {
            "all": "Alcance: Todo Completo (Escena Global) 🌌",
            "visualizer-smoke": "Alcance: Visualizador + Humo ⚡",
            "smoke": "Alcance: Solo Humo de Escenario 🌫️",
            "visualizer": "Alcance: Solo Visualizador Central 🎯",
            "background": "Alcance: Solo Fondo Cinemático 🖼️"
        };
        if (typeof GuiWrapper !== "undefined" && GuiWrapper.showToast) {
            GuiWrapper.showToast(labels[target] || "Alcance del Lente", "fa-layer-group");
        }
    };

    this.getMode = function () { return lensMode; };
    this.setMode = function (mode) {
        let validModes = ["pass", "beat", "continuous", "cursor"];
        if (!validModes.includes(mode)) mode = "pass";
        lensMode = mode;
        try { localStorage.setItem(STORAGE_KEY_MODE, lensMode); } catch (e) {}
        if (lensMode === "pass") {
            startFlybyPass();
        }
        this.updateUI();
        if (typeof SoundEffects !== "undefined" && SoundEffects.playClick) SoundEffects.playClick();
        let labels = {
            "pass": "Modo: Paso Periódico Cósmico 🚀",
            "beat": "Modo: Reactivo al Beat 808 💥",
            "continuous": "Modo: Órbita Continua ♾️",
            "cursor": "Modo: Sigue el Cursor / Touch 🖱️"
        };
        if (typeof GuiWrapper !== "undefined" && GuiWrapper.showToast) {
            GuiWrapper.showToast(labels[mode] || "Modo de Movimiento", "fa-route");
        }
    };

    this.getStrength = function () { return lensStrength; };
    this.setStrength = function (val) {
        let parsed = parseFloat(val);
        if (isNaN(parsed)) parsed = 1.0;
        lensStrength = Math.max(0.2, Math.min(2.5, parsed));
        try { localStorage.setItem(STORAGE_KEY_STRENGTH, lensStrength.toString()); } catch (e) {}
        this.updateUI();
    };
    this.resetStrength = function () {
        this.setStrength(1.0);
        if (typeof SoundEffects !== "undefined" && SoundEffects.playClick) SoundEffects.playClick();
        if (typeof GuiWrapper !== "undefined" && GuiWrapper.showToast) {
            GuiWrapper.showToast("Fuerza Gravitacional: Normal (1.0x) ⚡", "fa-rotate-left");
        }
    };

    this.getRadius = function () { return lensRadius; };
    this.setRadius = function (val) {
        let parsed = parseFloat(val);
        if (isNaN(parsed)) parsed = 220;
        lensRadius = Math.max(100, Math.min(450, parsed));
        try { localStorage.setItem(STORAGE_KEY_RADIUS, lensRadius.toString()); } catch (e) {}
        this.updateUI();
    };
    this.resetRadius = function () {
        this.setRadius(220);
        if (typeof SoundEffects !== "undefined" && SoundEffects.playClick) SoundEffects.playClick();
        if (typeof GuiWrapper !== "undefined" && GuiWrapper.showToast) {
            GuiWrapper.showToast("Radio del Lente: 220px 🔍", "fa-rotate-left");
        }
    };

    this.getSpeed = function () { return lensSpeed; };
    this.setSpeed = function (val) {
        let parsed = parseFloat(val);
        if (isNaN(parsed)) parsed = 1.0;
        lensSpeed = Math.max(0.2, Math.min(3.0, parsed));
        try { localStorage.setItem(STORAGE_KEY_SPEED, lensSpeed.toString()); } catch (e) {}
        this.updateUI();
    };
    this.resetSpeed = function () {
        this.setSpeed(1.0);
        if (typeof SoundEffects !== "undefined" && SoundEffects.playClick) SoundEffects.playClick();
        if (typeof GuiWrapper !== "undefined" && GuiWrapper.showToast) {
            GuiWrapper.showToast("Velocidad del Lente: 1.0x ⚡", "fa-rotate-left");
        }
    };

    this.getBassReact = function () { return lensBassReact; };
    this.setBassReact = function (val) {
        let parsed = parseFloat(val);
        if (isNaN(parsed)) parsed = 1.2;
        lensBassReact = Math.max(0.0, Math.min(2.5, parsed));
        try { localStorage.setItem(STORAGE_KEY_BASS_REACT, lensBassReact.toString()); } catch (e) {}
        this.updateUI();
    };
    this.resetBassReact = function () {
        this.setBassReact(1.2);
        if (typeof SoundEffects !== "undefined" && SoundEffects.playClick) SoundEffects.playClick();
        if (typeof GuiWrapper !== "undefined" && GuiWrapper.showToast) {
            GuiWrapper.showToast("Reacción al Bajo: 120% 💥", "fa-rotate-left");
        }
    };

    this.getInterval = function () { return lensInterval; };
    this.setInterval = function (val) {
        let parsed = parseFloat(val);
        if (isNaN(parsed)) parsed = 18;
        lensInterval = Math.max(8, Math.min(60, parsed));
        try { localStorage.setItem(STORAGE_KEY_INTERVAL, lensInterval.toString()); } catch (e) {}
        this.updateUI();
    };
    this.resetInterval = function () {
        this.setInterval(18);
        if (typeof SoundEffects !== "undefined" && SoundEffects.playClick) SoundEffects.playClick();
        if (typeof GuiWrapper !== "undefined" && GuiWrapper.showToast) {
            GuiWrapper.showToast("Intervalo de Paso: 18 segundos ⏱️", "fa-rotate-left");
        }
    };

    this.isGlow = function () { return lensGlow; };
    this.setGlow = function (val) {
        lensGlow = !!val;
        try { localStorage.setItem(STORAGE_KEY_GLOW, lensGlow ? "true" : "false"); } catch (e) {}
        this.updateUI();
    };

    this.getChromatic = function () { return lensChromatic; };
    this.setChromatic = function (val) {
        let parsed = parseFloat(val);
        if (isNaN(parsed)) parsed = 1.0;
        lensChromatic = Math.max(0.0, Math.min(2.0, parsed));
        try { localStorage.setItem(STORAGE_KEY_CHROMATIC, lensChromatic.toString()); } catch (e) {}
        this.updateUI();
    };

    this.getEventHorizon = function () { return lensHorizon; };
    this.setEventHorizon = function (val) {
        let parsed = parseFloat(val);
        if (isNaN(parsed)) parsed = 0.35;
        lensHorizon = Math.max(0.0, Math.min(1.0, parsed));
        try { localStorage.setItem(STORAGE_KEY_HORIZON, lensHorizon.toString()); } catch (e) {}
        this.updateUI();
    };

    // Datos físicos para la interacción del motor de humo en StageSmoke
    this.getLensInfo = function () {
        return {
            active: lensEnabled && isActiveOnScreen,
            x: lensX,
            y: lensY,
            radius: currentRadius,
            gravity: currentStrength * 480.0,
            spin: Math.sin(spinAngle) >= 0 ? 1.0 : -1.0
        };
    };

    // Sincronización con la Interfaz de Usuario
    this.updateUI = function () {
        const sw = document.getElementById("switch-gravitational-lens-enabled");
        if (sw) sw.checked = lensEnabled;

        const subGroup = document.getElementById("gravitational-lens-options-subgroup");
        if (subGroup) {
            subGroup.style.display = lensEnabled ? "flex" : "none";
        }

        // Chips de Alcance (Target)
        const targetChips = document.querySelectorAll(".lens-target-chip");
        targetChips.forEach(chip => {
            const t = chip.getAttribute("data-target");
            chip.classList.toggle("active", t === lensTarget);
        });

        // Chips de Modo de Movimiento
        const modeChips = document.querySelectorAll(".lens-mode-chip");
        modeChips.forEach(chip => {
            const m = chip.getAttribute("data-mode");
            chip.classList.toggle("active", m === lensMode);
        });

        // Sliders
        const sliderStrength = document.getElementById("slider-lens-strength");
        const labelStrength = document.getElementById("val-lens-strength");
        if (sliderStrength) sliderStrength.value = Math.round(lensStrength * 100);
        if (labelStrength) labelStrength.textContent = `${lensStrength.toFixed(1)}x`;

        const sliderRadius = document.getElementById("slider-lens-radius");
        const labelRadius = document.getElementById("val-lens-radius");
        if (sliderRadius) sliderRadius.value = Math.round(lensRadius);
        if (labelRadius) labelRadius.textContent = `${Math.round(lensRadius)}px`;

        const sliderSpeed = document.getElementById("slider-lens-speed");
        const labelSpeed = document.getElementById("val-lens-speed");
        if (sliderSpeed) sliderSpeed.value = Math.round(lensSpeed * 100);
        if (labelSpeed) labelSpeed.textContent = `${lensSpeed.toFixed(1)}x`;

        const sliderBass = document.getElementById("slider-lens-bass");
        const labelBass = document.getElementById("val-lens-bass");
        if (sliderBass) sliderBass.value = Math.round(lensBassReact * 100);
        if (labelBass) labelBass.textContent = `${Math.round(lensBassReact * 100)}%`;

        const sliderInterval = document.getElementById("slider-lens-interval");
        const labelInterval = document.getElementById("val-lens-interval");
        if (sliderInterval) sliderInterval.value = Math.round(lensInterval);
        if (labelInterval) labelInterval.textContent = `${Math.round(lensInterval)}s`;

        const swGlow = document.getElementById("switch-lens-glow");
        if (swGlow) swGlow.checked = lensGlow;

        const sliderChr = document.getElementById("slider-lens-chromatic");
        const labelChr = document.getElementById("val-lens-chromatic");
        if (sliderChr) sliderChr.value = Math.round(lensChromatic * 100);
        if (labelChr) labelChr.textContent = `${lensChromatic.toFixed(1)}x`;

        const sliderHor = document.getElementById("slider-lens-horizon");
        const labelHor = document.getElementById("val-lens-horizon");
        if (sliderHor) sliderHor.value = Math.round(lensHorizon * 100);
        if (labelHor) labelHor.textContent = `${Math.round(lensHorizon * 100)}%`;
    };

};
