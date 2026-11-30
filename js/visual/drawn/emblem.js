// Emblem Modernizado (Responsive, Dynamic Bass Bounce & Song Cover Art Support)
let Emblem = new function () {

    let defaultImage;
    let defaultLoaded = false;

    let coverImage = null;
    let coverLoaded = false;
    let currentRadius = 100;

    let customEmblemType = 'none'; // 'none', 'image', 'video'
    let customEmblemImg = null;
    let customEmblemVideo = null;
    let customEmblemName = null;
    let customEmblemLoaded = false;
    let customEmblemUrl = null;

    let savedCoverPref = localStorage.getItem('tn_circle_art');
    let useSongCover = savedCoverPref !== null ? (savedCoverPref === 'true') : true;

    this.setUp = function () {
        defaultImage = new Image();
        defaultImage.onload = () => { defaultLoaded = true; };
        defaultImage.src = "./img/emblem.svg";

        // Restaurar medio personalizado (imagen, gif o video) desde IndexedDB si existe
        if (typeof CustomMediaStorage !== 'undefined') {
            CustomMediaStorage.getMedia("custom_emblem").then(result => {
                if (result && result.record && result.url) {
                    this.setCustomEmblem(result.url, result.record.isVideo, false, result.record.name);
                }
            }).catch(err => console.warn("Could not restore custom emblem:", err));
        }

        Callbacks.addCallback(drawCallback);
    };

    this.hasCustomEmblem = function () {
        return customEmblemType !== 'none';
    };

    this.getCustomEmblemType = function () {
        return customEmblemType;
    };

    this.getCustomEmblemName = function () {
        return customEmblemName;
    };

    this.getCustomEmblemUrl = function () {
        return customEmblemUrl;
    };

    this.getCustomEmblemImg = function () {
        return (customEmblemType === 'image' && customEmblemLoaded && customEmblemImg) ? customEmblemImg : null;
    };

    this.getCustomEmblemVideo = function () {
        return (customEmblemType === 'video' && customEmblemVideo) ? customEmblemVideo : null;
    };

    this.getCustomEmblemMedia = function () {
        if (customEmblemType === 'video' && customEmblemVideo) {
            return { el: customEmblemVideo, isVid: true };
        } else if (customEmblemType === 'image' && customEmblemImg && (customEmblemLoaded || customEmblemImg.complete)) {
            return { el: customEmblemImg, isVid: false };
        }
        return null;
    };

    this.setCustomEmblem = async function (fileOrUrl, isVideo = false, saveToDb = true, optionalName = null) {
        let isVid = !!isVideo;
        let url = "";
        let name = optionalName || "Círculo Personalizado";

        if (fileOrUrl instanceof File || fileOrUrl instanceof Blob) {
            name = fileOrUrl.name || (fileOrUrl.type.startsWith("video/") ? "video_circulo" : "imagen_circulo");
            isVid = isVideo || (fileOrUrl.type && fileOrUrl.type.startsWith("video/")) || /\.(mp4|webm|mov|mkv|avi)$/i.test(name);

            if (saveToDb && typeof CustomMediaStorage !== 'undefined') {
                try {
                    let res = await CustomMediaStorage.saveMedia("custom_emblem", fileOrUrl, { isVideo: isVid, name: name });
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

        customEmblemUrl = url;
        customEmblemName = name;

        if (isVid) {
            customEmblemType = 'video';
            customEmblemImg = null;
            this.customEmblemImg = null;

            if (!customEmblemVideo) {
                customEmblemVideo = document.createElement("video");
                customEmblemVideo.autoplay = true;
                customEmblemVideo.loop = true;
                customEmblemVideo.muted = true;
                customEmblemVideo.playsInline = true;
                customEmblemVideo.setAttribute("playsinline", "");
                customEmblemVideo.setAttribute("webkit-playsinline", "");
            }
            customEmblemVideo.src = url;
            let playPromise = customEmblemVideo.play();
            if (playPromise) playPromise.catch(e => console.log("Emblem video play deferred:", e));
            customEmblemLoaded = true;
            this.customEmblemVideo = customEmblemVideo;
        } else {
            customEmblemType = 'image';
            if (customEmblemVideo) {
                customEmblemVideo.pause();
                customEmblemVideo.src = "";
            }
            this.customEmblemVideo = null;
            customEmblemLoaded = false;
            customEmblemImg = new Image();
            this.customEmblemImg = customEmblemImg;
            customEmblemImg.onload = () => {
                customEmblemLoaded = true;
                this.customEmblemImg = customEmblemImg;
                if (typeof Particles !== 'undefined' && Particles.refreshAvatarTexture) {
                    Particles.refreshAvatarTexture();
                }
            };
            customEmblemImg.src = url;
        }

        this.updateCustomEmblemUI();
        if (typeof GuiWrapper !== 'undefined' && GuiWrapper.showToast) {
            GuiWrapper.showToast(isVid ? "Video de círculo activado 🎥" : "Imagen de círculo activada 👻", "fa-circle-check");
        }
    };

    this.clearCustomEmblem = async function () {
        if (customEmblemVideo) {
            customEmblemVideo.pause();
            customEmblemVideo.src = "";
            customEmblemVideo = null;
        }
        customEmblemImg = null;
        this.customEmblemImg = null;
        this.customEmblemVideo = null;
        customEmblemType = 'none';
        customEmblemLoaded = false;
        customEmblemName = null;
        customEmblemUrl = null;

        if (typeof CustomMediaStorage !== 'undefined') {
            try {
                await CustomMediaStorage.deleteMedia("custom_emblem");
            } catch (e) {
                console.warn("IndexedDB delete failed:", e);
            }
        }

        if (typeof Particles !== 'undefined' && Particles.refreshAvatarTexture) {
            Particles.refreshAvatarTexture();
        }

        this.updateCustomEmblemUI();
        if (typeof GuiWrapper !== 'undefined' && GuiWrapper.showToast) {
            GuiWrapper.showToast("Círculo restablecido a predeterminado 🔄", "fa-rotate-left");
        }
    };

    this.updateCustomEmblemUI = function () {
        let chip = document.getElementById("custom-emblem-status-chip");
        let nameEl = document.getElementById("custom-emblem-name");
        let resetBtn = document.getElementById("btn-clear-custom-emblem");
        let thumbImg = document.getElementById("custom-emblem-thumb-img");
        let thumbVid = document.getElementById("custom-emblem-thumb-vid");
        let thumbEmpty = document.getElementById("custom-emblem-thumb-empty");

        let isActive = customEmblemType !== 'none';
        if (chip) chip.style.display = isActive ? "inline-flex" : "none";
        if (resetBtn) resetBtn.style.display = isActive ? "inline-flex" : "none";
        if (nameEl) {
            nameEl.textContent = isActive ? (customEmblemName || "Círculo Activo") : "Sin medio personalizado";
        }

        if (thumbImg && thumbVid && thumbEmpty) {
            if (customEmblemType === 'video') {
                thumbImg.style.display = "none";
                thumbVid.style.display = "block";
                thumbEmpty.style.display = "none";
                thumbVid.src = customEmblemUrl || "";
            } else if (customEmblemType === 'image') {
                thumbVid.style.display = "none";
                thumbImg.style.display = "block";
                thumbEmpty.style.display = "none";
                thumbImg.src = customEmblemUrl || "";
            } else {
                thumbImg.style.display = "none";
                thumbVid.style.display = "none";
                thumbEmpty.style.display = "flex";
            }
        }
    };

    this.setUseSongCover = function (enabled) {
        useSongCover = !!enabled;
        localStorage.setItem('tn_circle_art', useSongCover ? 'true' : 'false');
    };

    this.isUseSongCover = function () {
        return useSongCover;
    };

    this.setCoverArt = function (artUrl) {
        if (!artUrl || artUrl === './img/art_ph.png') {
            coverImage = null;
            coverLoaded = false;
            return;
        }

        let img = new Image();
        img.onload = () => {
            coverImage = img;
            coverLoaded = true;
            if (typeof Particles !== 'undefined' && Particles.refreshAvatarTexture) {
                Particles.refreshAvatarTexture();
            }
        };
        img.onerror = () => {
            coverImage = null;
            coverLoaded = false;
        };
        img.src = artUrl;
    };

    this.getCoverImage = function () {
        return (coverLoaded && coverImage) ? coverImage : null;
    };

    this.getCoverArtUrl = function () {
        return coverImage ? coverImage.src : null;
    };

    let drawCallback = function (_, multiplier) {
        if (!Config.drawEmblem || !defaultLoaded) return;

        currentRadius = Emblem.calcRadius(multiplier);
        let centerX = window.innerWidth / 2;
        let centerY = window.innerHeight / 2;
        let dimension = currentRadius * 2;
        let xOffset = centerX - currentRadius;
        let yOffset = centerY - currentRadius;

        let ctx = Canvas.context;
        ctx.save();

        let isSad = typeof VisualizerModeManager !== "undefined" && VisualizerModeManager.getMode() === "sad";
        let isTriangle = typeof VisualizerModeManager !== "undefined" && VisualizerModeManager.getMode() === "triangle";
        let isAvee = typeof VisualizerModeManager !== "undefined" && VisualizerModeManager.getMode() === "avee";
        let isPhonk = typeof VisualizerModeManager !== "undefined" && VisualizerModeManager.getMode() === "phonk";
        let isFire = typeof VisualizerModeManager !== "undefined" && VisualizerModeManager.getMode() === "fire";
        let isAura = typeof VisualizerModeManager !== "undefined" && VisualizerModeManager.getMode() === "aura";
        let isFrost = typeof VisualizerModeManager !== "undefined" && VisualizerModeManager.getMode() === "frost";

        // En modo Phonk, Avee Triangle o Aura Bounce, el núcleo central lo dibuja su respectivo motor
        if (isPhonk || isAvee || isAura) {
            ctx.restore();
            return;
        }

        // En modo Triangle, si el usuario prefiere mantener el núcleo oscuro y limpio (como la referencia), no dibujar el emblema circular
        let showTriangleEmblem = (typeof TriangleSpectrum !== "undefined" && TriangleSpectrum.getShowCenterEmblem) ? TriangleSpectrum.getShowCenterEmblem() : false;
        if (isTriangle && !showTriangleEmblem) {
            ctx.restore();
            return;
        }

        if (isSad) {
            // Halo Lunar Emotivo adaptado dinámicamente al tema / Camaleón
            let currentTheme = (typeof ThemePresets !== "undefined" && ThemePresets.getCurrentTheme) ? ThemePresets.getCurrentTheme() : null;
            let haloColor = currentTheme ? (currentTheme.glow || "rgba(0, 242, 254, 0.65)") : "rgba(0, 242, 254, 0.65)";
            let haloSecondary = currentTheme ? (currentTheme.secondary || currentTheme.primary || "rgba(0, 100, 255, 0.18)") : "rgba(0, 100, 255, 0.18)";

            let haloGrad = ctx.createRadialGradient(centerX, centerY, currentRadius * 0.88, centerX, centerY, currentRadius * 1.55);
            haloGrad.addColorStop(0, "rgba(255, 255, 255, 0.55)");
            haloGrad.addColorStop(0.35, haloColor);
            haloGrad.addColorStop(0.70, (typeof SadSpectrum !== "undefined" && SadSpectrum.toRgba) ? SadSpectrum.toRgba(haloSecondary, 0.22) : "rgba(0, 100, 255, 0.18)");
            haloGrad.addColorStop(1, "rgba(0, 0, 0, 0)");

            ctx.beginPath();
            ctx.arc(centerX, centerY, currentRadius * 1.55, 0, MathConstants.TWO_PI);
            ctx.fillStyle = haloGrad;
            ctx.fill();
        }

        if (isFire) {
            // Corona Solar / Anillo de Magma ardiente en el núcleo
            let showRing = (typeof FireSpectrum !== "undefined" && FireSpectrum.getMagmaRing) ? FireSpectrum.getMagmaRing() : true;
            if (showRing) {
                let fireColors = (typeof FireSpectrum !== "undefined" && FireSpectrum.getCurrentColors) ? FireSpectrum.getCurrentColors() : null;
                let fireHaloColor = fireColors ? fireColors.mid : "rgba(255, 69, 0, 0.75)";
                let fireHaloInner = fireColors ? fireColors.inner : "rgba(255, 200, 0, 0.85)";

                let haloGrad = ctx.createRadialGradient(centerX, centerY, currentRadius * 0.90, centerX, centerY, currentRadius * 1.48);
                haloGrad.addColorStop(0, fireHaloInner);
                haloGrad.addColorStop(0.35, fireHaloColor);
                haloGrad.addColorStop(0.72, "rgba(255, 69, 0, 0.18)");
                haloGrad.addColorStop(1, "rgba(0, 0, 0, 0)");

                ctx.beginPath();
                ctx.arc(centerX, centerY, currentRadius * 1.48, 0, MathConstants.TWO_PI);
                ctx.fillStyle = haloGrad;
                ctx.fill();
            }
        }

        let hasCustom = customEmblemType !== 'none';
        let drawMedia = null;
        let isMediaVideo = false;

        if (hasCustom) {
            if (customEmblemType === 'video' && customEmblemVideo && customEmblemVideo.readyState >= 2) {
                drawMedia = customEmblemVideo;
                isMediaVideo = true;
                if (customEmblemVideo.paused && !customEmblemVideo.ended) {
                    customEmblemVideo.play().catch(() => { });
                }
            } else if (customEmblemType === 'image' && customEmblemImg && customEmblemLoaded) {
                drawMedia = customEmblemImg;
            }
        } else if (useSongCover && coverLoaded && coverImage) {
            drawMedia = coverImage;
        }

        if (typeof Particles !== "undefined" && Particles.updateOccluder) {
            let diam = currentRadius * 1.92;
            Particles.updateOccluder(null, diam, diam, true);
        }

        if (drawMedia) {
            // Dibujar la imagen/video/carátula recortada en círculo
            ctx.beginPath();
            ctx.arc(centerX, centerY, currentRadius * 0.98, 0, MathConstants.TWO_PI);
            ctx.fillStyle = "#0c0d14";
            ctx.fill();
            ctx.save();

            ctx.beginPath();
            ctx.arc(centerX, centerY, currentRadius * 0.96, 0, MathConstants.TWO_PI);
            ctx.clip();

            // Calcular escalado centrado manteniendo proporción (object-fit: cover)
            let natW = isMediaVideo ? (drawMedia.videoWidth || 1) : (drawMedia.naturalWidth || drawMedia.width || 1);
            let natH = isMediaVideo ? (drawMedia.videoHeight || 1) : (drawMedia.naturalHeight || drawMedia.height || 1);
            let sWidth = natW;
            let sHeight = natH;
            let sx = 0;
            let sy = 0;

            if (natW > natH) {
                sWidth = natH;
                sx = (natW - natH) / 2;
            } else if (natH > natW) {
                sHeight = natW;
                sy = (natH - natW) / 2;
            }

            let rSize = currentRadius * 1.92;
            ctx.drawImage(drawMedia, sx, sy, sWidth, sHeight, centerX - currentRadius * 0.96, centerY - currentRadius * 0.96, rSize, rSize);
            ctx.restore();

            // Anillo luminoso alrededor del círculo
            ctx.beginPath();
            ctx.arc(centerX, centerY, currentRadius * 0.96, 0, MathConstants.TWO_PI);
            ctx.lineWidth = Math.max(2, (isSad ? 3.5 : (isFire ? 2.5 : (isFrost ? 3.0 : 4))) * Util.getResolutionMultiplier());
            let currentTheme = (typeof ThemePresets !== "undefined" && ThemePresets.getCurrentTheme) ? ThemePresets.getCurrentTheme() : null;
            let fireColors = (isFire && typeof FireSpectrum !== "undefined" && FireSpectrum.getCurrentColors) ? FireSpectrum.getCurrentColors() : null;
            let frostColors = (isFrost && typeof FrostSpectrum !== "undefined" && FrostSpectrum.getCurrentColors) ? FrostSpectrum.getCurrentColors() : null;
            ctx.strokeStyle = isSad ? (currentTheme ? currentTheme.primary : "rgba(255, 255, 255, 0.85)") : (isFire ? (fireColors ? fireColors.inner : "#ff9d00") : (isFrost ? (frostColors ? frostColors.primary : "#00f2fe") : (hasCustom ? (currentTheme ? currentTheme.primary : "rgba(255, 255, 255, 0.75)") : "rgba(255, 255, 255, 0.4)")));
            if (isSad || isFire || isFrost || hasCustom) {
                ctx.shadowBlur = isFire ? 6 : (isFrost ? 14 : 14);
                ctx.shadowColor = isFire ? (fireColors ? fireColors.glow : "rgba(255, 69, 0, 0.9)") : (isFrost ? (frostColors ? frostColors.glow : "rgba(0, 242, 254, 0.85)") : (currentTheme ? currentTheme.glow : "rgba(255, 255, 255, 0.8)"));
            }
            ctx.stroke();

        } else {
            // Círculo oscuro de respaldo para contraste
            ctx.beginPath();
            ctx.arc(centerX, centerY, currentRadius * 0.98, 0, MathConstants.TWO_PI);
            ctx.fillStyle = "#0c0d14";
            ctx.fill();

            // Dibujar el emblema SVG centrado por defecto
            ctx.drawImage(defaultImage, xOffset, yOffset, dimension, dimension);
        }

        ctx.restore();
    };

    this.getRadius = function () {
        return currentRadius;
    };

    this.calcRadius = function (multiplier) {
        let minDimension = Math.min(window.innerWidth, window.innerHeight);
        let baseMin = Config.minEmblemSize;
        let baseMax = Config.maxEmblemSize;

        // Ajuste inteligente para dispositivos móviles y tablets
        if (minDimension < 800) {
            let scaleFactor = (minDimension * 0.46) / baseMin;
            baseMin *= scaleFactor;
            baseMax *= scaleFactor;
        }

        let isSad = typeof VisualizerModeManager !== "undefined" && VisualizerModeManager.getMode() === "sad";
        if (isSad) {
            // Respiración armónica profunda en Modo Sad (latido suave)
            let breathing = Math.sin(Date.now() * 0.0018) * 0.07 + (multiplier - 1.0) * 0.22;
            let sadRadiusScalar = (breathing + 1.0) * (baseMin * 1.08);
            return (Util.getResolutionMultiplier() * sadRadiusScalar / 2);
        }

        let isTriangle = typeof VisualizerModeManager !== "undefined" && VisualizerModeManager.getMode() === "triangle";
        if (isTriangle) {
            let scalar = multiplier * (baseMax - baseMin) + baseMin;
            return (Util.getResolutionMultiplier() * scalar / 2) * 0.52;
        }

        let scalar = multiplier * (baseMax - baseMin) + baseMin;
        return (Util.getResolutionMultiplier() * scalar / 2);
    };

};
