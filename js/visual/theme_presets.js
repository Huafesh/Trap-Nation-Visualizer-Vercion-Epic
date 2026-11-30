// ThemePresets: Maneja los temas visuales de los diferentes canales Nation y Color Personalizado
let ThemePresets = new function() {

    // Sugerencias de colores seleccionados especialmente para que queden increíbles
    this.coolColorSuggestions = [
        { name: "Trap Gold 👑",      shortName: "Trap Gold",    hex: "#ffe600", glow: "rgba(255, 230, 0, 0.85)" },
        { name: "Verde Plasma 💚",   shortName: "Plasma",       hex: "#00e676", glow: "rgba(0, 230, 118, 0.85)" },
        { name: "Cyber Cian 💎",     shortName: "Cyber Cian",   hex: "#00f2fe", glow: "rgba(0, 242, 254, 0.85)" },
        { name: "Lima Neón ⚡",       shortName: "Lima Neón",    hex: "#76ff03", glow: "rgba(118, 255, 3, 0.85)" },
        { name: "Cyberpunk Magenta", shortName: "Cyberpunk",    hex: "#ff007f", glow: "rgba(255, 0, 127, 0.7)" },
        { name: "Electric Cyan",     shortName: "Electric",     hex: "#00f0ff", glow: "rgba(0, 240, 255, 0.7)" },
        { name: "Acid Lime",         shortName: "Acid",         hex: "#39ff14", glow: "rgba(57, 255, 20, 0.7)" },
        { name: "Sunset Orange",     shortName: "Sunset",       hex: "#ff5e00", glow: "rgba(255, 94, 0, 0.7)" },
        { name: "Vampire Red",       shortName: "Vampire",      hex: "#ff0033", glow: "rgba(255, 0, 51, 0.7)" },
        { name: "Ultra Violet",      shortName: "Ultra",        hex: "#9d00ff", glow: "rgba(157, 0, 255, 0.7)" },
        { name: "Aqua Turquoise",    shortName: "Aqua",         hex: "#00ffc8", glow: "rgba(0, 255, 200, 0.7)" },
        { name: "Ice Blue",          shortName: "Ice",          hex: "#4deeea", glow: "rgba(77, 238, 234, 0.7)" },
        { name: "Hot Coral",         shortName: "Hot",          hex: "#ff4365", glow: "rgba(255, 67, 101, 0.7)" }
    ];

    let customColorHex = localStorage.getItem('tn_custom_color') || '#ff007f';

    this.themes = {
        trap: {
            id: 'trap',
            name: 'Trap Nation',
            icon: '👻',
            primary: '#fffc00',
            secondary: '#ff4800',
            glow: 'rgba(255, 252, 0, 0.7)',
            colors: ["#FFFFFF", "#FFFC00", "#FFAA00", "#FF5500", "#FF0044", "#9900FF", "#00E5FF", "#39FF14"],
            particleColor: 0xfffc00,
            bgVignette: 'radial-gradient(circle at center, rgba(255, 252, 0, 0.08) 0%, rgba(0,0,0,0.85) 75%)'
        },
        house: {
            id: 'house',
            name: 'House Nation',
            icon: '🏠',
            primary: '#00d2ff',
            secondary: '#3a7bd5',
            glow: 'rgba(0, 210, 255, 0.7)',
            colors: ["#FFFFFF", "#00FFFF", "#00D2FF", "#0088FF", "#3A7BD5", "#7000FF", "#B800FF", "#00FFA3"],
            particleColor: 0x00d2ff,
            bgVignette: 'radial-gradient(circle at center, rgba(0, 210, 255, 0.08) 0%, rgba(0,0,0,0.85) 75%)'
        },
        chill: {
            id: 'chill',
            name: 'Chill Nation',
            icon: '🍃',
            primary: '#00ff87',
            secondary: '#60efff',
            glow: 'rgba(0, 255, 135, 0.7)',
            colors: ["#FFFFFF", "#00FF87", "#38EF7D", "#11998E", "#60EFFF", "#00B4DB", "#A8FF78", "#00E676"],
            particleColor: 0x00ff87,
            bgVignette: 'radial-gradient(circle at center, rgba(0, 255, 135, 0.08) 0%, rgba(0,0,0,0.85) 75%)'
        },
        bass: {
            id: 'bass',
            name: 'Bass Nation',
            icon: '🔊',
            primary: '#ff007f',
            secondary: '#7928ca',
            glow: 'rgba(255, 0, 127, 0.7)',
            colors: ["#FFFFFF", "#FF007F", "#FF00C8", "#E040FB", "#7928CA", "#512DA8", "#FF4081", "#FF1744"],
            particleColor: 0xff007f,
            bgVignette: 'radial-gradient(circle at center, rgba(255, 0, 127, 0.08) 0%, rgba(0,0,0,0.85) 75%)'
        },
        rap: {
            id: 'rap',
            name: 'Rap Nation',
            icon: '🔥',
            primary: '#ff1a1a',
            secondary: '#ff7300',
            glow: 'rgba(255, 26, 26, 0.7)',
            colors: ["#FFFFFF", "#FF1A1A", "#E60000", "#B30000", "#800000", "#FF4D4D", "#FF7300", "#FFD700"],
            particleColor: 0xff1a1a,
            bgVignette: 'radial-gradient(circle at center, rgba(255, 26, 26, 0.08) 0%, rgba(0,0,0,0.85) 75%)'
        },
        rainbow: {
            id: 'rainbow',
            name: 'Rainbow Flow',
            icon: '🌈',
            primary: '#00ffff',
            secondary: '#ff00aa',
            glow: 'rgba(0, 255, 255, 0.7)',
            colors: ["#FFFFFF", "#FF0000", "#FF7F00", "#FFFF00", "#00FF00", "#0000FF", "#4B0082", "#9400D3"],
            particleColor: 0xffffff,
            isDynamic: true,
            bgVignette: 'radial-gradient(circle at center, rgba(255, 255, 255, 0.06) 0%, rgba(0,0,0,0.85) 75%)'
        },
        chameleon: {
            id: 'chameleon',
            name: 'Camaleón',
            icon: '🦎',
            primary: '#00f0ff',
            secondary: '#ff007f',
            glow: 'rgba(0, 240, 255, 0.7)',
            colors: ["#FFFFFF", "#00F0FF", "#00B4DB", "#0083B0", "#7928CA", "#FF007F", "#FF4081", "#7000FF"],
            particleColor: 0x00f0ff,
            bgVignette: 'radial-gradient(circle at center, rgba(0, 240, 255, 0.08) 0%, rgba(0,0,0,0.85) 75%)'
        },
        custom: {
            id: 'custom',
            name: 'Personalizado',
            icon: '🎨',
            primary: customColorHex,
            secondary: '#ffffff',
            glow: 'rgba(255, 0, 127, 0.7)',
            colors: [],
            particleColor: 0xff007f,
            bgVignette: ''
        }
    };

    let currentThemeKey = 'trap';
    let rainbowHue = 0;
    let currentSongCoverUrl = null;

    this.setUp = function() {
        // Inicializar paletas custom y camaleón
        this.generateCustomPalette(customColorHex);
        this.generateChameleonPalette('#00f0ff');

        let saved = localStorage.getItem('tn_theme');
        if (saved && this.themes[saved]) {
            currentThemeKey = saved;
        }
        this.applyTheme(currentThemeKey, false);
    };

    this.getThemeList = function() {
        return Object.keys(this.themes).map(k => this.themes[k]);
    };

    this.getCurrentTheme = function() {
        return this.themes[currentThemeKey];
    };

    this.getCurrentKey = function() {
        return currentThemeKey;
    };

    this.getCustomColor = function() {
        return customColorHex;
    };

    this.applyTheme = function(key, save = true) {
        if (!this.themes[key]) return;
        currentThemeKey = key;
        if (save) {
            localStorage.setItem('tn_theme', key);
        }

        let theme = this.themes[key];

        // Si es el tema personalizado, regenerar por si el color cambió
        if (key === 'custom') {
            this.generateCustomPalette(customColorHex);
            theme = this.themes.custom;
        } else if (key === 'chameleon') {
            let cover = currentSongCoverUrl 
                || (typeof Emblem !== 'undefined' ? (Emblem.getCoverImage() || Emblem.getCoverArtUrl()) : null)
                || (typeof Background !== 'undefined' ? Background.getCurrentSongArtUrl() : null);
            this.extractPaletteFromImage(cover, () => {
                let cham = this.themes.chameleon;
                document.documentElement.style.setProperty('--primary-color', cham.primary);
                document.documentElement.style.setProperty('--secondary-color', cham.secondary);
                document.documentElement.style.setProperty('--primary-glow', cham.glow);
                document.documentElement.style.setProperty('--theme-vignette', cham.bgVignette);
                Config.colors = [...cham.colors];
                if (typeof Particles !== 'undefined' && Particles.setThemeColor) {
                    Particles.setThemeColor(cham.particleColor);
                }
                if (typeof GuiWrapper !== 'undefined' && GuiWrapper.updateThemeUI) {
                    GuiWrapper.updateThemeUI('chameleon');
                }
                if (typeof Canvas !== 'undefined' && Canvas.setStyling) {
                    Canvas.setStyling();
                }
                if (typeof FaviconManager !== 'undefined' && FaviconManager.updateFavicon) {
                    FaviconManager.updateFavicon(cham.primary);
                }
                if (typeof PhonkSpectrum !== 'undefined' && PhonkSpectrum.onThemeChange) {
                    PhonkSpectrum.onThemeChange('chameleon');
                }
                if (typeof AuraSpectrum !== 'undefined' && AuraSpectrum.onThemeChange) {
                    AuraSpectrum.onThemeChange('chameleon');
                }
                if (typeof FlowCursor !== 'undefined' && FlowCursor.syncThemeColors) {
                    FlowCursor.syncThemeColors();
                }
            });
            return;
        }

        // Actualizar variables CSS
        document.documentElement.style.setProperty('--primary-color', theme.primary);
        document.documentElement.style.setProperty('--secondary-color', theme.secondary);
        document.documentElement.style.setProperty('--primary-glow', theme.glow);
        document.documentElement.style.setProperty('--theme-vignette', theme.bgVignette);

        // Actualizar favicon dinámico SVG
        if (typeof FaviconManager !== 'undefined' && FaviconManager.updateFavicon) {
            FaviconManager.updateFavicon(theme.primary);
        }

        // Actualizar configuración del espectro
        Config.colors = [...theme.colors];

        // Actualizar color de partículas de Three.js si está inicializado
        if (typeof Particles !== 'undefined' && Particles.setThemeColor) {
            Particles.setThemeColor(theme.particleColor);
        }

        // Actualizar estilos del Canvas 2D
        if (typeof Canvas !== 'undefined' && Canvas.setStyling) {
            Canvas.setStyling();
        }

        // Notificar al visualizador Phonk
        if (typeof PhonkSpectrum !== 'undefined' && PhonkSpectrum.onThemeChange) {
            PhonkSpectrum.onThemeChange(currentThemeKey);
        }

        // Notificar al visualizador Avee Triangle
        if (typeof AveeTriangleSpectrum !== 'undefined' && AveeTriangleSpectrum.onThemeChange) {
            AveeTriangleSpectrum.onThemeChange(currentThemeKey);
        }

        // Notificar al visualizador Aura Bounce
        if (typeof AuraSpectrum !== 'undefined' && AuraSpectrum.onThemeChange) {
            AuraSpectrum.onThemeChange(currentThemeKey);
        }

        // Notificar al puntero flow caricatura
        if (typeof FlowCursor !== 'undefined' && FlowCursor.syncThemeColors) {
            FlowCursor.syncThemeColors();
        }

        // Notificar a la GUI
        if (typeof GuiWrapper !== 'undefined' && GuiWrapper.updateThemeUI) {
            GuiWrapper.updateThemeUI(currentThemeKey);
        }
    };

    // Aplica un color personalizado elegido por el usuario y genera su paleta armónica
    this.setCustomColor = function(hexColor) {
        if (!hexColor || !hexColor.startsWith('#')) return;
        customColorHex = hexColor;
        localStorage.setItem('tn_custom_color', customColorHex);

        this.generateCustomPalette(customColorHex);
        this.applyTheme('custom', true);

        if (typeof FaviconManager !== 'undefined' && FaviconManager.updateFavicon) {
            FaviconManager.updateFavicon(customColorHex);
        }

        // Sincronizar inputs de color en el DOM si existen
        let colorInput = document.getElementById("custom-color-picker");
        if (colorInput) colorInput.value = customColorHex;
        let hexInput = document.getElementById("custom-color-hex");
        if (hexInput) hexInput.value = customColorHex.toUpperCase();
    };

    // Genera automáticamente una paleta de 8 capas armónicas a partir de cualquier color HEX
    this.generateCustomPalette = function(hex) {
        let rgb = hexToRgb(hex);
        let hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);

        let colors = [];
        colors.push("#FFFFFF"); // Centro brillante
        colors.push(hslToHex(hsl.h, Math.min(100, hsl.s + 10), Math.min(92, hsl.l + 25))); // Resplandor interno
        colors.push(hex); // Color base principal
        colors.push(hslToHex((hsl.h + 15) % 360, hsl.s, hsl.l));
        colors.push(hslToHex((hsl.h + 35) % 360, hsl.s, Math.max(30, hsl.l - 5)));
        colors.push(hslToHex((hsl.h + 55) % 360, hsl.s, Math.max(25, hsl.l - 10)));
        colors.push(hslToHex((hsl.h + 75) % 360, Math.min(100, hsl.s + 15), Math.max(35, hsl.l - 8)));
        colors.push(hslToHex((hsl.h + 120) % 360, hsl.s, hsl.l)); // Tono armónico exterior

        let intColor = parseInt(hex.replace('#', ''), 16);
        let glow = `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.75)`;
        let vignette = `radial-gradient(circle at center, rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.08) 0%, rgba(0,0,0,0.85) 75%)`;
        let secondary = colors[4];

        this.themes.custom = {
            id: 'custom',
            name: 'Personalizado',
            icon: '🎨',
            primary: hex,
            secondary: secondary,
            glow: glow,
            colors: colors,
            particleColor: intColor,
            bgVignette: vignette
        };
    };

    // Genera automáticamente una paleta de 8 capas armónicas neón para el modo Camaleón
    this.generateChameleonPalette = function(hex) {
        if (!hex || !hex.startsWith('#')) hex = '#00f0ff';
        let rgb = hexToRgb(hex);
        let hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);

        // Si es blanco platino o monocromático (portadas en blanco y negro tipo XXXTENTACION '?' o similar)
        if (hex.toLowerCase() === '#ffffff' || hex.toLowerCase() === '#f8fafc' || hsl.s < 5) {
            let colors = ["#FFFFFF", "#F8FAFC", "#E2E8F0", "#CBD5E1", "#94A3B8", "#64748B", "#475569", "#334155"];
            this.themes.chameleon = {
                id: 'chameleon',
                name: 'Camaleón',
                icon: '🦎',
                primary: '#ffffff',
                secondary: '#94a3b8',
                glow: 'rgba(255, 255, 255, 0.85)',
                colors: colors,
                particleColor: 0xffffff,
                bgVignette: 'radial-gradient(circle at center, rgba(255, 255, 255, 0.08) 0%, rgba(0,0,0,0.85) 75%)'
            };
            return;
        }

        let colors = [];
        colors.push("#FFFFFF"); // Núcleo brillante
        colors.push(hslToHex(hsl.h, Math.min(100, hsl.s + 12), Math.min(92, hsl.l + 25))); // Resplandor interior
        colors.push(hex); // Color dominante extraído
        colors.push(hslToHex((hsl.h + 20) % 360, hsl.s, hsl.l)); // Análogo armónico
        colors.push(hslToHex((hsl.h + 45) % 360, hsl.s, Math.max(28, hsl.l - 6))); // Resonancia profunda
        colors.push(hslToHex((hsl.h + 75) % 360, hsl.s, Math.max(24, hsl.l - 12)));
        colors.push(hslToHex((hsl.h + 120) % 360, Math.min(100, hsl.s + 15), Math.max(35, hsl.l - 8)));
        colors.push(hslToHex((hsl.h + 180) % 360, hsl.s, hsl.l)); // Tono complementario exterior

        let intColor = parseInt(hex.replace('#', ''), 16);
        let glow = `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.78)`;
        let vignette = `radial-gradient(circle at center, rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.10) 0%, rgba(0,0,0,0.85) 75%)`;
        let secondary = colors[3];

        this.themes.chameleon = {
            id: 'chameleon',
            name: 'Camaleón',
            icon: '🦎',
            primary: hex,
            secondary: secondary,
            glow: glow,
            colors: colors,
            particleColor: intColor,
            bgVignette: vignette
        };
    };

    // Aplica automáticamente la paleta extraída de la portada si el modo Camaleón está activo
    this.applySongCoverPalette = function(artUrl) {
        currentSongCoverUrl = artUrl;
        if (currentThemeKey === 'chameleon') {
            this.extractPaletteFromImage(artUrl, () => {
                this.applyTheme('chameleon', false);
            });
        }
    };

    // Extrae el color dominante vibrante de una URL de imagen o elemento Image
    this.extractPaletteFromImage = function(artUrlOrImg, callback) {
        if (!artUrlOrImg || artUrlOrImg === './img/art_ph.png') {
            this.generateChameleonPalette('#00f0ff');
            if (callback) callback();
            return;
        }

        if (artUrlOrImg instanceof HTMLImageElement && artUrlOrImg.complete && artUrlOrImg.naturalWidth > 0) {
            let dominantHex = this.extractDominantColor(artUrlOrImg) || '#00f0ff';
            this.generateChameleonPalette(dominantHex);
            if (callback) callback();
            return;
        }

        let img = new Image();
        img.crossOrigin = "Anonymous";
        img.onload = () => {
            let dominantHex = this.extractDominantColor(img) || '#00f0ff';
            this.generateChameleonPalette(dominantHex);
            if (callback) callback();
        };
        img.onerror = () => {
            this.generateChameleonPalette('#00f0ff');
            if (callback) callback();
        };
        img.src = typeof artUrlOrImg === 'string' ? artUrlOrImg : (artUrlOrImg.src || '');
    };

    // Muestrea píxeles en un canvas 64x64 y selecciona el tono con mayor saturación y presencia
    this.extractDominantColor = function(img) {
        if (!img) return null;
        try {
            let canvas = document.createElement("canvas");
            canvas.width = 64;
            canvas.height = 64;
            let ctx = canvas.getContext("2d", { willReadFrequently: true });
            ctx.drawImage(img, 0, 0, 64, 64);
            let imgData = ctx.getImageData(0, 0, 64, 64).data;

            let colorBuckets = {};
            let maxScore = -1;
            let bestBucket = null;

            for (let i = 0; i < imgData.length; i += 4) {
                let r = imgData[i];
                let g = imgData[i + 1];
                let b = imgData[i + 2];
                let a = imgData[i + 3];

                if (a < 128) continue; // Descartar transparencia

                let hsl = rgbToHsl(r, g, b);

                // Descartar negros extremos, blancos planos y grises apagados
                if (hsl.l < 14 || hsl.l > 88 || hsl.s < 20) continue;

                let bin = Math.floor(hsl.h / 15); // 24 buckets de 15 grados
                if (!colorBuckets[bin]) {
                    colorBuckets[bin] = {
                        count: 0,
                        totalScore: 0,
                        hSum: 0,
                        sSum: 0,
                        lSum: 0
                    };
                }

                // Puntuación de vivacidad: prioriza colores saturados con brillo balanceado
                let vibrancy = (hsl.s / 100) * (1 - Math.abs((hsl.l / 100) - 0.5) * 1.4);
                let score = Math.max(0.1, vibrancy);

                colorBuckets[bin].count++;
                colorBuckets[bin].totalScore += score;
                colorBuckets[bin].hSum += hsl.h;
                colorBuckets[bin].sSum += hsl.s;
                colorBuckets[bin].lSum += hsl.l;
            }

            for (let bin in colorBuckets) {
                let b = colorBuckets[bin];
                let finalScore = b.totalScore * Math.sqrt(b.count);
                if (finalScore > maxScore) {
                    maxScore = finalScore;
                    bestBucket = b;
                }
            }

            if (bestBucket && bestBucket.count > 0) {
                let avgH = Math.round(bestBucket.hSum / bestBucket.count);
                // Impulso de saturación para que luzca eléctrico en el visualizador neón
                let finalS = Math.min(100, Math.max(85, Math.round(bestBucket.sSum / bestBucket.count * 1.18)));
                // Rango óptimo de luminosidad (48% - 55%) para resplandor neón
                let finalL = Math.max(48, Math.min(55, Math.round(bestBucket.lSum / bestBucket.count)));
                return hslToHex(avgH, finalS, finalL);
            }

            // Segunda pasada inteligente: buscar tonos sutiles o pasteles si no hubo alta saturación
            let fallbackBuckets = {};
            let fbMaxScore = -1;
            let fbBest = null;
            for (let i = 0; i < imgData.length; i += 4) {
                if (imgData[i + 3] < 128) continue;
                let hsl = rgbToHsl(imgData[i], imgData[i + 1], imgData[i + 2]);
                if (hsl.l < 10 || hsl.l > 92 || hsl.s < 8) continue;

                let bin = Math.floor(hsl.h / 15);
                if (!fallbackBuckets[bin]) {
                    fallbackBuckets[bin] = { count: 0, hSum: 0, sSum: 0, lSum: 0 };
                }
                fallbackBuckets[bin].count++;
                fallbackBuckets[bin].hSum += hsl.h;
                fallbackBuckets[bin].sSum += hsl.s;
                fallbackBuckets[bin].lSum += hsl.l;
            }

            for (let bin in fallbackBuckets) {
                let b = fallbackBuckets[bin];
                if (b.count > fbMaxScore) {
                    fbMaxScore = b.count;
                    fbBest = b;
                }
            }

            if (fbBest && fbBest.count > 0) {
                let avgH = Math.round(fbBest.hSum / fbBest.count);
                let finalS = Math.min(100, Math.max(75, Math.round(fbBest.sSum / fbBest.count * 1.4)));
                let finalL = Math.max(48, Math.min(58, Math.round(fbBest.lSum / fbBest.count)));
                return hslToHex(avgH, finalS, finalL);
            }

            // Si es 100% monocromática / blanco y negro (como XXXTENTACION '?'), retorna blanco platino
            return '#ffffff';
        } catch (err) {
            console.warn("[Chameleon] Error al extraer color:", err);
            return null;
        }
    };

    this.nextTheme = function() {
        let keys = Object.keys(this.themes);
        let nextIndex = (keys.indexOf(currentThemeKey) + 1) % keys.length;
        this.applyTheme(keys[nextIndex]);
    };

    // Optimización Anti-Lag para Rainbow Flow:
    // Reutilización de array para evitar recolección de basura (GC pauses) y throttling de actualizaciones DOM
    let rainbowColorArray = new Array(8);
    let lastDomUpdate = 0;
    let lastParticleUpdate = 0;

    // Actualización dinámica para temas tipo Rainbow Flow
    this.updateDynamic = function(multiplier) {
        if (currentThemeKey === 'rainbow') {
            rainbowHue = (rainbowHue + 0.8 + multiplier * 2) % 360;
            for (let i = 0; i < 8; i++) {
                let h = (rainbowHue + i * 45) % 360;
                rainbowColorArray[i] = `hsl(${h}, 100%, ${i === 0 ? '90%' : '55%'})`;
            }
            Config.colors = rainbowColorArray;

            let leadColor = `hsl(${rainbowHue}, 100%, 60%)`;
            let secColor = `hsl(${(rainbowHue + 45) % 360}, 100%, 55%)`;
            let glowColor = `hsla(${rainbowHue}, 100%, 60%, 0.75)`;

            this.themes.rainbow.primary = leadColor;
            this.themes.rainbow.secondary = secColor;
            this.themes.rainbow.glow = glowColor;

            let now = performance.now();

            // Throttling de actualización DOM (variables CSS):
            // Modificar document.documentElement.style en cada frame (60-144fps) fuerza a Blink
            // a invalidar y recalcular el estilo de cientos de elementos, causando caídas de FPS (lag).
            // A 100ms (10 FPS para la UI) la animación en botones/bordes se ve perfectamente suave
            // y reduce en un 90% el consumo de CPU por Recalculate Style.
            if (now - lastDomUpdate >= 100) {
                lastDomUpdate = now;
                document.documentElement.style.setProperty('--primary-color', leadColor);
                document.documentElement.style.setProperty('--secondary-color', secColor);
                document.documentElement.style.setProperty('--primary-glow', glowColor);
            }

            // Throttling para uniformes WebGL de partículas
            if (now - lastParticleUpdate >= 45) {
                lastParticleUpdate = now;
                let hexCol = hslToHex(rainbowHue, 100, 60);
                this.themes.rainbow.particleColor = parseInt(hexCol.replace('#', ''), 16);
                if (typeof Particles !== 'undefined' && Particles.setThemeColor) {
                    Particles.setThemeColor(this.themes.rainbow.particleColor);
                }
            }
        }
    };

    // Utilidades de conversión de color
    function hexToRgb(hex) {
        hex = hex.replace('#', '');
        if (hex.length === 3) hex = hex.split('').map(c => c + c).join('');
        let num = parseInt(hex, 16);
        return {
            r: (num >> 16) & 255,
            g: (num >> 8) & 255,
            b: num & 255
        };
    }

    function rgbToHsl(r, g, b) {
        r /= 255; g /= 255; b /= 255;
        let max = Math.max(r, g, b), min = Math.min(r, g, b);
        let h = 0, s = 0, l = (max + min) / 2;
        if (max !== min) {
            let d = max - min;
            s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
            switch (max) {
                case r: h = (g - b) / d + (g < b ? 6 : 0); break;
                case g: h = (b - r) / d + 2; break;
                case b: h = (r - g) / d + 4; break;
            }
            h /= 6;
        }
        return { h: Math.round(h * 360), s: Math.round(s * 100), l: Math.round(l * 100) };
    }

    function hslToHex(h, s, l) {
        l /= 100;
        const a = s * Math.min(l, 1 - l) / 100;
        const f = n => {
            const k = (n + h / 30) % 12;
            const color = l - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
            return Math.round(255 * color).toString(16).padStart(2, '0');
        };
        return `#${f(0)}${f(8)}${f(4)}`;
    }

};
