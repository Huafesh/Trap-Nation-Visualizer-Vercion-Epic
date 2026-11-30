// Canvas 2D Setup & Bass Shake Modernizado
let Canvas = new function() {

    this.canvas = null;
    this.context = null;

    const WAVE_DURATION = Math.PI / 8;
    let waveFrameX = 0;
    let waveFrameY = 0;
    let waveSpeedX = 1;
    let waveSpeedY = 1;
    let waveAmplitudeX = 1;
    let waveAmplitudeY = 1;
    let trigX = Math.round(Math.random());
    let trigY = Math.round(Math.random());

    let glow = true;
    let savedShake = localStorage.getItem('tn_shake_enabled');
    let shakeEnabled = savedShake !== null ? (savedShake === 'true') : true;

    // Modo de sacudida: 'normal' (Solo Shake nítido) o 'blur' (Shake + Desenfoque dinámico)
    let savedShakeMode = localStorage.getItem('tn_shake_mode');
    let shakeMode = savedShakeMode === 'normal' ? 'normal' : 'blur';

    // Objetivo del desenfoque: 'both' (círculo y fondo), 'circle' (solo círculo), 'background' (solo fondo)
    let savedBlurTarget = localStorage.getItem('tn_shake_blur_target');
    let blurTarget = (savedBlurTarget === 'circle' || savedBlurTarget === 'background' || savedBlurTarget === 'both') ? savedBlurTarget : 'both';

    let savedIntensity = parseFloat(localStorage.getItem('tn_shake_blur_intensity'));
    let shakeBlurIntensity = (!isNaN(savedIntensity) && savedIntensity >= 1 && savedIntensity <= 10) ? savedIntensity : 3.5;

    let contentElement = null;
    let bgLayerElement = null;
    let isCurrentlyBlurred = false;
    let isBgCurrentlyBlurred = false;
    let isCurrentlyGlitched = false;

    // TikTok Glitch State & Dynamic Slice Parameters
    let tiktokGlitchActive = false;
    let tiktokGlitchTimer = null;
    let lastGlitchTriggerTime = 0;
    let prevMultiplier = 0;
    let sliceY1Norm = 0.35;
    let sliceH1Norm = 0.22;
    let sliceShiftX1 = 0;
    let sliceY2Norm = 0.62;
    let sliceH2Norm = 0.18;
    let sliceShiftX2 = 0;

    this.setUp = function() {
        this.canvas = document.getElementById("canvas");
        this.context = this.canvas.getContext("2d");
        contentElement = document.getElementById("content");
        bgLayerElement = document.querySelector(".bg-layer.realbg") || document.getElementById("background-container");

        this.shakeDx = 0;
        this.shakeDy = 0;

        this.setStyling();

        Callbacks.addCallback(clearCallback, Priority.FIRST);
        Callbacks.addCallback(shakeCallback, Priority.FIRST);
        Callbacks.addCallback(postCallback, Priority.LAST);
        this.updateShakeUI();
    };

    this.setStyling = function() {
        if (!this.canvas) return;
        const maxDpr = (typeof window.MOBILE_MAX_DPR !== 'undefined') ? window.MOBILE_MAX_DPR : 2;
        const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
        const w = window.innerWidth;
        const h = window.innerHeight;

        this.canvas.width = w * dpr;
        this.canvas.height = h * dpr;
        this.canvas.style.width = w + "px";
        this.canvas.style.height = h + "px";

        this.context.scale(dpr, dpr);
        this.context.fillStyle = "#FFFFFF";

        let isSad = typeof VisualizerModeManager !== "undefined" && VisualizerModeManager.isSad();
        let currentTheme = typeof ThemePresets !== 'undefined' ? ThemePresets.getCurrentTheme() : null;
        let glowColor = currentTheme ? (currentTheme.glow || currentTheme.primary) : (isSad ? "rgba(0, 242, 254, 0.75)" : "rgba(255, 252, 0, 0.75)");

        this.context.shadowBlur = glow ? (Config.glowRadius * Util.getResolutionMultiplier()) : 0;
        this.context.shadowColor = glowColor;
    };

    this.setGlow = function(val) {
        glow = !!val;
        this.setStyling();

        let swGlow = document.getElementById("switch-glow");
        if (swGlow) swGlow.checked = glow;

        if (glow) {
            // Si se activa el resplandor neón "G", desactivar el Aura para evitar conflicto y lag
            if (typeof AuraSpectrum !== "undefined" && AuraSpectrum.isAuraEnabled && AuraSpectrum.isAuraEnabled()) {
                AuraSpectrum.setAuraEnabled(false);
            }
        }
        return glow;
    };

    this.toggleGlow = function() {
        return this.setGlow(!glow);
    };

    this.setShake = function(val) {
        shakeEnabled = !!val;
        localStorage.setItem('tn_shake_enabled', shakeEnabled ? 'true' : 'false');
        if (!shakeEnabled) {
            this.clearShakeBlur();
            this.shakeDx = 0;
            this.shakeDy = 0;
        }
        this.updateShakeUI();
        return shakeEnabled;
    };

    this.toggleShake = function() {
        return this.setShake(!shakeEnabled);
    };

    this.isGlow = function() {
        return glow;
    };

    this.isShake = function() {
        return shakeEnabled;
    };

    this.getShakeMode = function() {
        return shakeMode;
    };

    this.isShakeBlur = function() {
        return shakeMode === 'blur';
    };

    this.setShakeMode = function(mode) {
        shakeMode = (mode === 'normal') ? 'normal' : 'blur';
        localStorage.setItem('tn_shake_mode', shakeMode);
        if (shakeMode !== 'blur') {
            this.clearShakeBlur();
        }
        this.updateShakeUI();
        return shakeMode;
    };

    this.getShakeBlurIntensity = function() {
        return shakeBlurIntensity;
    };

    this.setShakeBlurIntensity = function(val) {
        let num = parseFloat(val);
        if (!isNaN(num)) {
            shakeBlurIntensity = Math.max(1, Math.min(10, num));
            localStorage.setItem('tn_shake_blur_intensity', shakeBlurIntensity.toString());
            let valLabel = document.getElementById("shake-blur-intensity-val");
            if (valLabel) valLabel.textContent = shakeBlurIntensity.toFixed(1) + "px";
        }
        return shakeBlurIntensity;
    };

    this.getBlurTarget = function() {
        return blurTarget;
    };

    this.setBlurTarget = function(target) {
        if (target === 'circle' || target === 'background' || target === 'both') {
            blurTarget = target;
            localStorage.setItem('tn_shake_blur_target', blurTarget);
            this.clearShakeBlur();
            this.updateShakeUI();
        }
        return blurTarget;
    };

    this.clearShakeGlitch = function() {
        tiktokGlitchActive = false;
        isCurrentlyGlitched = false;
        if (tiktokGlitchTimer) {
            clearTimeout(tiktokGlitchTimer);
            tiktokGlitchTimer = null;
        }
        if (contentElement) {
            contentElement.classList.remove("tiktok-stage-glitch");
            if (!isCurrentlyBlurred) {
                contentElement.style.filter = "none";
            }
        }
        if (bgLayerElement) {
            bgLayerElement.classList.remove("tiktok-bg-glitch");
            if (!isBgCurrentlyBlurred) {
                bgLayerElement.style.filter = "none";
            }
        }
    };

    this.clearShakeBlur = function() {
        if (!contentElement) contentElement = document.getElementById("content");
        if (!bgLayerElement) bgLayerElement = document.querySelector(".bg-layer.realbg") || document.getElementById("background-container");

        if (contentElement) {
            if (isCurrentlyGlitched) {
                this.clearShakeGlitch();
            } else if (isCurrentlyBlurred) {
                contentElement.style.filter = "none";
                isCurrentlyBlurred = false;
            }
        }
        if (bgLayerElement && isBgCurrentlyBlurred) {
            bgLayerElement.style.filter = "none";
            isBgCurrentlyBlurred = false;
        }
    };

    this.updateShakeUI = function() {
        let savedShake = localStorage.getItem('tn_shake_enabled');
        if (savedShake !== null) {
            shakeEnabled = (savedShake === 'true');
        }
        let savedMode = localStorage.getItem('tn_shake_mode');
        if (savedMode) {
            shakeMode = savedMode === 'normal' ? 'normal' : 'blur';
        }
        let savedTarget = localStorage.getItem('tn_shake_blur_target');
        if (savedTarget === 'circle' || savedTarget === 'background' || savedTarget === 'both') {
            blurTarget = savedTarget;
        }

        let swShake = document.getElementById("switch-shake");
        if (swShake) swShake.checked = shakeEnabled;

        let modeContainer = document.getElementById("shake-mode-container");
        if (modeContainer) {
            modeContainer.style.opacity = shakeEnabled ? "1" : "0.4";
            modeContainer.style.pointerEvents = shakeEnabled ? "auto" : "none";
        }

        let chipNormal = document.getElementById("chip-shake-normal");
        let chipBlur = document.getElementById("chip-shake-blur");
        if (chipNormal) chipNormal.classList.toggle("active", shakeMode === 'normal');
        if (chipBlur) chipBlur.classList.toggle("active", shakeMode === 'blur');

        let targetContainer = document.getElementById("shake-blur-target-container");
        if (targetContainer) {
            targetContainer.style.display = (shakeEnabled && shakeMode === 'blur') ? "flex" : "none";
        }

        let chipBoth = document.getElementById("chip-target-both");
        let chipCircle = document.getElementById("chip-target-circle");
        let chipBg = document.getElementById("chip-target-bg");
        if (chipBoth) chipBoth.classList.toggle("active", blurTarget === 'both');
        if (chipCircle) chipCircle.classList.toggle("active", blurTarget === 'circle');
        if (chipBg) chipBg.classList.toggle("active", blurTarget === 'background');

        let sliderWrap = document.getElementById("shake-blur-slider-item");
        if (sliderWrap) {
            sliderWrap.style.display = (shakeEnabled && shakeMode === 'blur') ? "flex" : "none";
        }

        let slider = document.getElementById("slider-shake-blur-intensity");
        let valLabel = document.getElementById("shake-blur-intensity-val");
        if (slider) slider.value = shakeBlurIntensity;
        if (valLabel) valLabel.textContent = shakeBlurIntensity.toFixed(1) + "px";
    };

    let clearCallback = function() {
        if (!Canvas.canvas) return;
        Canvas.context.clearRect(0, 0, window.innerWidth, window.innerHeight);
    };

    let triggerTiktokGlitch = function(dx, dy, multiplier) {
        let now = performance.now();
        if (now - lastGlitchTriggerTime < 110) return;
        lastGlitchTriggerTime = now;

        tiktokGlitchActive = true;
        isCurrentlyGlitched = true;

        if (!contentElement) contentElement = document.getElementById("content");
        if (!bgLayerElement) bgLayerElement = document.querySelector(".bg-layer.realbg") || document.getElementById("background-container");

        let fxIntensity = (typeof Background !== 'undefined' && Background.getFxIntensity) ? Background.getFxIntensity() : 0.8;
        let dir = (dx !== 0) ? Math.sign(dx) : (Math.random() < 0.5 ? 1 : -1);

        // Parámetros de rebanado dinámico del canvas (cortan a través del logo central y las barras)
        sliceY1Norm = 0.26 + Math.random() * 0.18; // Atraviesa el logo y el centro del escenario
        sliceH1Norm = 0.16 + Math.random() * 0.16;
        sliceShiftX1 = dir * (22 + Math.random() * 26) * fxIntensity;

        sliceY2Norm = 0.56 + Math.random() * 0.22; // Atraviesa las barras inferiores o superiores
        sliceH2Norm = 0.14 + Math.random() * 0.14;
        sliceShiftX2 = -sliceShiftX1 * (0.85 + Math.random() * 0.35);

        let target = (typeof Background !== 'undefined' && Background.getShakeGlitchTarget) ? Background.getShakeGlitchTarget() : 'both';
        let shouldGlitchCircle = (target === 'both' || target === 'circle');
        let shouldGlitchBg = (target === 'both' || target === 'background');

        // Disparar animación CSS solo en el objetivo seleccionado (Círculo, Fondo o Ambos)
        if (shouldGlitchCircle && contentElement) {
            contentElement.classList.remove("tiktok-stage-glitch");
            void contentElement.offsetWidth; // Forzar reflujo
            contentElement.classList.add("tiktok-stage-glitch");
        }
        if (shouldGlitchBg && bgLayerElement) {
            bgLayerElement.classList.remove("tiktok-bg-glitch");
            void bgLayerElement.offsetWidth;
            bgLayerElement.classList.add("tiktok-bg-glitch");
        }

        if (tiktokGlitchTimer) clearTimeout(tiktokGlitchTimer);
        tiktokGlitchTimer = setTimeout(() => {
            tiktokGlitchActive = false;
            isCurrentlyGlitched = false;
            if (contentElement) contentElement.classList.remove("tiktok-stage-glitch");
            if (bgLayerElement) bgLayerElement.classList.remove("tiktok-bg-glitch");
        }, 150);
    };

    let shakeCallback = function(_, multiplier) {
        Canvas.context.save();
        if (!shakeEnabled || multiplier < 0.1) {
            if (isCurrentlyBlurred || isBgCurrentlyBlurred) {
                Canvas.clearShakeBlur();
            }
            if (isCurrentlyGlitched) {
                Canvas.clearShakeGlitch();
            }
            return;
        }

        let step = Config.maxShakeIntensity * multiplier;
        waveFrameX += step * waveSpeedX;
        let isNewWave = false;
        if (waveFrameX > WAVE_DURATION) {
            waveFrameX = 0;
            waveAmplitudeX = Util.random(Config.minShakeScalar, Config.maxShakeScalar);
            waveSpeedX = Util.random(Config.minShakeScalar, Config.maxShakeScalar) * (Math.random() < 0.5 ? -1 : 1);
            trigX = Math.round(Math.random());
            isNewWave = true;
        }
        waveFrameY += step * waveSpeedY;
        if (waveFrameY > WAVE_DURATION) {
            waveFrameY = 0;
            waveAmplitudeY = Util.random(Config.minShakeScalar, Config.maxShakeScalar);
            waveSpeedY = Util.random(Config.minShakeScalar, Config.maxShakeScalar) * (Math.random() < 0.5 ? -1 : 1);
            trigY = Math.round(Math.random());
        }

        let trigFuncX = trigX === 0 ? Math.cos : Math.sin;
        let trigFuncY = trigY === 0 ? Math.cos : Math.sin;

        // Potenciar el desplazamiento en caídas intensas de bajos
        let bassBoost = Math.pow(multiplier, 1.4);
        let dx = trigFuncX(waveFrameX) * Config.maxShakeDisplacement * waveAmplitudeX * bassBoost;
        let dy = trigFuncY(waveFrameY) * Config.maxShakeDisplacement * waveAmplitudeY * bassBoost;

        // Jitter analógico en Modo Cámara VHS
        if (typeof Background !== 'undefined' && Background.isVhsMode && Background.isVhsMode()) {
            let vhsJitter = multiplier > 0.4 ? 4.5 : 1.8;
            dx += (Math.random() - 0.5) * vhsJitter;
            dy += (Math.random() - 0.5) * vhsJitter;
        }

        Canvas.shakeDx = dx;
        Canvas.shakeDy = dy;

        Canvas.context.translate(dx, dy);

        if (!contentElement) contentElement = document.getElementById("content");
        if (!bgLayerElement) bgLayerElement = document.querySelector(".bg-layer.realbg") || document.getElementById("background-container");

        let isShakeGlitchOn = (typeof Background !== 'undefined' && Background.isShakeGlitchEnabled) ? Background.isShakeGlitchEnabled() : true;
        let delta = multiplier - prevMultiplier;
        prevMultiplier = multiplier;
        let shakeDist = Math.hypot(dx, dy);

        // Disparar glitch TikTok sincronizado con cada impacto de bajo o sacudida fuerte
        if (isShakeGlitchOn && multiplier > 0.16) {
            if (isNewWave || delta > 0.05 || (shakeDist > 3.0 && delta > 0.02)) {
                triggerTiktokGlitch(dx, dy, multiplier);
            }
        }

        // Desenfoque reactivo cinemático si está activado el modo 'blur'
        if (shakeMode === 'blur') {
            let shouldBlurCircle = (blurTarget === 'both' || blurTarget === 'circle');
            let shouldBlurBg = (blurTarget === 'both' || blurTarget === 'background');

            if (multiplier > 0.12) {
                let progress = Math.min(1.0, (multiplier - 0.12) / 0.22);
                let blurPx = (progress * shakeBlurIntensity).toFixed(1);
                let blurFilterStr = `blur(${blurPx}px)`;

                if (shouldBlurCircle && contentElement && !tiktokGlitchActive) {
                    contentElement.style.filter = blurFilterStr;
                    isCurrentlyBlurred = true;
                }
                if (shouldBlurBg && bgLayerElement && !tiktokGlitchActive) {
                    bgLayerElement.style.filter = blurFilterStr;
                    isBgCurrentlyBlurred = true;
                }
            } else {
                if (contentElement && !tiktokGlitchActive && isCurrentlyBlurred) {
                    contentElement.style.filter = "none";
                    isCurrentlyBlurred = false;
                }
                if (bgLayerElement && !tiktokGlitchActive && isBgCurrentlyBlurred) {
                    bgLayerElement.style.filter = "none";
                    isBgCurrentlyBlurred = false;
                }
            }
        } else {
            if (contentElement && !tiktokGlitchActive && isCurrentlyBlurred) {
                contentElement.style.filter = "none";
                isCurrentlyBlurred = false;
            }
            if (bgLayerElement && !tiktokGlitchActive && isBgCurrentlyBlurred) {
                bgLayerElement.style.filter = "none";
                isBgCurrentlyBlurred = false;
            }
        }
    };

    let postCallback = function() {
        let target = (typeof Background !== 'undefined' && Background.getShakeGlitchTarget) ? Background.getShakeGlitchTarget() : 'both';
        let shouldGlitchCircle = (target === 'both' || target === 'circle');

        if (tiktokGlitchActive && shouldGlitchCircle && Canvas.canvas) {
            let maxDpr = (typeof window.MOBILE_MAX_DPR !== 'undefined') ? window.MOBILE_MAX_DPR : 2;
            let dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
            let w = Canvas.canvas.width;
            let h = Canvas.canvas.height;
            let ctx = Canvas.context;

            ctx.save();
            ctx.globalCompositeOperation = "screen";

            // Rebanada 1 (Cian TikTok #25f4ee)
            let sy1 = Math.floor(h * sliceY1Norm);
            let sh1 = Math.floor(h * sliceH1Norm);
            ctx.filter = "drop-shadow(8px 0 0 #25f4ee)";
            ctx.drawImage(Canvas.canvas, 0, sy1, w, sh1, sliceShiftX1, sy1 / dpr, w / dpr, sh1 / dpr);

            // Rebanada 2 (Rojo/Magenta TikTok #fe2c55)
            let sy2 = Math.floor(h * sliceY2Norm);
            let sh2 = Math.floor(h * sliceH2Norm);
            ctx.filter = "drop-shadow(-8px 0 0 #fe2c55)";
            ctx.drawImage(Canvas.canvas, 0, sy2, w, sh2, sliceShiftX2, sy2 / dpr, w / dpr, sh2 / dpr);

            ctx.restore();
        }

        Canvas.context.restore();
    };

    this.getGlitchTarget = function() {
        return (typeof Background !== 'undefined' && Background.getShakeGlitchTarget) ? Background.getShakeGlitchTarget() : 'both';
    };
    this.setGlitchTarget = function(target) {
        if (typeof Background !== 'undefined' && Background.setShakeGlitchTarget) {
            return Background.setShakeGlitchTarget(target);
        }
        return 'both';
    };

};
