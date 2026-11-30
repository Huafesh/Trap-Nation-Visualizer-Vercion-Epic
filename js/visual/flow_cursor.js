// FlowCursor: Puntero Caricatura Personalizado con Derrame de Flow Líquido 🔥💧
// Diseñado para Trap Nation Visualizer con física de fluidos, gotas cel-shaded,
// estiramiento/aplastamiento (squash & stretch), gotera viva al estar quieto y reactividad al beat.

let FlowCursor = new function () {

    // Configuración y Estado
    let enabled = true;
    let currentStyle = 'glove'; // 'glove' (Trap Glove 🧤), 'flame' (Fuego Molten 🔥), 'slime' (Toxic Drip 🧪)
    let intensity = 'normal';   // 'chill', 'normal', 'heavy'
    let beatReactivity = true;

    // Colores dinámicos del tema activo
    let themeColors = {
        primary: '#fffc00',
        secondary: '#ff4800',
        glow: 'rgba(255, 252, 0, 0.7)'
    };

    // Canvas de renderizado para el goteo y efectos
    let canvas = null;
    let ctx = null;
    let dpr = 1;
    let width = 0;
    let height = 0;
    let isTouchDevice = false;

    // Estado del mouse
    let mouse = {
        x: -999,
        y: -999,
        lastX: -999,
        lastY: -999,
        vx: 0,
        vy: 0,
        speed: 0,
        isDown: false,
        isHovering: false,
        isInside: false,
        lastMoveTime: 0
    };

    // Gotera viva en la punta del cursor cuando está quieto / pausado
    let tipDroplet = {
        size: 1.5,
        wobble: 0,
        maxSize: 6.2,
        growing: true
    };

    // Distancia acumulada para desprendimiento de gotas al mover el mouse
    let distAccumulator = 0;

    // Pool de partículas de gotas
    const MAX_PARTICLES = 160;
    let particles = [];
    let splats = [];
    let sparks = [];

    // Loop de animación
    let animFrameId = null;
    let isRunning = false;
    let lastTime = performance.now();
    let currentBeatMultiplier = 1.0;

    /**
     * Inicialización del Puntero Flow
     */
    this.setUp = function () {
        // Detectar si es dispositivo táctil puro (smartphones/tablets sin ratón)
        isTouchDevice = window.matchMedia && window.matchMedia('(pointer: coarse)').matches && !window.matchMedia('(pointer: fine)').matches;
        if (isTouchDevice) {
            console.log('[FlowCursor] Dispositivo táctil detectado. Puntero flow desactivado en pantalla táctil.');
            return;
        }

        // Cargar preferencias guardadas
        let savedEnabled = localStorage.getItem('tn_flow_cursor_enabled');
        enabled = savedEnabled !== null ? (savedEnabled === 'true') : true;

        let savedStyle = localStorage.getItem('tn_flow_cursor_style');
        if (savedStyle && ['glove', 'flame', 'slime'].includes(savedStyle)) {
            currentStyle = savedStyle;
        }

        let savedIntensity = localStorage.getItem('tn_flow_cursor_intensity');
        if (savedIntensity && ['chill', 'normal', 'heavy'].includes(savedIntensity)) {
            intensity = savedIntensity;
        }

        let savedBeat = localStorage.getItem('tn_flow_cursor_beat');
        beatReactivity = savedBeat !== null ? (savedBeat === 'true') : true;

        // Crear o enlazar el canvas overlay
        createCanvasOverlay();

        // Inicializar partículas pre-asignadas
        initParticlePool();

        // Enlazar listeners del mouse
        bindEvents();

        // Sincronizar colores iniciales con el tema
        this.syncThemeColors();

        // Aplicar estado CSS
        this.applyCursorStyles();

        // Iniciar loop de renderizado
        startLoop();

        // Registrar callback en el renderizador de audio para reactividad a los bajos
        if (typeof Callbacks !== 'undefined' && Callbacks.addCallback) {
            Callbacks.addCallback(audioBeatCallback, Priority.LAST);
        }

        console.log('[FlowCursor] 🔥 Puntero Flow Caricatura activado con goteo físico.');
    };

    /**
     * Crea el canvas de superposición para los efectos de goteo
     */
    function createCanvasOverlay() {
        canvas = document.getElementById('cursor-flow-canvas');
        if (!canvas) {
            canvas = document.createElement('canvas');
            canvas.id = 'cursor-flow-canvas';
            canvas.style.position = 'fixed';
            canvas.style.top = '0';
            canvas.style.left = '0';
            canvas.style.width = '100vw';
            canvas.style.height = '100vh';
            canvas.style.pointerEvents = 'none';
            canvas.style.zIndex = '99999';
            document.body.appendChild(canvas);
        }

        ctx = canvas.getContext('2d', { alpha: true });
        updateCanvasSize();

        window.addEventListener('resize', () => {
            updateCanvasSize();
        });
    }

    function updateCanvasSize() {
        if (!canvas) return;
        dpr = window.devicePixelRatio || 1;
        width = window.innerWidth;
        height = window.innerHeight;
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
        if (ctx) {
            ctx.scale(dpr, dpr);
        }
    }

    /**
     * Inicializa el pool de partículas
     */
    function initParticlePool() {
        particles = [];
        for (let i = 0; i < MAX_PARTICLES; i++) {
            particles.push({
                active: false,
                x: 0,
                y: 0,
                vx: 0,
                vy: 0,
                radius: 4,
                color: '#fffc00',
                secondaryColor: '#ff4800',
                gravity: 0.28,
                drag: 0.98,
                life: 0,
                maxLife: 60,
                stretch: 1.0,
                isSpark: false
            });
        }
    }

    /**
     * Genera una gota activa desde el pool
     */
    function spawnDroplet(x, y, vx, vy, radius, options = {}) {
        if (!enabled) return;

        let p = particles.find(item => !item.active);
        if (!p) return; // Pool lleno

        p.active = true;
        p.x = x;
        p.y = y;
        p.vx = vx;
        p.vy = vy;
        p.radius = radius;
        p.color = options.color || themeColors.primary;
        p.secondaryColor = options.secondaryColor || themeColors.secondary;
        p.gravity = options.gravity || 0.28;
        p.drag = options.drag || 0.98;
        p.life = 0;
        p.maxLife = options.maxLife || (50 + Math.random() * 30);
        p.isSpark = options.isSpark || false;

        // Asegurar que el loop esté corriendo
        startLoop();
    }

    /**
     * Spawnea un impacto o splat caricaturesco
     */
    function spawnSplat(x, y, radius, color) {
        if (splats.length > 25) splats.shift();
        splats.push({
            x: x,
            y: y,
            radius: radius * 1.4,
            maxRadius: radius * 2.2,
            color: color,
            life: 0,
            maxLife: 14
        });
    }

    /**
     * Spawnea chispas cósmicas / estrellas de impacto al hacer clic
     */
    function spawnComicBurst(x, y) {
        let count = 8;
        for (let i = 0; i < count; i++) {
            let angle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.5;
            let speed = 3.5 + Math.random() * 4.5;
            let vx = Math.cos(angle) * speed;
            let vy = Math.sin(angle) * speed * 0.7 - 2.2;
            let radius = 2.5 + Math.random() * 2.5;

            spawnDroplet(x, y, vx, vy, radius, {
                color: Math.random() > 0.3 ? themeColors.primary : '#ffffff',
                secondaryColor: themeColors.secondary,
                gravity: 0.32,
                maxLife: 40 + Math.random() * 20
            });
        }

        // Chispas de acción estilo cómic
        for (let j = 0; j < 3; j++) {
            let angle = Math.random() * Math.PI * 2;
            let dist = 12 + Math.random() * 18;
            sparks.push({
                x: x + Math.cos(angle) * dist,
                y: y + Math.sin(angle) * dist,
                size: 6 + Math.random() * 4,
                rotation: Math.random() * Math.PI,
                life: 0,
                maxLife: 10,
                color: themeColors.primary
            });
        }
    }

    /**
     * Enlaza eventos del puntero
     */
    function bindEvents() {
        window.addEventListener('mousemove', onMouseMove, { passive: true });
        window.addEventListener('pointermove', onMouseMove, { passive: true });
        window.addEventListener('mousedown', onMouseDown, { passive: true });
        window.addEventListener('mouseup', onMouseUp, { passive: true });

        document.addEventListener('mouseleave', () => {
            mouse.isInside = false;
        });

        document.addEventListener('mouseenter', () => {
            mouse.isInside = true;
        });

        // Detección de elementos interactivos (hover state para cambiar aspecto)
        document.addEventListener('mouseover', (e) => {
            if (!e.target) return;
            let isInteractive = e.target.closest(
                'button, a, input, select, label, [role="button"], .clickable, .btn, .btn-player, .btn-dock-action, .settings-nav-item, .atmosphere-chip, .viz-mode-card, .title-mode-card, .slider-toggle, .custom-slider, .theme-pill, .atmo-swatch-btn, .color-swatch-item, .playlist-song-row'
            );
            mouse.isHovering = !!isInteractive;
        }, { passive: true });
    }

    function onMouseMove(e) {
        let now = performance.now();
        let dt = Math.max(1, now - mouse.lastMoveTime);
        mouse.lastMoveTime = now;

        if (mouse.x < 0) {
            mouse.x = e.clientX;
            mouse.y = e.clientY;
            mouse.lastX = e.clientX;
            mouse.lastY = e.clientY;
        } else {
            mouse.lastX = mouse.x;
            mouse.lastY = mouse.y;
            mouse.x = e.clientX;
            mouse.y = e.clientY;
        }

        mouse.isInside = true;

        // Calcular velocidad y rapidez del mouse
        let dx = mouse.x - mouse.lastX;
        let dy = mouse.y - mouse.lastY;
        mouse.vx = (dx / dt) * 16.6;
        mouse.vy = (dy / dt) * 16.6;
        mouse.speed = Math.hypot(mouse.vx, mouse.vy);

        // Distancia acumulada para goteo al mover
        let dist = Math.hypot(dx, dy);
        distAccumulator += dist;

        // Intervalo de goteo según la intensidad
        let interval = 28;
        if (intensity === 'chill') interval = 45;
        if (intensity === 'heavy') interval = 16;

        // Si la música está golpeando fuerte el bajo, gotea más seguido
        if (beatReactivity && currentBeatMultiplier > 1.25) {
            interval = Math.max(10, interval * 0.65);
        }

        if (distAccumulator >= interval) {
            distAccumulator = 0;
            let tip = getCursorTip();
            // Desprender gota en movimiento
            let dropVx = mouse.vx * 0.22 + (Math.random() - 0.5) * 1.2;
            let dropVy = Math.max(1.1, mouse.vy * 0.18 + Math.random() * 1.4 + 0.8);
            let dropRadius = 3.2 + Math.random() * 2.6;

            spawnDroplet(tip.x, tip.y, dropVx, dropVy, dropRadius);
        }

        // Si se mueve muy rápido (flick / latigazo), lanzar gotas extra por inercia
        if (mouse.speed > 18 && Math.random() > 0.5) {
            let tip = getCursorTip();
            let flingVx = mouse.vx * 0.35 + (Math.random() - 0.5) * 2;
            let flingVy = mouse.vy * 0.35 + (Math.random() - 0.5) * 2;
            spawnDroplet(tip.x, tip.y, flingVx, flingVy, 2.2 + Math.random() * 2.0);
        }

        startLoop();
    }

    function onMouseDown(e) {
        mouse.isDown = true;
        let tip = getCursorTip();
        spawnComicBurst(tip.x, tip.y);
        startLoop();
    }

    function onMouseUp(e) {
        mouse.isDown = false;
    }

    /**
     * Calcula la posición exacta de la punta del cursor según el estilo activo
     */
    function getCursorTip() {
        let x = mouse.x;
        let y = mouse.y;

        // Hotspot del cursor relativo al punto de agarre (donde cae la gota)
        if (currentStyle === 'glove') {
            return { x: x + 4, y: y + 8 };
        } else if (currentStyle === 'flame') {
            return { x: x + 4, y: y + 6 };
        } else {
            // slime
            return { x: x + 4, y: y + 7 };
        }
    }

    /**
     * Callback de audio para reactividad con los bajos
     */
    function audioBeatCallback(spectrum, multiplier) {
        currentBeatMultiplier = multiplier || 1.0;

        // Si hay un drop sísmico o bajo fuerte, hacer reaccionar la gotera
        if (enabled && beatReactivity && currentBeatMultiplier > 1.35 && mouse.isInside) {
            // Sube el tamaño de la gota que está colgando en la punta
            tipDroplet.size = Math.min(tipDroplet.maxSize, tipDroplet.size + 0.4);

            // De vez en cuando desprender una micro-gota eléctrica en el drop
            if (Math.random() < 0.25) {
                let tip = getCursorTip();
                spawnDroplet(
                    tip.x + (Math.random() - 0.5) * 4,
                    tip.y,
                    (Math.random() - 0.5) * 1.5,
                    2.0 + Math.random() * 1.8,
                    2.2 + Math.random() * 1.8,
                    { isSpark: true }
                );
            }
        }
    }

    /**
     * Actualiza y sincroniza los colores con el tema activo de Trap Nation
     */
    this.syncThemeColors = function () {
        if (typeof ThemePresets !== 'undefined' && ThemePresets.getCurrentTheme) {
            let cur = ThemePresets.getCurrentTheme();
            if (cur) {
                themeColors.primary = cur.primary || '#fffc00';
                themeColors.secondary = cur.secondary || '#ff4800';
                themeColors.glow = cur.glow || 'rgba(255, 252, 0, 0.7)';
            }
        } else {
            // Leer desde variables CSS de :root
            let rootStyle = getComputedStyle(document.documentElement);
            let p = rootStyle.getPropertyValue('--primary-color').trim();
            let s = rootStyle.getPropertyValue('--secondary-color').trim();
            if (p) themeColors.primary = p;
            if (s) themeColors.secondary = s;
        }

        // Regenerar cursores SVG con los colores del tema
        this.applyCursorStyles();
    };

    /**
     * Genera el SVG del cursor caricatura dinámicamente y lo inyecta en variables CSS
     */
    this.applyCursorStyles = function () {
        if (isTouchDevice) return;

        document.body.classList.toggle('flow-cursor-active', enabled);

        if (!enabled) return;

        let primary = themeColors.primary || '#fffc00';
        let secondary = themeColors.secondary || '#ff4800';

        let defaultSvg = '';
        let pointerSvg = '';
        let activeSvg = '';

        if (currentStyle === 'glove') {
            defaultSvg = generateGloveSvg(primary, secondary, false, false);
            pointerSvg = generateGloveSvg(primary, secondary, true, false);
            activeSvg = generateGloveSvg(primary, secondary, false, true);
        } else if (currentStyle === 'flame') {
            defaultSvg = generateFlameSvg(primary, secondary, false, false);
            pointerSvg = generateFlameSvg(primary, secondary, true, false);
            activeSvg = generateFlameSvg(primary, secondary, false, true);
        } else {
            // slime
            defaultSvg = generateSlimeSvg(primary, secondary, false, false);
            pointerSvg = generateSlimeSvg(primary, secondary, true, false);
            activeSvg = generateSlimeSvg(primary, secondary, false, true);
        }

        let defUri = 'data:image/svg+xml;utf8,' + encodeURIComponent(defaultSvg.replace(/\s+/g, ' ').trim());
        let ptrUri = 'data:image/svg+xml;utf8,' + encodeURIComponent(pointerSvg.replace(/\s+/g, ' ').trim());
        let actUri = 'data:image/svg+xml;utf8,' + encodeURIComponent(activeSvg.replace(/\s+/g, ' ').trim());

        let hX = 5, hY = 3;
        if (currentStyle === 'flame') { hX = 4; hY = 2; }
        else if (currentStyle === 'slime') { hX = 4; hY = 3; }

        document.documentElement.style.setProperty('--flow-cursor-default', `url("${defUri}") ${hX} ${hY}, auto`);
        document.documentElement.style.setProperty('--flow-cursor-pointer', `url("${ptrUri}") ${hX} ${hY}, pointer`);
        document.documentElement.style.setProperty('--flow-cursor-active', `url("${actUri}") ${hX} ${hY}, auto`);
    };

    // ==========================================
    // Generadores SVG Vectoriales Estilo Cartoon
    // ==========================================

    function generateGloveSvg(primary, secondary, isHover, isActive) {
        let scale = isActive ? 'transform="scale(0.92) translate(1, 1)"' : '';
        return `<svg xmlns="http://www.w3.org/2000/svg" width="38" height="38" viewBox="0 0 38 38" fill="none">
  <defs>
    <filter id="c-shadow" x="-20%" y="-20%" width="150%" height="150%">
      <feDropShadow dx="1" dy="1.5" stdDeviation="1.2" flood-color="rgba(0,0,0,0.65)" />
    </filter>
  </defs>
  <g filter="url(#c-shadow)" ${scale}>
    ${isHover ? `
    <!-- Rayos de excitación caricaturescos -->
    <path d="M 2 2 L 0 0 M 6 0 L 6 -2 M 0 6 L -2 6" stroke="${primary}" stroke-width="2.4" stroke-linecap="round"/>
    <circle cx="1" cy="1" r="1.2" fill="#ffffff" />
    ` : ''}

    <!-- Muñequera del Guante -->
    <path d="M 17 26 C 18 28, 23 32, 27 30 C 29 28, 28 24, 25 23 Z" fill="#e2e8f0" stroke="#080910" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M 18 27 C 22 30, 26 29, 27 28" stroke="#94a3b8" stroke-width="1.6" stroke-linecap="round"/>

    <!-- Cuerpo del Guante y Dedos Plegados -->
    <path d="M 5 3 
             C 3.5 3, 2.5 4.5, 3 6.5 
             L 7.5 17 
             C 5.5 18, 5 20.5, 6.5 22.5 
             C 8 24.5, 11 24.5, 13 23 
             C 13.5 25, 16.5 26.5, 19 24.5 
             C 21 23, 21.5 21, 21 19 
             C 22.5 18.5, 24 17, 23.5 15 
             C 23 12.5, 20.5 12, 18.5 12.5 
             L 13.5 12 
             L 9.5 5 
             C 8.5 3.5, 6.5 3, 5 3 Z" 
          fill="#FFFFFF" stroke="#080910" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/>

    <!-- Pulgar Doblado -->
    <path d="M 9.5 13.5 C 12.5 13.5, 15 16, 14 18.5 C 13 20.5, 10 20, 9 17 Z" fill="#f8fafc" stroke="#080910" stroke-width="2.2" stroke-linejoin="round"/>

    <!-- Líneas de pliegue en el dorso -->
    <line x1="13.5" y1="10.5" x2="16.5" y2="13.5" stroke="#080910" stroke-width="2.2" stroke-linecap="round"/>
    <line x1="11.5" y1="12.5" x2="13.5" y2="15.5" stroke="#080910" stroke-width="2.2" stroke-linecap="round"/>

    <!-- Gota Colgando en la Punta del Dedo Índice (5, 3) -->
    <path d="M 4.5 4 C 3 6, 1.5 8, 1.5 10 C 1.5 12.5, 3.5 14, 5.5 14 C 7.5 14, 9.5 12.5, 9.5 10 C 9.5 8, 8 6, 6.5 4 Z" 
          fill="${primary}" stroke="#080910" stroke-width="2.0" stroke-linejoin="round"/>
    <!-- Brillo caricaturesco en la gota -->
    <ellipse cx="4" cy="9" rx="1.1" ry="1.8" transform="rotate(-25 4 9)" fill="#FFFFFF"/>
    <circle cx="6.8" cy="12" r="0.7" fill="#FFFFFF"/>
  </g>
</svg>`;
    }

    function generateFlameSvg(primary, secondary, isHover, isActive) {
        let scale = isActive ? 'transform="scale(0.92) translate(1, 1)"' : '';
        return `<svg xmlns="http://www.w3.org/2000/svg" width="38" height="38" viewBox="0 0 38 38" fill="none">
  <defs>
    <filter id="f-shadow" x="-20%" y="-20%" width="150%" height="150%">
      <feDropShadow dx="1" dy="1.5" stdDeviation="1.2" flood-color="rgba(0,0,0,0.65)" />
    </filter>
    <linearGradient id="flame-grad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#ffffff"/>
      <stop offset="30%" stop-color="${primary}"/>
      <stop offset="100%" stop-color="${secondary}"/>
    </linearGradient>
  </defs>
  <g filter="url(#f-shadow)" ${scale}>
    <!-- Contorno de llama caricatura con reborde negro grueso -->
    <path d="M 4 2 
             C 4 2, 8 7, 7 12 
             C 6.5 14.5, 11 15, 13 13 
             C 14 17, 18 18, 19 16 
             C 21 21, 23 23, 26 23 
             C 28 23, 30 20, 29 17 
             C 32 23, 28 29, 23 31 
             C 17 33, 11 31, 8 26 
             C 5 21, 5 15, 7 10 
             C 5 7, 4 4.5, 4 2 Z" 
          fill="url(#flame-grad)" stroke="#080910" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/>

    <!-- Núcleo ardiente interior -->
    <path d="M 8 10 C 9 14, 13 16, 14 20 C 12 21, 9 20, 8 18 C 7 15, 7 12, 8 10 Z" fill="#ffffff" opacity="0.85"/>

    <!-- Gota de lava fundida goteando de la punta -->
    <path d="M 3.8 3 C 2.5 5, 1 7, 1 9 C 1 11.5, 3 13, 5 13 C 7 13, 9 11.5, 9 9 C 9 7, 7.5 5, 6.2 3 Z" 
          fill="${primary}" stroke="#080910" stroke-width="2.0" stroke-linejoin="round"/>
    <circle cx="3.8" cy="8" r="1.1" fill="#FFFFFF"/>
  </g>
</svg>`;
    }

    function generateSlimeSvg(primary, secondary, isHover, isActive) {
        let scale = isActive ? 'transform="scale(0.92) translate(1, 1)"' : '';
        return `<svg xmlns="http://www.w3.org/2000/svg" width="38" height="38" viewBox="0 0 38 38" fill="none">
  <defs>
    <filter id="s-shadow" x="-20%" y="-20%" width="150%" height="150%">
      <feDropShadow dx="1" dy="1.5" stdDeviation="1.2" flood-color="rgba(0,0,0,0.65)" />
    </filter>
  </defs>
  <g filter="url(#s-shadow)" ${scale}>
    <!-- Flecha Oozing Slime con gotas viscosas -->
    <path d="M 4 3 
             C 5 3, 11 7, 15 10 
             C 14 12, 17 14, 19 12 
             C 21 16, 26 18, 25 21 
             C 24 23, 20 22, 19 24 
             C 17 26, 17 29, 14 28 
             C 12 27, 12 24, 10 23 
             C 8 26, 6 25, 6 22 
             C 4 20, 5 16, 6 13 
             L 4 3 Z" 
          fill="${primary}" stroke="#080910" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/>

    <!-- Ojo caricaturesco / burbuja de brillo -->
    <circle cx="11" cy="14" r="3.2" fill="#080910"/>
    <circle cx="11" cy="14" r="2.2" fill="#ffffff"/>
    <circle cx="11.5" cy="13.5" r="1.0" fill="#080910"/>

    <!-- Gota que cuelga estirada de la punta -->
    <path d="M 3.8 3 C 2.5 5.5, 1 7.5, 1 10 C 1 12.5, 3 14, 5 14 C 7 14, 9 12.5, 9 10 C 9 7.5, 7.5 5.5, 6.2 3 Z" 
          fill="${secondary}" stroke="#080910" stroke-width="2.0" stroke-linejoin="round"/>
    <circle cx="3.8" cy="9" r="1.1" fill="#FFFFFF"/>
  </g>
</svg>`;
    }

    // ==========================================
    // Loop de Renderizado Físico (Canvas 60 FPS)
    // ==========================================

    function startLoop() {
        if (!isRunning) {
            isRunning = true;
            lastTime = performance.now();
            animFrameId = requestAnimationFrame(renderLoop);
        }
    }

    function renderLoop(time) {
        let dt = (time - lastTime) / 1000;
        lastTime = time;

        // Limitar dt para evitar saltos en tirones de ventana
        if (dt > 0.1) dt = 0.1;

        if (!enabled || isTouchDevice) {
            if (ctx && canvas) ctx.clearRect(0, 0, width, height);
            isRunning = false;
            return;
        }

        // Limpiar frame
        ctx.clearRect(0, 0, width, height);

        // 1. Actualizar y dibujar partículas de gotas que caen
        let activeCount = 0;
        let pLen = particles.length;

        for (let i = 0; i < pLen; i++) {
            let p = particles[i];
            if (!p.active) continue;

            activeCount++;

            // Física de gravedad y resistencia
            p.vy += p.gravity;
            p.vx *= p.drag;
            p.vy *= p.drag;
            p.x += p.vx;
            p.y += p.vy;
            p.life++;

            // Si sobrepasa la pantalla o vida máxima
            if (p.life >= p.maxLife || p.y > height + 20) {
                p.active = false;
                // Pequeño splat al morir si iba rápido
                if (p.y < height && Math.hypot(p.vx, p.vy) > 2.5) {
                    spawnSplat(p.x, p.y, p.radius, p.color);
                }
                continue;
            }

            // Factor de estiramiento según velocidad (Squash & Stretch cartoon)
            let speed = Math.hypot(p.vx, p.vy);
            let stretch = Math.min(2.6, 1.0 + speed * 0.08);
            let currentRadius = p.radius * (1.0 - (p.life / p.maxLife) * 0.35);

            drawCartoonDroplet(ctx, p.x, p.y, currentRadius, stretch, p.vx, p.vy, p.color, p.secondaryColor);
        }

        // 2. Actualizar y dibujar Splats
        for (let j = splats.length - 1; j >= 0; j--) {
            let s = splats[j];
            s.life++;
            if (s.life >= s.maxLife) {
                splats.splice(j, 1);
                continue;
            }
            activeCount++;
            drawCartoonSplat(ctx, s);
        }

        // 3. Actualizar y dibujar Chispas de Clic
        for (let k = sparks.length - 1; k >= 0; k--) {
            let sp = sparks[k];
            sp.life++;
            if (sp.life >= sp.maxLife) {
                sparks.splice(k, 1);
                continue;
            }
            activeCount++;
            drawComicSpark(ctx, sp);
        }

        // 4. "Gotera Viva" en la punta del cursor cuando está quieto
        if (mouse.isInside && mouse.x > 0 && mouse.y > 0) {
            activeCount++;
            updateAndDrawTipDroplet(ctx, dt);
        }

        // Optimización: si no hay nada activo y el mouse está fuera, pausar loop
        if (activeCount === 0 && !mouse.isInside) {
            isRunning = false;
            return;
        }

        animFrameId = requestAnimationFrame(renderLoop);
    }

    /**
     * Dibuja una gota cel-shaded con estiramiento según su vector de velocidad
     */
    function drawCartoonDroplet(ctx, x, y, radius, stretch, vx, vy, color, secondaryColor) {
        ctx.save();
        ctx.translate(x, y);

        // Alinear la gota en la dirección del movimiento
        let angle = Math.atan2(vy, vx) - Math.PI / 2;
        ctx.rotate(angle);

        let w = Math.max(1.8, radius / Math.sqrt(stretch));
        let h = radius * stretch;

        // Path de gota caricatura (punta en (0, -h), cuerpo ensanchado abajo)
        ctx.beginPath();
        ctx.moveTo(0, -h);
        ctx.bezierCurveTo(w * 0.8, -h * 0.2, w * 1.3, h * 0.4, w, h * 0.8);
        ctx.bezierCurveTo(w * 0.7, h * 1.25, -w * 0.7, h * 1.25, -w, h * 0.8);
        ctx.bezierCurveTo(-w * 1.3, h * 0.4, -w * 0.8, -h * 0.2, 0, -h);
        ctx.closePath();

        // Relleno de degradado brillante
        let grad = ctx.createLinearGradient(0, -h, 0, h);
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(0.3, color);
        grad.addColorStop(1, secondaryColor || color);
        ctx.fillStyle = grad;
        ctx.fill();

        // Borde negro grueso caricatura
        ctx.strokeStyle = '#080910';
        ctx.lineWidth = Math.max(1.6, radius * 0.35);
        ctx.lineJoin = 'round';
        ctx.stroke();

        // Brillo blanco curvado (reflejo de cómic en la esquina superior)
        if (radius > 2.2) {
            ctx.beginPath();
            ctx.ellipse(-w * 0.35, -h * 0.15, w * 0.32, h * 0.38, -0.3, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
            ctx.fill();

            // Pequeño punto de brillo secundario
            ctx.beginPath();
            ctx.arc(-w * 0.25, h * 0.4, Math.max(0.8, w * 0.25), 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
            ctx.fill();
        }

        ctx.restore();
    }

    /**
     * Dibuja un mini-splat caricaturesco cuando una gota choca o expira
     */
    function drawCartoonSplat(ctx, s) {
        let progress = s.life / s.maxLife;
        let r = s.radius + (s.maxRadius - s.radius) * progress;
        let alpha = 1.0 - progress;

        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.globalAlpha = alpha;

        // Mancha elíptica aplastada contra el suelo
        ctx.beginPath();
        ctx.ellipse(0, 0, r, r * 0.4, 0, 0, Math.PI * 2);
        ctx.fillStyle = s.color;
        ctx.fill();
        ctx.strokeStyle = '#080910';
        ctx.lineWidth = 1.8;
        ctx.stroke();

        // 2 perlas pequeñas de salpicadura
        ctx.beginPath();
        ctx.arc(-r * 0.9, -r * 0.3, r * 0.22, 0, Math.PI * 2);
        ctx.arc(r * 0.85, -r * 0.25, r * 0.25, 0, Math.PI * 2);
        ctx.fillStyle = s.color;
        ctx.fill();
        ctx.stroke();

        ctx.restore();
    }

    /**
     * Dibuja chispas de acción estilo cómic al hacer clic
     */
    function drawComicSpark(ctx, sp) {
        let progress = sp.life / sp.maxLife;
        let alpha = 1.0 - progress;
        let size = sp.size * (1.0 - progress * 0.4);

        ctx.save();
        ctx.translate(sp.x, sp.y);
        ctx.rotate(sp.rotation);
        ctx.globalAlpha = alpha;

        // Estrella de 4 puntas de impacto cómic
        ctx.beginPath();
        ctx.moveTo(0, -size);
        ctx.quadraticCurveTo(0, 0, size, 0);
        ctx.quadraticCurveTo(0, 0, 0, size);
        ctx.quadraticCurveTo(0, 0, -size, 0);
        ctx.quadraticCurveTo(0, 0, 0, -size);
        ctx.closePath();

        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.strokeStyle = '#080910';
        ctx.lineWidth = 1.6;
        ctx.stroke();

        ctx.restore();
    }

    /**
     * Gestiona la gotera viva en la punta del cursor
     * (la gota que crece, se balancea y cuando pesa demasiado se desprende y cae)
     */
    function updateAndDrawTipDroplet(ctx, dt) {
        let tip = getCursorTip();

        // Crecimiento de la gota según intensidad y beat de la música
        let growRate = 2.4;
        if (intensity === 'chill') growRate = 1.4;
        if (intensity === 'heavy') growRate = 4.2;

        if (beatReactivity && currentBeatMultiplier > 1.2) {
            growRate *= currentBeatMultiplier;
        }

        tipDroplet.size += growRate * dt;
        tipDroplet.wobble += dt * 14;

        // Si la gota alcanzó su masa crítica, se desprende!
        if (tipDroplet.size >= tipDroplet.maxSize) {
            let dropVx = (Math.random() - 0.5) * 0.6;
            let dropVy = 1.6 + Math.random() * 0.8;
            spawnDroplet(tip.x, tip.y, dropVx, dropVy, tipDroplet.maxSize * 0.9);

            // Reiniciar con una pequeña perla residual
            tipDroplet.size = 1.2;
        }

        // Dibujar el puente líquido estirándose desde la punta
        let r = tipDroplet.size;
        let sway = Math.sin(tipDroplet.wobble) * (0.8 + r * 0.2);
        let dropX = tip.x + sway;
        let dropY = tip.y + r * 0.7;

        ctx.save();

        // Conexión viscosa entre la punta del cursor y la gota
        ctx.beginPath();
        ctx.moveTo(tip.x - 1.5, tip.y - 2);
        ctx.quadraticCurveTo(tip.x, dropY - r * 0.5, dropX - r * 0.7, dropY);
        ctx.arc(dropX, dropY, r, Math.PI, 0, true);
        ctx.quadraticCurveTo(tip.x, dropY - r * 0.5, tip.x + 1.5, tip.y - 2);
        ctx.closePath();

        let grad = ctx.createLinearGradient(tip.x, tip.y, dropX, dropY + r);
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(0.3, themeColors.primary);
        grad.addColorStop(1, themeColors.secondary);
        ctx.fillStyle = grad;
        ctx.fill();

        ctx.strokeStyle = '#080910';
        ctx.lineWidth = 1.8;
        ctx.lineJoin = 'round';
        ctx.stroke();

        // Brillo blanco en la gota colgante
        if (r > 2.0) {
            ctx.beginPath();
            ctx.ellipse(dropX - r * 0.35, dropY - r * 0.2, r * 0.28, r * 0.45, -0.2, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
            ctx.fill();
        }

        ctx.restore();
    }

    // ==========================================
    // Métodos Públicos de Control y Ajustes
    // ==========================================

    this.setEnabled = function (val) {
        enabled = !!val;
        localStorage.setItem('tn_flow_cursor_enabled', enabled ? 'true' : 'false');
        this.applyCursorStyles();
        if (enabled) {
            startLoop();
        } else if (ctx && canvas) {
            ctx.clearRect(0, 0, width, height);
        }
        this.updateUI();
    };

    this.isEnabled = function () {
        return enabled;
    };

    this.setStyle = function (newStyle) {
        if (!['glove', 'flame', 'slime'].includes(newStyle)) return;
        currentStyle = newStyle;
        localStorage.setItem('tn_flow_cursor_style', newStyle);
        this.applyCursorStyles();
        this.updateUI();
    };

    this.getStyle = function () {
        return currentStyle;
    };

    this.setIntensity = function (newIntensity) {
        if (!['chill', 'normal', 'heavy'].includes(newIntensity)) return;
        intensity = newIntensity;
        localStorage.setItem('tn_flow_cursor_intensity', newIntensity);
        this.updateUI();
    };

    this.getIntensity = function () {
        return intensity;
    };

    this.setBeatReactivity = function (val) {
        beatReactivity = !!val;
        localStorage.setItem('tn_flow_cursor_beat', beatReactivity ? 'true' : 'false');
        this.updateUI();
    };

    this.isBeatReactivity = function () {
        return beatReactivity;
    };

    /**
     * Sincroniza los controles del modal de Ajustes
     */
    this.updateUI = function () {
        let switchEl = document.getElementById('switch-flow-cursor');
        if (switchEl) switchEl.checked = enabled;

        let styleBtns = document.querySelectorAll('.flow-cursor-style-btn');
        styleBtns.forEach(btn => {
            btn.classList.toggle('active', btn.getAttribute('data-cstyle') === currentStyle);
        });

        let intensityBtns = document.querySelectorAll('.flow-cursor-intensity-btn');
        intensityBtns.forEach(btn => {
            btn.classList.toggle('active', btn.getAttribute('data-cintensity') === intensity);
        });

        let beatSwitch = document.getElementById('switch-flow-cursor-beat');
        if (beatSwitch) beatSwitch.checked = beatReactivity;
    };

};
