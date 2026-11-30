/**
 * Trap Nation Visualizer - Typography Manager (Font Selector with Flow 🔥)
 * Manages selectable fonts for the visualizer track/artist title and UI.
 * Provides street flow, default modern trap, electro wave, cyberpunk, and more.
 * Supports font scope: 'fulltitle' (artist + song), 'global' (entire app), 'artist' (only artist).
 */

const TypographyManager = (function () {
    const STORAGE_KEY = "trap_nation_font";
    const STORAGE_SCOPE_KEY = "trap_nation_font_scope";

    // Catalog of fonts - Street Flow 🔥 is first as requested, and Outfit is default
    const FONTS = [
        {
            id: "flow",
            name: "Street Flow 🔥",
            badge: "MAX FLOW 🔥",
            category: "Graffiti & Underground Trap",
            family: "'Permanent Marker', 'Outfit', cursive, sans-serif",
            sample: "TRAP NATION",
            transform: "uppercase",
            letterSpacing: "1px",
            weight: "400",
            desc: "Estilo graffiti rebelde y flow callejero de mixtape underground."
        },
        {
            id: "default",
            name: "Trap Moderno (Por Defecto) 👻",
            badge: "NORMAL 👻",
            category: "Clásico Trap Nation",
            family: "'Outfit', sans-serif",
            sample: "TRAP NATION",
            transform: "uppercase",
            letterSpacing: "-0.5px",
            weight: "800",
            desc: "La tipografía geométrica oficial: limpia, nítida y perfectamente balanceada.",
            isDefault: true
        },
        {
            id: "impact",
            name: "Impacto Bold 💥",
            badge: "BOLD 💥",
            category: "Festival & Heavy Bass",
            family: "'Bebas Neue', 'Outfit', sans-serif",
            sample: "TRAP NATION",
            transform: "uppercase",
            letterSpacing: "1.5px",
            weight: "400",
            desc: "Letras condensadas masivas y contundentes como póster festivalero."
        },
        {
            id: "electro",
            name: "Electro Wave ⚡",
            badge: "WAVE ⚡",
            category: "Future Bass & Synth",
            family: "'Righteous', 'Outfit', cursive, sans-serif",
            sample: "TRAP NATION",
            transform: "uppercase",
            letterSpacing: "0.5px",
            weight: "400",
            desc: "Curvas dinámicas retro-futuristas con vibras sintéticas y melódicas."
        },
        {
            id: "cyber",
            name: "Cyberpunk 2077 🤖",
            badge: "CYBER 🤖",
            category: "Sci-Fi High-Tech",
            family: "'Orbitron', 'Outfit', sans-serif",
            sample: "TRAP NATION",
            transform: "uppercase",
            letterSpacing: "2px",
            weight: "800",
            desc: "Ángulos cibernéticos y estética espacial inspirada en HUDs futuristas."
        },
        {
            id: "aesthetic",
            name: "Aesthetic Trap ✨",
            badge: "AESTHETIC ✨",
            category: "High-Fashion Trap",
            family: "'Syne', 'Outfit', sans-serif",
            sample: "TRAP NATION",
            transform: "uppercase",
            letterSpacing: "0px",
            weight: "800",
            desc: "Tipografía ancha y experimental de vanguardia para trap moderno."
        },
        {
            id: "glitch",
            name: "Phonk Glitch 👾",
            badge: "GLITCH 👾",
            category: "Drift Phonk & Dark Bass",
            family: "'Rubik Glitch', 'Outfit', cursive, sans-serif",
            sample: "TRAP NATION",
            transform: "uppercase",
            letterSpacing: "1px",
            weight: "400",
            desc: "Distorsión de ruido digital y píxeles alterados para drift phonk oscuro."
        },
        {
            id: "rumble",
            name: "Rumble Bass 🛡️",
            badge: "HEAVY 🛡️",
            category: "Titanium Sub-Bass",
            family: "'Russo One', 'Outfit', sans-serif",
            sample: "TRAP NATION",
            transform: "uppercase",
            letterSpacing: "0.5px",
            weight: "400",
            desc: "Bloques titánicos ultra-sólidos que retumban con la potencia del subwoofer."
        }
    ];

    let currentFontId = "default";
    let currentScope = "fulltitle"; // 'fulltitle' (default), 'global', 'artist'

    function getFontById(id) {
        return FONTS.find(f => f.id === id) || FONTS.find(f => f.id === "default") || FONTS[0];
    }

    function applyScope(scope, notify = false) {
        currentScope = scope || "fulltitle";
        try {
            localStorage.setItem(STORAGE_SCOPE_KEY, currentScope);
        } catch (e) {}

        const font = getFontById(currentFontId);

        // Update body class for global app typography
        if (document.body) {
            document.body.classList.toggle("font-scope-all", currentScope === "global");
        }

        // Update song title (subtitle) typography variables
        if (currentScope === "fulltitle" || currentScope === "global") {
            document.documentElement.style.setProperty("--font-title-family", font.family);
            document.documentElement.style.setProperty("--font-title-weight", font.weight === "800" ? "600" : "400");
            document.documentElement.style.setProperty("--font-title-spacing", font.letterSpacing);
        } else {
            // 'artist' only: keep song title in neutral font
            document.documentElement.style.setProperty("--font-title-family", "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif");
            document.documentElement.style.setProperty("--font-title-weight", "400");
            document.documentElement.style.setProperty("--font-title-spacing", "0px");
        }

        // Update active chip state in UI
        const chips = document.querySelectorAll(".font-scope-chip");
        chips.forEach(chip => {
            const sc = chip.getAttribute("data-scope");
            chip.classList.toggle("active", sc === currentScope);
        });

        if (typeof TitleDisplayManager !== "undefined" && TitleDisplayManager.updateOverflow) {
            TitleDisplayManager.updateOverflow();
        }

        if (notify) {
            if (typeof SoundEffects !== "undefined") {
                SoundEffects.playClick();
            }
            if (typeof GuiWrapper !== "undefined" && GuiWrapper.showToast) {
                const labels = {
                    fulltitle: "Ámbito: Artista y Canción 🎵",
                    global: "Ámbito: Toda la App 🌐",
                    artist: "Ámbito: Solo Artista ⚡"
                };
                GuiWrapper.showToast(labels[currentScope] || currentScope, "fa-brush");
            }
        }
    }

    function setScope(scope) {
        applyScope(scope, true);
    }

    function applyFont(fontId, notify = false) {
        const font = getFontById(fontId);
        currentFontId = font.id;

        // Apply CSS custom properties to root
        document.documentElement.style.setProperty("--font-artist", font.family);
        document.documentElement.style.setProperty("--font-artist-transform", font.transform);
        document.documentElement.style.setProperty("--font-artist-spacing", font.letterSpacing);
        document.documentElement.style.setProperty("--font-artist-weight", font.weight);

        // Update badge in settings modal if present
        const badge = document.getElementById("font-active-name-badge");
        if (badge) {
            badge.textContent = font.name.replace(/\s*[🔥👻💥⚡🤖✨👾🛡️]/g, "");
        }

        // Update active class on cards
        const cards = document.querySelectorAll(".font-select-card");
        cards.forEach(card => {
            const id = card.getAttribute("data-font-id");
            card.classList.toggle("active", id === currentFontId);
        });

        // Save preference
        try {
            localStorage.setItem(STORAGE_KEY, font.id);
        } catch (e) {
            console.warn("Could not save font preference to localStorage:", e);
        }

        // Re-apply scope to update subtitle and global styles with the new font
        applyScope(currentScope, false);

        if (typeof TitleDisplayManager !== "undefined" && TitleDisplayManager.updateOverflow) {
            TitleDisplayManager.updateOverflow();
        }

        if (notify) {
            if (typeof SoundEffects !== "undefined") {
                SoundEffects.playClick();
            }
            if (typeof GuiWrapper !== "undefined" && GuiWrapper.showToast) {
                GuiWrapper.showToast(`Fuente de letra: ${font.name}`, "fa-font");
            }
        }
    }

    function setFont(fontId) {
        applyFont(fontId, true);
    }

    function renderSelector(containerId = "font-selector-container") {
        const container = document.getElementById(containerId);
        if (!container) return;

        let html = "";
        FONTS.forEach(font => {
            const isActive = font.id === currentFontId;
            const activeClass = isActive ? "active" : "";
            
            html += `
                <div class="font-select-card ${activeClass}" 
                     data-font-id="${font.id}" 
                     onclick="TypographyManager.setFont('${font.id}')"
                     title="${font.name} - ${font.category}">
                    <div class="font-card-header">
                        <span class="font-pill-tag ${font.id === 'flow' ? 'pill-flow' : (font.id === 'default' ? 'pill-default' : '')}">
                            ${font.badge}
                        </span>
                        <div class="font-card-radio">
                            <i class="fa-solid fa-check"></i>
                        </div>
                    </div>
                    
                    <div class="font-card-preview" style="font-family: ${font.family}; text-transform: ${font.transform}; letter-spacing: ${font.letterSpacing}; font-weight: ${font.weight};">
                        ${font.sample}
                    </div>
                    
                    <div class="font-card-footer">
                        <strong class="font-card-name">${font.name}</strong>
                        <span class="font-card-genre">${font.category}</span>
                    </div>
                </div>
            `;
        });

        container.innerHTML = html;

        const badge = document.getElementById("font-active-name-badge");
        if (badge) {
            const cur = getFontById(currentFontId);
            badge.textContent = cur.name.replace(/\s*[🔥👻💥⚡🤖✨👾🛡️]/g, "");
        }

        // Sync scope chips
        const chips = document.querySelectorAll(".font-scope-chip");
        chips.forEach(chip => {
            const sc = chip.getAttribute("data-scope");
            chip.classList.toggle("active", sc === currentScope);
        });
    }

    function init() {
        let saved = "default";
        let savedScope = "fulltitle";
        try {
            saved = localStorage.getItem(STORAGE_KEY) || "default";
            savedScope = localStorage.getItem(STORAGE_SCOPE_KEY) || "fulltitle";
        } catch (e) {
            saved = "default";
            savedScope = "fulltitle";
        }

        currentScope = savedScope;

        // Apply without notification sound/toast during init
        applyFont(saved, false);
        applyScope(savedScope, false);

        // Render selector if element exists
        renderSelector();
    }

    // Auto-init when DOM is ready
    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", init);
    } else {
        setTimeout(init, 0);
    }

    return {
        init: init,
        setFont: setFont,
        setScope: setScope,
        getScope: function () {
            return currentScope;
        },
        getCurrentFont: function () {
            return getFontById(currentFontId);
        },
        getFontsList: function () {
            return FONTS.slice();
        },
        renderSelector: renderSelector,
        syncUI: function () {
            renderSelector();
        }
    };
})();

// Export globally
if (typeof window !== "undefined") {
    window.TypographyManager = TypographyManager;
}
