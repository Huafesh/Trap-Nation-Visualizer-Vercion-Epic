// Spectrum Clásico Trap Nation - Restaurado Fielmente desde el Respaldo Original
let Spectrum = new function() {

    const maxBufferSize = Math.max.apply(null, Config.delays);
    let spectrumCache = [];

    let savedOpacity = localStorage.getItem('tn_spectrum_opacity');
    let spectrumOpacity = savedOpacity !== null ? Math.max(0.2, Math.min(1.0, parseFloat(savedOpacity) || 0.85)) : 0.85;

    this.setUp = function() {
        Callbacks.addCallback(drawCallback, Priority.EARLY);
    };

    this.getOpacity = function() {
        return spectrumOpacity;
    };

    this.setOpacity = function(val) {
        spectrumOpacity = Math.max(0.2, Math.min(1.0, parseFloat(val) || 0.85));
        localStorage.setItem('tn_spectrum_opacity', spectrumOpacity.toString());
        let slider = document.getElementById("slider-spectrum-opacity");
        if (slider) slider.value = Math.round(spectrumOpacity * 100);
        let label = document.getElementById("spectrum-opacity-val");
        if (label) label.textContent = `${Math.round(spectrumOpacity * 100)}%`;
    };

    let drawCallback = function(spectrum, multiplier) {
        if (!Config.drawSpectrum) return;
        if (typeof VisualizerModeManager !== "undefined" && VisualizerModeManager.getMode() !== "flow") return;

        if (spectrumCache.length >= maxBufferSize) {
            spectrumCache.shift();
        }
        spectrumCache.push(spectrum);

        let curRad = Emblem.calcRadius(multiplier);
        let colors = Config.colors;
        let count = Math.min(Config.spectrumCount, colors.length);

        let ctx = Canvas.context;
        if (!ctx) return;

        ctx.save();
        ctx.globalAlpha = spectrumOpacity;

        let isGlowActive = Canvas.isGlow ? Canvas.isGlow() : true;
        let resMult = Util.getResolutionMultiplier();
        let halfWidth = window.innerWidth / 2;
        let halfHeight = window.innerHeight / 2;

        let currentTheme = (typeof ThemePresets !== 'undefined' && ThemePresets.getCurrentTheme) ? ThemePresets.getCurrentTheme() : null;
        let themeGlow = currentTheme ? (currentTheme.glow || currentTheme.primary) : "rgba(255, 252, 0, 0.75)";
        let themePrimary = currentTheme ? (currentTheme.primary || "#FFFC00") : "#FFFC00";
        let baseGlowRad = Config.glowRadius * resMult;

        for (let s = count - 1; s >= 0; s--) {
            let delayIndex = Math.max(spectrumCache.length - (Config.delays[s] || s) - 1, 0);
            let curSpectrum = smooth(spectrumCache[delayIndex] || spectrum, Config.smoothMargins[s] || 0);

            let points = [];
            let color = colors[s] || "#FFFFFF";

            // Capa 0 (Frente / Onda principal con translucidez moderna y degradado neón)
            if (s === 0) {
                ctx.globalAlpha = spectrumOpacity;

                if (isGlowActive) {
                    ctx.shadowColor = themeGlow;
                    ctx.shadowBlur = baseGlowRad * 1.35;
                } else {
                    ctx.shadowBlur = 0;
                }

                // Gradiente luminoso: Desde el color del tema en la base del círculo hacia blanco puro en las crestas
                try {
                    let grad = ctx.createRadialGradient(
                        halfWidth, halfHeight, curRad * 0.94,
                        halfWidth, halfHeight, curRad + (115 * resMult)
                    );
                    grad.addColorStop(0, themePrimary);
                    grad.addColorStop(0.28, "#FFFFFF");
                    grad.addColorStop(1, "#FFFFFF");
                    ctx.fillStyle = grad;
                } catch (e) {
                    ctx.fillStyle = color;
                }
            } else {
                // Capas traseras de dispersión cromática (con translucidez calibrada)
                ctx.globalAlpha = spectrumOpacity * 0.88;
                ctx.fillStyle = color;

                if (isGlowActive) {
                    ctx.shadowColor = color;
                    ctx.shadowBlur = baseGlowRad * 0.85;
                } else {
                    ctx.shadowBlur = 0;
                }
            }

            let len = curSpectrum.length;
            for (let i = 0; i < len; i++) {
                let t = Math.PI * (i / (len - 1)) - MathConstants.HALF_PI;
                let r = curRad + Math.pow(curSpectrum[i] * Config.spectrumHeightScalar * resMult, Config.exponents[s]);
                let x = r * Math.cos(t);
                let y = r * Math.sin(t);
                points.push({ x: x, y: y });
            }

            drawPoints(points);
        }

        ctx.restore();
    };

    let drawPoints = function(points) {
        if (!points || points.length === 0) return;

        let ctx = Canvas.context;
        ctx.beginPath();

        let halfWidth = window.innerWidth / 2;
        let halfHeight = window.innerHeight / 2;

        for (let neg = 0; neg <= 1; neg++) {
            let xMult = neg ? -1 : 1;

            ctx.moveTo(halfWidth, points[0].y + halfHeight);

            let len = points.length;
            for (let i = 1; i < len - 2; i++) {
                let c = xMult * (points[i].x + points[i + 1].x) / 2 + halfWidth;
                let d = (points[i].y + points[i + 1].y) / 2 + halfHeight;
                ctx.quadraticCurveTo(xMult * points[i].x + halfWidth, points[i].y + halfHeight, c, d);
            }
            ctx.quadraticCurveTo(
                xMult * points[len - 2].x + halfWidth + neg * 2,
                points[len - 2].y + halfHeight,
                xMult * points[len - 1].x + halfWidth,
                points[len - 1].y + halfHeight
            );
        }
        ctx.fill();
    };

    let smooth = function(points, margin) {
        if (!margin || margin === 0) {
            return points;
        }

        let newArr = [];
        let pLen = points.length;
        for (let i = 0; i < pLen; i++) {
            let sum = 0;
            let denom = 0;
            for (let j = 0; j <= margin; j++) {
                if (i - j < 0 || i + j > pLen - 1) {
                    break;
                }
                sum += points[i - j] + points[i + j];
                denom += (margin - j + 1) * 2;
            }
            newArr[i] = sum / denom;
        }
        return newArr;
    };

};

window.Spectrum = Spectrum;
