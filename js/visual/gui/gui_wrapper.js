// GUI Wrapper Modernizado (Vanilla JS & Smooth Micro-Interactions)
let GuiWrapper = new function() {

    this.isOpen = false;
    this.aboutOpen = false;
    this.themeOpen = false;
    this.keepGui = false;

    let timer = null;
    let savedKeepTitle = localStorage.getItem('tn_keep_title');
    let keepTitle = savedKeepTitle !== null ? (savedKeepTitle === 'true') : true;

    this.setUp = function() {
        let guiTop = document.getElementById("gui-top");
        let guiBottom = document.getElementById("gui-bottom");

        this.updateKeepTitleUI();

        // Autohide de controles al mover el cursor
        const onMouseMove = () => {
            clearTimeout(timer);
            let wasHidden = guiTop && guiTop.classList.contains("hidden");
            if (guiTop) guiTop.classList.remove("hidden");
            if (guiBottom) guiBottom.classList.remove("hidden");
            document.body.classList.remove("cursor-hidden");
            document.documentElement.classList.remove("cursor-hidden");
            document.body.style.removeProperty("cursor");
            if (typeof FlowCursor !== 'undefined' && FlowCursor.setCursorHidden) {
                FlowCursor.setCursorHidden(false);
            }
            if (wasHidden && typeof TitleDisplayManager !== 'undefined') {
                TitleDisplayManager.updateOverflow();
            }

            if (!this.keepGui && !this.isOpen && !this.aboutOpen) {
                timer = setTimeout(() => {
                    if (!document.querySelector('.gui-part:hover') && !this.isOpen && !this.aboutOpen) {
                        if (guiTop) guiTop.classList.add("hidden");
                        if (guiBottom) guiBottom.classList.add("hidden");
                        document.body.classList.add("cursor-hidden");
                        document.documentElement.classList.add("cursor-hidden");
                        document.body.style.setProperty("cursor", "none", "important");
                        if (typeof FlowCursor !== 'undefined' && FlowCursor.setCursorHidden) {
                            FlowCursor.setCursorHidden(true);
                        }
                        if (typeof TitleDisplayManager !== 'undefined') {
                            TitleDisplayManager.updateOverflow();
                        }
                    }
                }, Config.guiTimeout || 3000);
            }
        };

        window.addEventListener("mousemove", onMouseMove, { passive: true });
        window.addEventListener("pointermove", onMouseMove, { passive: true });
        window.addEventListener("mousedown", onMouseMove, { passive: true });
        window.addEventListener("touchstart", onMouseMove, { passive: true });

        document.addEventListener("mouseleave", () => {
            if (!this.keepGui && !this.isOpen && !this.aboutOpen) {
                if (guiTop) guiTop.classList.add("hidden");
                if (guiBottom) guiBottom.classList.add("hidden");
                document.body.classList.add("cursor-hidden");
                document.documentElement.classList.add("cursor-hidden");
                document.body.style.setProperty("cursor", "none", "important");
                if (typeof FlowCursor !== 'undefined' && FlowCursor.setCursorHidden) {
                    FlowCursor.setCursorHidden(true);
                }
            }
        });

        // Configuración de Theme Selector en el DOM
        this.renderThemeSelector();
        this.syncSettingsUI();
    };

    this.isKeepTitle = function() {
        return keepTitle;
    };

    this.setKeepTitle = function(enabled) {
        keepTitle = !!enabled;
        localStorage.setItem('tn_keep_title', keepTitle ? 'true' : 'false');
        this.updateKeepTitleUI();
    };

    this.updateKeepTitleUI = function() {
        let guiTop = document.getElementById("gui-top");
        if (guiTop) {
            guiTop.classList.toggle("keep-title", keepTitle);
        }
        let sw = document.getElementById("switch-keep-title");
        if (sw) sw.checked = keepTitle;
    };

    this.renderThemeSelector = function() {
        let container = document.getElementById("theme-selector-bar");
        if (!container || typeof ThemePresets === 'undefined') return;

        let themes = ThemePresets.getThemeList();
        let current = ThemePresets.getCurrentKey();
        let html = "";

        themes.forEach(t => {
            let activeClass = t.id === current ? "active" : "";
            if (t.id === 'custom') {
                html += `
                    <div class="custom-pill-wrapper" id="custom-pill-wrapper">
                        <button class="theme-pill ${activeClass}" 
                                onclick="ThemePresets.applyTheme('custom')" 
                                title="Activar Tema Personalizado" 
                                style="--theme-color: ${t.primary}">
                            <span class="theme-icon">${t.icon}</span>
                            <span class="theme-label">Custom</span>
                        </button>
                        <button class="custom-color-trigger-btn" 
                                onclick="ColorPickerStudio.togglePopover(event)" 
                                title="Abrir Editor de Color Neón" 
                                style="background-color: ${t.primary}; box-shadow: 0 0 12px ${t.primary};">
                            <span class="color-trigger-dot"></span>
                        </button>
                    </div>
                `;
            } else {
                html += `
                    <button class="theme-pill ${activeClass}" 
                            onclick="ThemePresets.applyTheme('${t.id}')" 
                            title="${t.name}" 
                            style="--theme-color: ${t.primary}">
                        <span class="theme-icon">${t.icon}</span>
                        <span class="theme-label">${t.name.split(' ')[0]}</span>
                    </button>
                `;
            }
        });

        container.innerHTML = html;
    };

    this.updateThemeUI = function(activeKey) {
        let pills = document.querySelectorAll(".theme-pill");
        pills.forEach(pill => {
            let onclickAttr = pill.getAttribute("onclick") || "";
            let matches = onclickAttr.includes(`'${activeKey}'`);
            pill.classList.toggle("active", matches);
        });

        // Actualizar dinámicamente el resplandor de la píldora Camaleón
        if (typeof ThemePresets !== 'undefined' && ThemePresets.themes && ThemePresets.themes.chameleon) {
            let cham = ThemePresets.themes.chameleon;
            pills.forEach(pill => {
                let onclickAttr = pill.getAttribute("onclick") || "";
                if (onclickAttr.includes("'chameleon'")) {
                    pill.style.setProperty("--theme-color", cham.primary);
                }
            });
        }

        // Sincronizar ColorPickerStudio
        if (typeof ColorPickerStudio !== 'undefined') {
            ColorPickerStudio.syncAllUI();
        }
    };

    this.renderColorSwatches = function() {
        let container = document.getElementById("color-swatches-container");
        if (!container || typeof ThemePresets === 'undefined') return;

        let suggestions = ThemePresets.coolColorSuggestions;
        let current = ThemePresets.getCustomColor().toLowerCase();
        let html = "";

        suggestions.forEach(s => {
            let isSelected = current === s.hex.toLowerCase();
            html += `
                <button type="button" class="color-swatch-btn ${isSelected ? 'selected' : ''}" 
                        style="--swatch-color: ${s.hex}; --swatch-glow: ${s.glow};" 
                        onclick="ThemePresets.setCustomColor('${s.hex}')" 
                        title="${s.name} (${s.hex})">
                    <span class="swatch-circle"></span>
                    <span class="swatch-name">${s.name}</span>
                </button>
            `;
        });

        container.innerHTML = html;
    };

    this.updateMicUI = function(isActive) {
        let micBtn = document.getElementById("btn-mic");
        if (micBtn) {
            micBtn.classList.toggle("active-glow", isActive);
            micBtn.setAttribute("title", isActive ? "Desactivar Micrófono" : "Activar Micrófono");
        }
    };

    this.openGui = function() {
        if (this.aboutOpen) this.closeAbout();
        let modal = document.getElementById("gui-full");
        if (modal) modal.classList.add("show");
        this.isOpen = true;
        this.keepGui = true;
        document.body.classList.remove("cursor-hidden");
        document.documentElement.classList.remove("cursor-hidden");
        document.body.style.removeProperty("cursor");
        if (typeof FlowCursor !== 'undefined' && FlowCursor.setCursorHidden) {
            FlowCursor.setCursorHidden(false);
        }
        if (typeof SoundEffects !== "undefined") SoundEffects.playModalOpen();
        Database.refreshView();
    };

    this.closeGui = function() {
        let modal = document.getElementById("gui-full");
        if (modal) modal.classList.remove("show");
        this.isOpen = false;
        this.keepGui = false;
        if (typeof SoundEffects !== "undefined") SoundEffects.playModalClose();
    };

    this.currentSettingsTab = 'mode-circle';

    this.switchSettingsTab = function(tabId, playSound = true) {
        // Alias de compatibilidad hacia atrás
        if (tabId === 'visuals') tabId = 'mode-circle';
        if (tabId === 'effects') tabId = 'physics';

        this.currentSettingsTab = tabId;

        if (playSound && typeof SoundEffects !== "undefined" && SoundEffects.playClick) {
            SoundEffects.playClick();
        }

        // Si se estaba realizando una búsqueda activa y se hace clic en una categoría, limpiar búsqueda
        let searchInput = document.getElementById("settings-search-input");
        if (searchInput && searchInput.value.trim().length > 0) {
            this.clearSettingsSearch();
        }

        let panes = document.querySelectorAll('.settings-tab-pane');
        panes.forEach(p => {
            p.classList.toggle('active', p.id === `tab-${tabId}`);
        });

        let navItems = document.querySelectorAll('.settings-nav-item, .settings-tab-btn');
        navItems.forEach(b => {
            b.classList.toggle('active', b.getAttribute('data-tab') === tabId);
        });

        let contentScroll = document.getElementById("settings-content-scroll");
        if (contentScroll) {
            contentScroll.scrollTop = 0;
        }

        if (tabId === 'color' && typeof ColorPickerStudio !== 'undefined') {
            ColorPickerStudio.syncAllUI();
        }
        if ((tabId === 'physics' || tabId === 'effects') && typeof Canvas !== 'undefined' && Canvas.updateShakeUI) {
            Canvas.updateShakeUI();
        }
        if (tabId === 'backgrounds' && typeof Background !== 'undefined') {
            if (Background.updateMotionUI) Background.updateMotionUI();
            if (Background.updateFxUI) Background.updateFxUI();
            if (Background.updateSolidColorUI) Background.updateSolidColorUI();
        }
        if (tabId === 'particles' && typeof Particles !== 'undefined' && Particles.updateUI) {
            Particles.updateUI();
        }
        if (tabId === 'mode-circle' && typeof SadSpectrum !== 'undefined' && SadSpectrum.updateUI) {
            SadSpectrum.updateUI();
        }
        if (tabId === 'cinema-fx') {
            if (typeof FlowCursor !== 'undefined' && FlowCursor.updateUI) FlowCursor.updateUI();
            if (typeof Background !== 'undefined') {
                if (Background.updateMotionUI) Background.updateMotionUI();
                if (Background.updateFxUI) Background.updateFxUI();
                if (Background.updateVhsUI) Background.updateVhsUI();
            }
        }
    };

    /**
     * Buscador en tiempo real de ajustes y configuraciones
     * Filtra dinámicamente opciones en todas las categorías y resalta coincidencias
     */
    this.filterSettings = function(query) {
        let q = (query || "").trim().toLowerCase();
        let clearBtn = document.getElementById("btn-clear-settings-search");
        if (clearBtn) clearBtn.style.display = q ? "flex" : "none";

        let emptyState = document.getElementById("settings-search-empty");
        let emptyMsg = document.getElementById("settings-search-empty-msg");
        let navItems = document.querySelectorAll(".settings-nav-item");
        let allPanes = document.querySelectorAll(".settings-tab-pane");

        if (!q) {
            this.clearSettingsSearch();
            return;
        }

        let totalMatches = 0;
        let firstMatchingTab = null;

        navItems.forEach(item => {
            let tabId = item.getAttribute("data-tab");
            let pane = document.getElementById(`tab-${tabId}`);
            if (!pane) return;

            let searchableElements = pane.querySelectorAll(
                ".setting-item, .viz-mode-card, .motion-mode-card, .particle-mode-card, .bg-fx-card, .hotkey-modern-item, .font-scope-chip"
            );

            let tabMatchCount = 0;
            searchableElements.forEach(el => {
                let text = el.textContent.toLowerCase();
                let matches = text.includes(q);
                if (matches) {
                    tabMatchCount++;
                    totalMatches++;
                    el.classList.remove("setting-search-hidden");
                    el.classList.add("setting-search-matched");
                } else {
                    el.classList.add("setting-search-hidden");
                    el.classList.remove("setting-search-matched");
                }
            });

            // Actualizar badge numérico en el sidebar
            let existingBadge = item.querySelector(".nav-item-search-count");
            if (tabMatchCount > 0) {
                if (!firstMatchingTab) firstMatchingTab = tabId;
                if (!existingBadge) {
                    existingBadge = document.createElement("span");
                    existingBadge.className = "nav-item-search-count";
                    item.appendChild(existingBadge);
                }
                existingBadge.textContent = tabMatchCount;
                item.style.opacity = "1";
            } else {
                if (existingBadge) existingBadge.remove();
                item.style.opacity = "0.38";
            }
        });

        if (totalMatches === 0) {
            // Mostrar estado vacío
            allPanes.forEach(p => p.classList.remove("active"));
            if (emptyState) {
                emptyState.style.display = "block";
                if (emptyMsg) emptyMsg.textContent = `No encontramos ajustes coincidentes para "${query}".`;
            }
        } else {
            if (emptyState) emptyState.style.display = "none";
            // Activar la pestaña actual si tiene coincidencias, o la primera que tenga
            let currentPane = document.getElementById(`tab-${this.currentSettingsTab}`);
            let currentHasMatches = currentPane && currentPane.querySelectorAll(".setting-search-matched").length > 0;
            let targetTab = currentHasMatches ? this.currentSettingsTab : firstMatchingTab;

            if (targetTab) {
                this.currentSettingsTab = targetTab;
                allPanes.forEach(p => p.classList.toggle("active", p.id === `tab-${targetTab}`));
                navItems.forEach(b => b.classList.toggle("active", b.getAttribute("data-tab") === targetTab));
            }

            // Si hay coincidencias dentro de paneles de modo específicos, mostrarlos durante la búsqueda
            ["frost-settings-panel", "aura-settings-panel", "fire-settings-panel", "phonk-settings-panel", "avee-settings-panel"].forEach(panelId => {
                let panel = document.getElementById(panelId);
                if (panel) {
                    let hasMatch = panel.querySelectorAll(".setting-search-matched").length > 0;
                    if (hasMatch) {
                        panel.style.display = "flex";
                    }
                }
            });
        }
    };

    /**
     * Limpia la búsqueda y restaura la vista regular
     */
    this.clearSettingsSearch = function() {
        let searchInput = document.getElementById("settings-search-input");
        if (searchInput) searchInput.value = "";

        let clearBtn = document.getElementById("btn-clear-settings-search");
        if (clearBtn) clearBtn.style.display = "none";

        let emptyState = document.getElementById("settings-search-empty");
        if (emptyState) emptyState.style.display = "none";

        // Restaurar visibilidad de todos los elementos
        document.querySelectorAll(".setting-search-hidden").forEach(el => el.classList.remove("setting-search-hidden"));
        document.querySelectorAll(".setting-search-matched").forEach(el => el.classList.remove("setting-search-matched"));
        document.querySelectorAll(".nav-item-search-count").forEach(b => b.remove());
        document.querySelectorAll(".settings-nav-item").forEach(item => item.style.opacity = "1");

        if (typeof VisualizerModeManager !== "undefined" && VisualizerModeManager.syncUI) {
            VisualizerModeManager.syncUI();
        }

        // Reactivar pestaña actual
        let currentTab = this.currentSettingsTab || 'mode-circle';
        let panes = document.querySelectorAll('.settings-tab-pane');
        panes.forEach(p => {
            p.classList.toggle('active', p.id === `tab-${currentTab}`);
        });
        let navItems = document.querySelectorAll('.settings-nav-item');
        navItems.forEach(b => {
            b.classList.toggle('active', b.getAttribute('data-tab') === currentTab);
        });
    };

    this.openSettingsWithTab = function(tabId) {
        this.currentSettingsTab = tabId;
        this.openSettings();
    };

    this.openSettings = function() {
        if (this.isOpen) this.closeGui();
        let modal = document.getElementById("settings-modal");
        if (modal) modal.classList.add("show");
        this.settingsOpen = true;
        this.aboutOpen = true;
        this.syncSettingsUI();
        this.clearSettingsSearch();
        this.switchSettingsTab(this.currentSettingsTab || 'mode-circle', false);
        if (typeof SoundEffects !== "undefined") SoundEffects.playModalOpen();

        // Si existe el buscador, permitir enfocarlo con Ctrl+F o /
        let searchInput = document.getElementById("settings-search-input");
        if (searchInput && !window._settingsHotkeyBound) {
            window._settingsHotkeyBound = true;
            window.addEventListener("keydown", (e) => {
                if (this.settingsOpen && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "f") {
                    e.preventDefault();
                    searchInput.focus();
                    searchInput.select();
                }
            });
        }
    };

    this.closeSettings = function() {
        let modal = document.getElementById("settings-modal");
        if (modal) modal.classList.remove("show");
        this.settingsOpen = false;
        this.aboutOpen = false;
        this.clearSettingsSearch();
        if (typeof SoundEffects !== "undefined") SoundEffects.playModalClose();
    };

    this.openAbout = function() {
        this.openSettings();
    };

    this.closeAbout = function() {
        this.closeSettings();
    };

    this.syncSettingsUI = function() {
        let swOnline = document.getElementById("switch-online-bg");
        if (swOnline && typeof Background !== 'undefined') {
            swOnline.checked = Background.isOnlineMode();
        }

        let swMirror = document.getElementById("switch-mirror-bg");
        if (swMirror && typeof Background !== 'undefined') {
            swMirror.checked = Background.isMirroredMode();
        }

        let swGlow = document.getElementById("switch-glow");
        if (swGlow && typeof Canvas !== 'undefined') {
            swGlow.checked = Canvas.isGlow();
        }

        let swShake = document.getElementById("switch-shake");
        if (swShake && typeof Canvas !== 'undefined') {
            swShake.checked = Canvas.isShake();
            if (Canvas.updateShakeUI) Canvas.updateShakeUI();
        }

        let swCircle = document.getElementById("switch-circle-art");
        if (swCircle && typeof Emblem !== 'undefined') {
            swCircle.checked = Emblem.isUseSongCover();
        }

        let swAlbumBg = document.getElementById("switch-album-art-bg");
        if (swAlbumBg && typeof Background !== 'undefined') {
            swAlbumBg.checked = Background.isUseAlbumArtAsBg();
        }

        let swBgBlur = document.getElementById("switch-bg-blur");
        if (swBgBlur && typeof Background !== 'undefined') {
            swBgBlur.checked = Background.isBlur();
        }

        let swSfx = document.getElementById("switch-ui-sfx");
        if (swSfx && typeof SoundEffects !== 'undefined') {
            swSfx.checked = SoundEffects.isEnabled();
        }
        let sliderSfx = document.getElementById("slider-sfx-volume");
        let valSfx = document.getElementById("sfx-volume-val");
        if (sliderSfx && typeof SoundEffects !== 'undefined') {
            let pct = Math.round(SoundEffects.getVolume() * 100);
            sliderSfx.value = pct;
            if (valSfx) valSfx.textContent = `${pct}%`;
        }

        let sliderSpecOp = document.getElementById("slider-spectrum-opacity");
        let valSpecOp = document.getElementById("spectrum-opacity-val");
        if (sliderSpecOp && typeof Spectrum !== 'undefined' && Spectrum.getOpacity) {
            let pct = Math.round(Spectrum.getOpacity() * 100);
            sliderSpecOp.value = pct;
            if (valSpecOp) valSpecOp.textContent = `${pct}%`;
        }

        this.updateKeepTitleUI();

        if (typeof Background !== 'undefined' && Background.updateMotionUI) {
            Background.updateMotionUI();
        }

        if (typeof Background !== 'undefined' && Background.updateFxUI) {
            Background.updateFxUI();
        }
        if (typeof Background !== 'undefined' && Background.updateSolidColorUI) {
            Background.updateSolidColorUI();
        }
        if (typeof Background !== 'undefined' && Background.updateVhsUI) {
            Background.updateVhsUI();
        }

        if (typeof Particles !== 'undefined' && Particles.updateUI) {
            Particles.updateUI();
        }

        if (typeof SadSpectrum !== 'undefined' && SadSpectrum.updateUI) {
            SadSpectrum.updateUI();
        }

        if (typeof TitleDisplayManager !== 'undefined' && TitleDisplayManager.syncUI) {
            TitleDisplayManager.syncUI();
        }

        this.renderColorSwatches();

        if (typeof ColorPickerStudio !== 'undefined') {
            ColorPickerStudio.syncAllUI();
        }

        if (typeof TypographyManager !== 'undefined' && TypographyManager.syncUI) {
            TypographyManager.syncUI();
        }

        if (typeof TitleDisplayManager !== 'undefined' && TitleDisplayManager.syncUI) {
            TitleDisplayManager.syncUI();
        }

        if (typeof Background !== 'undefined') {
            if (Background.updateCustomBackgroundUI) Background.updateCustomBackgroundUI();
            if (Background.updateMotionUI) Background.updateMotionUI();
            if (Background.updateFxUI) Background.updateFxUI();
            if (Background.updateVhsUI) Background.updateVhsUI();
        }
        if (typeof Emblem !== 'undefined' && Emblem.updateCustomEmblemUI) {
            Emblem.updateCustomEmblemUI();
        }

        if (typeof Canvas !== 'undefined' && Canvas.updateShakeUI) {
            Canvas.updateShakeUI();
        }

        if (typeof FlowCursor !== 'undefined' && FlowCursor.updateUI) {
            FlowCursor.updateUI();
        }
    };

    this.handleCustomBgSelected = function(e) {
        let file = e.target.files && e.target.files[0];
        if (!file) return;
        let isVideo = file.type.startsWith("video/") || /\.(mp4|webm|mov|mkv|avi)$/i.test(file.name);
        if (typeof Background !== 'undefined' && Background.setCustomMedia) {
            Background.setCustomMedia(file, isVideo, true);
        }
        e.target.value = "";
    };

    this.handleCustomEmblemSelected = function(e) {
        let file = e.target.files && e.target.files[0];
        if (!file) return;
        let isVideo = file.type.startsWith("video/") || /\.(mp4|webm|mov|mkv|avi)$/i.test(file.name);
        if (typeof Emblem !== 'undefined' && Emblem.setCustomEmblem) {
            Emblem.setCustomEmblem(file, isVideo, true);
        }
        e.target.value = "";
    };

    this.setTitle = function(artist, title, coverUrl) {
        let artElm = document.getElementById("gui-artist");
        let titleElm = document.getElementById("gui-title");
        if (artElm) {
            artElm.textContent = artist || "";
            artElm.setAttribute("title", artist || "");
        }
        if (titleElm) {
            titleElm.textContent = title || "";
            titleElm.setAttribute("title", title || "");
        }

        if (typeof TitleDisplayManager !== 'undefined' && TitleDisplayManager.updateOverflow) {
            TitleDisplayManager.updateOverflow();
        }

        if (typeof MediaSessionHandler !== 'undefined') {
            let activeCover = coverUrl 
                || (typeof Background !== 'undefined' && typeof Background.getSongCover === 'function' ? Background.getSongCover() : null)
                || (typeof Background !== 'undefined' && typeof Background.getCurrentSongArtUrl === 'function' ? Background.getCurrentSongArtUrl() : null)
                || './img/art_ph.png';
            MediaSessionHandler.updateMetadata(artist, title, activeCover);
        }
    };

    this.setPlayingState = function(isPlaying) {
        let playBtn = document.getElementById("play");
        if (playBtn) {
            playBtn.classList.remove("fa-play", "fa-pause");
            let icon = playBtn.querySelector("i");
            if (icon) {
                icon.className = "fa-solid " + (isPlaying ? "fa-pause" : "fa-play");
            }
        }
        let libBtn = document.getElementById("btn-library-dock");
        if (libBtn) {
            libBtn.classList.toggle("is-playing", !!isPlaying);
        }
        if (typeof MediaSessionHandler !== 'undefined') {
            MediaSessionHandler.updatePlaybackState(isPlaying);
        }
    };

    this.updatePlayBtn = function() {
        let audio = document.getElementById("audio");
        let isPlaying = (audio && !audio.paused) || DemoTracks.isProceduralActive();
        this.setPlayingState(isPlaying);
    };

    let pipVideo = null;
    let pipTrack = null;

    this.requestPiPFrame = function() {
        if (pipTrack && typeof pipTrack.requestFrame === 'function' && document.pictureInPictureElement) {
            try {
                pipTrack.requestFrame();
            } catch (e) {}
        }
    };

    this.isPiPActive = function() {
        return !!document.pictureInPictureElement;
    };

    this.togglePictureInPicture = async function() {
        try {
            if (document.pictureInPictureElement) {
                await document.exitPictureInPicture();
                this.showToast("Mini-Reproductor PiP: Desactivado", "fa-window-restore");
                return;
            }

            let canvas = document.getElementById("canvas");
            if (!canvas) return;

            if (!pipVideo) {
                pipVideo = document.createElement("video");
                pipVideo.muted = true;
                pipVideo.autoplay = true;
                pipVideo.playsInline = true;
                // Dimensiones 16:9 activas con opacidad mínima para evitar que Chromium
                // considere el video como "occluded / invisible" y aplique estrangulamiento de fotogramas
                pipVideo.style.position = "fixed";
                pipVideo.style.top = "0";
                pipVideo.style.left = "0";
                pipVideo.style.width = "320px";
                pipVideo.style.height = "180px";
                pipVideo.style.opacity = "0.001";
                pipVideo.style.pointerEvents = "none";
                pipVideo.style.zIndex = "-9999";
                document.body.appendChild(pipVideo);

                pipVideo.addEventListener("enterpictureinpicture", () => {
                    let pipBtn = document.getElementById("btn-pip");
                    if (pipBtn) pipBtn.classList.add("active");
                });
                pipVideo.addEventListener("leavepictureinpicture", () => {
                    let pipBtn = document.getElementById("btn-pip");
                    if (pipBtn) pipBtn.classList.remove("active");
                });
            }

            if (!pipVideo.srcObject) {
                let stream = canvas.captureStream ? canvas.captureStream(60) : (canvas.mozCaptureStream ? canvas.mozCaptureStream(60) : null);
                if (!stream) {
                    this.showToast("Picture-in-Picture no soportado por este navegador", "fa-triangle-exclamation");
                    return;
                }
                pipVideo.srcObject = stream;
                let tracks = stream.getVideoTracks();
                if (tracks && tracks.length > 0) {
                    pipTrack = tracks[0];
                }
            }

            await pipVideo.play();
            await pipVideo.requestPictureInPicture();
            this.showToast("Mini-Reproductor Flotante PiP Activado ✨", "fa-arrow-up-right-from-square");
        } catch (err) {
            console.warn("PiP Error:", err);
            this.showToast("No se pudo abrir Picture-in-Picture", "fa-circle-exclamation");
        }
    };

    this.toggleTextField = function(element) {
        if (!element) return;
        let input = element.querySelector("input");

        if (input) {
            // Guardar edición
            let id = element.closest("tr").getAttribute("data-songid");
            let newVal = input.value.trim();
            if (!newVal) {
                element.textContent = input.getAttribute("data-oldval") || "";
                return;
            }
            if (element.parentElement.classList.contains("row-title")) {
                Database.updateTitle(id, newVal);
            } else {
                Database.updateArtist(id, newVal);
            }
            element.textContent = newVal;
        } else {
            // Comenzar edición
            let oldVal = element.textContent.trim();
            element.innerHTML = `<input type="text" class="db-edit-input" value="${oldVal}" data-oldval="${oldVal}">`;
            let newInput = element.querySelector("input");
            if (newInput) {
                newInput.focus();
                newInput.addEventListener("blur", () => this.toggleTextField(element));
                newInput.addEventListener("keydown", (e) => {
                    if (e.key === "Enter") this.toggleTextField(element);
                });
            }
        }
    };

    let toastTimer = null;
    this.showToast = function(message, icon = "fa-circle-info") {
        let toast = document.getElementById("gui-toast");
        if (!toast) {
            toast = document.createElement("div");
            toast.id = "gui-toast";
            toast.className = "gui-toast";
            document.body.appendChild(toast);
        }
        toast.innerHTML = `<i class="fa-solid ${icon}"></i><span>${message}</span>`;
        toast.classList.add("show");
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => {
            toast.classList.remove("show");
        }, 2000);
    };

    let confirmDialogCallback = null;
    let confirmDialogCancelCallback = null;

    /**
     * Abre el modal de confirmación con diseño cyberpunk / Trap Nation
     * options: { title, badge, badgeIcon, message, info, confirmText, cancelText, icon, danger, onConfirm, onCancel }
     */
    this.showConfirmDialog = function(options = {}) {
        let modal = document.getElementById("confirm-modal");
        if (!modal) return;

        let titleEl = document.getElementById("confirm-dialog-title");
        let msgEl = document.getElementById("confirm-dialog-msg");
        let badgeEl = document.getElementById("confirm-dialog-badge");
        let iconEl = document.getElementById("confirm-dialog-icon");
        let infoTextEl = document.getElementById("confirm-dialog-info-text");
        let acceptText = document.getElementById("confirm-dialog-accept-text");
        let cancelBtn = document.getElementById("confirm-dialog-cancel");

        if (titleEl) titleEl.textContent = options.title || "¿Estás seguro?";
        if (msgEl) msgEl.textContent = options.message || "Esta acción no se puede deshacer.";
        if (badgeEl) {
            badgeEl.innerHTML = `<i class="fa-solid ${options.badgeIcon || 'fa-fire'}"></i> ${options.badge || 'ZONA DE PELIGRO'}`;
        }
        if (iconEl) iconEl.className = `fa-solid ${options.icon || 'fa-skull'}`;
        if (infoTextEl && options.info) infoTextEl.textContent = options.info;
        if (acceptText) acceptText.textContent = options.confirmText || "Aceptar";
        if (cancelBtn) cancelBtn.textContent = options.cancelText || "Cancelar";

        confirmDialogCallback = typeof options.onConfirm === 'function' ? options.onConfirm : null;
        confirmDialogCancelCallback = typeof options.onCancel === 'function' ? options.onCancel : null;

        modal.classList.add("show");
        if (typeof SoundEffects !== "undefined") SoundEffects.playModalOpen();
    };

    this.closeConfirmDialog = function(accepted = false) {
        let modal = document.getElementById("confirm-modal");
        if (modal) modal.classList.remove("show");
        if (typeof SoundEffects !== "undefined") SoundEffects.playModalClose();

        if (accepted && typeof confirmDialogCallback === 'function') {
            let cb = confirmDialogCallback;
            confirmDialogCallback = null;
            confirmDialogCancelCallback = null;
            cb();
        } else if (!accepted && typeof confirmDialogCancelCallback === 'function') {
            let cancelCb = confirmDialogCancelCallback;
            confirmDialogCallback = null;
            confirmDialogCancelCallback = null;
            cancelCb();
        } else {
            confirmDialogCallback = null;
            confirmDialogCancelCallback = null;
        }
    };

};

