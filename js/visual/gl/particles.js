// Particles 3D System Modernizado (Particle Studio Suite)
let Particles = new function() {

    const VERTEX_SIZE = 3;
    const FLIGHT_MODES = ['tunnel', 'cosmic', 'vortex', 'cylinder', 'supernova', 'embers', 'rain'];
    const SHAPES = ['dot', 'bokeh', 'star', 'spark', 'raindrop', 'avatar'];
    const DIRECTIONS = ['center', 'right', 'left', 'top', 'bottom', 'forward', 'backward'];

    this.particlesGeom;
    let particleTexture;
    let particleSystem;
    let pMaterial;

    let particleData = [];
    let baseSizes = [];
    let texturesCache = {};

    // Configurable Settings & Persistence
    let isParticlesEnabled = localStorage.getItem("tn_particles_enabled") !== "false";
    let currentMode = localStorage.getItem("tn_particles_mode") || "tunnel";
    let currentShape = localStorage.getItem("tn_particles_shape") || "dot";
    let currentDirection = localStorage.getItem("tn_particles_direction") || "center";
    if (!DIRECTIONS.includes(currentDirection)) currentDirection = "center";
    const AVATAR_ORIENTATIONS = ['normal', 'upside_down', 'side_right', 'side_left', 'random'];
    let currentAvatarOrientation = localStorage.getItem("tn_particles_avatar_orient") || "normal";
    if (!AVATAR_ORIENTATIONS.includes(currentAvatarOrientation)) currentAvatarOrientation = "normal";
    let particleLayer = localStorage.getItem("tn_particles_layer") || "behind";
    let speedMult = parseFloat(localStorage.getItem("tn_particles_speed") || "1.0");
    let sizeMult = parseFloat(localStorage.getItem("tn_particles_size") || "1.0");
    let densityMult = parseFloat(localStorage.getItem("tn_particles_density") || "1.0");
    if (isNaN(densityMult)) densityMult = 1.0;
    densityMult = Math.max(0.1, Math.min(2.0, densityMult));

    // Reactividad Rápida al Beat & Respiración Cósmica Habilitable
    let isCosmicPulseEnabled = localStorage.getItem("tn_particles_cosmic_pulse") !== "false";
    let beatSpeedMult = parseFloat(localStorage.getItem("tn_particles_beat_speed") || "2.5");
    if (isNaN(beatSpeedMult)) beatSpeedMult = 2.5;
    beatSpeedMult = Math.max(0.5, Math.min(5.0, beatSpeedMult));

    this.setUp = function() {
        this.particlesGeom = new THREE.BufferGeometry();

        particleTexture = this.getTexture(currentShape);

        let curTheme = (typeof ThemePresets !== 'undefined') ? ThemePresets.getCurrentTheme() : null;
        let initialColor = curTheme ? curTheme.particleColor : 0xfffc00;
        if (currentShape === 'avatar') {
            initialColor = 0xffffff;
        }

        let uniforms = {
            color: { type: "c", value: new THREE.Color(initialColor) },
            texture: { type: "t", value: particleTexture }
        };

        pMaterial = new THREE.ShaderMaterial({
            uniforms: uniforms,
            vertexShader: Shaders.vertShader,
            fragmentShader: Shaders.fragShader,
            blending: (currentShape === 'avatar' ? THREE.NormalBlending : THREE.AdditiveBlending),
            transparent: true,
            depthTest: true,
            depthWrite: false
        });

        particleSystem = new THREE.Points(this.particlesGeom, pMaterial);
        particleSystem.sortParticles = true;
        particleSystem.renderOrder = 1;
        particleSystem.visible = isParticlesEnabled;

        initOccluder();

        initializeParticles();

        Scene.glScene.add(particleSystem);
        Callbacks.addCallback(this.updateParticles, Priority.NORMAL);

        if (currentDirection !== 'center' || currentMode !== 'tunnel') {
            this.reseedParticles();
        }

        this.applyLayer();
        this.updateUI();
    };

    // --- Texture Generator (Procedural Canvas Textures) ---
    this.getTexture = function(shape) {
        if (texturesCache[shape]) return texturesCache[shape];

        let canvas = document.createElement("canvas");
        canvas.width = 64;
        canvas.height = 64;
        let ctx = canvas.getContext("2d");
        ctx.clearRect(0, 0, 64, 64);

        if (shape === 'star') {
            // Estrellas cósmicas de 4 puntas
            let grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 28);
            grad.addColorStop(0, "rgba(255, 255, 255, 1.0)");
            grad.addColorStop(0.35, "rgba(255, 255, 255, 0.75)");
            grad.addColorStop(1, "rgba(255, 255, 255, 0)");

            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(32, 32, 10, 0, Math.PI * 2);
            ctx.fill();

            // Rayos cruzados brillantes
            ctx.strokeStyle = "rgba(255, 255, 255, 0.9)";
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.moveTo(32, 4); ctx.lineTo(32, 60);
            ctx.moveTo(4, 32); ctx.lineTo(60, 32);
            ctx.stroke();

            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(14, 14); ctx.lineTo(50, 50);
            ctx.moveTo(14, 50); ctx.lineTo(50, 14);
            ctx.stroke();
        } else if (shape === 'spark') {
            // Chispas / Diamantes eléctricos
            let grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 28);
            grad.addColorStop(0, "rgba(255, 255, 255, 1.0)");
            grad.addColorStop(0.4, "rgba(255, 255, 255, 0.65)");
            grad.addColorStop(1, "rgba(255, 255, 255, 0)");
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.moveTo(32, 4);
            ctx.lineTo(46, 32);
            ctx.lineTo(32, 60);
            ctx.lineTo(18, 32);
            ctx.closePath();
            ctx.fill();
        } else if (shape === 'raindrop') {
            // Gotas de lluvia melancólica / lágrimas líquidas luminosas
            let grad = ctx.createLinearGradient(32, 4, 32, 58);
            grad.addColorStop(0, "rgba(255, 255, 255, 0.05)");
            grad.addColorStop(0.3, "rgba(180, 220, 255, 0.65)");
            grad.addColorStop(0.85, "rgba(235, 248, 255, 0.98)");
            grad.addColorStop(1, "rgba(255, 255, 255, 1.0)");
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.moveTo(32, 6);
            ctx.bezierCurveTo(35, 24, 40, 42, 40, 49);
        } else if (shape === 'bokeh') {
            // Orbes bokeh tridimensionales desenfocados con halo suave cinematográfico
            let grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 31);
            grad.addColorStop(0, "rgba(255, 255, 255, 1.0)");
            grad.addColorStop(0.18, "rgba(255, 255, 255, 0.88)");
            grad.addColorStop(0.45, "rgba(255, 255, 255, 0.40)");
            grad.addColorStop(0.75, "rgba(255, 255, 255, 0.12)");
            grad.addColorStop(1, "rgba(255, 255, 255, 0)");
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(32, 32, 31, 0, Math.PI * 2);
            ctx.fill();
        } else if (shape === 'avatar') {
            // 'avatar': Mini silueta / miniatura del personaje central o carátula de música
            canvas.width = 128;
            canvas.height = 128;
            ctx.clearRect(0, 0, 128, 128);

            let mediaEl = null;
            if (typeof Emblem !== 'undefined' && Emblem.hasCustomEmblem && Emblem.hasCustomEmblem()) {
                let custom = (typeof Emblem.getCustomEmblemMedia === "function") ? Emblem.getCustomEmblemMedia() : null;
                if (custom && custom.el) mediaEl = custom.el;
                else if (Emblem.customEmblemImg) mediaEl = Emblem.customEmblemImg;
            }
            if (!mediaEl && typeof AuraSpectrum !== 'undefined' && AuraSpectrum.getActiveMedia) {
                let m = AuraSpectrum.getActiveMedia();
                if (m && m.el) mediaEl = m.el;
            }
            if (!mediaEl && typeof Emblem !== 'undefined') {
                if (Emblem.getCoverImage) mediaEl = Emblem.getCoverImage();
                if (!mediaEl && Emblem.defaultImage && Emblem.defaultImage.complete) {
                    mediaEl = Emblem.defaultImage;
                }
            }

            if (mediaEl && (mediaEl.naturalWidth > 0 || mediaEl.videoWidth > 0 || mediaEl.width > 0)) {
                // Sutil resplandor halo circular de fondo para recortar contra cualquier fondo oscuro
                let glow = ctx.createRadialGradient(64, 64, 20, 64, 64, 62);
                glow.addColorStop(0, "rgba(255, 255, 255, 0.40)");
                glow.addColorStop(0.55, "rgba(255, 255, 255, 0.18)");
                glow.addColorStop(1, "rgba(255, 255, 255, 0)");
                ctx.fillStyle = glow;
                ctx.fillRect(0, 0, 128, 128);

                // Dibujar la imagen nítida preservando su relación de aspecto
                let targetBox = 114;
                let natW = mediaEl.naturalWidth || mediaEl.videoWidth || mediaEl.width || 128;
                let natH = mediaEl.naturalHeight || mediaEl.videoHeight || mediaEl.height || 128;
                let scale = Math.min(targetBox / natW, targetBox / natH);
                let dw = natW * scale;
                let dh = natH * scale;
                let dx = (128 - dw) / 2;
                let dy = (128 - dh) / 2;

                ctx.drawImage(mediaEl, dx, dy, dw, dh);
            } else {
                // Silueta fantasma / avatar estilizada por defecto
                let grad = ctx.createRadialGradient(64, 64, 10, 64, 64, 56);
                grad.addColorStop(0, "rgba(255, 255, 255, 1.0)");
                grad.addColorStop(0.65, "rgba(255, 255, 255, 0.7)");
                grad.addColorStop(1, "rgba(255, 255, 255, 0)");
                ctx.fillStyle = grad;
                ctx.beginPath();
                ctx.arc(64, 52, 28, Math.PI, 0, false);
                ctx.lineTo(92, 92);
                ctx.bezierCurveTo(80, 84, 74, 96, 64, 88);
                ctx.bezierCurveTo(54, 96, 48, 84, 36, 92);
                ctx.closePath();
                ctx.fill();

                ctx.fillStyle = "#000000";
                ctx.beginPath();
                ctx.arc(54, 50, 4.5, 0, Math.PI * 2);
                ctx.arc(74, 50, 4.5, 0, Math.PI * 2);
                ctx.fill();
            }
        } else {
            // 'dot': Puntos Neón clásicos suaves
            let grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 30);
            grad.addColorStop(0, "rgba(255, 255, 255, 1.0)");
            grad.addColorStop(0.25, "rgba(255, 255, 255, 0.85)");
            grad.addColorStop(0.55, "rgba(255, 255, 255, 0.35)");
            grad.addColorStop(1, "rgba(255, 255, 255, 0)");
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(32, 32, 30, 0, Math.PI * 2);
            ctx.fill();
        }

        let tex = new THREE.CanvasTexture(canvas);
        tex.minFilter = THREE.LinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.needsUpdate = true;
        texturesCache[shape] = tex;
        return tex;
    };

    // Regenerar dinámicamente la textura de avatar al cambiar carátula o silueta
    this.refreshAvatarTexture = function() {
        delete texturesCache['avatar'];
        lastMediaSource = null;
        let tex = this.getTexture('avatar');
        if (currentShape === 'avatar' && pMaterial && pMaterial.uniforms && pMaterial.uniforms.texture) {
            pMaterial.uniforms.texture.value = tex;
            pMaterial.uniforms.texture.value.needsUpdate = true;
        }
    };

    // --- 3D Depth Occluder Mask (Permite que las partículas giren por delante y detrás del sujeto central) ---
    let occluderMesh = null;
    let occluderMat = null;
    let occluderCanvas = null;
    let occluderCtx = null;
    let occluderTex = null;
    let lastMediaSource = null;
    let occluderFramesSinceUpdate = 0;

    let initOccluder = function() {
        if (!Scene || !Scene.glScene) return;

        occluderCanvas = document.createElement("canvas");
        occluderCanvas.width = 256;
        occluderCanvas.height = 256;
        occluderCtx = occluderCanvas.getContext("2d");

        occluderTex = new THREE.CanvasTexture(occluderCanvas);
        occluderTex.minFilter = THREE.LinearFilter;
        occluderTex.magFilter = THREE.LinearFilter;
        occluderTex.generateMipmaps = false;

        occluderMat = new THREE.MeshBasicMaterial({
            map: occluderTex,
            transparent: true,
            alphaTest: 0.15,
            depthWrite: true,
            depthTest: true,
            colorWrite: false,
            side: THREE.DoubleSide
        });

        let geom = new THREE.PlaneGeometry(1, 1);
        occluderMesh = new THREE.Mesh(geom, occluderMat);
        occluderMesh.renderOrder = -1; // Se procesa primero para escribir Z=0 en el buffer de profundidad
        occluderMesh.frustumCulled = false;
        occluderMesh.visible = false;

        Scene.glScene.add(occluderMesh);
    };

    this.updateOccluder = function(mediaEl, pxW, pxH, isCircle = false) {
        if (!occluderMesh || !occluderMat) return;
        if (particleLayer !== 'spatial') {
            occluderMesh.visible = false;
            return;
        }
        if (!pxW || !pxH || pxW <= 0 || pxH <= 0) {
            occluderMesh.visible = false;
            return;
        }

        occluderFramesSinceUpdate = 0;
        occluderMesh.visible = true;

        // 1. Detectar si el medio o silueta cambió para refrescar la máscara del oclusor
        let mediaSrc = isCircle ? "circle" : (mediaEl ? (mediaEl.src || mediaEl.currentSrc || mediaEl) : "default");
        if (mediaSrc !== lastMediaSource) {
            lastMediaSource = mediaSrc;
            occluderCtx.clearRect(0, 0, 256, 256);

            if (isCircle) {
                // Emblema circular clásico Trap Nation
                occluderCtx.fillStyle = "#ffffff";
                occluderCtx.beginPath();
                occluderCtx.arc(128, 128, 127, 0, Math.PI * 2);
                occluderCtx.fill();
            } else if (mediaEl && (mediaEl.naturalWidth > 0 || mediaEl.videoWidth > 0 || mediaEl.width > 0)) {
                // Silueta PNG real con contorno transparente exacto (preserva transparencia exterior)
                try {
                    occluderCtx.drawImage(mediaEl, 0, 0, 256, 256);
                } catch(e) {
                    occluderCtx.fillStyle = "#ffffff";
                    occluderCtx.fillRect(0, 0, 256, 256);
                }
            } else {
                occluderCtx.fillStyle = "#ffffff";
                occluderCtx.fillRect(0, 0, 256, 256);
            }
            occluderTex.needsUpdate = true;
        }

        // 2. Factor de conversión de píxeles CSS de pantalla a unidades de mundo Three.js a Z = 0
        let camDist = (typeof Config !== 'undefined' && Config.cameraZPlane) ? Config.cameraZPlane : 200;
        let visibleHeight = 2.0 * camDist * Math.tan((45.0 * Math.PI / 180.0) / 2.0); // ~165.6854
        let scaleFactor = visibleHeight / Math.max(1, window.innerHeight);

        // 3. Ajustar escala exacta del plano oclusor
        occluderMesh.scale.set(pxW * scaleFactor, pxH * scaleFactor, 1);

        // 4. Sincronizar posición con el bass shake del Canvas 2D
        let shakeX = (typeof Canvas !== 'undefined' && Canvas.shakeDx) ? Canvas.shakeDx : 0;
        let shakeY = (typeof Canvas !== 'undefined' && Canvas.shakeDy) ? Canvas.shakeDy : 0;
        occluderMesh.position.set(shakeX * scaleFactor, -shakeY * scaleFactor, 0);
    };

    // --- Getters & Setters ---
    this.isEnabled = function() { return isParticlesEnabled; };
    this.setEnabled = function(val) {
        isParticlesEnabled = !!val;
        localStorage.setItem("tn_particles_enabled", isParticlesEnabled ? "true" : "false");
        if (particleSystem) particleSystem.visible = isParticlesEnabled;
        this.updateUI();
        return isParticlesEnabled;
    };

    this.toggleEnabled = function() {
        return this.setEnabled(!isParticlesEnabled);
    };

    this.getLayer = function() { return particleLayer; };
    this.setLayer = function(layer) {
        if (!['behind', 'spatial', 'front'].includes(layer)) layer = 'behind';
        particleLayer = layer;
        try { localStorage.setItem("tn_particles_layer", particleLayer); } catch (e) {}
        this.applyLayer();
        this.reseedParticles();
        this.updateUI();
        if (typeof SoundEffects !== 'undefined' && SoundEffects.playClick) SoundEffects.playClick();
        if (typeof GuiWrapper !== 'undefined' && GuiWrapper.showToast) {
            let toastLabels = {
                behind: "Partículas: Detrás del Círculo 🛡️",
                spatial: "Partículas: 3D Espacial Inmersivo 🪐 (Fondo y Frente)",
                front: "Partículas: Al Frente de Todo 🌌"
            };
            GuiWrapper.showToast(toastLabels[particleLayer] || "Capa de Partículas", "fa-layer-group");
        }
        return particleLayer;
    };

    this.applyLayer = function() {
        let glCanvas = document.getElementById("canvas-gl");
        if (glCanvas) {
            if (particleLayer === "front" || particleLayer === "spatial") {
                glCanvas.classList.add("particles-layer-front");
                glCanvas.style.zIndex = "4";
            } else {
                glCanvas.classList.remove("particles-layer-front");
                glCanvas.style.zIndex = "2";
            }
        }
        if (occluderMesh) {
            occluderMesh.visible = (particleLayer === "spatial");
        }
    };

    this.setTriangleVisible = function(vis) {
        if (particleSystem) {
            if (vis) {
                isParticlesEnabled = true;
                particleSystem.visible = true;
            } else {
                particleSystem.visible = false;
            }
        }
    };

    this.getMode = function() { return currentMode; };
    this.setMode = function(mode) {
        if (!FLIGHT_MODES.includes(mode)) mode = 'tunnel';
        currentMode = mode;
        localStorage.setItem("tn_particles_mode", currentMode);
        this.reseedParticles();
        this.updateSizes();
        this.updateUI();
        return currentMode;
    };

    this.cycleMode = function() {
        let idx = FLIGHT_MODES.indexOf(currentMode);
        let next = FLIGHT_MODES[(idx + 1) % FLIGHT_MODES.length];
        return this.setMode(next);
    };

    this.getDirection = function() { return currentDirection; };
    this.setDirection = function(dir) {
        if (!DIRECTIONS.includes(dir)) dir = 'center';
        currentDirection = dir;
        localStorage.setItem("tn_particles_direction", currentDirection);
        this.reseedParticles();
        this.updateUI();
        if (typeof GuiWrapper !== 'undefined' && GuiWrapper.showToast) {
            let dirLabels = {
                center: "Dirección: Por Defecto 🎯 (Orgánico)",
                right: "Dirección: Hacia la Derecha ➡️",
                left: "Dirección: Hacia la Izquierda ⬅️",
                top: "Dirección: Hacia Arriba ⬆️",
                bottom: "Dirección: Hacia Abajo ⬇️",
                forward: "Dirección: Al Frente (Cámara) 🚀",
                backward: "Dirección: Al Fondo 🌌"
            };
            GuiWrapper.showToast(dirLabels[currentDirection] || "Dirección de Partículas", "fa-arrows-to-dot");
        }
        return currentDirection;
    };

    this.cycleDirection = function() {
        let idx = DIRECTIONS.indexOf(currentDirection);
        let next = DIRECTIONS[(idx + 1) % DIRECTIONS.length];
        return this.setDirection(next);
    };

    this.getShape = function() { return currentShape; };
    this.setShape = function(shape) {
        if (!SHAPES.includes(shape)) shape = 'dot';
        currentShape = shape;
        localStorage.setItem("tn_particles_shape", currentShape);
        let tex = this.getTexture(currentShape);
        if (pMaterial && pMaterial.uniforms && pMaterial.uniforms.texture) {
            pMaterial.uniforms.texture.value = tex;
            pMaterial.uniforms.texture.value.needsUpdate = true;
        }
        if (pMaterial && pMaterial.uniforms && pMaterial.uniforms.color) {
            if (currentShape === 'avatar') {
                pMaterial.uniforms.color.value.setHex(0xffffff);
            } else {
                let curTheme = (typeof ThemePresets !== 'undefined') ? ThemePresets.getCurrentTheme() : null;
                let initialColor = curTheme ? curTheme.particleColor : 0xfffc00;
                pMaterial.uniforms.color.value.setHex(initialColor);
            }
        }
        if (pMaterial) {
            pMaterial.blending = (currentShape === 'avatar' ? THREE.NormalBlending : THREE.AdditiveBlending);
            pMaterial.needsUpdate = true;
        }
        if (currentShape === 'avatar') {
            this.updateAvatarRotations();
        }
        this.updateSizes();
        this.updateUI();
        return currentShape;
    };

    this.getAvatarOrientation = function() { return currentAvatarOrientation; };
    this.setAvatarOrientation = function(orient) {
        if (!AVATAR_ORIENTATIONS.includes(orient)) orient = 'normal';
        currentAvatarOrientation = orient;
        localStorage.setItem("tn_particles_avatar_orient", currentAvatarOrientation);
        this.updateAvatarRotations();
        this.updateUI();

        if (typeof GuiWrapper !== 'undefined' && GuiWrapper.showToast) {
            let labels = {
                normal: "Siluetas: Normal ⬆️ (De pie)",
                upside_down: "Siluetas: De Cabeza ⬇️ (Invertido)",
                side_right: "Siluetas: De Lado ➡️",
                side_left: "Siluetas: Del Otro Lado ⬅️",
                random: "Siluetas: Aleatoria 🎲"
            };
            GuiWrapper.showToast(labels[currentAvatarOrientation] || "Orientación de Siluetas", "fa-arrows-rotate");
        }
        return currentAvatarOrientation;
    };

    this.updateAvatarRotations = function() {
        if (!this.particlesGeom || !this.particlesGeom.attributes || !this.particlesGeom.attributes.rotation) return;
        let rotAttr = this.particlesGeom.attributes.rotation;
        let rotArray = rotAttr.array;
        let count = Config.maxParticleCount / 2;
        const ANGLES = [0.0, Math.PI, Math.PI * 0.5, -Math.PI * 0.5];

        for (let i = 0; i < count; i++) {
            if (currentShape !== 'avatar') {
                rotArray[i] = 0.0;
                rotArray[i + count] = 0.0;
            } else if (currentAvatarOrientation === 'upside_down') {
                rotArray[i] = Math.PI;
                rotArray[i + count] = Math.PI;
            } else if (currentAvatarOrientation === 'side_right') {
                rotArray[i] = Math.PI * 0.5;
                rotArray[i + count] = Math.PI * 0.5;
            } else if (currentAvatarOrientation === 'side_left') {
                rotArray[i] = -Math.PI * 0.5;
                rotArray[i + count] = -Math.PI * 0.5;
            } else if (currentAvatarOrientation === 'random') {
                rotArray[i] = ANGLES[(i * 7 + 1) % 4];
                rotArray[i + count] = ANGLES[(i * 11 + 3) % 4];
            } else {
                // 'normal' (Por Defecto - de pie)
                rotArray[i] = 0.0;
                rotArray[i + count] = 0.0;
            }
        }
        rotAttr.needsUpdate = true;
    };

    this.getSpeed = function() { return speedMult; };
    this.setSpeed = function(val) {
        let parsed = parseFloat(val);
        if (isNaN(parsed)) parsed = 1.0;
        speedMult = Math.max(0.3, Math.min(2.5, parsed));
        localStorage.setItem("tn_particles_speed", speedMult.toString());
        this.updateUI();
        return speedMult;
    };

    this.getSize = function() { return sizeMult; };
    this.setSize = function(val) {
        let parsed = parseFloat(val);
        if (isNaN(parsed)) parsed = 1.0;
        sizeMult = Math.max(0.4, Math.min(2.2, parsed));
        localStorage.setItem("tn_particles_size", sizeMult.toString());
        this.updateSizes();
        this.updateUI();
        return sizeMult;
    };

    this.getDensity = function() { return densityMult; };
    this.setDensity = function(val) {
        let parsed = parseFloat(val);
        if (isNaN(parsed)) parsed = 1.0;
        densityMult = Math.max(0.1, Math.min(2.0, parsed));
        localStorage.setItem("tn_particles_density", densityMult.toString());
        this.updateDensity();
        this.updateUI();
        return densityMult;
    };

    this.resetSpeed = function() {
        return this.setSpeed(1.0);
    };

    this.resetSize = function() {
        return this.setSize(1.0);
    };

    this.resetDensity = function() {
        return this.setDensity(1.0);
    };

    this.resetSpeedAndSize = function() {
        this.setSpeed(1.0);
        this.setBeatSpeed(2.5);
        this.setSize(1.0);
        this.setDensity(1.0);
        this.setCosmicPulse(true);
    };

    // Reactividad de velocidad con el beat (Aceleración cinética en drops)
    this.getBeatSpeed = function() { return beatSpeedMult; };
    this.setBeatSpeed = function(val) {
        let parsed = parseFloat(val);
        if (isNaN(parsed)) parsed = 2.5;
        beatSpeedMult = Math.max(0.5, Math.min(5.0, parsed));
        localStorage.setItem("tn_particles_beat_speed", beatSpeedMult.toString());
        this.updateUI();
        return beatSpeedMult;
    };
    this.resetBeatSpeed = function() { return this.setBeatSpeed(2.5); };

    // Efecto Respiración Cósmica & Zoom 3D (Opción Habilitable)
    this.getCosmicPulse = function() { return isCosmicPulseEnabled; };
    this.setCosmicPulse = function(val) {
        isCosmicPulseEnabled = !!val;
        localStorage.setItem("tn_particles_cosmic_pulse", isCosmicPulseEnabled.toString());
        this.updateUI();
        if (typeof GuiWrapper !== 'undefined' && GuiWrapper.showToast) {
            GuiWrapper.showToast(isCosmicPulseEnabled ? "Respiración Cósmica 3D: Activada 🪐" : "Respiración Cósmica 3D: Desactivada", "fa-wand-magic-sparkles");
        }
        return isCosmicPulseEnabled;
    };
    this.toggleCosmicPulse = function() { return this.setCosmicPulse(!isCosmicPulseEnabled); };

    // Preset rápido de estilo Tipo Beat 2025 / Ambient Space
    this.applyCosmicBeatPreset = function() {
        this.setMode('cosmic');
        this.setShape('bokeh');
        this.setLayer('spatial');
        this.setSpeed(0.75);
        this.setSize(1.15);
        this.setThemeColor(0xb829ea);
        if (typeof ThemePresets !== 'undefined' && ThemePresets.setCustomColor) {
            ThemePresets.setCustomColor("#b829ea");
        }
        if (typeof GuiWrapper !== 'undefined' && GuiWrapper.showToast) {
            GuiWrapper.showToast("Preset Activado: Polvo Cósmico 3D 💜🪐", "fa-wand-magic-sparkles");
        }
    };

    this.setThemeColor = function(colorHex) {
        if (pMaterial && pMaterial.uniforms && pMaterial.uniforms.color) {
            if (currentShape === 'avatar') {
                pMaterial.uniforms.color.value.setHex(0xffffff);
            } else {
                pMaterial.uniforms.color.value.setHex(colorHex);
            }
        }
    };

    this.updateUI = function() {
        let sw = document.getElementById("switch-particles-enable");
        if (sw) sw.checked = isParticlesEnabled;

        let cards = document.querySelectorAll(".particle-mode-card");
        cards.forEach(card => {
            let mode = card.getAttribute("data-pmode");
            card.classList.toggle("active", mode === currentMode);
        });

        let auraChips = document.querySelectorAll(".aura-particle-chip");
        auraChips.forEach(chip => {
            let mode = chip.getAttribute("data-pmode");
            chip.classList.toggle("active", mode === currentMode);
        });

        let dirChips = document.querySelectorAll(".particle-dir-chip, .aura-particle-dir-chip");
        dirChips.forEach(chip => {
            let dir = chip.getAttribute("data-dir");
            chip.classList.toggle("active", dir === currentDirection);
        });

        let layerChips = document.querySelectorAll(".particle-layer-chip");
        layerChips.forEach(chip => {
            let l = chip.getAttribute("data-layer");
            chip.classList.toggle("active", l === particleLayer);
        });

        let chips = document.querySelectorAll(".particle-shape-chip");
        chips.forEach(chip => {
            let shape = chip.getAttribute("data-shape");
            chip.classList.toggle("active", shape === currentShape);
        });

        // Visibilidad condicional de opciones de orientación de mini siluetas
        let isAvatar = (currentShape === 'avatar');
        let auraOrientSec = document.getElementById("aura-avatar-orient-section");
        if (auraOrientSec) auraOrientSec.style.display = isAvatar ? "block" : "none";

        let studioOrientSec = document.getElementById("studio-avatar-orient-section");
        if (studioOrientSec) studioOrientSec.style.display = isAvatar ? "block" : "none";

        let orientChips = document.querySelectorAll(".avatar-orient-chip");
        orientChips.forEach(chip => {
            let orient = chip.getAttribute("data-orient");
            chip.classList.toggle("active", orient === currentAvatarOrientation);
        });

        let speedSlider = document.getElementById("particles-speed-slider");
        let speedLabel = document.getElementById("particles-speed-val");
        if (speedSlider) speedSlider.value = Math.round(speedMult * 100);
        if (speedLabel) speedLabel.textContent = `${Math.round(speedMult * 100)}%`;

        let sizeSlider = document.getElementById("particles-size-slider");
        let sizeLabel = document.getElementById("particles-size-val");
        if (sizeSlider) sizeSlider.value = Math.round(sizeMult * 100);
        if (sizeLabel) sizeLabel.textContent = `${Math.round(sizeMult * 100)}%`;

        let densitySlider = document.getElementById("particles-density-slider");
        let densityLabel = document.getElementById("particles-density-val");
        if (densitySlider) densitySlider.value = Math.round(densityMult * 100);
        if (densityLabel) {
            let totalP = Math.round(2400 * densityMult);
            densityLabel.textContent = `${Math.round(densityMult * 100)}% (${totalP.toLocaleString()})`;
        }

        let densityChips = document.querySelectorAll(".particle-density-chip");
        densityChips.forEach(chip => {
            let chipVal = parseFloat(chip.getAttribute("data-density"));
            let isActive = Math.abs(chipVal - densityMult) < 0.05;
            chip.classList.toggle("active", isActive);
        });

        // Controles de Reactividad al Beat y Respiración Cósmica
        let pulseSwitch = document.getElementById("switch-particles-cosmic-pulse");
        if (pulseSwitch) pulseSwitch.checked = isCosmicPulseEnabled;

        let beatSpeedSlider = document.getElementById("particles-beat-speed-slider");
        let beatSpeedLabel = document.getElementById("particles-beat-speed-val");
        if (beatSpeedSlider) beatSpeedSlider.value = Math.round(beatSpeedMult * 100);
        if (beatSpeedLabel) {
            let modeTag = beatSpeedMult <= 1.2 ? 'Suave' : (beatSpeedMult <= 3.0 ? 'Rápido ⚡' : 'Turbo 🚀');
            beatSpeedLabel.textContent = `${Math.round(beatSpeedMult * 100)}% (${modeTag})`;
        }

        let beatSpeedChips = document.querySelectorAll(".particle-beat-speed-chip");
        beatSpeedChips.forEach(chip => {
            let chipVal = parseFloat(chip.getAttribute("data-beatspeed"));
            let isActive = Math.abs(chipVal - beatSpeedMult) < 0.25;
            chip.classList.toggle("active", isActive);
        });
    };

    // --- Specialized State Vectors for Advanced Modes & Directional Flows ---
    let cosmicState = [];
    let vortexState = [];
    let cylinderState = [];
    let supernovaState = [];
    let embersState = [];
    let directionalState = [];
    let rainState = [];
    const VORTEX_ARMS = 3;

    let initVortexParticle = function(i, randomRadius = true) {
        let arm = i % VORTEX_ARMS;
        let baseAngle = (arm * MathConstants.TWO_PI) / VORTEX_ARMS;
        
        let r = randomRadius 
            ? 45 + Math.pow(Math.random(), 1.35) * 175 
            : 44 + Math.random() * 8;
        
        let winding = 2.4 * Math.log(Math.max(1, r / 40));
        let scatter = (Math.random() - 0.5) * 0.55;
        let angle = baseAngle + winding + scatter;
        
        let isHalo = Math.random() < 0.18;
        if (isHalo) {
            angle = Math.random() * MathConstants.TWO_PI;
        }

        vortexState[i] = {
            r: r,
            angle: angle,
            arm: arm,
            scatter: scatter,
            isHalo: isHalo,
            speedVar: 0.85 + Math.random() * 0.3,
            driftSpeed: 0.22 + Math.random() * 0.25,
            zBase: -20 + (Math.random() - 0.5) * 15,
            tilt: 0.18
        };
    };

    let updateVortexParticle = function(i, multiplier, time) {
        let v = vortexState[i];
        if (!v) {
            initVortexParticle(i, true);
            v = vortexState[i];
        }

        let angularSpeed = (2.2 / Math.sqrt(v.r)) * (0.02 + multiplier * 0.035) * v.speedVar * speedMult;
        v.angle += angularSpeed;

        let expansion = (v.driftSpeed + multiplier * 0.5) * speedMult;
        v.r += expansion;

        if (v.r > 225) {
            initVortexParticle(i, false);
            v = vortexState[i];
        }

        let spiralTheta = v.isHalo 
            ? v.angle 
            : (v.angle + 2.0 * Math.log(Math.max(1, v.r / 40)) + v.scatter);

        let z1 = v.zBase + (v.r / 225) * 35 + Math.sin(spiralTheta) * (v.r * v.tilt);
        let x1 = Math.cos(spiralTheta) * v.r;
        let y1 = Math.sin(spiralTheta) * v.r * 0.88;

        let spiralTheta2 = spiralTheta + Math.PI + (v.scatter * 0.25);
        let z2 = v.zBase + (v.r / 225) * 35 + Math.sin(spiralTheta2) * (v.r * v.tilt);
        let x2 = Math.cos(spiralTheta2) * v.r;
        let y2 = Math.sin(spiralTheta2) * v.r * 0.88;

        applyDirectPosition(i, x1, y1, z1, x2, y2, z2);
    };

    let initSupernovaParticle = function(i, randomDist = true) {
        let angle = Math.random() * MathConstants.TWO_PI;
        let r = randomDist ? (15 + Math.random() * 220) : (10 + Math.random() * 15);
        let speed = 1.6 + Math.random() * 1.8;
        let z = (Math.random() - 0.5) * 50;
        supernovaState[i] = { angle, r, speed, z };
    };

    let updateSupernovaParticle = function(i, multiplier, time) {
        let s = supernovaState[i];
        if (!s) {
            initSupernovaParticle(i, true);
            s = supernovaState[i];
        }

        let burst = (s.speed + multiplier * 4.2) * speedMult;
        s.r += burst;

        if (s.r > 260) {
            initSupernovaParticle(i, false);
            s = supernovaState[i];
        }

        let x1 = Math.cos(s.angle) * s.r;
        let y1 = Math.sin(s.angle) * s.r;
        let z1 = s.z + Math.sin(time * 2 + i) * 8;

        let angle2 = s.angle + Math.PI + (Math.random() - 0.5) * 0.3;
        let x2 = Math.cos(angle2) * s.r;
        let y2 = Math.sin(angle2) * s.r;
        let z2 = s.z + Math.cos(time * 2 + i) * 8;

        applyDirectPosition(i, x1, y1, z1, x2, y2, z2);
    };

    let initEmbersParticle = function(i, randomHeight = true) {
        let x = (Math.random() - 0.5) * 380;
        let y = randomHeight ? ((Math.random() - 0.5) * 260) : (-145 - Math.random() * 20);
        let z = (Math.random() - 0.5) * 80;
        let riseSpeed = 0.85 + Math.random() * 0.9;
        let swaySpeed = 1.2 + Math.random() * 1.0;
        let swayAmp = 0.7 + Math.random() * 0.9;
        embersState[i] = { x, y, z, riseSpeed, swaySpeed, swayAmp };
    };

    let updateEmbersParticle = function(i, multiplier, time) {
        let e = embersState[i];
        if (!e) {
            initEmbersParticle(i, true);
            e = embersState[i];
        }

        e.y += (e.riseSpeed + multiplier * 1.6) * speedMult;
        let currentX1 = e.x + Math.sin(time * e.swaySpeed + i * 0.3) * (e.swayAmp * 12);
        let z1 = e.z + Math.cos(time * 0.8 + i) * 5;

        if (e.y > 155) {
            initEmbersParticle(i, false);
            e = embersState[i];
        }

        let currentX2 = ((e.x + 190) % 380) - 190 + Math.sin(time * e.swaySpeed + (i + 500) * 0.3) * (e.swayAmp * 12);
        let y2 = e.y + Math.sin(i * 1.7) * 15;
        let z2 = e.z - Math.cos(time * 0.8 + i) * 5;

        applyDirectPosition(i, currentX1, e.y, z1, currentX2, y2, z2);
    };

    // --- Modo Lluvia Melancólica / Sad Rain Physics ---
    let initRainParticle = function(i, randomHeight = true) {
        rainState[i] = {
            p1: {
                x: (Math.random() - 0.5) * 440,
                y: randomHeight ? ((Math.random() - 0.5) * 290) : (145 + Math.random() * 25),
                z: (Math.random() - 0.5) * 85,
                fallSpeed: 2.2 + Math.random() * 2.0,
                windDrift: -0.45 + (Math.random() - 0.5) * 0.25,
                wobbleSpeed: 1.5 + Math.random() * 1.5,
                wobbleAmp: 0.3 + Math.random() * 0.5
            },
            p2: {
                x: (Math.random() - 0.5) * 440,
                y: randomHeight ? ((Math.random() - 0.5) * 290) : (145 + Math.random() * 25),
                z: (Math.random() - 0.5) * 85,
                fallSpeed: 2.2 + Math.random() * 2.0,
                windDrift: -0.45 + (Math.random() - 0.5) * 0.25,
                wobbleSpeed: 1.5 + Math.random() * 1.5,
                wobbleAmp: 0.3 + Math.random() * 0.5
            }
        };
    };

    let updateRainParticle = function(i, multiplier, time) {
        let r = rainState[i];
        if (!r) {
            initRainParticle(i, true);
            r = rainState[i];
        }

        let p1 = r.p1;
        let p2 = r.p2;

        let boost = (multiplier - 1.0) * 1.5;
        if (boost < 0) boost = 0;

        p1.y -= (p1.fallSpeed + boost * 2.0) * speedMult;
        p1.x += (p1.windDrift + Math.sin(time * p1.wobbleSpeed + i) * p1.wobbleAmp) * speedMult;
        if (p1.y < -155) {
            p1.y = 145 + Math.random() * 25;
            p1.x = (Math.random() - 0.5) * 440;
            p1.z = (Math.random() - 0.5) * 85;
        }

        p2.y -= (p2.fallSpeed + boost * 2.0) * speedMult;
        p2.x += (p2.windDrift + Math.sin(time * p2.wobbleSpeed + i + 100) * p2.wobbleAmp) * speedMult;
        if (p2.y < -155) {
            p2.y = 145 + Math.random() * 25;
            p2.x = (Math.random() - 0.5) * 440;
            p2.z = (Math.random() - 0.5) * 85;
        }

        applyDirectPosition(i, p1.x, p1.y, p1.z, p2.x, p2.y, p2.z);
    };

    // --- Modo Polvo Cósmico 3D & Espacio Flotante (Ambient Space Dust & Bokeh Orbs) ---
    let initCosmicParticle = function(i, randomSpread = true) {
        let x1 = (Math.random() - 0.5) * 440;
        let y1 = (Math.random() - 0.5) * 280;
        let z1 = randomSpread ? (-130 + Math.random() * 260) : (-120 + Math.random() * 40);

        // Despejar el centro para que no tape la cara/ojos del personaje en primer plano
        if (z1 > 0 && Math.abs(x1) < 70 && Math.abs(y1) < 70) {
            x1 += (x1 >= 0 ? 1 : -1) * (70 + Math.random() * 50);
        }

        let x2 = (Math.random() - 0.5) * 440;
        let y2 = (Math.random() - 0.5) * 280;
        let z2 = randomSpread ? (-130 + Math.random() * 260) : (-120 + Math.random() * 40);
        if (z2 > 0 && Math.abs(x2) < 70 && Math.abs(y2) < 70) {
            x2 += (x2 >= 0 ? 1 : -1) * (70 + Math.random() * 50);
        }

        cosmicState[i] = {
            p1: {
                x: x1, y: y1, z: z1,
                vx: (Math.random() - 0.5) * 0.22,
                vy: (Math.random() - 0.5) * 0.18 - 0.06,
                vz: (Math.random() - 0.5) * 0.16,
                swaySpeed: 0.45 + Math.random() * 0.65,
                swayAmp: 0.35 + Math.random() * 0.65,
                phase: Math.random() * MathConstants.TWO_PI
            },
            p2: {
                x: x2, y: y2, z: z2,
                vx: (Math.random() - 0.5) * 0.22,
                vy: (Math.random() - 0.5) * 0.18 - 0.06,
                vz: (Math.random() - 0.5) * 0.16,
                swaySpeed: 0.45 + Math.random() * 0.65,
                swayAmp: 0.35 + Math.random() * 0.65,
                phase: Math.random() * MathConstants.TWO_PI
            }
        };
    };

    let updateCosmicParticle = function(i, multiplier, time, hasTwinkle, trebleEnergy) {
        let c = cosmicState[i];
        if (!c) {
            initCosmicParticle(i, true);
            c = cosmicState[i];
        }

        let p1 = c.p1;
        let p2 = c.p2;

        // 1. Energía de audio reactiva (808s, bombos y drops)
        let bassHit = Math.max(0, multiplier - 1.0); // 0.0 en reposo, 0.4 - 1.8 en drops/808s
        
        // Aceleración reactiva al beat (Velocidad de desplazamiento rápida con el ritmo)
        let speedBoostFactor = 1.0 + Math.pow(bassHit, 1.15) * (beatSpeedMult * 3.2);
        let activeSpeed = speedMult * speedBoostFactor;

        // Impulso cinético adicional en ráfagas de bajo para que salgan disparadas con velocidad
        let kineticKick = bassHit * (beatSpeedMult * 2.5);

        // Micro-vibración y centelleo con agudos/hi-hats (platillos de Trap, hi-hat rolls y cajas)
        let trebleVibe = (trebleEnergy && trebleEnergy > 0.35) 
            ? (trebleEnergy - 0.35) * Math.sin(time * 26.0 + i) * 3.2 
            : 0;

        // --- Actualización de la posición base en reposo (Deriva orgánica Zero-G acelerada con el beat) ---
        p1.x += (p1.vx * (1.0 + kineticKick) + Math.sin(time * p1.swaySpeed + p1.phase) * (p1.swayAmp * 0.35)) * activeSpeed;
        p1.y += (p1.vy * (1.0 + kineticKick) + Math.cos(time * p1.swaySpeed * 0.85 + p1.phase) * (p1.swayAmp * 0.28)) * activeSpeed;
        p1.z += (p1.vz * (1.0 + kineticKick * 1.2) + Math.sin(time * 0.35 + p1.phase) * 0.18) * activeSpeed;

        // Envoltura toroidal suave en los límites del espacio 3D
        if (p1.y > 155) { p1.y = -155; p1.x = (Math.random() - 0.5) * 440; }
        if (p1.y < -155) { p1.y = 155; p1.x = (Math.random() - 0.5) * 440; }
        if (p1.x > 230) p1.x = -230;
        if (p1.x < -230) p1.x = 230;
        if (p1.z > 165) p1.z = -130;
        if (p1.z < -135) p1.z = 160;

        // --- Posición visual renderizada para p1 ---
        let renderX1 = p1.x + trebleVibe;
        let renderY1 = p1.y + trebleVibe * 0.5;
        let renderZ1 = p1.z;

        // Opción habilitable: Respiración Cósmica & Zoom 3D (Expansión radial elástica hacia afuera)
        if (isCosmicPulseEnabled) {
            let r1 = Math.sqrt(p1.x * p1.x + p1.y * p1.y) || 1.0;
            let kickPulse = Math.pow(bassHit, 1.15) * 16.0;
            renderX1 += (p1.x / r1) * kickPulse;
            renderY1 += (p1.y / r1) * kickPulse;
            renderZ1 += (bassHit * 14.0); // Se acerca al plano de la cámara, agrandándose en perspectiva 3D
        }

        // --- Actualización de p2 (segundo plano complementario) ---
        p2.x += (p2.vx * (1.0 + kineticKick) + Math.sin(time * p2.swaySpeed + p2.phase + 1.5) * (p2.swayAmp * 0.35)) * activeSpeed;
        p2.y += (p2.vy * (1.0 + kineticKick) + Math.cos(time * p2.swaySpeed * 0.85 + p2.phase + 1.5) * (p2.swayAmp * 0.28)) * activeSpeed;
        p2.z += (p2.vz * (1.0 + kineticKick * 1.2) + Math.sin(time * 0.35 + p2.phase + 1.5) * 0.18) * activeSpeed;

        if (p2.y > 155) { p2.y = -155; p2.x = (Math.random() - 0.5) * 440; }
        if (p2.y < -155) { p2.y = 155; p2.x = (Math.random() - 0.5) * 440; }
        if (p2.x > 230) p2.x = -230;
        if (p2.x < -230) p2.x = 230;
        if (p2.z > 165) p2.z = -130;
        if (p2.z < -135) p2.z = 160;

        let renderX2 = p2.x - trebleVibe;
        let renderY2 = p2.y - trebleVibe * 0.5;
        let renderZ2 = p2.z;

        if (isCosmicPulseEnabled) {
            let r2 = Math.sqrt(p2.x * p2.x + p2.y * p2.y) || 1.0;
            let kickPulse = Math.pow(bassHit, 1.15) * 16.0;
            renderX2 += (p2.x / r2) * kickPulse;
            renderY2 += (p2.y / r2) * kickPulse;
            renderZ2 += (bassHit * 14.0);
        }

        applyDirectPosition(i, renderX1, renderY1, renderZ1, renderX2, renderY2, renderZ2);
    };

    // --- Modo Cilindro 3D (Rotación Cilíndrica Envolvente a lo Ancho) ---
    let createSingleCylinderParticle = function(randomSpread = true) {
        let x = (Math.random() - 0.5) * 540;
        let y = (Math.random() - 0.5) * 280;
        let baseRadius = 45 + Math.pow(Math.random(), 1.15) * 115;
        let angle = Math.random() * MathConstants.TWO_PI;
        let speedVar = 0.75 + Math.random() * 0.55;
        let rotSpeed = (0.75 + Math.random() * 0.75) * (Math.random() < 0.2 ? -1 : 1);
        let driftSpeed = (0.20 + Math.random() * 0.40) * (Math.random() < 0.5 ? 1 : -1);
        let depthTilt = (Math.random() - 0.5) * 0.08;
        let waveFreq = 0.012 + Math.random() * 0.008;
        let waveAmp = 4 + Math.random() * 7;
        return {
            x: x,
            y: y,
            baseRadius: baseRadius,
            angle: angle,
            speedVar: speedVar,
            rotSpeed: rotSpeed,
            driftSpeed: driftSpeed,
            depthTilt: depthTilt,
            waveFreq: waveFreq,
            waveAmp: waveAmp
        };
    };

    let initCylinderParticle = function(i, randomSpread = true) {
        cylinderState[i] = {
            p1: createSingleCylinderParticle(randomSpread),
            p2: createSingleCylinderParticle(randomSpread)
        };
    };

    let updateSingleCylinder = function(p, multiplier, time) {
        let bassBoost = Math.max(0, multiplier - 0.92);
        let effRotSpeed = p.rotSpeed;

        if (currentDirection === 'forward') {
            effRotSpeed = Math.abs(p.rotSpeed) * 1.35;
        } else if (currentDirection === 'backward') {
            effRotSpeed = -Math.abs(p.rotSpeed) * 1.35;
        }

        let rotDelta = (effRotSpeed + (effRotSpeed >= 0 ? 1 : -1) * bassBoost * 0.85) * 0.024 * speedMult;
        p.angle = (p.angle + rotDelta) % MathConstants.TWO_PI;

        let r = p.baseRadius * (1.0 + bassBoost * 0.32);
        let finalX = p.x;
        let finalY = p.y;
        let finalZ = 0;

        if (currentDirection === 'right') {
            // Flujo continuo hacia la derecha atravesando la pantalla
            let moveSpeed = (1.4 + p.speedVar * 1.3 + bassBoost * 1.8) * speedMult;
            p.x += moveSpeed;
            if (p.x > 280) {
                p.x = -280;
                p.angle = Math.random() * MathConstants.TWO_PI;
            }
            finalX = p.x;
            finalY = Math.sin(p.angle) * r + Math.sin(time * 1.5 + p.x * p.waveFreq) * p.waveAmp;
            finalZ = Math.cos(p.angle) * (r * 0.92) + (p.x * p.depthTilt);

        } else if (currentDirection === 'left') {
            // Flujo continuo hacia la izquierda atravesando la pantalla
            let moveSpeed = (1.4 + p.speedVar * 1.3 + bassBoost * 1.8) * speedMult;
            p.x -= moveSpeed;
            if (p.x < -280) {
                p.x = 280;
                p.angle = Math.random() * MathConstants.TWO_PI;
            }
            finalX = p.x;
            finalY = Math.sin(p.angle) * r + Math.sin(time * 1.5 + p.x * p.waveFreq) * p.waveAmp;
            finalZ = Math.cos(p.angle) * (r * 0.92) + (p.x * p.depthTilt);

        } else if (currentDirection === 'top') {
            // Flujo continuo hacia arriba atravesando la pantalla
            let moveSpeed = (1.3 + p.speedVar * 1.2 + bassBoost * 1.6) * speedMult;
            p.y += moveSpeed;
            if (p.y > 165) {
                p.y = -165;
                p.angle = Math.random() * MathConstants.TWO_PI;
            }
            finalX = p.x + Math.sin(p.angle) * (r * 0.35);
            finalY = p.y;
            finalZ = Math.cos(p.angle) * (r * 0.92) + (p.x * p.depthTilt);

        } else if (currentDirection === 'bottom') {
            // Flujo continuo hacia abajo atravesando la pantalla
            let moveSpeed = (1.3 + p.speedVar * 1.2 + bassBoost * 1.6) * speedMult;
            p.y -= moveSpeed;
            if (p.y < -165) {
                p.y = 165;
                p.angle = Math.random() * MathConstants.TWO_PI;
            }
            finalX = p.x + Math.sin(p.angle) * (r * 0.35);
            finalY = p.y;
            finalZ = Math.cos(p.angle) * (r * 0.92) + (p.x * p.depthTilt);

        } else if (currentDirection === 'forward') {
            // Rotación frontal envolvente proyectándose hacia la cámara
            p.x += p.driftSpeed * 0.6 * speedMult;
            if (p.x > 275) p.x = -275;
            if (p.x < -275) p.x = 275;
            finalX = p.x;
            finalY = Math.sin(p.angle) * r + Math.sin(time * 1.5 + p.x * p.waveFreq) * p.waveAmp;
            finalZ = Math.cos(p.angle) * (r * 0.95) + (bassBoost * 18);

        } else if (currentDirection === 'backward') {
            // Rotación inversa hacia el fondo
            p.x += p.driftSpeed * 0.6 * speedMult;
            if (p.x > 275) p.x = -275;
            if (p.x < -275) p.x = 275;
            finalX = p.x;
            finalY = Math.sin(p.angle) * r + Math.sin(time * 1.5 + p.x * p.waveFreq) * p.waveAmp;
            finalZ = Math.cos(p.angle) * (r * 0.95) - (bassBoost * 18);

        } else {
            // 'center': Por defecto (como está ahora) - flujo orgánico cilíndrico balanceado
            p.x += p.driftSpeed * speedMult;
            if (p.x > 275) p.x = -275;
            if (p.x < -275) p.x = 275;
            finalX = p.x;
            finalY = Math.sin(p.angle) * r + Math.sin(time * 1.5 + p.x * p.waveFreq) * p.waveAmp;
            finalZ = Math.cos(p.angle) * (r * 0.92) + (p.x * p.depthTilt);
        }

        return { x: finalX, y: finalY, z: finalZ };
    };

    let updateCylinderParticle = function(i, multiplier, time) {
        let c = cylinderState[i];
        if (!c) {
            initCylinderParticle(i, true);
            c = cylinderState[i];
        }

        let pos1 = updateSingleCylinder(c.p1, multiplier, time);
        let pos2 = updateSingleCylinder(c.p2, multiplier, time);

        applyDirectPosition(i, pos1.x, pos1.y, pos1.z, pos2.x, pos2.y, pos2.z);
    };

    // --- Flujo Direccional (Salida por los 4 lados de la pantalla) ---
    let createSingleDirParticle = function(dir, randomSpread) {
        let p = {
            x: 0,
            y: 0,
            z: (Math.random() - 0.5) * 80,
            speed: 0.95 + Math.random() * 1.15,
            swaySpeed: 1.1 + Math.random() * 1.3,
            swayAmp: 0.7 + Math.random() * 0.9,
            swayOffset: Math.random() * MathConstants.TWO_PI
        };

        if (dir === 'bottom') {
            p.x = (Math.random() - 0.5) * 440;
            p.y = randomSpread ? ((Math.random() - 0.5) * 290) : (-145 - Math.random() * 25);
        } else if (dir === 'top') {
            p.x = (Math.random() - 0.5) * 440;
            p.y = randomSpread ? ((Math.random() - 0.5) * 290) : (145 + Math.random() * 25);
        } else if (dir === 'left') {
            p.x = randomSpread ? ((Math.random() - 0.5) * 460) : (-230 - Math.random() * 30);
            p.y = (Math.random() - 0.5) * 280;
        } else if (dir === 'right') {
            p.x = randomSpread ? ((Math.random() - 0.5) * 460) : (230 + Math.random() * 30);
            p.y = (Math.random() - 0.5) * 280;
        }
        return p;
    };

    let initDirectionalParticle = function(i, randomSpread = true) {
        directionalState[i] = {
            p1: createSingleDirParticle(currentDirection, randomSpread),
            p2: createSingleDirParticle(currentDirection, randomSpread)
        };
    };

    let updateDirectionalParticle = function(i, multiplier, time) {
        let s = directionalState[i];
        if (!s) {
            initDirectionalParticle(i, true);
            s = directionalState[i];
        }

        let p1 = s.p1;
        let p2 = s.p2;

        let x1, y1, z1, x2, y2, z2;

        if (currentDirection === 'bottom') {
            p1.y += (p1.speed + multiplier * 2.3) * speedMult;
            x1 = p1.x + Math.sin(time * p1.swaySpeed + p1.swayOffset) * (p1.swayAmp * 12);
            y1 = p1.y;
            z1 = p1.z + Math.cos(time * 0.8 + p1.swayOffset) * 4;
            if (p1.y > 155) {
                p1.y = -145 - Math.random() * 20;
                p1.x = (Math.random() - 0.5) * 440;
                p1.z = (Math.random() - 0.5) * 80;
            }

            p2.y += (p2.speed + multiplier * 2.3) * speedMult;
            x2 = p2.x + Math.sin(time * p2.swaySpeed + p2.swayOffset) * (p2.swayAmp * 12);
            y2 = p2.y;
            z2 = p2.z + Math.cos(time * 0.8 + p2.swayOffset) * 4;
            if (p2.y > 155) {
                p2.y = -145 - Math.random() * 20;
                p2.x = (Math.random() - 0.5) * 440;
                p2.z = (Math.random() - 0.5) * 80;
            }
        } else if (currentDirection === 'top') {
            p1.y -= (p1.speed + multiplier * 2.3) * speedMult;
            x1 = p1.x + Math.sin(time * p1.swaySpeed + p1.swayOffset) * (p1.swayAmp * 12);
            y1 = p1.y;
            z1 = p1.z + Math.cos(time * 0.8 + p1.swayOffset) * 4;
            if (p1.y < -155) {
                p1.y = 145 + Math.random() * 20;
                p1.x = (Math.random() - 0.5) * 440;
                p1.z = (Math.random() - 0.5) * 80;
            }

            p2.y -= (p2.speed + multiplier * 2.3) * speedMult;
            x2 = p2.x + Math.sin(time * p2.swaySpeed + p2.swayOffset) * (p2.swayAmp * 12);
            y2 = p2.y;
            z2 = p2.z + Math.cos(time * 0.8 + p2.swayOffset) * 4;
            if (p2.y < -155) {
                p2.y = 145 + Math.random() * 20;
                p2.x = (Math.random() - 0.5) * 440;
                p2.z = (Math.random() - 0.5) * 80;
            }
        } else if (currentDirection === 'left') {
            p1.x += (p1.speed + multiplier * 2.7) * speedMult;
            x1 = p1.x;
            y1 = p1.y + Math.sin(time * p1.swaySpeed + p1.swayOffset) * (p1.swayAmp * 11);
            z1 = p1.z + Math.cos(time * 0.8 + p1.swayOffset) * 4;
            if (p1.x > 235) {
                p1.x = -230 - Math.random() * 25;
                p1.y = (Math.random() - 0.5) * 280;
                p1.z = (Math.random() - 0.5) * 80;
            }

            p2.x += (p2.speed + multiplier * 2.7) * speedMult;
            x2 = p2.x;
            y2 = p2.y + Math.sin(time * p2.swaySpeed + p2.swayOffset) * (p2.swayAmp * 11);
            z2 = p2.z + Math.cos(time * 0.8 + p2.swayOffset) * 4;
            if (p2.x > 235) {
                p2.x = -230 - Math.random() * 25;
                p2.y = (Math.random() - 0.5) * 280;
                p2.z = (Math.random() - 0.5) * 80;
            }
        } else if (currentDirection === 'right') {
            p1.x -= (p1.speed + multiplier * 2.7) * speedMult;
            x1 = p1.x;
            y1 = p1.y + Math.sin(time * p1.swaySpeed + p1.swayOffset) * (p1.swayAmp * 11);
            z1 = p1.z + Math.cos(time * 0.8 + p1.swayOffset) * 4;
            if (p1.x < -235) {
                p1.x = 230 + Math.random() * 25;
                p1.y = (Math.random() - 0.5) * 280;
                p1.z = (Math.random() - 0.5) * 80;
            }

            p2.x -= (p2.speed + multiplier * 2.7) * speedMult;
            x2 = p2.x;
            y2 = p2.y + Math.sin(time * p2.swaySpeed + p2.swayOffset) * (p2.swayAmp * 11);
            z2 = p2.z + Math.cos(time * 0.8 + p2.swayOffset) * 4;
            if (p2.x < -235) {
                p2.x = 230 + Math.random() * 25;
                p2.y = (Math.random() - 0.5) * 280;
                p2.z = (Math.random() - 0.5) * 80;
            }
        } else {
            x1 = p1.x; y1 = p1.y; z1 = p1.z;
            x2 = p2.x; y2 = p2.y; z2 = p2.z;
        }

        applyDirectPosition(i, x1, y1, z1, x2, y2, z2);
    };

    this.reseedParticles = function() {
        if (!Particles.particlesGeom || !Particles.particlesGeom.attributes || !Particles.particlesGeom.attributes.position) {
            return;
        }
        let count = Math.min(Config.maxParticleCount / 2, Math.max(1, Math.round(1200 * densityMult)));
        for (let i = 0; i < count; i++) {
            if (currentMode === 'cylinder') {
                initCylinderParticle(i, true);
            } else if (currentDirection !== 'center') {
                initDirectionalParticle(i, true);
            } else if (currentMode === 'vortex') {
                initVortexParticle(i, true);
            } else if (currentMode === 'cosmic') {
                initCosmicParticle(i, true);
            } else if (currentMode === 'supernova') {
                initSupernovaParticle(i, true);
            } else if (currentMode === 'embers') {
                initEmbersParticle(i, true);
            } else if (currentMode === 'rain') {
                initRainParticle(i, true);
            } else {
                particleData[i] = undefined;
                resetVelocity(i);
                let startZ = (particleLayer === 'spatial')
                    ? (-120 + Math.random() * (Config.cameraZPlane + 120))
                    : (Math.random() * Config.cameraZPlane);
                updatePosition(i, startZ, 0, false, true);
            }
        }
    };

    // --- Main Callback Loop ---
    this.updateParticles = function(spectrum, multiplier) {
        let isTriangle = typeof VisualizerModeManager !== "undefined" && VisualizerModeManager.getMode() === "triangle";
        let triangleParticles = (typeof TriangleSpectrum !== "undefined" && TriangleSpectrum.getShowParticles) ? TriangleSpectrum.getShowParticles() : true;
        let isPhonk = typeof VisualizerModeManager !== "undefined" && VisualizerModeManager.getMode() === "phonk";
        let phonkParticles = (typeof PhonkSpectrum !== "undefined" && PhonkSpectrum.getShowParticles) ? PhonkSpectrum.getShowParticles() : true;
        let isAura = typeof VisualizerModeManager !== "undefined" && VisualizerModeManager.getMode() === "aura";
        let auraParticles = (typeof AuraSpectrum !== "undefined" && AuraSpectrum.getShowParticles) ? AuraSpectrum.getShowParticles() : true;
        let isAvee = typeof VisualizerModeManager !== "undefined" && VisualizerModeManager.getMode() === "avee";
        let aveeParticles = (typeof AveeTriangleSpectrum !== "undefined" && AveeTriangleSpectrum.getShowParticles) ? AveeTriangleSpectrum.getShowParticles() : true;
        let isFire = typeof VisualizerModeManager !== "undefined" && VisualizerModeManager.getMode() === "fire";
        let fireParticles = (typeof FireSpectrum !== "undefined" && FireSpectrum.getShowParticles) ? FireSpectrum.getShowParticles() : true;
        let isFrost = typeof VisualizerModeManager !== "undefined" && VisualizerModeManager.getMode() === "frost";
        let frostParticles = (typeof FrostSpectrum !== "undefined" && FrostSpectrum.getShowParticles) ? FrostSpectrum.getShowParticles() : true;

        let shouldHide = (isTriangle && !triangleParticles) || 
                         (isPhonk && !phonkParticles) || 
                         (isAura && !auraParticles) ||
                         (isAvee && !aveeParticles) ||
                         (isFire && !fireParticles) ||
                         (isFrost && !frostParticles);

        if (shouldHide) {
            if (particleSystem && particleSystem.visible) particleSystem.visible = false;
            return;
        }

        if (!isParticlesEnabled || !particleSystem || !particleSystem.visible) return;

        occluderFramesSinceUpdate++;
        if (occluderFramesSinceUpdate > 3 && occluderMesh && occluderMesh.visible) {
            occluderMesh.visible = false;
        }

        let count = Math.min(Config.maxParticleCount / 2, Math.max(1, Math.round(1200 * densityMult)));
        let time = performance.now() * 0.001;

        let trebleEnergy = (spectrum && spectrum.length > 28) 
            ? ((spectrum[24] + spectrum[28] + spectrum[32]) / 3) 
            : multiplier;
        let hasTwinkle = trebleEnergy > 0.42;

        if (currentMode === 'cylinder') {
            for (let i = 0; i < count; i++) {
                updateCylinderParticle(i, multiplier, time);
            }
        } else if (currentDirection !== 'center') {
            for (let i = 0; i < count; i++) {
                updateDirectionalParticle(i, multiplier, time);
            }
        } else if (currentMode === 'vortex') {
            for (let i = 0; i < count; i++) {
                updateVortexParticle(i, multiplier, time);
            }
        } else if (currentMode === 'cosmic') {
            for (let i = 0; i < count; i++) {
                updateCosmicParticle(i, multiplier, time, hasTwinkle, trebleEnergy);
            }
        } else if (currentMode === 'supernova') {
            for (let i = 0; i < count; i++) {
                updateSupernovaParticle(i, multiplier, time);
            }
        } else if (currentMode === 'embers') {
            for (let i = 0; i < count; i++) {
                updateEmbersParticle(i, multiplier, time);
            }
        } else if (currentMode === 'rain') {
            for (let i = 0; i < count; i++) {
                updateRainParticle(i, multiplier, time);
            }
        } else {
            for (let i = 0; i < count; i++) {
                updatePosition(i, multiplier, time, hasTwinkle);
            }
        }

        if (Particles.particlesGeom && Particles.particlesGeom.attributes.position) {
            Particles.particlesGeom.attributes.position.needsUpdate = true;
        }
    };

    let updatePosition = function(i, multiplier, time, hasTwinkle, ignoreSpeed) {
        if (!Particles.particlesGeom || !Particles.particlesGeom.attributes || !Particles.particlesGeom.attributes.position) return;
        let data = particleData[i];
        if (data === undefined) return;

        let speed = ignoreSpeed ? 1 : data.getSpeed();
        let adjustedSpeed = Math.max(speed * multiplier, Config.particleBaseSpeed) * speedMult;

        let ampMult = (Config.particlePhaseAmplitudeMultMax - Config.particlePhaseAmplitudeMultMin) * multiplier
                + Config.particlePhaseAmplitudeMultMin;
        let phaseX = Math.sin(MathConstants.TWO_PI * data.getPhase().x) * data.getPhaseAmplitude().x * ampMult;
        let phaseY = Math.sin(MathConstants.TWO_PI * data.getPhase().y) * data.getPhaseAmplitude().y * ampMult;

        let baseIndex = VERTEX_SIZE * i;
        let posArray = Particles.particlesGeom.attributes.position.array;
        let x = posArray[baseIndex + 0];
        let y = posArray[baseIndex + 1];
        let z = posArray[baseIndex + 2];

        // 'tunnel': Túnel Clásico Trap Nation hacia adelante
        x += data.getTrajectory().x * adjustedSpeed + phaseX;
        y += data.getTrajectory().y * adjustedSpeed + phaseY;
        z += adjustedSpeed;

        if (z + Config.particleDespawnBuffer > Config.cameraZPlane) {
            despawnParticle(i);
        } else {
            applyPosition(i, x, y, z);
        }

        let speedPhaseMult = (Config.particlePhaseSpeedMultMax - Config.particlePhaseSpeedMultMin) * multiplier
                + Config.particlePhaseSpeedMultMin;
        data.augmentPhase(
            data.getPhaseSpeed().x * speedPhaseMult,
            data.getPhaseSpeed().y * speedPhaseMult
        );
    };

    let initializeParticles = function() {
        let posArr = new Float32Array(Config.maxParticleCount * VERTEX_SIZE);
        let sizeArr = new Float32Array(Config.maxParticleCount);
        let alphaArr = new Float32Array(Config.maxParticleCount);
        let rotArr = new Float32Array(Config.maxParticleCount);

        particleSystem.geometry.addAttribute("position", new THREE.BufferAttribute(posArr, 3));
        particleSystem.geometry.addAttribute("size", new THREE.BufferAttribute(sizeArr, 1));
        particleSystem.geometry.addAttribute("alpha", new THREE.BufferAttribute(alphaArr, 1));
        particleSystem.geometry.addAttribute("rotation", new THREE.BufferAttribute(rotArr, 1));

        for (let i = 0; i < Config.maxParticleCount / 2; i++) {
            applyPosition(i, 0, 0, 0);
            baseSizes[i] = Util.random(Config.particleSizeMin, Config.particleSizeMax);
            applyMirroredValue(alphaArr, i, Util.random(Config.particleOpacityMin, Config.particleOpacityMax));
            resetVelocity(i);
        }

        Particles.updateSizes();
        Particles.updateAvatarRotations();
        Particles.updateDensity();

        for (let i = 0; i < Config.maxParticleCount / 2; i++) {
            let startZ = (particleLayer === 'spatial' && currentMode === 'tunnel')
                ? (-120 + Math.random() * (Config.cameraZPlane + 120))
                : (Math.random() * Config.cameraZPlane);
            updatePosition(i, startZ, 0, false, true);
        }
    };

    let despawnParticle = function(i) {
        resetPosition(i);
        particleData[i] = undefined;
        resetVelocity(i);
    };

    let resetPosition = function(i) {
        if (currentMode === 'embers') {
            // En modo brasas, reaparecen en la parte inferior
            applyPosition(i, (Math.random() - 0.5) * 160, -140, (Math.random() - 0.5) * 80);
        } else if (currentMode === 'rain') {
            // En modo lluvia melancólica, reaparecen en la parte superior
            applyPosition(i, (Math.random() - 0.5) * 440, 145, (Math.random() - 0.5) * 85);
        } else if (currentMode === 'cosmic') {
            applyPosition(i, (Math.random() - 0.5) * 440, (Math.random() - 0.5) * 280, -120 + Math.random() * 240);
        } else if (particleLayer === 'spatial') {
            // En modo 3D espacial inmersivo: nacen en el fondo profundo detrás del sujeto (Z negativo)
            let spawnZ = -80 - Math.random() * 80; // Entre -80 y -160
            applyPosition(i, 0, 0, spawnZ);
        } else {
            applyPosition(i, 0, 0, 0);
        }
    };

    let resetVelocity = function(i) {
        let r = Util.random(Config.particleRadiusMin, Config.particleRadiusMax);
        let theta = Math.PI * Math.random() - Math.PI / 2;
        let trajectory = new THREE.Vector2(
            r * Math.cos(theta) / Config.cameraZPlane,
            r * Math.sin(theta) / Config.cameraZPlane
        );
        
        let speed = Util.random(Config.particleSpeedMultMin, Config.particleSpeedMultMax);

        let phaseAmp = new THREE.Vector2(
            Util.random(Config.particlePhaseAmplitudeMin, Config.particlePhaseAmplitudeMax),
            Util.random(Config.particlePhaseAmplitudeMin, Config.particlePhaseAmplitudeMax)
        );

        let phaseSpeed = new THREE.Vector2(
            Util.random(Config.particlePhaseSpeedMin, Config.particlePhaseSpeedMax),
            Util.random(Config.particlePhaseSpeedMin, Config.particlePhaseSpeedMax)
        );

        particleData[i] = new ParticleData(trajectory, speed, phaseAmp, phaseSpeed);
    };

    this.updateSizes = function() {
        if (!this.particlesGeom || !this.particlesGeom.attributes || !this.particlesGeom.attributes.size) return;
        let modeMult = (currentMode === 'rain') ? 1.4 : (currentMode === 'cosmic' ? 1.25 : 1.0);
        let shapeMult = (currentShape === 'avatar') ? 2.5 : (currentShape === 'bokeh' ? 1.85 : 1.0);
        let maxHalf = Config.maxParticleCount / 2;
        let activeHalf = Math.min(maxHalf, Math.max(1, Math.round(1200 * densityMult)));
        for (let i = 0; i < maxHalf; i++) {
            if (i < activeHalf) {
                applyMirroredValue(this.particlesGeom.attributes.size.array, i,
                        (baseSizes[i] || 10) * Util.getResolutionMultiplier() * sizeMult * modeMult * shapeMult);
            } else {
                applyMirroredValue(this.particlesGeom.attributes.size.array, i, 0.0);
            }
        }
        this.particlesGeom.attributes.size.needsUpdate = true;
    };

    this.updateDensity = function() {
        if (!this.particlesGeom || !this.particlesGeom.attributes || !this.particlesGeom.attributes.alpha || !this.particlesGeom.attributes.size) return;
        let alphaAttr = this.particlesGeom.attributes.alpha;
        let sizeAttr = this.particlesGeom.attributes.size;
        let alphaArr = alphaAttr.array;
        let sizeArr = sizeAttr.array;
        let maxHalf = Config.maxParticleCount / 2;
        let activeHalf = Math.min(maxHalf, Math.max(1, Math.round(1200 * densityMult)));
        let modeMult = (currentMode === 'rain') ? 1.4 : (currentMode === 'cosmic' ? 1.25 : 1.0);
        let shapeMult = (currentShape === 'avatar') ? 2.5 : (currentShape === 'bokeh' ? 1.85 : 1.0);

        for (let i = 0; i < maxHalf; i++) {
            if (i < activeHalf) {
                applyMirroredValue(alphaArr, i, Util.random(Config.particleOpacityMin, Config.particleOpacityMax));
                applyMirroredValue(sizeArr, i, (baseSizes[i] || 10) * Util.getResolutionMultiplier() * sizeMult * modeMult * shapeMult);
            } else {
                applyMirroredValue(alphaArr, i, 0.0);
                applyMirroredValue(sizeArr, i, 0.0);
            }
        }
        alphaAttr.needsUpdate = true;
        sizeAttr.needsUpdate = true;
    };

    let applyPosition = function(i, x, y, z) {
        if (!Particles.particlesGeom || !Particles.particlesGeom.attributes || !Particles.particlesGeom.attributes.position) return;
        let baseIndex = VERTEX_SIZE * i;
        applyMirroredValue(Particles.particlesGeom.attributes.position.array, baseIndex + 0, x, VERTEX_SIZE);
        applyMirroredValue(Particles.particlesGeom.attributes.position.array, baseIndex + 1, y, VERTEX_SIZE);
        applyMirroredValue(Particles.particlesGeom.attributes.position.array, baseIndex + 2, z, VERTEX_SIZE);
        Particles.particlesGeom.attributes.position.array[baseIndex + Config.maxParticleCount * (3 / 2)] *= -1;
    };

    let applyDirectPosition = function(i, x1, y1, z1, x2, y2, z2) {
        if (!Particles.particlesGeom || !Particles.particlesGeom.attributes || !Particles.particlesGeom.attributes.position) return;
        let baseIndex1 = VERTEX_SIZE * i;
        let baseIndex2 = VERTEX_SIZE * (i + Config.maxParticleCount / 2);
        let posArr = Particles.particlesGeom.attributes.position.array;
        posArr[baseIndex1 + 0] = x1;
        posArr[baseIndex1 + 1] = y1;
        posArr[baseIndex1 + 2] = z1;
        posArr[baseIndex2 + 0] = x2;
        posArr[baseIndex2 + 1] = y2;
        posArr[baseIndex2 + 2] = z2;
    };

    let applyMirroredValue = function(array, i, value, step = 1) {
        array[i] = value;
        array[i + step * Config.maxParticleCount / 2] = value;
    };

};
