// AudioWrap Modernizado (Vanilla JS & Smooth Scrubber)
let AudioWrap = new function() {

    let audioPlayer;
    let playBtn;
    let progressBar;
    let progressThumb;
    let scrubberWrap;
    let timeDisplay;
    let muteBtn;
    let volumeSlider;
    let player;
    let repeatMode = localStorage.getItem('tn_repeat_mode');
    if (!['off', 'all', 'one'].includes(repeatMode)) {
        let legacy = localStorage.getItem('tn_repeat');
        repeatMode = (legacy === 'true') ? 'one' : 'all';
    }

    let isSeeking = false;
    let seekTargetPos = 0;

    this.lastVolume = 1.0;
    let lastSaveTime = 0;

    this.getTime = function(seconds) {
        if (isNaN(seconds) || seconds < 0) return "00:00";
        let m = Math.floor(seconds / 60);
        let s = Math.floor(seconds % 60);
        return (m < 10 ? "0" + m : m) + ":" + (s < 10 ? "0" + s : s);
    };

    this.setUp = function() {
        audioPlayer = document.getElementById("audio-player");
        playBtn = document.getElementById("play");
        progressBar = document.getElementById("progressbar");
        progressThumb = document.getElementById("progressbar-thumb");
        scrubberWrap = document.querySelector(".scrubber-wrap");
        timeDisplay = document.getElementById("time");
        muteBtn = document.getElementById("mute");
        volumeSlider = document.getElementById("volume");
        player = document.getElementById("audio");

        let savedVol = localStorage.getItem("tn_volume");
        if (savedVol !== null) {
            this.setVolume(parseFloat(savedVol));
        } else {
            this.setVolume(0.85);
        }

        if (playBtn) {
            playBtn.addEventListener("click", (e) => {
                e.preventDefault();
                e.stopPropagation();
                this.togglePlaying();
            });
        }

        if (player) {
            player.loop = (repeatMode === 'one');
            player.addEventListener("play", () => {
                GuiWrapper.setPlayingState(true);
                if (typeof MediaSessionHandler !== 'undefined') MediaSessionHandler.updatePlaybackState(true);
                if (typeof Database !== 'undefined' && Database.updateActiveRowUI) Database.updateActiveRowUI();
            });
            player.addEventListener("pause", () => {
                GuiWrapper.setPlayingState(false);
                if (typeof MediaSessionHandler !== 'undefined') MediaSessionHandler.updatePlaybackState(false);
                if (typeof Canvas !== 'undefined' && Canvas.clearShakeBlur) Canvas.clearShakeBlur();
                if (typeof Database !== 'undefined' && Database.updateActiveRowUI) Database.updateActiveRowUI();
                if (typeof Database !== 'undefined' && Database.saveLastPlayedState) Database.saveLastPlayedState();
            });
            player.addEventListener("seeked", () => {
                if (typeof Database !== 'undefined' && Database.saveLastPlayedState) Database.saveLastPlayedState();
            });
            player.addEventListener("loadedmetadata", () => {
                if (player.duration && isFinite(player.duration) && typeof Database !== 'undefined' && Database.updateCurrentSongDuration) {
                    Database.updateCurrentSongDuration(player.duration);
                }
            });
            window.addEventListener("beforeunload", () => {
                if (typeof Database !== 'undefined' && Database.saveLastPlayedState) {
                    Database.saveLastPlayedState();
                }
            });
        }

        this.updateRepeatUI();

        // Barra de progreso interactiva (Seekbar) con circulito playhead ultra-fluido
        if (progressBar || scrubberWrap) {
            let track = scrubberWrap || progressBar;

            const calculatePos = (e) => {
                let rect = track.getBoundingClientRect();
                if (!rect || rect.width <= 0) return 0;
                let clientX = e.clientX !== undefined ? e.clientX : (e.touches && e.touches[0] ? e.touches[0].clientX : 0);
                return Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
            };

            const updateVisualSeek = (pos) => {
                seekTargetPos = pos;
                let pct = pos * 100;
                if (progressBar) progressBar.value = pct;
                if (!progressThumb) progressThumb = document.getElementById("progressbar-thumb");
                if (progressThumb) progressThumb.style.left = `${pct}%`;

                if (timeDisplay && player && player.duration && isFinite(player.duration)) {
                    let previewTime = pos * player.duration;
                    timeDisplay.textContent = `${AudioWrap.getTime(previewTime)} / ${AudioWrap.getTime(player.duration)}`;
                }
            };

            const startSeek = (e) => {
                if (e.type === 'mousedown' && e.button !== 0) return;
                isSeeking = true;
                if (scrubberWrap) scrubberWrap.classList.add("is-seeking");
                let pos = calculatePos(e);
                updateVisualSeek(pos);
            };

            const moveSeek = (e) => {
                if (!isSeeking) return;
                let pos = calculatePos(e);
                updateVisualSeek(pos);
            };

            const endSeek = (e) => {
                if (!isSeeking) return;
                isSeeking = false;
                if (scrubberWrap) scrubberWrap.classList.remove("is-seeking");

                if (e && (e.clientX !== undefined || (e.changedTouches && e.changedTouches[0]))) {
                    let clientX = e.clientX !== undefined ? e.clientX : e.changedTouches[0].clientX;
                    let rect = track.getBoundingClientRect();
                    if (rect && rect.width > 0) {
                        seekTargetPos = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
                    }
                }

                if (player && player.duration && isFinite(player.duration) && player.duration > 0) {
                    let targetTime = seekTargetPos * player.duration;
                    try {
                        player.currentTime = targetTime;
                    } catch (seekErr) {
                        console.warn("Seek error:", seekErr);
                    }
                    if (typeof MediaSessionHandler !== 'undefined') {
                        MediaSessionHandler.updatePositionState(targetTime, player.duration);
                    }
                }
            };

            track.addEventListener("mousedown", startSeek);
            track.addEventListener("touchstart", startSeek, { passive: true });

            window.addEventListener("mousemove", moveSeek);
            window.addEventListener("touchmove", moveSeek, { passive: true });

            window.addEventListener("mouseup", endSeek);
            window.addEventListener("touchend", endSeek, { passive: true });
        }

        // Control de volumen interactivo (Soporta 0% hasta 300% Booster)
        if (volumeSlider) {
            volumeSlider.addEventListener("input", (e) => {
                this.setVolume(parseFloat(e.target.value) / 100);
            });
        }

        // Rueda de ratón sobre el grupo de volumen para ajuste rápido
        let volGroup = document.getElementById("volume-group") || (volumeSlider ? volumeSlider.closest(".volume-group") : null);
        if (volGroup) {
            volGroup.addEventListener("wheel", (e) => {
                e.preventDefault();
                let current = (typeof Nodes !== 'undefined' && Nodes.getVolume) ? Nodes.getVolume() : 0.85;
                let step = e.deltaY < 0 ? 0.05 : -0.05;
                let newVol = Math.round((current + step) * 100) / 100;
                this.setVolume(newVol);
                if (typeof GuiWrapper !== 'undefined' && GuiWrapper.showToast) {
                    let pct = Math.round(newVol * 100);
                    if (pct > 200) {
                        GuiWrapper.showToast(`Volumen: ${pct}% 🔥 ULTRA BOOSTER`, "fa-fire");
                    } else if (pct > 100) {
                        GuiWrapper.showToast(`Volumen: ${pct}% ⚡ BOOSTER`, "fa-bolt");
                    }
                }
            }, { passive: false });
        }

        if (muteBtn) {
            muteBtn.addEventListener("click", () => {
                let current = (typeof Nodes !== 'undefined' && Nodes.getVolume) ? Nodes.getVolume() : 0.85;
                if (current > 0) {
                    this.lastVolume = current;
                    this.setVolume(0);
                } else {
                    this.setVolume(this.lastVolume || 0.85);
                }
            });

            // Doble clic en el botón de mute para restablecer rápidamente al 100% estándar
            muteBtn.addEventListener("dblclick", (e) => {
                e.preventDefault();
                e.stopPropagation();
                this.setVolume(1.0);
                if (typeof GuiWrapper !== 'undefined' && GuiWrapper.showToast) {
                    GuiWrapper.showToast("Volumen: 100% (Estándar) 🔊", "fa-volume-high");
                }
            });
        }

        // Doble clic en el badge de porcentaje para restablecer a 100%
        let volBadge = document.getElementById("volume-val-badge");
        if (volBadge) {
            volBadge.addEventListener("dblclick", (e) => {
                e.preventDefault();
                e.stopPropagation();
                this.setVolume(1.0);
                if (typeof GuiWrapper !== 'undefined' && GuiWrapper.showToast) {
                    GuiWrapper.showToast("Volumen: 100% (Estándar) 🔊", "fa-volume-high");
                }
            });
        }

        Callbacks.addCallback(this.updateProgress);
    };

    this.updateProgress = function() {
        if (!player) return;
        if (isSeeking) return; // Proteger contra sobreescritura del bucle de 60 FPS mientras se arrastra la barra

        if (DemoTracks.isProceduralActive()) {
            if (progressBar) progressBar.value = 50;
            if (progressThumb) progressThumb.style.left = "50%";
            if (timeDisplay) timeDisplay.textContent = "SYNTH ∞";
            return;
        }

        let cur = player.currentTime || 0;
        let dur = player.duration || 0;

        if (progressBar && dur > 0) {
            let pct = Math.max(0, Math.min(100, (cur / dur) * 100));
            progressBar.value = pct;
            if (!progressThumb) progressThumb = document.getElementById("progressbar-thumb");
            if (progressThumb) {
                progressThumb.style.left = `${pct}%`;
            }
        }

        if (timeDisplay) {
            timeDisplay.textContent = `${AudioWrap.getTime(cur)} / ${AudioWrap.getTime(dur)}`;
        }

        if (typeof MediaSessionHandler !== 'undefined' && dur > 0) {
            MediaSessionHandler.updatePositionState(cur, dur);
        }

        // Persistir la última posición de reproducción en segundo plano cada 1.5s
        let now = Date.now();
        if (now - lastSaveTime > 1500 && cur > 0) {
            lastSaveTime = now;
            if (typeof Database !== 'undefined' && Database.saveLastPlayedState) {
                Database.saveLastPlayedState(cur);
            }
        }
    };

    let lastToggleTime = 0;
    this.togglePlaying = function() {
        let now = Date.now();
        if (now - lastToggleTime < 200) return;
        lastToggleTime = now;

        if (!player) return;

        let ctx = Nodes.getContext();
        if (ctx && ctx.state === "suspended") {
            ctx.resume();
        }

        if (Nodes.isMicrophoneActive()) {
            Nodes.stopMicrophone();
            return;
        }

        if (DemoTracks.isProceduralActive()) {
            DemoTracks.stopProcedural();
            GuiWrapper.setPlayingState(false);
            return;
        }

        if (player.src === "" || player.src === window.location.href) {
            // Si no hay canción cargada, reproducir la primera demo
            Database.playDemoTrack(0);
            return;
        }

        if (player.paused) {
            player.play().then(() => {
                GuiWrapper.setPlayingState(true);
            }).catch(console.warn);
        } else {
            player.pause();
            GuiWrapper.setPlayingState(false);
        }
    };

    this.setVolume = function(val) {
        let clamped = Math.max(0, Math.min(3.0, parseFloat(val) || 0));
        if (typeof Nodes !== 'undefined' && Nodes.setVolume) {
            Nodes.setVolume(clamped);
        }

        let pct = Math.round(clamped * 100);

        if (volumeSlider) {
            volumeSlider.value = pct;
            volumeSlider.classList.toggle("is-boosted", clamped > 1.0 && clamped <= 2.0);
            volumeSlider.classList.toggle("is-ultra-boost", clamped > 2.0);
            volumeSlider.title = clamped > 1.0 ? `Volumen: ${pct}% (Booster Activo)` : `Volumen: ${pct}% (↑/↓)`;
        }

        let badge = document.getElementById("volume-val-badge");
        if (badge) {
            if (clamped <= 1.0) {
                badge.textContent = `${pct}%`;
                badge.className = "volume-val-badge";
            } else if (clamped <= 2.0) {
                badge.textContent = `${pct}% ⚡`;
                badge.className = "volume-val-badge is-boosted";
            } else {
                badge.textContent = `${pct}% 🔥`;
                badge.className = "volume-val-badge is-ultra-boost";
            }
        }

        let group = document.getElementById("volume-group") || (volumeSlider ? volumeSlider.closest(".volume-group") : null);
        if (group) {
            group.classList.toggle("is-boosted", clamped > 1.0 && clamped <= 2.0);
            group.classList.toggle("is-ultra-boost", clamped > 2.0);
        }

        if (muteBtn) {
            muteBtn.classList.remove("fa-volume-up", "fa-volume-down", "fa-volume-off");
            let icon = muteBtn.querySelector("i");
            if (icon) {
                if (clamped === 0) {
                    icon.className = "fa-solid fa-volume-xmark";
                } else if (clamped > 2.0) {
                    icon.className = "fa-solid fa-volume-high fire-icon";
                } else if (clamped > 1.0) {
                    icon.className = "fa-solid fa-volume-high boost-icon";
                } else if (clamped >= 0.5) {
                    icon.className = "fa-solid fa-volume-high";
                } else {
                    icon.className = "fa-solid fa-volume-low";
                }
            }
        }

        localStorage.setItem("tn_volume", clamped);
        return clamped;
    };

    this.isPlaying = function() {
        return (player && !player.paused) || DemoTracks.isProceduralActive();
    };

    this.setProgressSeconds = function(sec) {
        if (player && player.duration) {
            player.currentTime = Math.max(0, Math.min(player.duration, sec));
        }
    };

    this.getProgressSeconds = function() {
        return player ? player.currentTime : 0;
    };

    this.pause = function() {
        if (player && !player.paused) {
            player.pause();
            GuiWrapper.setPlayingState(false);
        }
    };

    this.play = function() {
        if (player && player.paused) {
            player.play().catch(console.warn);
            GuiWrapper.setPlayingState(true);
        }
    };

    this.toggleRepeat = function() {
        if (repeatMode === 'off') {
            repeatMode = 'all';
        } else if (repeatMode === 'all') {
            repeatMode = 'one';
        } else {
            repeatMode = 'off';
        }

        localStorage.setItem('tn_repeat_mode', repeatMode);
        localStorage.setItem('tn_repeat', repeatMode === 'one' ? 'true' : 'false');

        if (player) {
            player.loop = (repeatMode === 'one');
        }

        this.updateRepeatUI();

        if (typeof GuiWrapper !== 'undefined' && GuiWrapper.showToast) {
            if (repeatMode === 'all') {
                GuiWrapper.showToast("Repetir: Toda la lista en bucle 🔁", "fa-repeat");
            } else if (repeatMode === 'one') {
                GuiWrapper.showToast("Repetir: Canción actual en bucle 🔂", "fa-repeat");
            } else {
                GuiWrapper.showToast("Repetir: Desactivado (Hasta el final)", "fa-ban");
            }
        }

        return repeatMode;
    };

    this.getRepeatMode = function() {
        return repeatMode;
    };

    this.isRepeat = function() {
        return repeatMode === 'one';
    };

    this.updateRepeatUI = function() {
        let repeatBtn = document.getElementById("repeat");
        let repeatBadge = document.getElementById("repeat-badge");
        if (repeatBtn) {
            repeatBtn.classList.toggle("active", repeatMode !== 'off');
            repeatBtn.classList.toggle("repeat-all", repeatMode === 'all');
            repeatBtn.classList.toggle("repeat-one", repeatMode === 'one');

            let titles = {
                'off': "Repetición: Desactivada (R)",
                'all': "Repetición: Toda la lista en bucle (R)",
                'one': "Repetición: Canción actual en bucle (R)"
            };
            repeatBtn.setAttribute("title", titles[repeatMode] || "Modo de Repetición (R)");
        }
        if (repeatBadge) {
            repeatBadge.style.display = (repeatMode === 'one') ? "flex" : "none";
        }
    };

    this.handleSongEnded = function() {
        if (repeatMode === 'one') {
            if (player) {
                player.currentTime = 0;
                player.play().catch(console.warn);
            }
        } else if (repeatMode === 'all') {
            Database.playNextSong({ loop: true });
        } else {
            Database.playNextSong({ loop: false });
        }
    };

};