/**
 * Trap Nation Visualizer - Phonk Wave (Purple Avee Engine) ⚡🌌
 * Inspirado directamente en la arquitectura Avee Player (PurpleAvee.viz):
 * - Espectro de ondas sinuosas fluidas a través del horizonte
 * - Barras de espectro segmentadas LED con degradado de color y núcleo incandescente
 * - Aberración cromática / RGB Split Glitch ultra-rápido en drops de bajo 808
 * - Núcleo central pulsante con emblema seleccionable (Carátula, Logo Tribal ANU, Escudo EP u Off)
 * - Ondas de choque (Shockwaves) expansivas al golpear los bombos
 * - Modos de color: Avee Purple Neón, Cyber Cyan, Red Flame, Camaleón 🦎 y Personalizado 🎨
 */

let PhonkSpectrum = new function () {

    // Claves de almacenamiento local
    const STORAGE_KEY_COLOR_MODE = "tn_phonk_color_mode";
    const STORAGE_KEY_CUSTOM_COLOR = "tn_phonk_custom_color";
    const STORAGE_KEY_RGB_SPLIT = "tn_phonk_rgb_split";
    const STORAGE_KEY_SEGMENTED = "tn_phonk_segmented";
    const STORAGE_KEY_AMPLITUDE = "tn_phonk_amplitude";
    const STORAGE_KEY_EMBLEM = "tn_phonk_emblem_mode";
    const STORAGE_KEY_SHOW_PARTICLES = "tn_phonk_show_particles";
    const STORAGE_KEY_CIRCLE_SCALE = "tn_phonk_circle_scale";
    const STORAGE_KEY_CIRCLE_SOLID = "tn_phonk_circle_solid";

    // Estado persistente
    let colorMode = localStorage.getItem(STORAGE_KEY_COLOR_MODE) || "default"; // 'default' | 'cyan' | 'flame' | 'chameleon' | 'custom'
    let customColor = localStorage.getItem(STORAGE_KEY_CUSTOM_COLOR) || "#c77dff";
    let rgbSplitEnabled = localStorage.getItem(STORAGE_KEY_RGB_SPLIT) !== "false"; // default true
    let segmentedBars = localStorage.getItem(STORAGE_KEY_SEGMENTED) !== "false"; // default true
    let waveAmplitude = parseFloat(localStorage.getItem(STORAGE_KEY_AMPLITUDE)) || 1.15;
    let emblemMode = localStorage.getItem(STORAGE_KEY_EMBLEM) || "cover"; // 'cover' | 'anu' | 'ep' | 'off'
    let showParticles = localStorage.getItem(STORAGE_KEY_SHOW_PARTICLES) !== "false";
    let circleScale = parseFloat(localStorage.getItem(STORAGE_KEY_CIRCLE_SCALE)) || 1.0;
    let circleSolid = localStorage.getItem(STORAGE_KEY_CIRCLE_SOLID) === "true";

    // Caché de imágenes para emblemas Phonk
    let anuImg = new Image();
    anuImg.src = "./img/phonk/anu_project.png";
    let epImg = new Image();
    epImg.src = "./img/phonk/ep_crest.png";

    // Variables de dinámica y física
    let smoothedMultiplier = 1.0;
    let prevMultiplier = 1.0;
    let wavePhase = 0;
    let glitchIntensity = 0;
    let shockwaves = [];
    let chameleonHue = 275; // Púrpura base

    // Suavizado por bandas de frecuencia (56 barras de alta fidelidad)
    const BAR_COUNT = 56;
    let smoothedBars = new Float32Array(BAR_COUNT);

    this.setUp = function () {
        Callbacks.addCallback(drawCallback, Priority.EARLY);
        this.updateUI();
        this.applyParticlesVisibility();
    };

    // Getters y Setters
    this.getColorMode = function () { return colorMode; };
    this.setColorMode = function (mode) {
        colorMode = mode;
        try { localStorage.setItem(STORAGE_KEY_COLOR_MODE, colorMode); } catch (e) {}
        this.updateUI();
        if (typeof SoundEffects !== "undefined" && SoundEffects.playClick) SoundEffects.playClick();
        if (typeof GuiWrapper !== "undefined" && GuiWrapper.showToast) {
            const labels = {
                default: "Color Phonk: Tema Activo ✨",
                purple: "Color Phonk: Purple Avee ⚡",
                cyan: "Color Phonk: Cyber Cyan 💎",
                flame: "Color Phonk: Red Flame 🔥",
                chameleon: "Color Phonk: Camaleón 🦎",
                custom: "Color Phonk: Personalizado 🎨"
            };
            GuiWrapper.showToast(labels[colorMode] || "Color Phonk", "fa-palette");
        }
    };

    this.onThemeChange = function (themeKey) {
        // Al seleccionar cualquier tema en la barra superior (Camaleón, Trap, Chill, etc.), Phonk lo refleja inmediatamente
        if (colorMode === "default") {
            this.updateUI();
        }
    };

    this.getCustomColor = function () { return customColor; };
    this.setCustomColor = function (hex) {
        customColor = hex;
        try { localStorage.setItem(STORAGE_KEY_CUSTOM_COLOR, customColor); } catch (e) {}
        colorMode = "custom";
        try { localStorage.setItem(STORAGE_KEY_COLOR_MODE, colorMode); } catch (e) {}
        this.updateUI();
    };

    this.isRgbSplitEnabled = function () { return rgbSplitEnabled; };
    this.setRgbSplitEnabled = function (enabled) {
        rgbSplitEnabled = !!enabled;
        try { localStorage.setItem(STORAGE_KEY_RGB_SPLIT, rgbSplitEnabled ? "true" : "false"); } catch (e) {}
        this.updateUI();
        if (typeof SoundEffects !== "undefined" && SoundEffects.playClick) SoundEffects.playClick();
        if (typeof GuiWrapper !== "undefined" && GuiWrapper.showToast) {
            GuiWrapper.showToast(rgbSplitEnabled ? "RGB Split Glitch: Activado ⚡" : "RGB Split Glitch: Desactivado 🛑", "fa-bolt");
        }
    };

    this.isSegmented = function () { return segmentedBars; };
    this.setSegmented = function (seg) {
        segmentedBars = !!seg;
        try { localStorage.setItem(STORAGE_KEY_SEGMENTED, segmentedBars ? "true" : "false"); } catch (e) {}
        this.updateUI();
        if (typeof SoundEffects !== "undefined" && SoundEffects.playClick) SoundEffects.playClick();
        if (typeof GuiWrapper !== "undefined" && GuiWrapper.showToast) {
            GuiWrapper.showToast(segmentedBars ? "Barras Phonk: Segmentadas (Avee LED) 🎛️" : "Barras Phonk: Continuas 🌊", "fa-wave-square");
        }
    };

    this.getWaveAmplitude = function () { return waveAmplitude; };
    this.setWaveAmplitude = function (amp) {
        waveAmplitude = Math.max(0.4, Math.min(2.5, parseFloat(amp) || 1.0));
        try { localStorage.setItem(STORAGE_KEY_AMPLITUDE, waveAmplitude.toString()); } catch (e) {}
        this.updateUI();
    };

    this.getEmblemMode = function () { return emblemMode; };
    this.setEmblemMode = function (mode) {
        emblemMode = mode;
        try { localStorage.setItem(STORAGE_KEY_EMBLEM, emblemMode); } catch (e) {}
        this.updateUI();
        if (typeof SoundEffects !== "undefined" && SoundEffects.playClick) SoundEffects.playClick();
        if (typeof GuiWrapper !== "undefined" && GuiWrapper.showToast) {
            const labels = {
                cover: "Emblema Phonk: Carátula Actual 💿",
                anu: "Emblema Phonk: ANU Project Tribal 🩸",
                ep: "Emblema Phonk: Corona EP 👑",
                off: "Emblema Phonk: Desactivado 🌌"
            };
            GuiWrapper.showToast(labels[emblemMode] || "Emblema Phonk", "fa-shield-halved");
        }
    };

    this.getShowParticles = function () { return showParticles; };
    this.setShowParticles = function (show) {
        showParticles = !!show;
        try { localStorage.setItem(STORAGE_KEY_SHOW_PARTICLES, showParticles ? "true" : "false"); } catch (e) {}
        this.applyParticlesVisibility();
        this.updateUI();
        if (typeof SoundEffects !== "undefined" && SoundEffects.playClick) SoundEffects.playClick();
        if (typeof GuiWrapper !== "undefined" && GuiWrapper.showToast) {
            GuiWrapper.showToast(
                showParticles ? "Brasas Phonk: Activadas ✨" : "Brasas Phonk: Desactivadas (Minimalista) 🌌",
                showParticles ? "fa-wand-magic-sparkles" : "fa-eye-slash"
            );
        }
    };

    this.getCircleScale = function () { return circleScale; };
    this.setCircleScale = function (scale) {
        circleScale = Math.max(0.4, Math.min(2.5, parseFloat(scale) || 1.0));
        try { localStorage.setItem(STORAGE_KEY_CIRCLE_SCALE, circleScale.toString()); } catch (e) {}
        this.updateUI();
    };

    this.isCircleSolid = function () { return circleSolid; };
    this.setCircleSolid = function (solid) {
        circleSolid = !!solid;
        try { localStorage.setItem(STORAGE_KEY_CIRCLE_SOLID, circleSolid ? "true" : "false"); } catch (e) {}
        this.updateUI();
        if (typeof SoundEffects !== "undefined" && SoundEffects.playClick) SoundEffects.playClick();
        if (typeof GuiWrapper !== "undefined" && GuiWrapper.showToast) {
            GuiWrapper.showToast(
                circleSolid ? "Fondo del Círculo: Sólido ⬛" : "Fondo del Círculo: Transparente 👻",
                circleSolid ? "fa-circle" : "fa-ghost"
            );
        }
    };

    this.applyParticlesVisibility = function () {
        if (typeof VisualizerModeManager === "undefined" || VisualizerModeManager.getMode() !== "phonk") return;
        if (typeof Particles !== "undefined" && typeof Particles.setTriangleVisible === "function") {
            Particles.setTriangleVisible(showParticles);
        }
        if (!showParticles && typeof Renderer !== "undefined" && Renderer.clear) {
            Renderer.clear();
        }
    };

    this.updateUI = function () {
        let segSwitch = document.getElementById("switch-phonk-segmented");
        if (segSwitch) segSwitch.checked = segmentedBars;

        let rgbSwitch = document.getElementById("switch-phonk-rgb-split");
        if (rgbSwitch) rgbSwitch.checked = rgbSplitEnabled;

        let partSwitch = document.getElementById("switch-phonk-particles");
        if (partSwitch) partSwitch.checked = showParticles;

        let ampSlider = document.getElementById("slider-phonk-amplitude");
        let ampVal = document.getElementById("val-phonk-amplitude");
        if (ampSlider) ampSlider.value = waveAmplitude;
        if (ampVal) ampVal.textContent = Math.round(waveAmplitude * 100) + "%";

        // Botones de color
        let colorBtns = document.querySelectorAll(".phonk-color-btn");
        colorBtns.forEach(btn => {
            let m = btn.getAttribute("data-pcolor");
            btn.classList.toggle("active", m === colorMode);
        });

        // Selector y Swatches Custom
        let customBox = document.getElementById("phonk-custom-color-picker");
        if (customBox) customBox.style.display = (colorMode === "custom") ? "flex" : "none";
        let customInput = document.getElementById("phonk-custom-color-input");
        if (customInput) customInput.value = customColor;
        let customLabel = document.getElementById("phonk-custom-color-label");
        if (customLabel) customLabel.textContent = customColor.toUpperCase();

        // Botones de emblema
        let emblemBtns = document.querySelectorAll(".phonk-emblem-btn");
        emblemBtns.forEach(btn => {
            let m = btn.getAttribute("data-pemblem");
            btn.classList.toggle("active", m === emblemMode);
        });

        // Tamaño del círculo
        let sizeSlider = document.getElementById("slider-phonk-circle-size");
        let sizeVal = document.getElementById("val-phonk-circle-size");
        if (sizeSlider) sizeSlider.value = circleScale;
        if (sizeVal) sizeVal.textContent = Math.round(circleScale * 100) + "%";

        // Aspecto de la imagen / fondo (Transparente vs Sólido)
        let circleBgBtns = document.querySelectorAll(".phonk-circlebg-btn");
        circleBgBtns.forEach(btn => {
            let m = btn.getAttribute("data-pcirclebg");
            let isCurrent = (m === "solid" && circleSolid) || (m === "transparent" && !circleSolid);
            btn.classList.toggle("active", isCurrent);
        });
    };

    // Paleta de colores activa
    function getPalette() {
        if (colorMode === "custom") {
            return {
                primary: customColor,
                secondary: hexToRgba(customColor, 0.7),
                glow: hexToRgba(customColor, 0.85),
                rgbHex: customColor
            };
        } else if (colorMode === "purple") {
            return {
                primary: "#c77dff",
                secondary: "#7b2cbf",
                glow: "rgba(199, 125, 255, 0.85)",
                rgbHex: "#c77dff"
            };
        } else if (colorMode === "cyan") {
            return {
                primary: "#00f2fe",
                secondary: "#4facfe",
                glow: "rgba(0, 242, 254, 0.8)",
                rgbHex: "#00f2fe"
            };
        } else if (colorMode === "flame") {
            return {
                primary: "#ff0055",
                secondary: "#ff5500",
                glow: "rgba(255, 0, 85, 0.8)",
                rgbHex: "#ff0055"
            };
        } else if (colorMode === "chameleon") {
            // Sincronizar con el color extraído de la carátula en ThemePresets
            let chamTheme = (typeof ThemePresets !== "undefined" && ThemePresets.themes && ThemePresets.themes.chameleon) ? ThemePresets.themes.chameleon : null;
            if (chamTheme && chamTheme.primary) {
                return {
                    primary: chamTheme.primary,
                    secondary: chamTheme.secondary || chamTheme.primary,
                    glow: chamTheme.glow || hexToRgba(chamTheme.primary, 0.85),
                    rgbHex: chamTheme.primary
                };
            }
            return {
                primary: "#00f2fe",
                secondary: "#4facfe",
                glow: "rgba(0, 242, 254, 0.8)",
                rgbHex: "#00f2fe"
            };
        }

        // Modo 'default': Hereda el Tema Activo seleccionado en la barra superior (Camaleón 🦎, Trap, House, Chill, Bass, Rap, Rainbow, Custom)
        let currentTheme = (typeof ThemePresets !== "undefined" && ThemePresets.getCurrentTheme) ? ThemePresets.getCurrentTheme() : null;
        if (currentTheme) {
            let primary = currentTheme.primary || "#c77dff";
            let secondary = currentTheme.secondary || currentTheme.primary || "#7b2cbf";
            let glow = currentTheme.glow || hexToRgba(primary, 0.85);

            return {
                primary: primary,
                secondary: secondary,
                glow: glow,
                rgbHex: primary
            };
        }

        // Avee Purple por defecto
        return {
            primary: "#c77dff",
            secondary: "#7b2cbf",
            glow: "rgba(199, 125, 255, 0.85)",
            rgbHex: "#c77dff"
        };
    }

    function hexToRgba(hex, alpha) {
        let clean = (hex || "#c77dff").replace("#", "");
        if (clean.length === 3) clean = clean.split("").map(c => c + c).join("");
        let r = parseInt(clean.substring(0, 2), 16) || 199;
        let g = parseInt(clean.substring(2, 4), 16) || 125;
        let b = parseInt(clean.substring(4, 6), 16) || 255;
        return `rgba(${r}, ${g}, ${b}, ${alpha})`;
    }

    // Bucle Principal de Renderizado
    // Bucle Principal de Renderizado (Optimizado para 60+ FPS sin caídas de frames)
    let drawCallback = function (spectrum, multiplier) {
        if (typeof VisualizerModeManager === "undefined" || VisualizerModeManager.getMode() !== "phonk") {
            return;
        }

        let ctx = Canvas.context;
        if (!ctx) return;

        let w = window.innerWidth;
        let h = window.innerHeight;
        let minDim = Math.min(w, h);

        let targetMult = multiplier || 1.0;
        smoothedMultiplier += (targetMult - smoothedMultiplier) * 0.35;

        // Detección de Kick/Drop para Glitch y Ondas de choque
        let deltaMult = targetMult - prevMultiplier;
        prevMultiplier = targetMult;

        if (deltaMult > 0.12 && targetMult > 1.25) {
            glitchIntensity = Math.min(1.0, glitchIntensity + deltaMult * 1.6);
            if (shockwaves.length < 4) {
                shockwaves.push({
                    radius: minDim * 0.14,
                    maxRadius: minDim * 0.52,
                    alpha: 0.85,
                    speed: minDim * 0.02 * targetMult
                });
            }
        }

        // Desvanecimiento suave del glitch
        glitchIntensity *= 0.86;

        let palette = getPalette();
        let isGlow = (typeof Canvas !== "undefined" && Canvas.isGlow) ? Canvas.isGlow() : true;

        // Avanzar fase de onda
        wavePhase += 0.012 + (smoothedMultiplier - 1.0) * 0.02;

        // Altura base de la onda (al 58% de la pantalla)
        let baseY = h * 0.58;

        // Calcular espectro suavizado para las barras
        if (spectrum && spectrum.length) {
            let specLen = spectrum.length;
            for (let i = 0; i < BAR_COUNT; i++) {
                let norm = i / BAR_COUNT;
                let logIdx = Math.floor(Math.pow(norm, 1.45) * (specLen * 0.75));
                logIdx = Math.max(0, Math.min(specLen - 1, logIdx));
                let val = spectrum[logIdx] || 0;
                smoothedBars[i] += (val - smoothedBars[i]) * 0.42;
            }
        }

        ctx.save();

        // 1. Dibujar ondas de choque de los drops (Aislado para evitar fugas de shadowBlur)
        if (shockwaves.length > 0) {
            ctx.save();
            ctx.strokeStyle = palette.primary;
            ctx.lineWidth = 2.5;
            if (isGlow) {
                ctx.shadowColor = palette.primary;
                ctx.shadowBlur = 14;
            }
            for (let i = shockwaves.length - 1; i >= 0; i--) {
                let sw = shockwaves[i];
                sw.radius += sw.speed;
                sw.alpha *= 0.91;
                if (sw.alpha < 0.02 || sw.radius > sw.maxRadius) {
                    shockwaves.splice(i, 1);
                    continue;
                }
                ctx.beginPath();
                ctx.arc(w / 2, baseY, sw.radius, 0, Math.PI * 2);
                ctx.globalAlpha = sw.alpha * 0.5;
                ctx.stroke();
            }
            ctx.restore(); // Restaura shadowBlur a 0 inmediatamente
        }

        // 2. Efecto de Aberración Cromática (RGB Split) en Drops 808
        if (rgbSplitEnabled && glitchIntensity > 0.08) {
            let offset = Math.round(glitchIntensity * 10);
            ctx.save();
            ctx.globalCompositeOperation = "screen";

            // Canal Cian (-offset)
            ctx.translate(-offset, 0);
            drawWaveSpline(ctx, w, baseY, "#00f2fe", 0.65 * glitchIntensity, isGlow);

            // Canal Magenta / Rojo (+offset)
            ctx.translate(offset * 2, 0);
            drawWaveSpline(ctx, w, baseY, "#ff0055", 0.65 * glitchIntensity, isGlow);

            ctx.restore();
        }

        // 3. Pase principal: Onda sinuosa continua
        ctx.globalCompositeOperation = "source-over";
        drawWaveSpline(ctx, w, baseY, palette.primary, 1.0, isGlow);

        // 4. Barras de Espectro LED Ecualizadoras (Renderizado 100% por lotes)
        renderBarsBatched(ctx, w, h, baseY, palette);

        // 5. Núcleo Central y Emblema Phonk
        renderCenterCore(ctx, w, baseY, minDim, palette, isGlow);

        ctx.restore();
    };

    // Función auxiliar para calcular la coordenada Y de la onda spline
    function getWaveY(x, w, baseY) {
        let normX = (x / w) * Math.PI * 2;
        let wave1 = Math.sin(normX * 1.5 + wavePhase) * 28;
        let wave2 = Math.cos(normX * 2.8 - wavePhase * 1.4) * 14;
        let bassDip = Math.sin((x / w) * Math.PI) * (smoothedMultiplier - 1.0) * 18;
        return baseY + wave1 + wave2 + bassDip;
    }

    // Trazado de la onda continua spline (Spline Rail)
    function drawWaveSpline(ctx, w, baseY, mainColor, opacityMult, isGlow) {
        let palette = getPalette();
        ctx.save();
        ctx.beginPath();
        let step = 10;
        for (let x = 0; x <= w + step; x += step) {
            let y = getWaveY(x, w, baseY);
            if (x === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = mainColor;
        ctx.globalAlpha = 0.85 * opacityMult;
        ctx.lineWidth = 3.5;
        if (isGlow) {
            ctx.shadowColor = mainColor;
            ctx.shadowBlur = 16;
        }
        ctx.stroke();

        // Segunda línea armónica inferior difusa
        ctx.shadowBlur = 0;
        ctx.beginPath();
        for (let x = 0; x <= w + step; x += step) {
            let y = getWaveY(x, w, baseY) + 4;
            if (x === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = palette.secondary;
        ctx.globalAlpha = 0.45 * opacityMult;
        ctx.lineWidth = 2.0;
        ctx.stroke();
        ctx.restore();
    }

    // Renderizado ultra-rápido por lotes (Batch Rendering) de las barras de espectro
    function renderBarsBatched(ctx, w, h, baseY, palette) {
        let barWidth = Math.max(3, (w / BAR_COUNT) * 0.62);
        let maxBarHeight = h * 0.38 * waveAmplitude;
        let halfBarW = barWidth * 0.5;

        // Garantizar shadowBlur = 0 para no forzar filtros Gaussianos en miles de quads
        ctx.shadowBlur = 0;
        ctx.shadowColor = "transparent";

        if (segmentedBars) {
            let segH = 5.5;
            let segGap = 2.5;
            let segPitch = segH + segGap;

            // Arrays planos de coordenadas agrupados por color para un único ctx.fill()
            let baseCoords = [];
            let midCoords = [];
            let topCoords = [];
            let refCoords = [];

            for (let i = 0; i < BAR_COUNT; i++) {
                let x = (i + 0.5) * (w / BAR_COUNT) - halfBarW;
                let y = getWaveY(x + halfBarW, w, baseY);
                let energy = smoothedBars[i] / 255;
                let barH = Math.max(4, energy * maxBarHeight);
                let reflectH = barH * 0.35;

                let totalSegs = Math.max(1, Math.floor(barH / segPitch));
                for (let s = 0; s < totalSegs; s++) {
                    let segY = y - (s + 1) * segPitch;
                    let segRatio = s / totalSegs;
                    if (segRatio > 0.86) {
                        topCoords.push(x, segY);
                    } else if (segRatio > 0.48) {
                        midCoords.push(x, segY);
                    } else {
                        baseCoords.push(x, segY);
                    }
                }

                let refSegs = Math.max(1, Math.floor(reflectH / segPitch));
                for (let s = 0; s < refSegs; s++) {
                    let segY = y + s * segPitch + 4;
                    refCoords.push(x, segY);
                }
            }

            // Lote 1: Base (Color secundario) - 1 solo fill()
            if (baseCoords.length > 0) {
                ctx.fillStyle = palette.secondary;
                ctx.globalAlpha = 0.85;
                ctx.beginPath();
                for (let i = 0; i < baseCoords.length; i += 2) {
                    if (ctx.roundRect) ctx.roundRect(baseCoords[i], baseCoords[i + 1], barWidth, segH, 1.5);
                    else ctx.rect(baseCoords[i], baseCoords[i + 1], barWidth, segH);
                }
                ctx.fill();
            }

            // Lote 2: Medios (Color primario) - 1 solo fill()
            if (midCoords.length > 0) {
                ctx.fillStyle = palette.primary;
                ctx.globalAlpha = 0.95;
                ctx.beginPath();
                for (let i = 0; i < midCoords.length; i += 2) {
                    if (ctx.roundRect) ctx.roundRect(midCoords[i], midCoords[i + 1], barWidth, segH, 1.5);
                    else ctx.rect(midCoords[i], midCoords[i + 1], barWidth, segH);
                }
                ctx.fill();
            }

            // Lote 3: Picos altos (Blanco incandescente Avee) - 1 solo fill()
            if (topCoords.length > 0) {
                ctx.fillStyle = "#ffffff";
                ctx.globalAlpha = 1.0;
                ctx.beginPath();
                for (let i = 0; i < topCoords.length; i += 2) {
                    if (ctx.roundRect) ctx.roundRect(topCoords[i], topCoords[i + 1], barWidth, segH, 1.5);
                    else ctx.rect(topCoords[i], topCoords[i + 1], barWidth, segH);
                }
                ctx.fill();
            }

            // Lote 4: Reflejo inferior espejo - 1 solo fill()
            if (refCoords.length > 0) {
                ctx.fillStyle = palette.secondary;
                ctx.globalAlpha = 0.28;
                ctx.beginPath();
                for (let i = 0; i < refCoords.length; i += 2) {
                    if (ctx.roundRect) ctx.roundRect(refCoords[i], refCoords[i + 1], barWidth, segH, 1.5);
                    else ctx.rect(refCoords[i], refCoords[i + 1], barWidth, segH);
                }
                ctx.fill();
            }
        } else {
            // Modo Barras continuas: 2 degradados compartidos y 2 fill() únicos
            let upperGrad = ctx.createLinearGradient(0, baseY, 0, baseY - maxBarHeight);
            upperGrad.addColorStop(0, palette.secondary);
            upperGrad.addColorStop(0.65, palette.primary);
            upperGrad.addColorStop(1, "#ffffff");

            ctx.fillStyle = upperGrad;
            ctx.globalAlpha = 0.9;
            ctx.beginPath();
            for (let i = 0; i < BAR_COUNT; i++) {
                let x = (i + 0.5) * (w / BAR_COUNT) - halfBarW;
                let y = getWaveY(x + halfBarW, w, baseY);
                let energy = smoothedBars[i] / 255;
                let barH = Math.max(4, energy * maxBarHeight);
                if (ctx.roundRect) ctx.roundRect(x, y - barH, barWidth, barH, 2);
                else ctx.rect(x, y - barH, barWidth, barH);
            }
            ctx.fill();

            // Reflejo
            let refGrad = ctx.createLinearGradient(0, baseY, 0, baseY + maxBarHeight * 0.35);
            refGrad.addColorStop(0, palette.secondary);
            refGrad.addColorStop(1, "transparent");

            ctx.fillStyle = refGrad;
            ctx.globalAlpha = 0.32;
            ctx.beginPath();
            for (let i = 0; i < BAR_COUNT; i++) {
                let x = (i + 0.5) * (w / BAR_COUNT) - halfBarW;
                let y = getWaveY(x + halfBarW, w, baseY);
                let energy = smoothedBars[i] / 255;
                let barH = Math.max(4, energy * maxBarHeight);
                let reflectH = barH * 0.35;
                if (ctx.roundRect) ctx.roundRect(x, y + 2, barWidth, reflectH, 2);
                else ctx.rect(x, y + 2, barWidth, reflectH);
            }
            ctx.fill();
        }
    }

    // Renderizado del núcleo circular y emblema
    function renderCenterCore(ctx, w, baseY, minDim, palette, isGlow) {
        if (emblemMode === "off") return;

        let centerX = w / 2;
        let centerY = baseY;

        // Tamaño base reactivo al bajo (rebote dinámico) escalado por circleScale
        let bassBounce = Math.max(0, Math.min(1.0, (smoothedMultiplier - 1.0) / 0.65));
        let baseRadius = (minDim * 0.085 * circleScale) * (1.0 + bassBounce * 0.16);

        ctx.save();

        // 1. Halo neón externo
        ctx.beginPath();
        ctx.arc(centerX, centerY, baseRadius + 10 * Math.max(0.7, circleScale), 0, Math.PI * 2);
        ctx.strokeStyle = palette.primary;
        ctx.lineWidth = 3.0 * Math.max(0.7, circleScale);
        ctx.globalAlpha = 0.85;
        if (isGlow) {
            ctx.shadowColor = palette.primary;
            ctx.shadowBlur = 24;
        }
        ctx.stroke();

        // Anillo de rotación sutil
        ctx.beginPath();
        ctx.arc(centerX, centerY, baseRadius + 18 * Math.max(0.7, circleScale), wavePhase, wavePhase + Math.PI * 1.5);
        ctx.strokeStyle = palette.secondary;
        ctx.lineWidth = 1.8 * Math.max(0.7, circleScale);
        ctx.globalAlpha = 0.55;
        ctx.stroke();

        // 2. Fondo del disco central
        ctx.beginPath();
        ctx.arc(centerX, centerY, baseRadius, 0, Math.PI * 2);
        if (circleSolid) {
            // Fondo sólido: cubre completamente el fondo y haz de luz vertical
            ctx.globalAlpha = 1.0;
            ctx.fillStyle = "#050508";
            ctx.fill();
        } else {
            // Fondo transparente / translúcido (comportamiento original que deja pasar el fondo y la luz)
            ctx.globalAlpha = 0.55;
            ctx.fillStyle = "#0a0612";
            ctx.fill();
        }

        // 3. Emblema o carátula
        ctx.save();
        ctx.beginPath();
        ctx.arc(centerX, centerY, baseRadius - 2, 0, Math.PI * 2);
        ctx.clip();

        // En modo sólido, base opaca para imágenes recortadas con transparencia (PNG como Patricio)
        if (circleSolid) {
            ctx.globalAlpha = 1.0;
            ctx.fillStyle = "#050508";
            ctx.fill();
        }

        let drawnImg = null;
        if (typeof Emblem !== "undefined" && Emblem.hasCustomEmblem && Emblem.hasCustomEmblem()) {
            let custom = (typeof Emblem.getCustomEmblemMedia === "function") ? Emblem.getCustomEmblemMedia() : null;
            if (custom && custom.el) drawnImg = custom.el;
            else if (Emblem.customEmblemImg) drawnImg = Emblem.customEmblemImg;
        }
        if (!drawnImg) {
            if (emblemMode === "cover") {
                let audioCover = (typeof Emblem !== "undefined" && Emblem.getCoverImage) ? Emblem.getCoverImage() : null;
                if (audioCover) {
                    drawnImg = audioCover;
                }
            } else if (emblemMode === "anu" && anuImg.complete && anuImg.naturalWidth > 0) {
                drawnImg = anuImg;
            } else if (emblemMode === "ep" && epImg.complete && epImg.naturalWidth > 0) {
                drawnImg = epImg;
            }
        }

        let diam = baseRadius * 2;
        if (typeof Particles !== "undefined" && Particles.updateOccluder) {
            Particles.updateOccluder(null, diam, diam, true);
        }

        if (drawnImg) {
            ctx.globalAlpha = 1.0;
            ctx.drawImage(drawnImg, centerX - baseRadius, centerY - baseRadius, diam, diam);
        } else {
            // Arte procedural de vinilo si no hay imagen
            let grad = ctx.createRadialGradient(centerX, centerY, 5, centerX, centerY, baseRadius);
            grad.addColorStop(0, "#240046");
            grad.addColorStop(0.7, "#10002b");
            grad.addColorStop(1, "#000000");
            ctx.fillStyle = grad;
            ctx.globalAlpha = circleSolid ? 1.0 : 0.75;
            ctx.fill();

            // Ícono de rayo o fuego en el centro
            ctx.fillStyle = palette.primary;
            ctx.font = `bold ${Math.round(baseRadius * 0.85)}px "Font Awesome 6 Free", sans-serif`;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText("\uf0e7", centerX, centerY); // fa-bolt
        }

        // Brillo especular de vinilo
        let sheenGrad = ctx.createLinearGradient(centerX - baseRadius, centerY - baseRadius, centerX + baseRadius, centerY + baseRadius);
        sheenGrad.addColorStop(0, "rgba(255, 255, 255, 0.35)");
        sheenGrad.addColorStop(0.5, "transparent");
        sheenGrad.addColorStop(1, "rgba(255, 255, 255, 0.12)");
        ctx.fillStyle = sheenGrad;
        ctx.globalAlpha = 0.5;
        ctx.fill();

        ctx.restore(); // Deshacer clip
        ctx.restore();
    }

    // Utilidad de dibujo de rectángulos redondeados
    function roundRect(ctx, x, y, width, height, radius) {
        if (width < 2 * radius) radius = width / 2;
        if (height < 2 * radius) radius = height / 2;
        radius = Math.max(0, radius);
        ctx.beginPath();
        ctx.moveTo(x + radius, y);
        ctx.arcTo(x + width, y, x + width, y + height, radius);
        ctx.arcTo(x + width, y + height, x, y + height, radius);
        ctx.arcTo(x, y + height, x, y, radius);
        ctx.arcTo(x, y, x + width, y, radius);
        ctx.closePath();
    }
};
