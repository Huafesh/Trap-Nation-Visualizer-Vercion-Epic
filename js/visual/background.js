// Background Management Modernizado (Local HD Wallpapers, Reddit Online Fetch & Mirrored Symmetry)
let Background = new function() {

    // Colección de fondos HD locales offline
    const localBackgrounds = [
        "./img/bg_cyberpunk.jpg",
        "./img/bg_mountain.jpg"
    ];

    // Subreddits activos para fondos online en alta resolución
    const onlineSubreddits = ["wallpaper", "EarthPorn", "cyberpunk", "spaceporn"];

    let currentBgIndex = 0;
    let customBgUrl = null;
    let customMediaType = 'none'; // 'none', 'image', 'video'
    let customMediaName = null;
    let isMirrored = true;
    let onlineMode = localStorage.getItem("tn_online_bg") === "true"; // Estado activable
    let savedAlbumArtBgPref = localStorage.getItem("tn_album_art_bg");
    let useAlbumArtAsBg = savedAlbumArtBgPref !== null ? (savedAlbumArtBgPref === "true") : true;
    let isBlurEnabled = localStorage.getItem("tn_bg_blur") !== "false";
    const SOLID_COLOR_PRESETS = [
        { id: "black", name: "Negro OLED", hex: "#000000", icon: "fa-moon" },
        { id: "pink", name: "Rosado Trap", hex: "#d81159", icon: "fa-heart" },
        { id: "navy", name: "Azul Profundo", hex: "#0a192f", icon: "fa-water" },
        { id: "purple", name: "Púrpura Cyber", hex: "#2b0938", icon: "fa-gem" },
        { id: "crimson", name: "Rojo Carmesí", hex: "#800f2f", icon: "fa-fire" },
        { id: "emerald", name: "Verde Esmeralda", hex: "#064e3b", icon: "fa-leaf" },
        { id: "amber", name: "Ámbar Cálido", hex: "#b45309", icon: "fa-sun" },
        { id: "white", name: "Blanco Puro", hex: "#ffffff", icon: "fa-circle" }
    ];

    let isSolidColor = (localStorage.getItem("tn_solid_bg_enabled") === "true") || (localStorage.getItem("tn_pure_black_bg") === "true");
    let solidColorHex = localStorage.getItem("tn_solid_bg_color") || "#000000";
    let solidColorPreset = localStorage.getItem("tn_solid_bg_preset") || "black";
    let currentSongArtUrl = null;

    this.setUp = function() {
        this.updateOnlineUI();
        this.updateBlurState();
        this.applySolidColor();
        this.updateSolidColorUI();
        this.applyVhsState();
        this.updateVhsUI();
        this.setUpMotion();

        // Restaurar medio personalizado (imagen, gif o video) desde IndexedDB si existe
        if (typeof CustomMediaStorage !== 'undefined') {
            CustomMediaStorage.getMedia("custom_background").then(result => {
                if (result && result.record && result.url) {
                    this.setCustomMedia(result.url, result.record.isVideo, false, result.record.name);
                    return;
                }
                this.loadInitialBackground();
            }).catch(() => {
                this.loadInitialBackground();
            });
        } else {
            this.loadInitialBackground();
        }
    };

    this.loadInitialBackground = function() {
        if (useAlbumArtAsBg) {
            let lastCover = localStorage.getItem("tn_last_cover");
            if (lastCover && lastCover !== './img/art_ph.png') {
                currentSongArtUrl = lastCover;
                this.setBackground(lastCover);
                return;
            }
        }
        let savedLocal = localStorage.getItem("tn_saved_local_bg");
        if (!useAlbumArtAsBg && savedLocal) {
            this.setBackground(savedLocal);
            return;
        }
        this.loadDefaultOrOnline();
    };

    this.loadDefaultOrOnline = function() {
        if (onlineMode) {
            this.fetchRedditBackground().catch(() => {
                let savedLocal = localStorage.getItem("tn_saved_local_bg") || localBackgrounds[0];
                this.setBackground(savedLocal);
            });
        } else {
            let savedLocal = localStorage.getItem("tn_saved_local_bg") || localBackgrounds[0];
            this.setBackground(savedLocal);
        }
    };

    this.isBlur = function() {
        return isBlurEnabled;
    };

    this.setBlur = function(val) {
        isBlurEnabled = !!val;
        localStorage.setItem("tn_bg_blur", isBlurEnabled ? "true" : "false");
        this.updateBlurState();
        return isBlurEnabled;
    };

    this.toggleBlur = function() {
        return this.setBlur(!isBlurEnabled);
    };

    this.updateBlurState = function() {
        let container = document.getElementById("background-container");
        if (container) {
            container.classList.toggle("bg-unblurred", !isBlurEnabled);
        }
        let sw = document.getElementById("switch-bg-blur");
        if (sw) sw.checked = isBlurEnabled;
    };

    // --- Sistema de Fondo de Color Sólido (Negro OLED, Rosado Trap, Presets y Custom) ---
    this.isPureBlack = function() {
        return isSolidColor && (solidColorHex.toLowerCase() === "#000000" || solidColorPreset === 'black');
    };

    this.setPureBlack = function(val) {
        if (val) {
            this.setSolidColor("#000000", "black");
        } else {
            this.setSolidColorEnabled(false);
        }
        return this.isPureBlack();
    };

    this.togglePureBlack = function() {
        return this.toggleSolidColor();
    };

    this.updatePureBlackState = function() {
        this.updateSolidColorUI();
    };

    this.isSolidColor = function() {
        return isSolidColor;
    };

    this.getSolidColor = function() {
        return solidColorHex;
    };

    this.getSolidColorPreset = function() {
        return solidColorPreset;
    };

    this.setSolidColorEnabled = function(val) {
        isSolidColor = !!val;
        localStorage.setItem("tn_solid_bg_enabled", isSolidColor ? "true" : "false");
        localStorage.setItem("tn_pure_black_bg", (isSolidColor && solidColorHex.toLowerCase() === "#000000") ? "true" : "false");
        this.applySolidColor();
        this.updateSolidColorUI();

        if (typeof SoundEffects !== 'undefined' && SoundEffects.playClick) {
            SoundEffects.playClick();
        }
        if (typeof GuiWrapper !== 'undefined' && GuiWrapper.showToast) {
            let label = isSolidColor ? `Fondo Sólido: Activado (${this.getPresetName(solidColorPreset)})` : "Fondo Dinámico: Restaurado 🖼️";
            GuiWrapper.showToast(label, isSolidColor ? "fa-fill-drip" : "fa-image");
        }
        return isSolidColor;
    };

    this.toggleSolidColor = function() {
        return this.setSolidColorEnabled(!isSolidColor);
    };

    this.setSolidColor = function(hex, presetId = 'custom') {
        if (!hex) return;
        solidColorHex = hex;
        solidColorPreset = presetId;
        isSolidColor = true;
        localStorage.setItem("tn_solid_bg_enabled", "true");
        localStorage.setItem("tn_solid_bg_color", solidColorHex);
        localStorage.setItem("tn_solid_bg_preset", solidColorPreset);
        localStorage.setItem("tn_pure_black_bg", (solidColorHex.toLowerCase() === "#000000") ? "true" : "false");

        this.applySolidColor();
        this.updateSolidColorUI();

        if (typeof SoundEffects !== 'undefined' && SoundEffects.playClick) {
            SoundEffects.playClick();
        }
        if (typeof GuiWrapper !== 'undefined' && GuiWrapper.showToast) {
            GuiWrapper.showToast(`Color de Fondo: ${this.getPresetName(solidColorPreset)}`, "fa-palette");
        }
    };

    this.getPresetName = function(presetId) {
        let preset = SOLID_COLOR_PRESETS.find(p => p.id === presetId);
        if (preset) return preset.name;
        if (presetId === 'custom') return `Personalizado (${solidColorHex.toUpperCase()})`;
        return solidColorHex.toUpperCase();
    };

    this.applySolidColor = function() {
        if (!document.body) return;
        document.body.classList.toggle("bg-solid-color", isSolidColor);
        document.body.classList.toggle("bg-pure-black", isSolidColor && solidColorHex.toLowerCase() === "#000000");

        let container = document.getElementById("background-container");
        if (container) {
            if (isSolidColor) {
                container.style.backgroundColor = solidColorHex;
                document.documentElement.style.setProperty("--solid-bg-color", solidColorHex);
            } else {
                container.style.backgroundColor = "";
            }
        }
    };

    this.updateSolidColorUI = function() {
        let swBg = document.getElementById("switch-pure-black-bg");
        if (swBg) swBg.checked = isSolidColor;

        let swAura = document.getElementById("switch-aura-pure-black");
        if (swAura) swAura.checked = isSolidColor;

        let auraPalette = document.getElementById("aura-solid-color-palette");
        if (auraPalette) auraPalette.style.display = isSolidColor ? "flex" : "none";

        let bgPalette = document.getElementById("bg-solid-color-palette");
        if (bgPalette) bgPalette.style.display = isSolidColor ? "flex" : "none";

        let chips = document.querySelectorAll(".solid-color-chip");
        chips.forEach(chip => {
            let preset = chip.getAttribute("data-preset");
            let chipColor = chip.getAttribute("data-color");
            let isActive = (solidColorPreset === preset) || (solidColorPreset === 'custom' && chipColor.toLowerCase() === solidColorHex.toLowerCase());
            chip.classList.toggle("active", isActive);
        });

        let hexLabels = document.querySelectorAll("#aura-solid-color-hex, #bg-solid-color-hex");
        hexLabels.forEach(el => {
            el.textContent = solidColorHex.toUpperCase();
        });

        let customPickers = document.querySelectorAll("#aura-solid-color-picker, #bg-solid-color-picker");
        customPickers.forEach(input => {
            input.value = solidColorHex;
        });

        let customPreviews = document.querySelectorAll("#aura-solid-custom-preview, #bg-solid-custom-preview");
        customPreviews.forEach(el => {
            el.style.backgroundColor = solidColorHex;
        });
    };

    this.isOnlineMode = function() {
        return onlineMode;
    };

    this.setOnlineMode = function(enabled) {
        onlineMode = !!enabled;
        localStorage.setItem("tn_online_bg", onlineMode ? "true" : "false");
        this.updateOnlineUI();

        if (onlineMode) {
            this.fetchRedditBackground().catch(() => {
                this.nextRandomBackground();
            });
        } else {
            this.setBackground(localBackgrounds[currentBgIndex % localBackgrounds.length]);
        }
    };

    this.toggleOnlineMode = function() {
        this.setOnlineMode(!onlineMode);
        return onlineMode;
    };

    this.updateOnlineUI = function() {
        let btn = document.getElementById("btn-online-bg");
        let sw = document.getElementById("switch-online-bg");

        if (btn) {
            btn.classList.toggle("active", onlineMode);
            btn.setAttribute("title", onlineMode ? "Fondos Online (Reddit): ACTIVADO 🌐" : "Fondos Online (Reddit): DESACTIVADO (Modo Local)");
            btn.style.color = onlineMode ? "var(--primary-color)" : "";
            btn.style.borderColor = onlineMode ? "var(--primary-color)" : "";
            btn.style.boxShadow = onlineMode ? "0 0 14px var(--primary-glow)" : "";
        }

        if (sw) {
            sw.checked = onlineMode;
        }
    };

    this.loadBackground = function() {
        if (!Config.drawBackground) return;
        if (customBgUrl) {
            this.setBackground(customBgUrl);
        } else if (onlineMode) {
            this.fetchRedditBackground().catch(() => {
                let savedLocal = localStorage.getItem("tn_saved_local_bg") || localBackgrounds[0];
                this.setBackground(savedLocal);
            });
        } else {
            let savedLocal = localStorage.getItem("tn_saved_local_bg") || localBackgrounds[0];
            this.setBackground(savedLocal);
        }
    };

    let bgCycleIndex = 0;

    this.getAvailableBackgrounds = function() {
        let list = [];
        if (currentSongArtUrl && currentSongArtUrl !== './img/art_ph.png') {
            list.push({
                type: 'cover',
                name: 'Carátula de la Música 🎵',
                icon: 'fa-compact-disc',
                url: currentSongArtUrl
            });
        }
        list.push({
            type: 'local',
            name: 'Cyberpunk Neón 🌆',
            icon: 'fa-city',
            url: './img/bg_cyberpunk.jpg'
        });
        list.push({
            type: 'local',
            name: 'Montañas del Atardecer 🏔️',
            icon: 'fa-mountain',
            url: './img/bg_mountain.jpg'
        });
        return list;
    };

    this.nextRandomBackground = function() {
        if (onlineMode) {
            let hasCover = currentSongArtUrl && currentSongArtUrl !== './img/art_ph.png';
            if (hasCover && bgCycleIndex !== 0) {
                bgCycleIndex = 0;
                this.setUseAlbumArtAsBg(true);
                this.setBackground(currentSongArtUrl);
                return {
                    type: 'cover',
                    name: 'Carátula de la Música 🎵',
                    icon: 'fa-compact-disc',
                    url: currentSongArtUrl
                };
            }

            bgCycleIndex = 1;
            this.setUseAlbumArtAsBg(false);
            this.fetchRedditBackground().catch(() => {
                let list = this.getAvailableBackgrounds();
                let item = list[1] || list[0];
                this.setBackground(item.url);
            });
            return {
                type: 'online',
                name: 'Fondo Reddit Online 🌐',
                icon: 'fa-globe'
            };
        } else {
            let list = this.getAvailableBackgrounds();
            bgCycleIndex = (bgCycleIndex + 1) % list.length;
            let item = list[bgCycleIndex];
            if (item.type === 'cover') {
                this.setUseAlbumArtAsBg(true);
            } else {
                this.setUseAlbumArtAsBg(false);
                try { localStorage.setItem("tn_saved_local_bg", item.url); } catch (e) {}
            }
            this.setBackground(item.url);
            return item;
        }
    };

    // Descarga dinámica desde la API de Reddit con fallback automático
    this.fetchRedditBackground = async function() {
        let sub = onlineSubreddits[Math.floor(Math.random() * onlineSubreddits.length)];
        let url = `https://www.reddit.com/r/${sub}/hot.json?limit=35`;

        try {
            let res = await fetch(url);
            if (!res.ok) throw new Error(`HTTP ${res.status}`);

            let data = await res.json();
            let posts = (data && data.data && data.data.children) ? data.data.children : [];

            // Filtrar posts con imágenes de alta resolución
            let validImages = [];
            posts.forEach(p => {
                let post = p.data;
                if (!post || post.over_18) return;

                let imgUrl = post.url;
                if (imgUrl && (imgUrl.endsWith('.jpg') || imgUrl.endsWith('.png') || imgUrl.includes('i.redd.it') || imgUrl.includes('i.imgur.com'))) {
                    // Evitar imágenes de baja resolución si es posible
                    if (post.preview && post.preview.images && post.preview.images[0]) {
                        let src = post.preview.images[0].source;
                        if (src && src.width >= 1920) {
                            validImages.push(src.url.replace(/&amp;/g, '&'));
                            return;
                        }
                    }
                    validImages.push(imgUrl);
                }
            });

            if (validImages.length === 0) {
                throw new Error("No se encontraron imágenes aptas en Reddit");
            }

            let randomImg = validImages[Math.floor(Math.random() * validImages.length)];
            console.log(`[Reddit Background] Cargada desde r/${sub}:`, randomImg);
            this.setBackground(randomImg);
            return randomImg;
        } catch (err) {
            console.warn("[Reddit Background] Error al obtener de Reddit, usando fondo local de respaldo:", err.message);
            currentBgIndex = (currentBgIndex + 1) % localBackgrounds.length;
            this.setBackground(localBackgrounds[currentBgIndex]);
            throw err;
        }
    };

    this.setBackground = function(url) {
        if (!url) return;

        let bg1 = document.getElementById("bgimg1");
        let bg2 = document.getElementById("bgimg2");
        let vid1 = document.getElementById("bgvideo1");
        let vid2 = document.getElementById("bgvideo2");

        if (vid1) { vid1.pause(); vid1.style.display = "none"; }
        if (vid2) { vid2.pause(); vid2.style.display = "none"; }

        if (!bg1 || !bg2) return;

        bg1.style.display = "block";
        bg2.style.display = "block";

        let img = new Image();
        img.onload = () => {
            bg1.style.opacity = "0";
            bg2.style.opacity = "0";

            setTimeout(() => {
                bg1.src = url;
                bg2.src = url;
                bg1.style.opacity = "0.85";
                bg2.style.opacity = "0.85";
            }, 60);
        };
        img.onerror = () => {
            console.warn("Fallo al cargar imagen de fondo:", url);
            if (url !== localBackgrounds[0]) {
                this.setBackground(localBackgrounds[0]);
            }
        };
        img.src = url;
    };

    this.isUseAlbumArtAsBg = function() {
        return useAlbumArtAsBg;
    };

    this.getCurrentSongArtUrl = function() {
        return currentSongArtUrl;
    };

    this.getSongCover = function() {
        return currentSongArtUrl;
    };

    this.setUseAlbumArtAsBg = function(enabled) {
        useAlbumArtAsBg = !!enabled;
        try { localStorage.setItem("tn_album_art_bg", useAlbumArtAsBg ? "true" : "false"); } catch (e) {}
        let sw = document.getElementById("switch-album-art-bg");
        if (sw) sw.checked = useAlbumArtAsBg;
        if (customMediaType !== 'none') return;
        if (useAlbumArtAsBg && currentSongArtUrl && currentSongArtUrl !== './img/art_ph.png') {
            this.setBackground(currentSongArtUrl);
        } else if (!useAlbumArtAsBg) {
            let savedLocal = localStorage.getItem("tn_saved_local_bg") || localBackgrounds[0];
            this.setBackground(savedLocal);
        }
    };

    this.setSongCover = function(artUrl) {
        currentSongArtUrl = artUrl;
        bgCycleIndex = 0;
        if (artUrl && artUrl !== './img/art_ph.png') {
            try { localStorage.setItem("tn_last_cover", artUrl); } catch (e) {}
        }
        if (customMediaType !== 'none') return;
        if (useAlbumArtAsBg && artUrl && artUrl !== './img/art_ph.png') {
            this.setBackground(artUrl);
        } else if (!useAlbumArtAsBg) {
            let savedLocal = localStorage.getItem("tn_saved_local_bg");
            if (savedLocal) {
                this.setBackground(savedLocal);
            } else {
                this.loadBackground();
            }
        }
    };

    this.resetToSongCover = function() {
        this.setUseAlbumArtAsBg(true);
        if (currentSongArtUrl && currentSongArtUrl !== './img/art_ph.png') {
            this.setBackground(currentSongArtUrl);
            bgCycleIndex = 0;
            if (typeof GuiWrapper !== 'undefined' && GuiWrapper.showToast) {
                GuiWrapper.showToast("Fondo: Carátula de la Música 🎵", "fa-compact-disc");
            }
            return true;
        } else {
            let lastCover = localStorage.getItem("tn_last_cover");
            if (lastCover && lastCover !== './img/art_ph.png') {
                this.setBackground(lastCover);
                bgCycleIndex = 0;
                if (typeof GuiWrapper !== 'undefined' && GuiWrapper.showToast) {
                    GuiWrapper.showToast("Fondo: Carátula de la Música 🎵", "fa-compact-disc");
                }
                return true;
            }
            if (typeof GuiWrapper !== 'undefined' && GuiWrapper.showToast) {
                GuiWrapper.showToast("Fondo fijado a Carátula (se mostrará con cada canción) 🎵", "fa-compact-disc");
            }
            return false;
        }
    };

    this.setAlbumArtAsBackground = function(artUrl) {
        this.setSongCover(artUrl);
    };

    this.hasCustomMedia = function() {
        return customMediaType !== 'none';
    };

    this.getCustomMediaType = function() {
        return customMediaType;
    };

    this.getCustomMediaName = function() {
        return customMediaName;
    };

    this.getCustomMediaUrl = function() {
        return customBgUrl;
    };

    this.setCustomMedia = async function(fileOrUrl, isVideo = false, saveToDb = true, optionalName = null) {
        let isVid = !!isVideo;
        let url = "";
        let name = optionalName || "Fondo Personalizado";

        if (fileOrUrl instanceof File || fileOrUrl instanceof Blob) {
            name = fileOrUrl.name || (fileOrUrl.type && fileOrUrl.type.startsWith("video/") ? "video_custom" : "imagen_custom");
            isVid = isVideo || (fileOrUrl.type && fileOrUrl.type.startsWith("video/")) || /\.(mp4|webm|mov|mkv|avi)$/i.test(name);

            if (saveToDb && typeof CustomMediaStorage !== 'undefined') {
                try {
                    let res = await CustomMediaStorage.saveMedia("custom_background", fileOrUrl, { isVideo: isVid, name: name });
                    url = res.url;
                } catch (e) {
                    console.warn("IndexedDB save failed, using memory object URL:", e);
                    url = URL.createObjectURL(fileOrUrl);
                }
            } else {
                url = URL.createObjectURL(fileOrUrl);
            }
        } else if (typeof fileOrUrl === 'string') {
            url = fileOrUrl;
        }

        if (!url) return;

        customBgUrl = url;
        customMediaName = name;

        // Si el fondo de color sólido está activo, desactivarlo para que el fondo personalizado sea visible
        if (isSolidColor) {
            this.setSolidColorEnabled(false);
        }

        let bg1 = document.getElementById("bgimg1");
        let bg2 = document.getElementById("bgimg2");
        let vid1 = document.getElementById("bgvideo1");
        let vid2 = document.getElementById("bgvideo2");

        if (isVid) {
            customMediaType = 'video';
            if (bg1) bg1.style.display = "none";
            if (bg2) bg2.style.display = "none";

            if (vid1 && vid2) {
                vid1.style.display = "block";
                vid2.style.display = "block";
                vid1.muted = true;
                vid1.loop = true;
                vid1.playsInline = true;
                vid2.muted = true;
                vid2.loop = true;
                vid2.playsInline = true;

                vid1.src = url;
                vid2.src = url;

                let p1 = vid1.play();
                let p2 = vid2.play();
                if (p1) p1.catch(e => console.log("Video 1 play deferred:", e));
                if (p2) p2.catch(e => console.log("Video 2 play deferred:", e));

                vid1.ontimeupdate = () => {
                    if (Math.abs(vid1.currentTime - vid2.currentTime) > 0.1) {
                        vid2.currentTime = vid1.currentTime;
                    }
                };
            }
        } else {
            customMediaType = 'image';
            if (vid1) { vid1.pause(); vid1.style.display = "none"; }
            if (vid2) { vid2.pause(); vid2.style.display = "none"; }
            this.setBackground(url);
        }

        this.updateCustomBackgroundUI();
        if (typeof GuiWrapper !== 'undefined' && GuiWrapper.showToast) {
            GuiWrapper.showToast(isVid ? "Fondo de video activado 🎥" : "Fondo personalizado activado 🎨", "fa-circle-check");
        }
    };

    this.clearCustomBackground = async function() {
        customMediaType = 'none';
        customBgUrl = null;
        customMediaName = null;

        if (typeof CustomMediaStorage !== 'undefined') {
            try {
                await CustomMediaStorage.deleteMedia("custom_background");
            } catch (e) {
                console.warn("IndexedDB delete failed:", e);
            }
        }

        let vid1 = document.getElementById("bgvideo1");
        let vid2 = document.getElementById("bgvideo2");
        if (vid1) { vid1.pause(); vid1.src = ""; vid1.style.display = "none"; }
        if (vid2) { vid2.pause(); vid2.src = ""; vid2.style.display = "none"; }

        if (useAlbumArtAsBg && currentSongArtUrl && currentSongArtUrl !== './img/art_ph.png') {
            this.setBackground(currentSongArtUrl);
        } else {
            this.loadBackground();
        }

        this.updateCustomBackgroundUI();
        if (typeof GuiWrapper !== 'undefined' && GuiWrapper.showToast) {
            GuiWrapper.showToast("Fondo restablecido a predeterminado 🔄", "fa-rotate-left");
        }
    };

    this.updateCustomBackgroundUI = function() {
        let chip = document.getElementById("custom-bg-status-chip");
        let nameEl = document.getElementById("custom-bg-name");
        let resetBtn = document.getElementById("btn-clear-custom-bg");
        let thumbImg = document.getElementById("custom-bg-thumb-img");
        let thumbVid = document.getElementById("custom-bg-thumb-vid");
        let thumbEmpty = document.getElementById("custom-bg-thumb-empty");

        let isActive = customMediaType !== 'none';
        if (chip) chip.style.display = isActive ? "inline-flex" : "none";
        if (resetBtn) resetBtn.style.display = isActive ? "inline-flex" : "none";
        if (nameEl) {
            nameEl.textContent = isActive ? (customMediaName || "Fondo Activo") : "Sin fondo personalizado";
        }

        if (thumbImg && thumbVid && thumbEmpty) {
            if (customMediaType === 'video') {
                thumbImg.style.display = "none";
                thumbVid.style.display = "block";
                thumbEmpty.style.display = "none";
                thumbVid.src = customBgUrl || "";
            } else if (customMediaType === 'image') {
                thumbVid.style.display = "none";
                thumbImg.style.display = "block";
                thumbEmpty.style.display = "none";
                thumbImg.src = customBgUrl || "";
            } else {
                thumbImg.style.display = "none";
                thumbVid.style.display = "none";
                thumbEmpty.style.display = "flex";
            }
        }
    };

    this.setCustomBackground = function(fileOrUrl) {
        this.setCustomMedia(fileOrUrl, false, true);
    };

    this.isMirroredMode = function() {
        return isMirrored;
    };

    this.setMirrored = function(val) {
        isMirrored = !!val;
        let container = document.getElementById("background-container");
        if (container) {
            container.classList.toggle("bg-fullbleed", !isMirrored);
        }
        return isMirrored;
    };

    this.flipImage = function() {
        return this.setMirrored(!isMirrored);
    };

    this.fadeFullRes = function(element) {
        if (element) {
            element.style.opacity = "0.85";
        }
    };

    this.resetBG = function() {
        this.setBackground(localBackgrounds[0]);
    };

    // ========================================================
    // Background Motion & Epic FX Suite (Flow & VFX)
    // ========================================================
    const MOTION_MODES = ['bass', 'wobble', 'parallax', 'kenburns', 'breathe', 'hyper', 'rave', 'vhs', 'none'];
    let currentMotionMode = localStorage.getItem("tn_bg_motion_mode") || "bass";
    let motionIntensity = parseFloat(localStorage.getItem("tn_bg_motion_intensity") || "0.65");
    let vhsModeEnabled = localStorage.getItem("tn_vhs_mode") === "true";
    let vhsOsdEnabled = localStorage.getItem("tn_vhs_osd_enabled") !== "false";
    let savedVhsOsdPos = localStorage.getItem("tn_vhs_osd_position");
    let vhsOsdPosition = (savedVhsOsdPos === 'top-left' || savedVhsOsdPos === 'bottom-right' || savedVhsOsdPos === 'bottom-left' || savedVhsOsdPos === 'top-right') ? savedVhsOsdPos : 'top-right';
    let savedVhsOsdStyle = localStorage.getItem("tn_vhs_osd_style");
    let vhsOsdStyle = (savedVhsOsdStyle === 'rec' || savedVhsOsdStyle === 'play') ? savedVhsOsdStyle : 'play';

    // FX Toggles & Settings
    let beatFlashEnabled = localStorage.getItem("tn_bg_fx_beatflash") !== "false";
    let rgbGlitchEnabled = localStorage.getItem("tn_bg_fx_rgbglitch") !== "false";
    let shockwaveEnabled = localStorage.getItem("tn_bg_fx_shockwave") !== "false";
    let auraEnabled = localStorage.getItem("tn_bg_fx_aura") !== "false";
    let smokeBurstEnabled = localStorage.getItem("tn_bg_fx_smoke") !== "false";
    let shakeGlitchEnabled = localStorage.getItem("tn_bg_fx_shakeglitch") !== "false";
    let savedGlitchTarget = localStorage.getItem("tn_bg_fx_glitch_target");
    let shakeGlitchTarget = (savedGlitchTarget === 'circle' || savedGlitchTarget === 'background' || savedGlitchTarget === 'both') ? savedGlitchTarget : 'both';
    let atmosphereMode = localStorage.getItem("tn_bg_fx_atmosphere") || "none"; // 'none', 'rain', 'dust', 'smoke'
    let atmosphereColorMode = localStorage.getItem("tn_bg_atmo_color_mode") || "default"; // 'default', 'chameleon', 'custom'
    let atmosphereCustomColor = localStorage.getItem("tn_bg_atmo_custom_color") || "#00f2fe";
    let cachedChameleonHex = null;
    let cachedChameleonRGB = { r: 0, g: 242, b: 254, hex: '#00f2fe' };
    let lastChameleonCheck = 0;
    let fxIntensity = parseFloat(localStorage.getItem("tn_bg_fx_intensity") || "0.80");

    let parseHexColor = function(colorStr, fallback = { r: 255, g: 255, b: 255, hex: '#ffffff' }) {
        if (!colorStr || typeof colorStr !== 'string') return fallback;
        let hex = colorStr.trim();
        if (hex.startsWith('#')) hex = hex.slice(1);
        if (hex.length === 3) hex = hex.split('').map(c => c + c).join('');
        if (hex.length !== 6) return fallback;
        let num = parseInt(hex, 16);
        if (isNaN(num)) return fallback;
        return {
            r: (num >> 16) & 255,
            g: (num >> 8) & 255,
            b: num & 255,
            hex: '#' + hex
        };
    };

    let getChameleonColor = function() {
        let now = performance.now();
        if (now - lastChameleonCheck > 200) {
            lastChameleonCheck = now;
            let hex = null;
            if (typeof ThemePresets !== 'undefined') {
                let curr = ThemePresets.getCurrentTheme();
                if (curr && curr.primary) {
                    hex = curr.primary;
                } else if (ThemePresets.themes && ThemePresets.themes.chameleon && ThemePresets.themes.chameleon.primary) {
                    hex = ThemePresets.themes.chameleon.primary;
                }
            }
            if (!hex) {
                hex = getComputedStyle(document.documentElement).getPropertyValue('--primary-color').trim() || '#00f2fe';
            }
            if (hex !== cachedChameleonHex) {
                cachedChameleonHex = hex;
                cachedChameleonRGB = parseHexColor(hex, { r: 0, g: 242, b: 254, hex: '#00f2fe' });
            }
        }
        return cachedChameleonRGB;
    };

    let mouseNormX = 0;
    let mouseNormY = 0;
    let smoothMouseX = 0;
    let smoothMouseY = 0;

    let curScale = 1.0;
    let curPosX = 0;
    let curPosY = 0;
    let curRot = 0;
    let curPitch = 0;
    let curYaw = 0;

    let bgLayerEl = null;
    let bgVignetteAuraEl = null;
    let bgGlitchOverlayEl = null;
    let bgShockwaveEl = null;
    let bgImg1El = null;
    let bgImg2El = null;
    let bgVid1El = null;
    let bgVid2El = null;

    let lastDropTime = 0;
    let prevMultiplier = 0;

    // Atmospheric Canvas State & Volumetric Smoke
    let atmoCanvas = null;
    let atmoCtx = null;
    let atmoParticles = [];
    let activeSmokeBursts = [];
    let currentSmokeColor = null;
    let smokeSpriteCanvas = null;
    let atmoAnimId = null;

    this.getMotionMode = function() {
        return currentMotionMode;
    };

    this.getMotionIntensity = function() {
        return motionIntensity;
    };

    this.setMotionMode = function(mode) {
        if (!MOTION_MODES.includes(mode)) mode = 'bass';
        currentMotionMode = mode;
        try { localStorage.setItem("tn_bg_motion_mode", currentMotionMode); } catch (e) {}
        if (currentMotionMode === 'vhs') {
            vhsModeEnabled = true;
            try {
                localStorage.setItem("tn_vhs_mode", "true");
                localStorage.setItem("tn_vhs_mode_enabled", "true");
            } catch (e) {}
        }
        this.applyVhsState();
        this.updateMotionUI();
        this.updateVhsUI();
        return currentMotionMode;
    };

    this.cycleMotionMode = function() {
        let idx = MOTION_MODES.indexOf(currentMotionMode);
        let next = MOTION_MODES[(idx + 1) % MOTION_MODES.length];
        return this.setMotionMode(next);
    };

    this.isVhsMode = function() {
        return !!vhsModeEnabled;
    };

    this.isVhsModeEnabled = function() {
        return !!vhsModeEnabled;
    };

    this.setVhsMode = function(enabled) {
        vhsModeEnabled = !!enabled;
        try {
            localStorage.setItem("tn_vhs_mode", vhsModeEnabled ? "true" : "false");
            localStorage.setItem("tn_vhs_mode_enabled", vhsModeEnabled ? "true" : "false");
        } catch (e) {}
        if (!vhsModeEnabled && currentMotionMode === 'vhs') {
            currentMotionMode = 'bass';
            try { localStorage.setItem("tn_bg_motion_mode", "bass"); } catch (e) {}
            if (this.updateMotionUI) this.updateMotionUI();
        }
        this.applyVhsState();
        this.updateVhsUI();
        if (typeof SoundEffects !== 'undefined' && SoundEffects.playClick) {
            SoundEffects.playClick();
        }
        if (typeof GuiWrapper !== 'undefined' && GuiWrapper.showToast) {
            GuiWrapper.showToast(vhsModeEnabled ? "Modo Cámara VHS: Activado 📼" : "Modo Cámara VHS: Desactivado 🎥", "fa-tape");
        }
        return vhsModeEnabled;
    };

    this.toggleVhsMode = function() {
        return this.setVhsMode(!vhsModeEnabled);
    };

    this.applyVhsState = function() {
        let active = !!vhsModeEnabled;
        if (document.body) {
            document.body.classList.toggle("vhs-mode-active", active);
            if (!active) {
                document.body.classList.remove("vhs-kick-glitch");
            }
        }
        let overlay = document.getElementById("vhs-overlay-container");
        if (overlay) {
            overlay.style.display = active ? "block" : "none";
        }
        let osdEl = document.getElementById("vhs-osd");
        if (osdEl) {
            osdEl.style.display = (active && vhsOsdEnabled) ? "block" : "none";
            if (active) {
                osdEl.className = `vhs-osd pos-${vhsOsdPosition} ${vhsOsdStyle === 'rec' ? 'style-rec' : ''}`;

                let iconEl = document.getElementById("vhs-osd-icon");
                let labelEl = document.getElementById("vhs-osd-label");
                if (iconEl && labelEl) {
                    if (vhsOsdStyle === 'rec') {
                        iconEl.className = "vhs-rec-dot";
                        iconEl.textContent = "";
                        labelEl.textContent = "REC";
                    } else {
                        iconEl.className = "vhs-play-icon";
                        iconEl.textContent = "▶";
                        labelEl.textContent = "PLAY";
                    }
                }
            }
        }
    };

    this.isVhsOsdEnabled = function() { return vhsOsdEnabled; };
    this.setVhsOsdEnabled = function(enabled) {
        vhsOsdEnabled = !!enabled;
        try { localStorage.setItem("tn_vhs_osd_enabled", vhsOsdEnabled ? "true" : "false"); } catch (e) {}
        this.updateVhsUI();
        if (typeof SoundEffects !== 'undefined' && SoundEffects.playClick) SoundEffects.playClick();
        if (typeof GuiWrapper !== 'undefined' && GuiWrapper.showToast) {
            GuiWrapper.showToast(vhsOsdEnabled ? "Indicador VHS OSD: Activado 📼" : "Indicador VHS OSD: Oculto 🚫", "fa-tv");
        }
        return vhsOsdEnabled;
    };
    this.setVhsRecEnabled = function(enabled) {
        return this.setVhsOsdEnabled(enabled);
    };
    this.isVhsRecEnabled = function() {
        return this.isVhsOsdEnabled();
    };

    this.getVhsOsdPosition = function() { return vhsOsdPosition; };
    this.setVhsOsdPosition = function(pos) {
        const validPositions = ['top-right', 'top-left', 'bottom-right', 'bottom-left'];
        if (!validPositions.includes(pos)) pos = 'top-right';
        vhsOsdPosition = pos;
        try { localStorage.setItem("tn_vhs_osd_position", vhsOsdPosition); } catch (e) {}
        this.updateVhsUI();
        if (typeof SoundEffects !== 'undefined' && SoundEffects.playClick) SoundEffects.playClick();
        let posNames = {
            'top-right': 'Arriba Derecha ↗',
            'top-left': 'Arriba Izquierda ↖',
            'bottom-right': 'Abajo Derecha ↘',
            'bottom-left': 'Abajo Izquierda ↙'
        };
        if (typeof GuiWrapper !== 'undefined' && GuiWrapper.showToast) {
            GuiWrapper.showToast(`Posición VHS: ${posNames[pos] || pos}`, "fa-arrows-to-dot");
        }
        return vhsOsdPosition;
    };

    this.getVhsOsdStyle = function() { return vhsOsdStyle; };
    this.setVhsOsdStyle = function(style) {
        if (style !== 'rec' && style !== 'play') style = 'play';
        vhsOsdStyle = style;
        try { localStorage.setItem("tn_vhs_osd_style", vhsOsdStyle); } catch (e) {}
        this.updateVhsUI();
        if (typeof SoundEffects !== 'undefined' && SoundEffects.playClick) SoundEffects.playClick();
        if (typeof GuiWrapper !== 'undefined' && GuiWrapper.showToast) {
            GuiWrapper.showToast(vhsOsdStyle === 'rec' ? "Estilo VHS: ● RECORD (Cámara)" : "Estilo VHS: ▶ PLAY (VCR)", "fa-circle-dot");
        }
        return vhsOsdStyle;
    };

    this.updateVhsUI = function() {
        let swBg = document.getElementById("switch-bg-vhs");
        if (swBg) swBg.checked = !!vhsModeEnabled;

        let swGeneral = document.getElementById("switch-general-vhs");
        if (swGeneral) swGeneral.checked = !!vhsModeEnabled;

        let swAura = document.getElementById("switch-aura-vhs");
        if (swAura) swAura.checked = !!vhsModeEnabled;

        let swOsd = document.getElementById("switch-vhs-osd") || document.getElementById("switch-vhs-rec");
        if (swOsd) swOsd.checked = !!vhsOsdEnabled;

        let osdContainer = document.getElementById("vhs-options-container");
        if (osdContainer) {
            osdContainer.style.display = vhsModeEnabled ? "flex" : "none";
        }

        let osdControls = document.getElementById("vhs-osd-controls");
        if (osdControls) {
            osdControls.style.opacity = vhsOsdEnabled ? "1" : "0.45";
            osdControls.style.pointerEvents = vhsOsdEnabled ? "auto" : "none";
        }

        let posChips = document.querySelectorAll("#vhs-pos-chips .atmosphere-chip");
        posChips.forEach(chip => {
            chip.classList.toggle("active", chip.id === `chip-vhs-pos-${vhsOsdPosition}`);
        });

        let styleChips = document.querySelectorAll("#vhs-style-chips .atmosphere-chip");
        styleChips.forEach(chip => {
            chip.classList.toggle("active", chip.id === `chip-vhs-style-${vhsOsdStyle}`);
        });

        this.applyVhsState();
    };

    this.setMotionIntensity = function(val) {
        let parsed = parseFloat(val);
        if (isNaN(parsed)) parsed = 0.65;
        motionIntensity = Math.max(0.1, Math.min(1.0, parsed));
        localStorage.setItem("tn_bg_motion_intensity", motionIntensity.toString());
        this.updateMotionUI();
        return motionIntensity;
    };

    // --- Epic FX Getters & Setters ---
    this.isBeatFlashEnabled = function() { return beatFlashEnabled; };
    this.setBeatFlashEnabled = function(enabled) {
        beatFlashEnabled = !!enabled;
        localStorage.setItem("tn_bg_fx_beatflash", beatFlashEnabled ? "true" : "false");
        this.updateFxUI();
        if (!beatFlashEnabled) this.resetFilterStyles();
        return beatFlashEnabled;
    };

    this.isRgbGlitchEnabled = function() { return rgbGlitchEnabled; };
    this.setRgbGlitchEnabled = function(enabled) {
        rgbGlitchEnabled = !!enabled;
        localStorage.setItem("tn_bg_fx_rgbglitch", rgbGlitchEnabled ? "true" : "false");
        this.updateFxUI();
        return rgbGlitchEnabled;
    };

    this.isShockwaveEnabled = function() { return shockwaveEnabled; };
    this.setShockwaveEnabled = function(enabled) {
        shockwaveEnabled = !!enabled;
        localStorage.setItem("tn_bg_fx_shockwave", shockwaveEnabled ? "true" : "false");
        this.updateFxUI();
        return shockwaveEnabled;
    };

    this.isAuraEnabled = function() { return auraEnabled; };
    this.setAuraEnabled = function(enabled) {
        auraEnabled = !!enabled;
        localStorage.setItem("tn_bg_fx_aura", auraEnabled ? "true" : "false");
        this.updateFxUI();
        if (!auraEnabled && bgVignetteAuraEl) bgVignetteAuraEl.style.opacity = "0";
        return auraEnabled;
    };

    this.isSmokeBurstEnabled = function() { return smokeBurstEnabled; };
    this.setSmokeBurstEnabled = function(enabled) {
        smokeBurstEnabled = !!enabled;
        localStorage.setItem("tn_bg_fx_smoke", smokeBurstEnabled ? "true" : "false");
        this.updateFxUI();
        return smokeBurstEnabled;
    };
    this.toggleSmokeBurst = function() {
        return this.setSmokeBurstEnabled(!smokeBurstEnabled);
    };

    this.isShakeGlitchEnabled = function() { return shakeGlitchEnabled; };
    this.setShakeGlitchEnabled = function(enabled) {
        shakeGlitchEnabled = !!enabled;
        localStorage.setItem("tn_bg_fx_shakeglitch", shakeGlitchEnabled ? "true" : "false");
        this.updateFxUI();
        if (!shakeGlitchEnabled && typeof Canvas !== 'undefined' && Canvas.clearShakeGlitch) {
            Canvas.clearShakeGlitch();
        }
        return shakeGlitchEnabled;
    };
    this.toggleShakeGlitch = function() {
        return this.setShakeGlitchEnabled(!shakeGlitchEnabled);
    };

    this.getShakeGlitchTarget = function() { return shakeGlitchTarget; };
    this.setShakeGlitchTarget = function(target) {
        if (target === 'circle' || target === 'background' || target === 'both') {
            shakeGlitchTarget = target;
            localStorage.setItem("tn_bg_fx_glitch_target", shakeGlitchTarget);
            if (typeof Canvas !== 'undefined' && Canvas.clearShakeGlitch) {
                Canvas.clearShakeGlitch();
            }
            this.updateFxUI();
        }
        return shakeGlitchTarget;
    };

    this.getAtmosphere = function() { return atmosphereMode; };
    this.setAtmosphere = function(mode) {
        const VALID_ATMO = ['none', 'rain', 'dust', 'smoke'];
        if (!VALID_ATMO.includes(mode)) mode = 'none';
        atmosphereMode = mode;
        localStorage.setItem("tn_bg_fx_atmosphere", atmosphereMode);
        this.initAtmosphereParticles();
        this.updateFxUI();
        return atmosphereMode;
    };

    this.cycleAtmosphere = function() {
        const VALID_ATMO = ['none', 'rain', 'dust', 'smoke'];
        let idx = VALID_ATMO.indexOf(atmosphereMode);
        let next = VALID_ATMO[(idx + 1) % VALID_ATMO.length];
        return this.setAtmosphere(next);
    };

    // --- Control de Color de la Atmósfera (Por Defecto, Modo Camaleón o Personalizado) ---
    this.getAtmosphereColorMode = function() {
        return atmosphereColorMode;
    };

    this.setAtmosphereColorMode = function(mode) {
        const VALID_MODES = ['default', 'chameleon', 'custom'];
        if (!VALID_MODES.includes(mode)) mode = 'default';
        atmosphereColorMode = mode;
        localStorage.setItem("tn_bg_atmo_color_mode", atmosphereColorMode);
        smokeSpriteCanvas = null;
        this.updateFxUI();
        return atmosphereColorMode;
    };

    this.getAtmosphereCustomColor = function() {
        return atmosphereCustomColor;
    };

    this.setAtmosphereCustomColor = function(hex) {
        if (hex && typeof hex === 'string') {
            atmosphereCustomColor = hex;
            localStorage.setItem("tn_bg_atmo_custom_color", atmosphereCustomColor);
            atmosphereColorMode = 'custom';
            localStorage.setItem("tn_bg_atmo_color_mode", 'custom');
            smokeSpriteCanvas = null;
            this.updateFxUI();
        }
        return atmosphereCustomColor;
    };

    this.getEffectiveAtmosphereColor = function(forType) {
        if (atmosphereColorMode === 'chameleon') {
            return getChameleonColor();
        }
        if (atmosphereColorMode === 'custom') {
            return parseHexColor(atmosphereCustomColor, { r: 0, g: 242, b: 254, hex: '#00f2fe' });
        }
        // 'default' mode: tonos naturales nativos de alta fidelidad
        if (forType === 'rain') return { r: 255, g: 255, b: 255, hex: '#ffffff' };
        if (forType === 'dust') return { r: 255, g: 255, b: 255, hex: '#ffffff' };
        if (forType === 'smoke') return { r: 226, g: 232, b: 240, hex: '#e2e8f0' };
        return { r: 255, g: 255, b: 255, hex: '#ffffff' };
    };

    this.getFxIntensity = function() { return fxIntensity; };
    this.setFxIntensity = function(val) {
        let parsed = parseFloat(val);
        if (isNaN(parsed)) parsed = 0.80;
        fxIntensity = Math.max(0.2, Math.min(1.0, parsed));
        localStorage.setItem("tn_bg_fx_intensity", fxIntensity.toString());
        this.updateFxUI();
        return fxIntensity;
    };

    this.updateMotionUI = function() {
        let cards = document.querySelectorAll(".motion-mode-card");
        cards.forEach(card => {
            let mode = card.getAttribute("data-mode");
            card.classList.toggle("active", mode === currentMotionMode);
        });

        let slider = document.getElementById("bg-motion-intensity");
        let label = document.getElementById("bg-motion-intensity-val");
        if (slider) slider.value = Math.round(motionIntensity * 100);
        if (label) label.textContent = `${Math.round(motionIntensity * 100)}%`;
    };

    this.updateFxUI = function() {
        let swFlash = document.getElementById("switch-bg-beatflash");
        let swGlitch = document.getElementById("switch-bg-rgbglitch");
        let swShock = document.getElementById("switch-bg-shockwave");
        let swAura = document.getElementById("switch-bg-aura");
        let swSmoke = document.getElementById("switch-bg-smoke");
        let swShakeGlitch = document.getElementById("switch-bg-shakeglitch");

        if (swFlash) swFlash.checked = beatFlashEnabled;
        if (swGlitch) swGlitch.checked = rgbGlitchEnabled;
        if (swShock) swShock.checked = shockwaveEnabled;
        if (swAura) swAura.checked = auraEnabled;
        if (swSmoke) swSmoke.checked = smokeBurstEnabled;
        if (swShakeGlitch) swShakeGlitch.checked = shakeGlitchEnabled;

        // Selector de objetivo del Glitch (Ambos, Solo Círculo, Solo Fondo)
        let glitchTargetContainer = document.getElementById("shake-glitch-target-container");
        if (glitchTargetContainer) {
            glitchTargetContainer.style.display = shakeGlitchEnabled ? "flex" : "none";
        }
        let chipGBoth = document.getElementById("chip-glitch-target-both");
        let chipGCircle = document.getElementById("chip-glitch-target-circle");
        let chipGBg = document.getElementById("chip-glitch-target-bg");
        if (chipGBoth) chipGBoth.classList.toggle("active", shakeGlitchTarget === 'both');
        if (chipGCircle) chipGCircle.classList.toggle("active", shakeGlitchTarget === 'circle');
        if (chipGBg) chipGBg.classList.toggle("active", shakeGlitchTarget === 'background');

        let chips = document.querySelectorAll("#atmosphere-chips .atmosphere-chip, .atmosphere-chip[data-atm]");
        chips.forEach(chip => {
            let mode = chip.getAttribute("data-atm");
            if (mode) {
                chip.classList.toggle("active", mode === atmosphereMode);
            }
        });

        // Contenedor del selector de color de atmósfera
        let atmoColorContainer = document.getElementById("atmosphere-color-container");
        if (atmoColorContainer) {
            atmoColorContainer.style.display = (atmosphereMode !== 'none') ? "flex" : "none";
        }

        // Chips de modo de color de atmósfera
        let chipDef = document.getElementById("chip-atmo-color-default");
        let chipCham = document.getElementById("chip-atmo-color-chameleon");
        let chipCust = document.getElementById("chip-atmo-color-custom");
        if (chipDef) chipDef.classList.toggle("active", atmosphereColorMode === 'default');
        if (chipCham) chipCham.classList.toggle("active", atmosphereColorMode === 'chameleon');
        if (chipCust) chipCust.classList.toggle("active", atmosphereColorMode === 'custom');

        // Color picker personalizado y etiqueta
        let customPicker = document.getElementById("atmosphere-custom-color-picker");
        if (customPicker) {
            customPicker.style.display = (atmosphereMode !== 'none' && atmosphereColorMode === 'custom') ? "flex" : "none";
        }
        let colorInput = document.getElementById("atmo-custom-color-input");
        let colorLabel = document.getElementById("atmo-custom-color-label");
        if (colorInput) colorInput.value = atmosphereCustomColor;
        if (colorLabel) colorLabel.textContent = atmosphereCustomColor.toUpperCase();

        let slider = document.getElementById("bg-fx-intensity");
        let label = document.getElementById("bg-fx-intensity-val");
        if (slider) slider.value = Math.round(fxIntensity * 100);
        if (label) label.textContent = `${Math.round(fxIntensity * 100)}%`;
    };

    this.resetFilterStyles = function() {
        if (bgImg1El) bgImg1El.style.filter = "";
        if (bgImg2El) bgImg2El.style.filter = "";
        if (bgVid1El) bgVid1El.style.filter = "";
        if (bgVid2El) bgVid2El.style.filter = "";
    };

    // ========================================================
    // Setup & Callback Loops
    // ========================================================
    this.setUpMotion = function() {
        bgLayerEl = document.querySelector(".bg-layer.realbg");
        bgVignetteAuraEl = document.getElementById("bg-vignette-aura");
        bgGlitchOverlayEl = document.getElementById("bg-glitch-overlay");
        bgShockwaveEl = document.getElementById("bg-shockwave-ring");
        bgImg1El = document.getElementById("bgimg1");
        bgImg2El = document.getElementById("bgimg2");
        bgVid1El = document.getElementById("bgvideo1");
        bgVid2El = document.getElementById("bgvideo2");

        window.addEventListener("mousemove", (e) => {
            if (currentMotionMode !== 'parallax' && currentMotionMode !== 'hyper') return;
            let halfW = window.innerWidth / 2;
            let halfH = window.innerHeight / 2;
            mouseNormX = (e.clientX - halfW) / halfW;
            mouseNormY = (e.clientY - halfH) / halfH;
        }, { passive: true });

        window.addEventListener("deviceorientation", (e) => {
            if ((currentMotionMode !== 'parallax' && currentMotionMode !== 'hyper') || e.gamma == null) return;
            mouseNormX = Math.max(-1, Math.min(1, e.gamma / 30));
            mouseNormY = Math.max(-1, Math.min(1, (e.beta - 45) / 30));
        }, { passive: true });

        if (typeof Callbacks !== 'undefined' && Callbacks.addCallback) {
            Callbacks.addCallback(motionCallback, Priority.LAST);
        }

        this.setUpAtmosphere();
        this.updateMotionUI();
        this.updateFxUI();
    };

    // ========================================================
    // Main Reactive Motion & Audio FX Callback
    // ========================================================
    let updateVhsOsd = function(multiplier) {
        if (!Background.isVhsMode()) return;
        if (vhsOsdEnabled) {
            let timeEl = document.getElementById("vhs-osd-time");
            if (timeEl) {
                let sec = (typeof AudioWrap !== 'undefined' && AudioWrap.getProgressSeconds) ? AudioWrap.getProgressSeconds() : 0;
                let m = Math.floor(sec / 60);
                let s = Math.floor(sec % 60);
                let f = Math.floor((sec % 1) * 30);
                let mm = m < 10 ? '0' + m : m;
                let ss = s < 10 ? '0' + s : s;
                let ff = f < 10 ? '0' + f : f;
                timeEl.textContent = `00:${mm}:${ss}:${ff}`;
            }
        }
        let trackBar = document.getElementById("vhs-tracking-bar");
        if (trackBar) {
            let t = performance.now() * 0.001;
            let isKick = multiplier > 0.42;
            let y = (t * 85) % window.innerHeight;
            if (isKick) y += (Math.random() - 0.5) * 70;
            trackBar.style.transform = `translate3d(0, ${y.toFixed(1)}px, 0)`;
            trackBar.style.opacity = isKick ? "0.6" : "0.22";
        }
        if (document.body) {
            let isKick = multiplier > 0.44;
            document.body.classList.toggle("vhs-kick-glitch", isKick);
        }
    };

    let motionCallback = function(spectrum, multiplier) {
        if (!bgLayerEl) {
            bgLayerEl = document.querySelector(".bg-layer.realbg");
            bgVignetteAuraEl = document.getElementById("bg-vignette-aura");
            bgGlitchOverlayEl = document.getElementById("bg-glitch-overlay");
            bgShockwaveEl = document.getElementById("bg-shockwave-ring");
            bgImg1El = document.getElementById("bgimg1");
            bgImg2El = document.getElementById("bgimg2");
            bgVid1El = document.getElementById("bgvideo1");
            bgVid2El = document.getElementById("bgvideo2");
            if (!bgLayerEl) return;
        }

        let now = performance.now();
        let time = now * 0.001;

        // 1. Detección de Drops y Transitorios Fuertes
        let delta = multiplier - prevMultiplier;
        if (multiplier > 0.58 && delta > 0.15 && (now - lastDropTime > 450)) {
            lastDropTime = now;

            // Trigger Shockwave Ripple
            if (shockwaveEnabled && bgShockwaveEl) {
                bgShockwaveEl.classList.remove("trigger");
                void bgShockwaveEl.offsetWidth; // Forzar reflujo
                bgShockwaveEl.classList.add("trigger");
            }

            // Trigger RGB Glitch Flicker
            if (rgbGlitchEnabled && bgGlitchOverlayEl) {
                bgGlitchOverlayEl.classList.remove("active");
                void bgGlitchOverlayEl.offsetWidth;
                bgGlitchOverlayEl.classList.add("active");
            }

            // Trigger Reactive Smoke Burst on Drop
            if (smokeBurstEnabled) {
                triggerSmokeBurst(multiplier);
            }
        }
        prevMultiplier = multiplier;

        // 2. Modos de Movimiento de Cámara
        let targetScale = 1.0;
        let targetX = 0;
        let targetY = 0;
        let targetRot = 0;
        let targetPitch = 0;
        let targetYaw = 0;

        if (currentMotionMode === 'bass') {
            targetScale = 1.0 + (multiplier * 0.16 * motionIntensity);
        } else if (currentMotionMode === 'wobble') {
            // Tambaleo 3D / Balanceo Orgánico:
            // Las esquinas izquierda y derecha oscilan aleatoriamente arriba y abajo en ritmo asíncrono
            let leftWave = Math.sin(time * 0.95) * 1.0 + Math.sin(time * 1.63 + 1.2) * 0.65 + Math.cos(time * 0.47 + 2.4) * 0.45;
            let rightWave = Math.cos(time * 0.82 + 0.9) * 1.0 + Math.sin(time * 1.77 + 2.8) * 0.65 + Math.cos(time * 0.39 + 4.1) * 0.45;

            // Balanceo vertical promedio (traslación Y)
            targetY = ((leftWave + rightWave) * 0.5) * 18 * motionIntensity;
            // Deriva lateral sutil (traslación X)
            targetX = Math.sin(time * 0.51 + 0.3) * 12 * motionIntensity;

            // Inclinación / Roll Z (balanceo por diferencia de altura de las esquinas)
            targetRot = (rightWave - leftWave) * 2.4 * motionIntensity;

            // Inclinación 3D Pitch (rotateX: arriba/abajo)
            targetPitch = ((leftWave + rightWave) * 0.5) * 3.2 * motionIntensity;
            // Inclinación 3D Yaw (rotateY: profundidad de esquina izquierda vs derecha)
            targetYaw = (leftWave - rightWave) * 3.8 * motionIntensity;

            // Escala de seguridad para evitar bordes al tambalearse + reacción suave a los bajos
            targetScale = 1.08 + Math.abs(leftWave - rightWave) * 0.015 + (multiplier * 0.08 * motionIntensity);
        } else if (currentMotionMode === 'parallax') {
            smoothMouseX += (mouseNormX - smoothMouseX) * 0.06;
            smoothMouseY += (mouseNormY - smoothMouseY) * 0.06;
            targetX = -smoothMouseX * 32 * motionIntensity;
            targetY = -smoothMouseY * 24 * motionIntensity;
            targetScale = 1.04 + (multiplier * 0.06 * motionIntensity);
        } else if (currentMotionMode === 'kenburns') {
            targetX = Math.sin(time * 0.25) * 26 * motionIntensity;
            targetY = Math.cos(time * 0.18) * 16 * motionIntensity;
            targetScale = 1.05 + Math.sin(time * 0.12) * 0.04 * motionIntensity + (multiplier * 0.04 * motionIntensity);
        } else if (currentMotionMode === 'breathe') {
            targetScale = 1.035 + Math.sin(time * 0.9) * 0.035 * motionIntensity;
        } else if (currentMotionMode === 'hyper') {
            // Warp Speed: Zoom constante hacia el centro con aceleración reactiva
            let warp = Math.sin(time * 0.8) * 0.03 + (multiplier * 0.22 * motionIntensity);
            targetScale = 1.06 + warp;
            targetX = Math.sin(time * 0.35) * 8 * motionIntensity;
            targetY = Math.cos(time * 0.28) * 6 * motionIntensity;
        } else if (currentMotionMode === 'rave') {
            // Cyber Rave: Bass zoom agresivo con micro-vibración y flow
            let isKick = multiplier > 0.42;
            let jitterX = isKick ? (Math.sin(time * 50) * 5 * motionIntensity) : 0;
            let jitterY = isKick ? (Math.cos(time * 50) * 5 * motionIntensity) : 0;
            targetScale = 1.0 + (multiplier * 0.22 * motionIntensity);
            targetX = jitterX;
            targetY = jitterY;
            targetRot = isKick ? (Math.sin(time * 30) * 1.2 * motionIntensity) : 0;
        } else if (currentMotionMode === 'vhs') {
            // Modo VHS Tape: Cámara analógica retro con vaivén vintage, tracking jitter y rebote VCR
            let vhsDriftX = Math.sin(time * 0.45) * 10 + Math.sin(time * 1.1) * 5;
            let vhsDriftY = Math.cos(time * 0.38) * 8 + Math.cos(time * 0.85) * 4;
            let isKick = multiplier > 0.40;
            let vhsFlutter = isKick ? ((Math.random() - 0.5) * 16 * motionIntensity) : (Math.sin(time * 45) * 1.5);
            let vhsRollY = (Math.random() < 0.08) ? ((Math.random() - 0.5) * 14 * motionIntensity) : 0;
            targetScale = 1.05 + (multiplier * 0.15 * motionIntensity);
            targetX = (vhsDriftX + (isKick ? (Math.random() - 0.5) * 16 : 0)) * motionIntensity;
            targetY = (vhsDriftY + vhsFlutter + vhsRollY) * motionIntensity;
            targetRot = (Math.sin(time * 0.5) * 1.0 + (isKick ? (Math.random() - 0.5) * 2.5 : 0)) * motionIntensity;
        } else {
            targetScale = 1.0;
        }

        curScale += (targetScale - curScale) * 0.22;
        curPosX += (targetX - curPosX) * 0.15;
        curPosY += (targetY - curPosY) * 0.15;
        curRot += (targetRot - curRot) * 0.25;
        curPitch += (targetPitch - curPitch) * 0.18;
        curYaw += (targetYaw - curYaw) * 0.18;

        let pitchStr = Math.abs(curPitch) > 0.01 ? ` rotateX(${curPitch.toFixed(2)}deg)` : '';
        let yawStr = Math.abs(curYaw) > 0.01 ? ` rotateY(${curYaw.toFixed(2)}deg)` : '';
        let rotStr = Math.abs(curRot) > 0.01 ? ` rotateZ(${curRot.toFixed(2)}deg)` : '';
        bgLayerEl.style.transform = `translate3d(${curPosX.toFixed(2)}px, ${curPosY.toFixed(2)}px, 0) scale3d(${curScale.toFixed(3)}, ${curScale.toFixed(3)}, 1)${pitchStr}${yawStr}${rotStr}`;

        // 2.1 Actualización Dinámica del OSD y Tracking Bar de VHS
        updateVhsOsd(multiplier);

        // 3. Beat Flash (Brillo y Contraste Dinámicos)
        if (beatFlashEnabled && (bgImg1El || bgImg2El || bgVid1El || bgVid2El)) {
            let activeTargets = customMediaType === 'video' ? [bgVid1El, bgVid2El] : [bgImg1El, bgImg2El];
            if (multiplier > 0.06) {
                let flash = Math.max(0, multiplier - 0.12) * 0.55 * fxIntensity;
                let b = (isBlurEnabled ? 0.72 : 0.85) + (flash * 0.6);
                let c = 1.0 + (flash * 0.4);
                let s = (isBlurEnabled ? 1.35 : 1.15) + (flash * 0.65);
                let blurStr = isBlurEnabled ? 'blur(22px) ' : 'blur(0px) ';
                let filterVal = `${blurStr}brightness(${b.toFixed(2)}) contrast(${c.toFixed(2)}) saturate(${s.toFixed(2)})`;
                activeTargets.forEach(el => { if (el) el.style.filter = filterVal; });
            } else {
                activeTargets.forEach(el => { if (el && el.style.filter !== "") el.style.filter = ""; });
            }
        }

        // 4. Aura Neón Reactiva en la Viñeta
        if (auraEnabled && bgVignetteAuraEl) {
            let auraOp = Math.max(0, multiplier - 0.08) * 0.75 * fxIntensity;
            bgVignetteAuraEl.style.opacity = auraOp.toFixed(3);
        }

        // 5. Conexión de Audio al Motor de Atmósfera
        if (atmosphereMode !== 'none') {
            lastAtmoMultiplier = multiplier;
        }
    };

    // ========================================================
    // Atmospheric Particle Engine (Lluvia Neón & Polvo Cósmico)
    // ========================================================
    let lastAtmoMultiplier = 0;

    this.setUpAtmosphere = function() {
        atmoCanvas = document.getElementById("bg-atmosphere-canvas");
        if (!atmoCanvas) return;
        atmoCtx = atmoCanvas.getContext("2d");

        let resizeAtmo = () => {
            if (!atmoCanvas) return;
            atmoCanvas.width = window.innerWidth;
            atmoCanvas.height = window.innerHeight;
            this.initAtmosphereParticles();
        };

        window.addEventListener("resize", resizeAtmo, { passive: true });
        resizeAtmo();

        this.startAtmosphereLoop();
    };

    this.initAtmosphereParticles = function() {
        if (!atmoCanvas) return;
        atmoParticles = [];
        let w = atmoCanvas.width || window.innerWidth;
        let h = atmoCanvas.height || window.innerHeight;

        if (atmosphereMode === 'rain') {
            let count = Math.min(100, Math.floor(w * 0.08));
            for (let i = 0; i < count; i++) {
                atmoParticles.push({
                    x: Math.random() * w,
                    y: Math.random() * h,
                    len: 15 + Math.random() * 25,
                    speed: 12 + Math.random() * 16,
                    opacity: 0.25 + Math.random() * 0.5,
                    width: 1 + Math.random() * 1.5
                });
            }
        } else if (atmosphereMode === 'dust') {
            let count = Math.min(65, Math.floor(w * 0.05));
            for (let i = 0; i < count; i++) {
                atmoParticles.push({
                    x: Math.random() * w,
                    y: Math.random() * h,
                    r: 1.5 + Math.random() * 3.5,
                    vx: (Math.random() - 0.5) * 0.6,
                    vy: -0.3 - Math.random() * 0.7,
                    opacity: 0.2 + Math.random() * 0.6,
                    phase: Math.random() * Math.PI * 2
                });
            }
        } else if (atmosphereMode === 'smoke') {
            let count = Math.min(36, Math.floor(w * 0.026) + 14);
            for (let i = 0; i < count; i++) {
                atmoParticles.push({
                    x: Math.random() * (w + 160) - 80,
                    y: Math.random() * (h + 120) - 60,
                    radius: 110 + Math.random() * 160,
                    vx: (Math.random() - 0.5) * 0.45,
                    vy: -0.35 - Math.random() * 0.55,
                    opacity: 0.10 + Math.random() * 0.22,
                    angle: Math.random() * Math.PI * 2,
                    spin: (Math.random() - 0.5) * 0.006,
                    phase: Math.random() * Math.PI * 2
                });
            }
        } else {
            // 'none': Limpiar canvas si no hay ráfagas activas
            if (atmoCtx && activeSmokeBursts.length === 0) atmoCtx.clearRect(0, 0, w, h);
        }
    };

    let getSmokeSprite = function(colorHex) {
        if (smokeSpriteCanvas && currentSmokeColor === colorHex) {
            return smokeSpriteCanvas;
        }
        currentSmokeColor = colorHex || "#ff007f";
        smokeSpriteCanvas = document.createElement("canvas");
        smokeSpriteCanvas.width = 128;
        smokeSpriteCanvas.height = 128;
        let sctx = smokeSpriteCanvas.getContext("2d");
        
        let c = parseHexColor(currentSmokeColor, { r: 255, g: 0, b: 127, hex: '#ff007f' });
        let r = c.r, g = c.g, b = c.b;

        let grad = sctx.createRadialGradient(64, 64, 0, 64, 64, 64);
        grad.addColorStop(0, "rgba(255, 255, 255, 0.95)");
        grad.addColorStop(0.22, `rgba(${Math.round(r * 0.65 + 85)}, ${Math.round(g * 0.65 + 85)}, ${Math.round(b * 0.65 + 85)}, 0.60)`);
        grad.addColorStop(0.50, `rgba(${r}, ${g}, ${b}, 0.22)`);
        grad.addColorStop(0.80, `rgba(${r}, ${g}, ${b}, 0.05)`);
        grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);

        sctx.fillStyle = grad;
        sctx.beginPath();
        sctx.arc(64, 64, 64, 0, Math.PI * 2);
        sctx.fill();

        return smokeSpriteCanvas;
    };

    let triggerSmokeBurst = function(multiplier) {
        if (!atmoCanvas) return;
        let w = atmoCanvas.width || window.innerWidth;
        let h = atmoCanvas.height || window.innerHeight;
        let centerX = w / 2;
        let centerY = h / 2;

        let puffCount = 12 + Math.floor(Math.random() * 6);
        for (let i = 0; i < puffCount; i++) {
            let angle = Math.random() * Math.PI * 2;
            let speed = (4.0 + Math.random() * 8.0) * (1.0 + multiplier * 0.5);
            activeSmokeBursts.push({
                x: centerX + Math.cos(angle) * 45,
                y: centerY + Math.sin(angle) * 45,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed * 0.85,
                radius: 45 + Math.random() * 35,
                maxRadius: 210 + Math.random() * 160,
                growthRate: 4.0 + Math.random() * 3.5,
                opacity: 0.65 + Math.random() * 0.25,
                decay: 0.011 + Math.random() * 0.007,
                angle: Math.random() * Math.PI * 2,
                spin: (Math.random() - 0.5) * 0.04
            });
        }
    };

    this.startAtmosphereLoop = function() {
        if (atmoAnimId) cancelAnimationFrame(atmoAnimId);

        let renderAtmo = () => {
            let hasAtmo = atmosphereMode !== 'none';
            let hasBursts = activeSmokeBursts.length > 0;

            if ((hasAtmo || hasBursts) && atmoCtx && atmoCanvas) {
                let w = atmoCanvas.width;
                let h = atmoCanvas.height;
                atmoCtx.clearRect(0, 0, w, h);

                let atmoColor = this.getEffectiveAtmosphereColor(atmosphereMode);
                let pulse = lastAtmoMultiplier * fxIntensity;
                let smokeSprite = getSmokeSprite(atmoColor.hex);

                if (atmosphereMode === 'rain') {
                    atmoCtx.lineWidth = 1.2;
                    atmoCtx.lineCap = 'round';

                    for (let i = 0; i < atmoParticles.length; i++) {
                        let p = atmoParticles[i];
                        let speedBoost = p.speed * (1.0 + pulse * 0.8);
                        p.y += speedBoost;
                        p.x += speedBoost * 0.12;

                        if (p.y > h + 40) {
                            p.y = -30;
                            p.x = Math.random() * (w + 100) - 50;
                        }

                        let alpha = Math.min(1.0, p.opacity + pulse * 0.4);
                        atmoCtx.strokeStyle = `rgba(${atmoColor.r}, ${atmoColor.g}, ${atmoColor.b}, ${alpha.toFixed(2)})`;
                        atmoCtx.beginPath();
                        atmoCtx.moveTo(p.x, p.y);
                        atmoCtx.lineTo(p.x - p.len * 0.12, p.y - p.len);
                        atmoCtx.stroke();
                    }
                } else if (atmosphereMode === 'dust') {
                    for (let i = 0; i < atmoParticles.length; i++) {
                        let p = atmoParticles[i];
                        p.phase += 0.02;
                        p.x += p.vx + Math.sin(p.phase) * 0.4;
                        p.y += p.vy - pulse * 0.8;

                        if (p.y < -20) {
                            p.y = h + 20;
                            p.x = Math.random() * w;
                        }
                        if (p.x < -20) p.x = w + 20;
                        if (p.x > w + 20) p.x = -20;

                        let currentR = p.r * (1.0 + pulse * 0.5);
                        let alpha = Math.min(0.9, p.opacity + pulse * 0.35);

                        atmoCtx.fillStyle = `rgba(${atmoColor.r}, ${atmoColor.g}, ${atmoColor.b}, ${alpha.toFixed(2)})`;
                        atmoCtx.beginPath();
                        atmoCtx.arc(p.x, p.y, currentR, 0, Math.PI * 2);
                        atmoCtx.fill();
                    }
                } else if (atmosphereMode === 'smoke') {
                    atmoCtx.save();
                    atmoCtx.globalCompositeOperation = 'screen';
                    for (let i = 0; i < atmoParticles.length; i++) {
                        let p = atmoParticles[i];
                        p.angle += p.spin;
                        p.phase += 0.014;
                        p.x += p.vx + Math.sin(p.phase) * 0.4;
                        p.y += p.vy * (1.0 + pulse * 0.5);

                        if (p.y < -p.radius * 1.5) {
                            p.y = h + p.radius;
                            p.x = Math.random() * (w + 160) - 80;
                        }
                        if (p.x < -p.radius * 2) p.x = w + p.radius;
                        if (p.x > w + p.radius * 2) p.x = -p.radius;

                        let curR = p.radius * (1.0 + pulse * 0.25);
                        let alpha = Math.min(0.65, p.opacity + pulse * 0.25);

                        atmoCtx.save();
                        atmoCtx.translate(p.x, p.y);
                        atmoCtx.rotate(p.angle);
                        atmoCtx.globalAlpha = Math.max(0, alpha * fxIntensity);
                        atmoCtx.drawImage(smokeSprite, -curR, -curR, curR * 2, curR * 2);
                        atmoCtx.restore();
                    }
                    atmoCtx.restore();
                }

                // Render reactive smoke bursts (CO2 drops)
                if (activeSmokeBursts.length > 0) {
                    atmoCtx.save();
                    atmoCtx.globalCompositeOperation = 'screen';
                    for (let i = activeSmokeBursts.length - 1; i >= 0; i--) {
                        let puff = activeSmokeBursts[i];
                        puff.x += puff.vx;
                        puff.y += puff.vy;
                        puff.vx *= 0.94;
                        puff.vy *= 0.94;
                        puff.vy -= 0.14; // Thermal rise
                        puff.radius = Math.min(puff.maxRadius, puff.radius + puff.growthRate);
                        puff.opacity -= puff.decay;
                        puff.angle += puff.spin;

                        if (puff.opacity > 0.01) {
                            atmoCtx.save();
                            atmoCtx.translate(puff.x, puff.y);
                            atmoCtx.rotate(puff.angle);
                            atmoCtx.globalAlpha = Math.max(0, puff.opacity * fxIntensity);
                            atmoCtx.drawImage(smokeSprite, -puff.radius, -puff.radius, puff.radius * 2, puff.radius * 2);
                            atmoCtx.restore();
                        } else {
                            activeSmokeBursts.splice(i, 1);
                        }
                    }
                    atmoCtx.restore();
                }
            } else if (!hasAtmo && !hasBursts && atmoCtx && atmoCanvas) {
                atmoCtx.clearRect(0, 0, atmoCanvas.width, atmoCanvas.height);
            }
            atmoAnimId = requestAnimationFrame(renderAtmo);
        };

        atmoAnimId = requestAnimationFrame(renderAtmo);
    };

};

