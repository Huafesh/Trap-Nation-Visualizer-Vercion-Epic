/**
 * Trap Nation Visualizer - Frequency Reaction Manager 🌐🔊
 * Gestor global de la frecuencia de reacción de TODOS los visualizadores.
 * Permite alternar entre:
 * - 'bass': Reacción enfocada en bombos, sub-bajos y 808s (modo Trap Nation clásico).
 * - 'full': Reacción a toda la música literalmente (voces, melodías, sintetizadores, guitarras, agudos y bajos).
 * 
 * Funciona de manera general para cualquier visualizador:
 * Flow 🔥 (Trap radial), Sad 🌧️, Cyber Triangle 🔺, Avee Triangle 🔯, Phonk Wave ⚡,
 * Modo Inferno 🔥 y Aura Bounce ⚡.
 */

let VisualizerFrequencyManager = new function () {

    const STORAGE_KEY_GLOBAL = "tn_visualizer_freq_mode";
    const STORAGE_KEY_AURA = "tn_aura_freq_mode";

    // Inicializar estado: por defecto 'bass' o el valor guardado
    let currentMode = "bass";
    try {
        let saved = localStorage.getItem(STORAGE_KEY_GLOBAL) || localStorage.getItem(STORAGE_KEY_AURA);
        if (saved === "full" || saved === "bass") {
            currentMode = saved;
        }
    } catch (e) {}

    this.getMode = function () {
        return currentMode;
    };

    this.isFull = function () {
        return currentMode === "full";
    };

    this.isBass = function () {
        return currentMode === "bass";
    };

    this.setMode = function (mode, silent = false) {
        currentMode = (mode === "full") ? "full" : "bass";

        try {
            localStorage.setItem(STORAGE_KEY_GLOBAL, currentMode);
            localStorage.setItem(STORAGE_KEY_AURA, currentMode);
        } catch (e) {}

        this.updateUI();

        if (!silent) {
            if (typeof SoundEffects !== "undefined" && SoundEffects.playClick) {
                SoundEffects.playClick();
            }
            if (typeof GuiWrapper !== "undefined" && GuiWrapper.showToast) {
                let msg = (currentMode === "full")
                    ? "Frecuencia de Reacción: Toda la Música 🌐 (Voces, Melodías y Bajos)"
                    : "Frecuencia de Reacción: Bajos & 808 🔊 (Predeterminado)";
                let icon = (currentMode === "full") ? "fa-music" : "fa-drum";
                GuiWrapper.showToast(msg, icon);
            }
        }
    };

    this.toggleMode = function () {
        this.setMode(currentMode === "full" ? "bass" : "full");
    };

    this.updateUI = function () {
        let isFull = (currentMode === "full");
        let labelText = isFull ? "Toda la Música 🌐" : "Bajos & 808 🔊";

        // Actualizar chips globales
        let globalChips = document.querySelectorAll(".global-freq-chip");
        globalChips.forEach(chip => {
            let m = chip.getAttribute("data-freqmode");
            chip.classList.toggle("active", m === currentMode);
        });

        // Actualizar chips de Aura (para sincronización mutua perfecta)
        let auraChips = document.querySelectorAll(".aura-freq-chip");
        auraChips.forEach(chip => {
            let m = chip.getAttribute("data-freqmode");
            chip.classList.toggle("active", m === currentMode);
        });

        // Actualizar etiquetas de texto
        let valGlobal = document.getElementById("val-global-freq-mode");
        if (valGlobal) valGlobal.textContent = labelText;

        let valAura = document.getElementById("val-aura-freq-mode");
        if (valAura) valAura.textContent = labelText;
    };

    this.setUp = function () {
        this.updateUI();
    };
};

if (typeof window !== "undefined") {
    window.VisualizerFrequencyManager = VisualizerFrequencyManager;
    document.addEventListener("DOMContentLoaded", function () {
        VisualizerFrequencyManager.setUp();
    });
}
