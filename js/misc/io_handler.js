// IO Handler Modernizado (Keyboard Hotkeys & Window Events en Vanilla JS)
let IoHandler = new function () {

    this.setUp = function () {
        // Atajos de teclado globales
        window.addEventListener("keydown", (event) => {
            let activeTag = document.activeElement ? document.activeElement.tagName.toLowerCase() : "";
            if (activeTag === "input" || activeTag === "textarea") {
                if (event.key === "Escape") {
                    document.activeElement.blur();
                }
                return;
            }

            switch (event.code) {
                case "Space":
                case "MediaPlayPause":
                    event.preventDefault();
                    AudioWrap.togglePlaying();
                    break;

                case "MediaTrackNext":
                    event.preventDefault();
                    Database.playNextSong();
                    break;

                case "MediaTrackPrevious":
                    event.preventDefault();
                    Database.playPrevSong();
                    break;

                case "MediaStop":
                    event.preventDefault();
                    if (AudioWrap.isPlaying()) AudioWrap.togglePlaying();
                    break;

                case "KeyP":
                    // Alternar Bass Booster 808
                    Nodes.cycleBassBoost();
                    break;

                case "KeyF":
                    // Alternar Favorito para la canción actual (F)
                    if (typeof Database !== 'undefined' && Database.toggleCurrentPlayingFavorite) {
                        Database.toggleCurrentPlayingFavorite();
                    }
                    break;

                case "KeyT":
                    // Cambiar al siguiente tema de Nation
                    ThemePresets.nextTheme();
                    break;

                case "KeyM":
                    // Alternar modo de visualizador (Flow 🔥 / Sad 🌧️ / Triángulo 🔺)
                    if (typeof VisualizerModeManager !== 'undefined' && VisualizerModeManager.toggleMode) {
                        VisualizerModeManager.toggleMode();
                    }
                    break;


                case "KeyU":
                    // Alternar silencio (Mute / Unmute)
                    if (Nodes.getVolume() > 0) {
                        AudioWrap.lastVolume = Nodes.getVolume();
                        AudioWrap.setVolume(0);
                        if (typeof GuiWrapper !== 'undefined' && GuiWrapper.showToast) {
                            GuiWrapper.showToast("Volumen Silenciado 🔇", "fa-volume-xmark");
                        }
                    } else {
                        let restored = AudioWrap.lastVolume || 0.85;
                        AudioWrap.setVolume(restored);
                        if (typeof GuiWrapper !== 'undefined' && GuiWrapper.showToast) {
                            GuiWrapper.showToast(`Volumen Restaurado: ${Math.round(restored * 100)}% 🔊`, "fa-volume-high");
                        }
                    }
                    break;

                case "KeyB":
                case "KeyD":
                    // Alternar fondo difuminado o nítido (Blur ON/OFF)
                    let isBlur = Background.toggleBlur();
                    if (typeof GuiWrapper !== 'undefined' && GuiWrapper.showToast) {
                        GuiWrapper.showToast(
                            isBlur ? "Fondo Difuminado: Activado ✨" : "Fondo Nítido: Activado 🖼️",
                            isBlur ? "fa-droplet" : "fa-image"
                        );
                    }
                    break;

                case "KeyV":
                    // Alternar modo de movimiento del fondo
                    let newMotion = Background.cycleMotionMode();
                    if (typeof GuiWrapper !== 'undefined' && GuiWrapper.showToast) {
                        let motionLabels = {
                            bass: "Movimiento Fondo: Bass Zoom 🔊",
                            wobble: "Movimiento Fondo: Tambaleo 3D 🌊",
                            parallax: "Movimiento Fondo: Parallax 3D 🌌",
                            kenburns: "Movimiento Fondo: Cinemático 🎥",
                            breathe: "Movimiento Fondo: Respiración 🍃",
                            hyper: "Movimiento Fondo: Warp Speed 🚀",
                            rave: "Movimiento Fondo: Cyber Rave ⚡",
                            vhs: "Movimiento Fondo: Modo VHS 📼",
                            none: "Movimiento Fondo: Estático 🛑"
                        };
                        GuiWrapper.showToast(motionLabels[newMotion] || "Movimiento Fondo", "fa-film");
                    }
                    break;

                case "KeyX":
                    // Alternar capa atmosférica del fondo (Lluvia / Polvo / Humo / Off)
                    let newAtm = Background.cycleAtmosphere();
                    if (typeof GuiWrapper !== 'undefined' && GuiWrapper.showToast) {
                        let atmLabels = {
                            none: "Atmósfera: Desactivada 🛑",
                            rain: "Atmósfera: Lluvia Neón 🌧️",
                            dust: "Atmósfera: Polvo Cósmico ✨",
                            smoke: "Atmósfera: Humo / Niebla 💨"
                        };
                        let atmIcons = {
                            none: "fa-ban",
                            rain: "fa-cloud-showers-water",
                            dust: "fa-wand-sparkles",
                            smoke: "fa-smog"
                        };
                        GuiWrapper.showToast(atmLabels[newAtm] || "Atmósfera Fondo", atmIcons[newAtm] || "fa-smog");
                    }
                    break;

                case "KeyE":
                    // Alternar modo de vuelo de partículas 3D
                    if (typeof Particles !== 'undefined') {
                        let newPMode = Particles.cycleMode();
                        if (typeof GuiWrapper !== 'undefined' && GuiWrapper.showToast) {
                            let pLabels = {
                                tunnel: "Partículas: Túnel Clásico 🚀",
                                vortex: "Partículas: Vórtice Galáctico 🌌",
                                cylinder: "Partículas: Cilindro 3D 🌪️",
                                supernova: "Partículas: Supernova 💥",
                                embers: "Partículas: Brasas Flotantes 🔥",
                                rain: "Partículas: Lluvia Sad 🌧️"
                            };
                            GuiWrapper.showToast(pLabels[newPMode] || "Partículas 3D", "fa-atom");
                        }
                    }
                    break;

                case "KeyC":
                    // Alternar dirección de movimiento de partículas 3D
                    if (typeof Particles !== 'undefined') {
                        let newDir = Particles.cycleDirection();
                        if (typeof GuiWrapper !== 'undefined' && GuiWrapper.showToast) {
                            let dirLabels = {
                                center: "Partículas: Por Defecto 🎯 (Orgánico)",
                                right: "Partículas: Hacia la Derecha ➡️",
                                left: "Partículas: Hacia la Izquierda ⬅️",
                                top: "Partículas: Hacia Arriba ⬆️",
                                bottom: "Partículas: Hacia Abajo ⬇️",
                                forward: "Partículas: Al Frente (Cámara) 🚀",
                                backward: "Partículas: Al Fondo 🌌"
                            };
                            GuiWrapper.showToast(dirLabels[newDir] || "Dirección Partículas", "fa-arrows-to-dot");
                        }
                    }
                    break;

                case "KeyG":
                    // Alternar resplandor / glow
                    let glow = Canvas.toggleGlow();
                    if (typeof GuiWrapper !== 'undefined' && GuiWrapper.showToast) {
                        GuiWrapper.showToast(glow ? "Resplandor Neón: Activado" : "Resplandor: Desactivado", "fa-sun");
                    }
                    break;

                case "KeyH":
                    // Alternar Modo Cámara VHS Retro
                    if (typeof Background !== 'undefined' && Background.toggleVhsMode) {
                        Background.toggleVhsMode();
                    }
                    break;

                case "KeyL":
                    // Alternar Lente Gravitacional Cósmico / Disparar pasada
                    if (typeof GravitationalLens !== 'undefined' && GravitationalLens.toggle) {
                        GravitationalLens.toggle();
                    }
                    break;

                case "KeyS":
                    // Alternar sacudida de pantalla / shake
                    let shake = Canvas.toggleShake();
                    if (typeof GuiWrapper !== 'undefined' && GuiWrapper.showToast) {
                        let modeText = Canvas.isShakeBlur() ? " (+ Desenfoque 🔥)" : " (Solo 📳)";
                        GuiWrapper.showToast(shake ? `Bass Shake: Activado${modeText}` : "Bass Shake: Desactivado", "fa-burst");
                    }
                    break;

                case "KeyF":
                    // Cambiar fondo (incluye la carátula de la música actual en el ciclo)
                    let bgItem = Background.nextRandomBackground();
                    if (typeof GuiWrapper !== 'undefined' && GuiWrapper.showToast) {
                        let name = (bgItem && bgItem.name) ? bgItem.name : "Siguiente Fondo";
                        let icon = (bgItem && bgItem.icon) ? bgItem.icon : "fa-image";
                        GuiWrapper.showToast(name, icon);
                    }
                    break;

                case "KeyN":
                    // Alternar Fondo de Color Sólido (ON / OFF)
                    if (typeof Background !== 'undefined' && Background.toggleSolidColor) {
                        Background.toggleSolidColor();
                    } else if (typeof Background !== 'undefined' && Background.togglePureBlack) {
                        Background.togglePureBlack();
                    }
                    break;

                case "KeyO":
                    // Alternar modo fondos online (Reddit)
                    let isOnline = Background.toggleOnlineMode();
                    if (typeof GuiWrapper !== 'undefined' && GuiWrapper.showToast) {
                        GuiWrapper.showToast(isOnline ? "Fondos Reddit Online: Activado" : "Fondos Locales Offline", "fa-globe");
                    }
                    break;

                case "KeyR":
                    // Alternar modo de repetición (Desactivado -> Toda la lista -> Canción actual)
                    AudioWrap.toggleRepeat();
                    break;

                case "KeyW":
                    // Alternar Frecuencia de Reacción General (Bajos & 808 vs Toda la Música)
                    if (typeof VisualizerFrequencyManager !== 'undefined' && VisualizerFrequencyManager.toggleMode) {
                        VisualizerFrequencyManager.toggleMode();
                    }
                    break;

                case "Escape":
                    if (typeof ColorPickerStudio !== 'undefined' && ColorPickerStudio.isPopoverOpen()) {
                        ColorPickerStudio.closePopover();
                    } else if (GuiWrapper.isOpen) {
                        GuiWrapper.closeGui();
                    } else if (GuiWrapper.settingsOpen || GuiWrapper.aboutOpen) {
                        GuiWrapper.closeSettings();
                    }
                    break;

                case "ArrowLeft":
                    event.preventDefault();
                    AudioWrap.setProgressSeconds(AudioWrap.getProgressSeconds() - 5);
                    break;

                case "ArrowRight":
                    event.preventDefault();
                    AudioWrap.setProgressSeconds(AudioWrap.getProgressSeconds() + 5);
                    break;

                case "ArrowUp":
                    event.preventDefault();
                    let currentUp = (typeof Nodes !== 'undefined' && Nodes.getVolume) ? Nodes.getVolume() : 0.85;
                    let newVolUp = Math.min(3.0, Math.round((currentUp + 0.05) * 100) / 100);
                    AudioWrap.setVolume(newVolUp);
                    if (typeof GuiWrapper !== 'undefined' && GuiWrapper.showToast) {
                        let pct = Math.round(newVolUp * 100);
                        if (pct > 200) {
                            GuiWrapper.showToast(`Volumen: ${pct}% 🔥 ULTRA BOOSTER`, "fa-fire");
                        } else if (pct > 100) {
                            GuiWrapper.showToast(`Volumen: ${pct}% ⚡ BOOSTER`, "fa-bolt");
                        } else {
                            GuiWrapper.showToast(`Volumen: ${pct}% 🔊`, "fa-volume-high");
                        }
                    }
                    break;

                case "ArrowDown":
                    event.preventDefault();
                    let currentDown = (typeof Nodes !== 'undefined' && Nodes.getVolume) ? Nodes.getVolume() : 0.85;
                    let newVolDown = Math.max(0, Math.round((currentDown - 0.05) * 100) / 100);
                    AudioWrap.setVolume(newVolDown);
                    if (typeof GuiWrapper !== 'undefined' && GuiWrapper.showToast) {
                        let pct = Math.round(newVolDown * 100);
                        if (pct > 200) {
                            GuiWrapper.showToast(`Volumen: ${pct}% 🔥 ULTRA BOOSTER`, "fa-fire");
                        } else if (pct > 100) {
                            GuiWrapper.showToast(`Volumen: ${pct}% ⚡ BOOSTER`, "fa-bolt");
                        } else if (pct === 0) {
                            GuiWrapper.showToast("Volumen Silenciado 🔇", "fa-volume-xmark");
                        } else {
                            GuiWrapper.showToast(`Volumen: ${pct}% 🔉`, "fa-volume-low");
                        }
                    }
                    break;
            }
        });

        // Sincronizar inputs manuales con el display de la canción
        let artistField = document.getElementById("field-artist");
        let titleField = document.getElementById("field-title");

        if (artistField) {
            artistField.addEventListener("input", function () {
                GuiWrapper.setTitle(this.value, titleField ? titleField.value : "");
            });
        }

        if (titleField) {
            titleField.addEventListener("input", function () {
                GuiWrapper.setTitle(artistField ? artistField.value : "", this.value);
            });
        }
    };

};
