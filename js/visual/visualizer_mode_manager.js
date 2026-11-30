/**
 * Trap Nation Visualizer - Visualizer Mode Manager
 * Manages the multi-visualizer experience in real-time:
 * - 'flow': High-energy Trap Nation classic (radial spectrum spikes, bass bounce, 3D tunnel) 🔥
 * - 'sad': Atmospheric Sad Nation (liquid dual horizon wave, weeping moon halo, 3D falling rain) 🌧️
 * - 'triangle': Cyber Triangle Epic (concentric audio-reactive neon triangles, vertex plasma nodes) 🔺
 * - 'avee': Avee Triangle Classic (perpendicular bar spectrum, 6-pointed star, laser flare) 🔯
 * - 'phonk': Phonk Wave (Purple Avee sine multi-wave, LED bars, RGB drop aberration) ⚡
 * - 'fire': Inferno Engine (volcanic thermal flames, embers, shockwaves, magma ring) 🔥
 * - 'aura': Aura Bounce (reactive center image bounce, silhouette plasma outline glow) ⚡
 * - 'frost': Frost Flow (3D faceted ice crystals, polar aurora borealis, permafrost ring, blizzard) ❄️🧊
 */

const VisualizerModeManager = (function () {
    const STORAGE_KEY = "trap_nation_viz_mode";
    let currentMode = "flow"; // 'flow' | 'sad' | 'triangle' | 'avee' | 'phonk' | 'fire' | 'aura' | 'frost'
    let previousParticleMode = "tunnel";
    let previousParticleShape = "dot";

    function getMode() {
        return currentMode;
    }

    function isSad() {
        return currentMode === "sad";
    }

    function isTriangle() {
        return currentMode === "triangle";
    }

    function isAvee() {
        return currentMode === "avee";
    }

    function isPhonk() {
        return currentMode === "phonk";
    }

    function isFire() {
        return currentMode === "fire";
    }

    function isAura() {
        return currentMode === "aura";
    }

    function isFrost() {
        return currentMode === "frost";
    }

    function setMode(mode, notify = true) {
        if (mode !== "flow" && mode !== "sad" && mode !== "triangle" && mode !== "avee" && mode !== "phonk" && mode !== "fire" && mode !== "aura" && mode !== "frost") mode = "flow";
        currentMode = mode;

        try {
            localStorage.setItem(STORAGE_KEY, currentMode);
        } catch (e) {
            console.warn("Could not save visualizer mode preference:", e);
        }

        // Apply visual and physics changes
        applyMode(currentMode);

        // Update UI elements
        syncUI();

        if (notify) {
            if (typeof SoundEffects !== "undefined" && SoundEffects.playClick) {
                SoundEffects.playClick();
            }
            if (typeof GuiWrapper !== "undefined" && GuiWrapper.showToast) {
                if (currentMode === "sad") {
                    GuiWrapper.showToast("Modo Sad Activado 🌧️ (Melancolía & Lluvia)", "fa-cloud-rain");
                } else if (currentMode === "triangle") {
                    GuiWrapper.showToast("Modo Cyber Triangle 🔺 (Prisma Neón)", "fa-play");
                } else if (currentMode === "avee") {
                    GuiWrapper.showToast("Modo Avee Triangle Activado 🔯 (Estrella de Barras)", "fa-shapes");
                } else if (currentMode === "phonk") {
                    GuiWrapper.showToast("Modo Phonk Wave Activado ⚡ (Purple Avee)", "fa-bolt");
                } else if (currentMode === "fire") {
                    GuiWrapper.showToast("Modo Inferno Activado 🔥 (Llamas Vivas & Fuego)", "fa-fire-flame-curved");
                } else if (currentMode === "aura") {
                    GuiWrapper.showToast("Modo Aura Bounce Activado ⚡ (Silueta Reactiva)", "fa-bolt-lightning");
                } else if (currentMode === "frost") {
                    GuiWrapper.showToast("Modo Frost Flow Activado ❄️ (Hielo & Glaciar)", "fa-snowflake");
                } else {
                    GuiWrapper.showToast("Modo Flow Activado 🔥 (Trap & Bass)", "fa-fire");
                }
            }
        }
    }

    function toggleMode() {
        if (currentMode === "flow") {
            setMode("sad", true);
        } else if (currentMode === "sad") {
            setMode("triangle", true);
        } else if (currentMode === "triangle") {
            setMode("avee", true);
        } else if (currentMode === "avee") {
            setMode("phonk", true);
        } else if (currentMode === "phonk") {
            setMode("fire", true);
        } else if (currentMode === "fire") {
            setMode("aura", true);
        } else if (currentMode === "aura") {
            setMode("frost", true);
        } else {
            setMode("flow", true);
        }
    }

    function applyMode(mode) {
        if (document.body) {
            document.body.classList.toggle("viz-mode-sad", mode === "sad");
            document.body.classList.toggle("viz-mode-flow", mode === "flow");
            document.body.classList.toggle("viz-mode-triangle", mode === "triangle");
            document.body.classList.toggle("viz-mode-avee", mode === "avee");
            document.body.classList.toggle("viz-mode-phonk", mode === "phonk");
            document.body.classList.toggle("viz-mode-fire", mode === "fire");
            document.body.classList.toggle("viz-mode-aura", mode === "aura");
            document.body.classList.toggle("viz-mode-frost", mode === "frost");
        }

        // Particle system integration
        if (typeof Particles !== "undefined" && Particles.setMode) {
            if (mode === "sad") {
                // Save current particle settings to restore later
                previousParticleMode = Particles.getMode ? Particles.getMode() : "tunnel";
                previousParticleShape = Particles.getShape ? Particles.getShape() : "dot";

                // Switch to rain physics and teardrop shape with icy rain cyan color
                if (Particles.setShape) Particles.setShape("raindrop");
                if (typeof Particles.setTriangleVisible === "function") Particles.setTriangleVisible(true);
                Particles.setMode("rain");
                if (Particles.setDirection) Particles.setDirection("top");
                if (Particles.setThemeColor && typeof ThemePresets !== "undefined") {
                    let curTheme = ThemePresets.getCurrentTheme();
                    let color = (curTheme && curTheme.particleColor !== undefined) ? curTheme.particleColor : 0x00f2fe;
                    Particles.setThemeColor(color);
                }
            } else if (mode === "triangle") {
                // Apply triangle particle preference (hidden or visible)
                if (typeof TriangleSpectrum !== "undefined" && TriangleSpectrum.applyParticlesVisibility) {
                    TriangleSpectrum.applyParticlesVisibility();
                }
                // Geometric floating sparks / tunnel with triangle theme color
                if (Particles.setShape) Particles.setShape("spark");
                Particles.setMode("tunnel");
                if (Particles.setDirection) Particles.setDirection("center");
                if (Particles.setThemeColor && typeof ThemePresets !== "undefined") {
                    let curTheme = ThemePresets.getCurrentTheme();
                    let color = curTheme ? (curTheme.particleColor || 0xff007f) : 0xff007f;
                    Particles.setThemeColor(color);
                }
            } else if (mode === "avee") {
                // Apply Avee Triangle particle preference
                if (typeof AveeTriangleSpectrum !== "undefined" && AveeTriangleSpectrum.applyParticlesVisibility) {
                    AveeTriangleSpectrum.applyParticlesVisibility();
                }
                if (Particles.setShape) Particles.setShape("spark");
                Particles.setMode("tunnel");
                if (Particles.setDirection) Particles.setDirection("center");
                if (Particles.setThemeColor) {
                    Particles.setThemeColor(0x00f2fe);
                }
            } else if (mode === "phonk") {
                // Apply phonk particle preference (brasas cósmicas / drift sparks)
                if (typeof PhonkSpectrum !== "undefined" && PhonkSpectrum.applyParticlesVisibility) {
                    PhonkSpectrum.applyParticlesVisibility();
                }
                if (Particles.setShape) Particles.setShape("spark");
                Particles.setMode("embers");
                if (Particles.setDirection) Particles.setDirection("top");
                if (Particles.setThemeColor) {
                    Particles.setThemeColor(0xc77dff);
                }
            } else if (mode === "fire") {
                // Apply fire particle preference (floating fiery embers)
                if (typeof FireSpectrum !== "undefined" && FireSpectrum.applyParticlesVisibility) {
                    FireSpectrum.applyParticlesVisibility();
                }
                if (Particles.setShape) Particles.setShape("spark");
                Particles.setMode("embers");
                if (Particles.setDirection) Particles.setDirection("top");
                if (Particles.setThemeColor) {
                    Particles.setThemeColor(0xff4500);
                }
            } else if (mode === "aura") {
                // Apply Aura Bounce particle preference
                if (Particles.setShape) Particles.setShape("spark");
                Particles.setMode("tunnel");
                if (Particles.setDirection) Particles.setDirection("center");
                if (Particles.setThemeColor) {
                    Particles.setThemeColor(0x00e676);
                }
                if (typeof AuraSpectrum !== "undefined" && AuraSpectrum.applyParticlesVisibility) {
                    AuraSpectrum.applyParticlesVisibility();
                }
            } else if (mode === "frost") {
                // Apply Frost Flow particle preference (cristales y ventisca de hielo)
                if (typeof FrostSpectrum !== "undefined" && FrostSpectrum.applyParticlesVisibility) {
                    FrostSpectrum.applyParticlesVisibility();
                }
                if (Particles.setShape) Particles.setShape("spark");
                Particles.setMode("tunnel");
                if (Particles.setDirection) Particles.setDirection("center");
                if (Particles.setThemeColor) {
                    Particles.setThemeColor(0x00f2fe);
                }
            } else {
                if (typeof Particles.setTriangleVisible === "function") {
                    Particles.setTriangleVisible(true);
                }
                // Restore previous flow particle settings
                if (Particles.setShape) Particles.setShape(previousParticleShape || "dot");
                Particles.setMode(previousParticleMode === "rain" ? "tunnel" : previousParticleMode);
                if (Particles.setDirection) Particles.setDirection("center");
                if (Particles.setThemeColor && typeof ThemePresets !== "undefined") {
                    let curTheme = ThemePresets.getCurrentTheme();
                    let color = curTheme ? curTheme.particleColor : 0xfffc00;
                    Particles.setThemeColor(color);
                }
            }
        }

        // Refresh canvas glow and shadows
        if (typeof Canvas !== "undefined" && Canvas.setStyling) {
            Canvas.setStyling();
        }
    }

    function syncUI() {
        // 1. Top bar toggle button
        const toggleBtn = document.getElementById("viz-mode-toggle");
        if (toggleBtn) {
            toggleBtn.classList.toggle("mode-sad", currentMode === "sad");
            toggleBtn.classList.toggle("mode-flow", currentMode === "flow");
            toggleBtn.classList.toggle("mode-triangle", currentMode === "triangle");
            toggleBtn.classList.toggle("mode-avee", currentMode === "avee");
            toggleBtn.classList.toggle("mode-phonk", currentMode === "phonk");
            toggleBtn.classList.toggle("mode-fire", currentMode === "fire");
            toggleBtn.classList.toggle("mode-aura", currentMode === "aura");
            toggleBtn.classList.toggle("mode-frost", currentMode === "frost");

            const icon = toggleBtn.querySelector(".viz-mode-icon");
            const label = toggleBtn.querySelector(".viz-mode-label");

            if (currentMode === "sad") {
                if (icon) icon.innerHTML = '<i class="fa-solid fa-cloud-showers-heavy"></i>';
                if (label) label.textContent = "SAD 🌧️";
                toggleBtn.setAttribute("title", "Cambiar a Modo Triangle 🔺 (Tecla M)");
            } else if (currentMode === "triangle") {
                if (icon) icon.innerHTML = '<i class="fa-solid fa-play" style="transform: rotate(-90deg); display: inline-block;"></i>';
                if (label) label.textContent = "TRIANGLE 🔺";
                toggleBtn.setAttribute("title", "Cambiar a Modo Avee 🔯 (Tecla M)");
            } else if (currentMode === "avee") {
                if (icon) icon.innerHTML = '<i class="fa-solid fa-shapes"></i>';
                if (label) label.textContent = "AVEE 🔯";
                toggleBtn.setAttribute("title", "Cambiar a Modo Phonk ⚡ (Tecla M)");
            } else if (currentMode === "phonk") {
                if (icon) icon.innerHTML = '<i class="fa-solid fa-bolt"></i>';
                if (label) label.textContent = "PHONK ⚡";
                toggleBtn.setAttribute("title", "Cambiar a Modo Inferno 🔥 (Tecla M)");
            } else if (currentMode === "fire") {
                if (icon) icon.innerHTML = '<i class="fa-solid fa-fire-flame-curved"></i>';
                if (label) label.textContent = "INFERNO 🔥";
                toggleBtn.setAttribute("title", "Cambiar a Modo Aura ⚡ (Tecla M)");
            } else if (currentMode === "aura") {
                if (icon) icon.innerHTML = '<i class="fa-solid fa-bolt-lightning"></i>';
                if (label) label.textContent = "AURA ⚡";
                toggleBtn.setAttribute("title", "Cambiar a Modo Frost ❄️ (Tecla M)");
            } else if (currentMode === "frost") {
                if (icon) icon.innerHTML = '<i class="fa-solid fa-snowflake"></i>';
                if (label) label.textContent = "FROST ❄️";
                toggleBtn.setAttribute("title", "Cambiar a Modo Flow 🔥 (Tecla M)");
            } else {
                if (icon) icon.innerHTML = '<i class="fa-solid fa-fire"></i>';
                if (label) label.textContent = "FLOW 🔥";
                toggleBtn.setAttribute("title", "Cambiar a Modo Sad 🌧️ (Tecla M)");
            }
        }

        // 2. Settings modal cards
        const cards = document.querySelectorAll(".viz-mode-card");
        cards.forEach(card => {
            const cardMode = card.getAttribute("data-vmode");
            card.classList.toggle("active", cardMode === currentMode);
        });

        // 3. Settings modal conditional panels
        const sadPanel = document.getElementById("sad-ripples-settings-panel");
        if (sadPanel) {
            sadPanel.style.display = (currentMode === "sad") ? "flex" : "none";
        }

        const trianglePanel = document.getElementById("triangle-settings-panel");
        if (trianglePanel) {
            trianglePanel.style.display = (currentMode === "triangle") ? "flex" : "none";
        }

        const aveePanel = document.getElementById("avee-settings-panel");
        if (aveePanel) {
            aveePanel.style.display = (currentMode === "avee") ? "flex" : "none";
        }

        const phonkPanel = document.getElementById("phonk-settings-panel");
        if (phonkPanel) {
            phonkPanel.style.display = (currentMode === "phonk") ? "flex" : "none";
        }

        const firePanel = document.getElementById("fire-settings-panel");
        if (firePanel) {
            firePanel.style.display = (currentMode === "fire") ? "flex" : "none";
        }

        const auraPanel = document.getElementById("aura-settings-panel");
        if (auraPanel) {
            auraPanel.style.display = (currentMode === "aura") ? "flex" : "none";
        }

        const frostPanel = document.getElementById("frost-settings-panel");
        if (frostPanel) {
            frostPanel.style.display = (currentMode === "frost") ? "flex" : "none";
        }
    }

    function init() {
        let saved = "flow";
        try {
            saved = localStorage.getItem(STORAGE_KEY) || "flow";
        } catch (e) {
            saved = "flow";
        }

        if (saved !== "flow" && saved !== "sad" && saved !== "triangle" && saved !== "avee" && saved !== "phonk" && saved !== "fire" && saved !== "aura" && saved !== "frost") saved = "flow";
        currentMode = saved;
        applyMode(currentMode);
        syncUI();

        // Re-apply once full window has loaded (to guarantee 3D WebGL particles are instantiated)
        window.addEventListener("load", function () {
            applyMode(currentMode);
            syncUI();
            if (typeof TriangleSpectrum !== "undefined" && TriangleSpectrum.updateUI) {
                TriangleSpectrum.updateUI();
            }
            if (typeof AveeTriangleSpectrum !== "undefined" && AveeTriangleSpectrum.updateUI) {
                AveeTriangleSpectrum.updateUI();
            }
            if (typeof PhonkSpectrum !== "undefined" && PhonkSpectrum.updateUI) {
                PhonkSpectrum.updateUI();
            }
            if (typeof FireSpectrum !== "undefined" && FireSpectrum.updateUI) {
                FireSpectrum.updateUI();
            }
            if (typeof AuraSpectrum !== "undefined" && AuraSpectrum.updateUI) {
                AuraSpectrum.updateUI();
            }
            if (typeof FrostSpectrum !== "undefined" && FrostSpectrum.updateUI) {
                FrostSpectrum.updateUI();
            }
        });
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", init);
    } else {
        setTimeout(init, 0);
    }

    return {
        init: init,
        getMode: getMode,
        isSad: isSad,
        isTriangle: isTriangle,
        isAvee: isAvee,
        isPhonk: isPhonk,
        isFire: isFire,
        isAura: isAura,
        isFrost: isFrost,
        setMode: setMode,
        toggleMode: toggleMode,
        applyMode: applyMode,
        syncUI: syncUI
    };
})();

if (typeof window !== "undefined") {
    window.VisualizerModeManager = VisualizerModeManager;
}
