/**
 * Trap Nation Visualizer - Title Display Manager (Nombres Largos / Títulos Extensos)
 * Controls how long music titles and artists are displayed:
 * - 'marquee': Smooth horizontal scrolling (auto-scroll ping-pong)
 * - 'fullwidth': Expands to full screen width / multiline wrap
 * - 'truncate': Classic single-line ellipsis (...)
 */

const TitleDisplayManager = (function () {
    const STORAGE_KEY = "trap_nation_title_mode";
    const POSITION_STORAGE_KEY = "trap_nation_title_position";
    let currentMode = "marquee";
    let currentPosition = "top-left";
    let resizeDebounce = null;

    function applyMode(mode, notify = false) {
        currentMode = mode || "marquee";
        try {
            localStorage.setItem(STORAGE_KEY, currentMode);
        } catch (e) {
            console.warn("Could not save title mode:", e);
        }

        const songInfo = document.getElementById("song-info");
        if (songInfo) {
            songInfo.classList.remove("mode-marquee", "mode-fullwidth", "mode-truncate");
            songInfo.classList.add("mode-" + currentMode);
        }

        // Update active class on settings cards
        const cards = document.querySelectorAll(".title-mode-card[data-tmode]");
        cards.forEach(card => {
            const m = card.getAttribute("data-tmode");
            card.classList.toggle("active", m === currentMode);
        });

        updateOverflow();

        if (notify) {
            if (typeof SoundEffects !== "undefined") {
                SoundEffects.playClick();
            }
            if (typeof GuiWrapper !== "undefined" && GuiWrapper.showToast) {
                const labels = {
                    marquee: "Desplazamiento (Marquee) 🔄",
                    fullwidth: "Abarcar Todo el Ancho ↔️",
                    truncate: "Puntos Suspensivos (...) ✂️"
                };
                GuiWrapper.showToast(`Modo de título: ${labels[currentMode] || currentMode}`, "fa-heading");
            }
        }
    }

    function setMode(mode) {
        applyMode(mode, true);
    }

    function applyPosition(pos, notify = false) {
        const validPositions = ["top-left", "under-circle", "above-circle", "bottom-center", "top-center"];
        currentPosition = validPositions.includes(pos) ? pos : "top-left";

        try {
            localStorage.setItem(POSITION_STORAGE_KEY, currentPosition);
        } catch (e) {
            console.warn("Could not save title position:", e);
        }

        const songInfo = document.getElementById("song-info");
        if (songInfo) {
            validPositions.forEach(p => songInfo.classList.remove("pos-" + p));
            songInfo.classList.add("pos-" + currentPosition);
        }

        if (document.body) {
            validPositions.forEach(p => document.body.classList.remove("title-pos-" + p));
            document.body.classList.add("title-pos-" + currentPosition);
        }

        // Update active class on position cards
        const posCards = document.querySelectorAll(".title-pos-card");
        posCards.forEach(card => {
            const p = card.getAttribute("data-pos");
            card.classList.toggle("active", p === currentPosition);
        });

        updateCircleOffset();
        updateOverflow();

        if (notify) {
            if (typeof SoundEffects !== "undefined") {
                SoundEffects.playClick();
            }
            if (typeof GuiWrapper !== "undefined" && GuiWrapper.showToast) {
                const labels = {
                    "top-left": "Arriba a la Izquierda ↖️",
                    "under-circle": "Debajo del Círculo (Clásico) 🎯",
                    "above-circle": "Encima del Círculo ⬆️",
                    "bottom-center": "Abajo en el Centro ⬇️",
                    "top-center": "Arriba en el Centro 🔝"
                };
                GuiWrapper.showToast(`Posición: ${labels[currentPosition] || currentPosition}`, "fa-location-dot");
            }
        }
    }

    function setPosition(pos) {
        applyPosition(pos, true);
    }

    function updateCircleOffset() {
        let baseRadius = 100;
        if (typeof Emblem !== "undefined" && Emblem.getRadius) {
            let rad = Emblem.getRadius();
            if (rad > 40) baseRadius = rad;
        }
        let offset = Math.round(baseRadius + 50);
        document.documentElement.style.setProperty("--circle-title-offset", `${offset}px`);
    }

    function checkRow(rowId, textId) {
        const row = document.getElementById(rowId);
        const text = document.getElementById(textId);
        if (!row || !text) return;

        // Reset before measurement
        text.classList.remove("marquee-active");
        text.style.removeProperty("--marquee-distance");
        text.style.removeProperty("--marquee-duration");
        row.classList.remove("has-overflow");

        if (currentMode !== "marquee") return;

        // Measure widths
        const rowWidth = row.clientWidth;
        const textWidth = text.scrollWidth;

        if (textWidth > rowWidth + 6 && rowWidth > 50) {
            const overflow = textWidth - rowWidth;
            const distance = overflow + 12; // Extra buffer to clear right edge
            // Speed: ~30-35px/s with min 5s and max 18s
            const duration = Math.min(18, Math.max(5, Math.round(distance / 32)));

            text.style.setProperty("--marquee-distance", `-${distance}px`);
            text.style.setProperty("--marquee-duration", `${duration}s`);
            text.classList.add("marquee-active");
            row.classList.add("has-overflow");
        }
    }

    function updateOverflow() {
        // Run with requestAnimationFrame to let layout settle
        requestAnimationFrame(() => {
            updateCircleOffset();
            checkRow("gui-artist-row", "gui-artist");
            checkRow("gui-title-row", "gui-title");
        });
    }

    function init() {
        let saved = "marquee";
        let savedPos = "top-left";
        try {
            saved = localStorage.getItem(STORAGE_KEY) || "marquee";
            savedPos = localStorage.getItem(POSITION_STORAGE_KEY) || "top-left";
        } catch (e) {
            saved = "marquee";
            savedPos = "top-left";
        }

        applyMode(saved, false);
        applyPosition(savedPos, false);

        window.addEventListener("resize", () => {
            clearTimeout(resizeDebounce);
            resizeDebounce = setTimeout(updateOverflow, 120);
        }, { passive: true });
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", init);
    } else {
        setTimeout(init, 0);
    }

    return {
        init: init,
        getMode: () => currentMode,
        setMode: setMode,
        getPosition: () => currentPosition,
        setPosition: setPosition,
        updateOverflow: updateOverflow,
        updateCircleOffset: updateCircleOffset,
        syncUI: function () {
            const cards = document.querySelectorAll(".title-mode-card[data-tmode]");
            cards.forEach(card => {
                const m = card.getAttribute("data-tmode");
                card.classList.toggle("active", m === currentMode);
            });
            const posCards = document.querySelectorAll(".title-pos-card");
            posCards.forEach(card => {
                const p = card.getAttribute("data-pos");
                card.classList.toggle("active", p === currentPosition);
            });
            updateCircleOffset();
            updateOverflow();
        }
    };
})();

if (typeof window !== "undefined") {
    window.TitleDisplayManager = TitleDisplayManager;
}
