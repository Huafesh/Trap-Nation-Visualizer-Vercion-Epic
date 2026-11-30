// ColorPickerStudio: Editor de Color Neón / Cyberpunk Personalizado para Trap Nation
let ColorPickerStudio = new function () {

    let h = 330;
    let s = 100;
    let v = 100;
    let currentHex = '#ff007f';

    let popoverOpen = false;
    let isDraggingSVPop = false;
    let isDraggingSVSet = false;

    // Conversión HSV -> RGB
    function hsvToRgb(h, s, v) {
        s = s / 100;
        v = v / 100;
        let c = v * s;
        let x = c * (1 - Math.abs(((h / 60) % 2) - 1));
        let m = v - c;
        let r = 0, g = 0, b = 0;

        if (h < 60) { r = c; g = x; b = 0; }
        else if (h < 120) { r = x; g = c; b = 0; }
        else if (h < 180) { r = 0; g = c; b = x; }
        else if (h < 240) { r = 0; g = x; b = c; }
        else if (h < 300) { r = x; g = 0; b = c; }
        else { r = c; g = 0; b = x; }

        return {
            r: Math.round((r + m) * 255),
            g: Math.round((g + m) * 255),
            b: Math.round((b + m) * 255)
        };
    }

    // Conversión RGB -> HSV
    function rgbToHsv(r, g, b) {
        r /= 255; g /= 255; b /= 255;
        let max = Math.max(r, g, b), min = Math.min(r, g, b);
        let d = max - min;
        let v = max;
        let s = max === 0 ? 0 : d / max;
        let h = 0;

        if (max !== min) {
            if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
            else if (max === g) h = (b - r) / d + 2;
            else if (max === b) h = (r - g) / d + 4;
            h = Math.round(h * 60);
            if (h < 0) h += 360;
        }

        return {
            h: h % 360,
            s: Math.round(s * 100),
            v: Math.round(v * 100)
        };
    }

    // Conversión RGB -> HEX
    function rgbToHex(r, g, b) {
        return '#' + [r, g, b].map(x => {
            let hex = Math.max(0, Math.min(255, x)).toString(16);
            return hex.length === 1 ? '0' + hex : hex;
        }).join('');
    }

    // Conversión HEX -> RGB
    function hexToRgb(hex) {
        hex = hex.replace('#', '');
        if (hex.length === 3) hex = hex.split('').map(c => c + c).join('');
        let num = parseInt(hex, 16);
        if (isNaN(num)) return { r: 255, g: 0, b: 127 };
        return {
            r: (num >> 16) & 255,
            g: (num >> 8) & 255,
            b: num & 255
        };
    }

    Object.defineProperty(this, 'h', { get: () => h });
    Object.defineProperty(this, 's', { get: () => s });
    Object.defineProperty(this, 'v', { get: () => v });
    Object.defineProperty(this, 'currentHex', { get: () => currentHex });

    this.setUp = function () {
        // Cargar color inicial desde ThemePresets o localStorage
        let initial = (typeof ThemePresets !== 'undefined') ? ThemePresets.getCustomColor() : '#ff007f';
        this.setColorFromHex(initial, false);

        this.renderPopoverChips();
        this.initEventListeners();
    };

    this.selectPresetChip = function (hex) {
        if (typeof SoundEffects !== 'undefined' && SoundEffects.playClick) {
            SoundEffects.playClick();
        }
        this.setColorFromHex(hex, true);
    };

    this.renderPopoverChips = function () {
        let container = document.getElementById("studio-chips-pop");
        if (!container || typeof ThemePresets === 'undefined') return;

        let suggestions = ThemePresets.coolColorSuggestions;
        let html = "";
        suggestions.forEach(s => {
            let isAct = s.hex.toLowerCase() === currentHex.toLowerCase();
            let label = s.shortName || (s.name ? s.name.split(' ')[0] : 'Color');
            html += `
                <button type="button" class="studio-chip-btn studio-chip-pop ${isAct ? 'active' : ''}" 
                        data-color="${s.hex}" 
                        style="--chip-color: ${s.hex}; --chip-glow: ${s.glow};" 
                        onclick="ColorPickerStudio.selectPresetChip('${s.hex}')" 
                        title="${s.name} (${s.hex})">
                    <span class="chip-circle" style="background-color: ${s.hex}; box-shadow: 0 0 10px ${s.glow};"></span>
                    <span class="chip-name">${label}</span>
                    <span class="chip-hex">${s.hex.toUpperCase()}</span>
                </button>
            `;
        });
        container.innerHTML = html;
    };

    this.setColorFromHex = function (hex, updateTheme = true) {
        if (!hex || typeof hex !== 'string') return;
        if (!hex.startsWith('#')) hex = '#' + hex;
        if (!/^#[0-9A-Fa-f]{6}$/.test(hex)) return;

        currentHex = hex.toLowerCase();
        let rgb = hexToRgb(currentHex);
        let hsv = rgbToHsv(rgb.r, rgb.g, rgb.b);
        h = hsv.h;
        s = hsv.s;
        v = hsv.v;

        this.syncAllUI();

        if (updateTheme && typeof ThemePresets !== 'undefined') {
            ThemePresets.setCustomColor(currentHex);
        }
    };

    this.setColorFromHSV = function (newH, newS, newV, updateTheme = true) {
        h = Math.max(0, Math.min(360, newH)) % 360;
        s = Math.max(0, Math.min(100, newS));
        v = Math.max(0, Math.min(100, newV));

        let rgb = hsvToRgb(h, s, v);
        currentHex = rgbToHex(rgb.r, rgb.g, rgb.b);

        this.syncAllUI();

        if (updateTheme && typeof ThemePresets !== 'undefined') {
            ThemePresets.setCustomColor(currentHex);
        }
    };

    this.setColorFromRgb = function (r, g, b, updateTheme = true) {
        r = Math.max(0, Math.min(255, parseInt(r) || 0));
        g = Math.max(0, Math.min(255, parseInt(g) || 0));
        b = Math.max(0, Math.min(255, parseInt(b) || 0));

        currentHex = rgbToHex(r, g, b);
        let hsv = rgbToHsv(r, g, b);
        h = hsv.h;
        s = hsv.s;
        v = hsv.v;

        this.syncAllUI();

        if (updateTheme && typeof ThemePresets !== 'undefined') {
            ThemePresets.setCustomColor(currentHex);
        }
    };

    // Sincroniza todos los elementos gráficos en pantalla (tanto en el Popover como en la pestaña Ajustes)
    this.syncAllUI = function () {
        let rgb = hsvToRgb(h, s, v);
        let pureHueHex = rgbToHex(hsvToRgb(h, 100, 100).r, hsvToRgb(h, 100, 100).g, hsvToRgb(h, 100, 100).b);

        // 1. Popover Elements
        this.updateInstanceUI("pop", pureHueHex, rgb);

        // 2. Settings Tab Embedded Elements
        this.updateInstanceUI("set", pureHueHex, rgb);

        // 3. Botón de activación en barra superior
        let topDot = document.querySelector(".custom-color-trigger-btn");
        if (topDot) {
            topDot.style.backgroundColor = currentHex;
            topDot.style.boxShadow = `0 0 14px ${currentHex}`;
        }
    };

    this.updateInstanceUI = function (prefix, pureHueHex, rgb) {
        // Saturation-Value area
        let svArea = document.getElementById(`studio-sv-${prefix}`);
        let svThumb = document.getElementById(`studio-thumb-${prefix}`);
        if (svArea) {
            svArea.style.backgroundColor = pureHueHex;
        }
        if (svThumb) {
            svThumb.style.left = `${s}%`;
            svThumb.style.top = `${100 - v}%`;
            svThumb.style.backgroundColor = currentHex;
            svThumb.style.boxShadow = `0 0 10px ${currentHex}, 0 0 0 2px #ffffff`;
        }

        // Hue Slider
        let hueSlider = document.getElementById(`studio-hue-${prefix}`);
        if (hueSlider) {
            hueSlider.value = h;
            hueSlider.style.setProperty("--hue-thumb-color", `hsl(${h}, 100%, 50%)`);
        }

        // Preview Swatch
        let preview = document.getElementById(`studio-preview-${prefix}`);
        if (preview) {
            preview.style.backgroundColor = currentHex;
            preview.style.boxShadow = `0 0 18px ${currentHex}`;
        }

        // Inputs
        let hexInput = document.getElementById(`studio-hex-${prefix}`);
        if (hexInput && document.activeElement !== hexInput) {
            hexInput.value = currentHex.toUpperCase();
        }

        let rInput = document.getElementById(`studio-r-${prefix}`);
        let gInput = document.getElementById(`studio-g-${prefix}`);
        let bInput = document.getElementById(`studio-b-${prefix}`);
        if (rInput && document.activeElement !== rInput) rInput.value = rgb.r;
        if (gInput && document.activeElement !== gInput) gInput.value = rgb.g;
        if (bInput && document.activeElement !== bInput) bInput.value = rgb.b;

        // Swatches activos
        let chips = document.querySelectorAll(`.studio-chip-${prefix}`);
        chips.forEach(chip => {
            let chipHex = chip.getAttribute("data-color") || "";
            chip.classList.toggle("active", chipHex.toLowerCase() === currentHex.toLowerCase());
        });
    };

    // Manejo de interacción de arrastre en el área 2D Saturation/Value
    let handleSVMouse = function (e, areaElm) {
        if (!areaElm) return;
        let rect = areaElm.getBoundingClientRect();
        let clientX = e.clientX || (e.touches && e.touches[0].clientX) || 0;
        let clientY = e.clientY || (e.touches && e.touches[0].clientY) || 0;

        let posX = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
        let posY = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));

        let newS = Math.round(posX * 100);
        let newV = Math.round((1 - posY) * 100);

        ColorPickerStudio.setColorFromHSV(h, newS, newV, true);
    };

    this.initEventListeners = function () {
        // Interacción SV Popover
        let areaPop = document.getElementById("studio-sv-pop");
        if (areaPop) {
            areaPop.addEventListener("mousedown", (e) => {
                isDraggingSVPop = true;
                handleSVMouse(e, areaPop);
            });
            areaPop.addEventListener("touchstart", (e) => {
                isDraggingSVPop = true;
                handleSVMouse(e, areaPop);
            }, { passive: true });
        }

        // Interacción SV Settings Tab
        let areaSet = document.getElementById("studio-sv-set");
        if (areaSet) {
            areaSet.addEventListener("mousedown", (e) => {
                isDraggingSVSet = true;
                handleSVMouse(e, areaSet);
            });
            areaSet.addEventListener("touchstart", (e) => {
                isDraggingSVSet = true;
                handleSVMouse(e, areaSet);
            }, { passive: true });
        }

        // Global mouse/touch move & up
        window.addEventListener("mousemove", (e) => {
            if (isDraggingSVPop) handleSVMouse(e, document.getElementById("studio-sv-pop"));
            if (isDraggingSVSet) handleSVMouse(e, document.getElementById("studio-sv-set"));
        });
        window.addEventListener("touchmove", (e) => {
            if (isDraggingSVPop) handleSVMouse(e, document.getElementById("studio-sv-pop"));
            if (isDraggingSVSet) handleSVMouse(e, document.getElementById("studio-sv-set"));
        }, { passive: true });

        window.addEventListener("mouseup", () => {
            isDraggingSVPop = false;
            isDraggingSVSet = false;
        });
        window.addEventListener("touchend", () => {
            isDraggingSVPop = false;
            isDraggingSVSet = false;
        });

        // Cerrar Popover al hacer clic fuera
        window.addEventListener("click", (e) => {
            if (!popoverOpen) return;
            let popover = document.getElementById("color-studio-popover");
            let trigger = document.querySelector(".custom-color-trigger-btn");
            if (popover && !popover.contains(e.target) && trigger && !trigger.contains(e.target)) {
                this.closePopover();
            }
        });
    };

    // Toggle del Popover Flotante (desde la barra superior)
    this.togglePopover = function (event) {
        if (event) {
            event.stopPropagation();
            event.preventDefault();
        }

        if (popoverOpen) {
            this.closePopover();
        } else {
            this.openPopover();
        }
    };

    this.openPopover = function () {
        let popover = document.getElementById("color-studio-popover");
        if (!popover) return;

        if (typeof EqualizerStudio !== 'undefined' && EqualizerStudio.closePopover) {
            EqualizerStudio.closePopover();
        }

        let trigger = document.getElementById("custom-pill-wrapper") || document.querySelector(".custom-color-trigger-btn");
        if (trigger) {
            let rect = trigger.getBoundingClientRect();
            let popWidth = popover.offsetWidth || 345;
            let left = rect.left + (rect.width / 2) - (popWidth / 2);
            left = Math.max(12, Math.min(window.innerWidth - popWidth - 12, left));
            let top = rect.bottom + 12;

            popover.style.position = 'fixed';
            popover.style.top = `${top}px`;
            popover.style.left = `${left}px`;
            popover.style.right = 'auto';
        }

        // Asegurar que las sugerencias recomendadas estén renderizadas y sincronizadas
        this.renderPopoverChips();

        // Asegurar que el tema custom está activo
        if (typeof ThemePresets !== 'undefined') {
            ThemePresets.applyTheme('custom', true);
            this.setColorFromHex(ThemePresets.getCustomColor(), false);
        }

        popover.classList.add("show");
        popoverOpen = true;
        this.syncAllUI();
    };

    this.closePopover = function () {
        let popover = document.getElementById("color-studio-popover");
        if (popover) {
            popover.classList.remove("show");
        }
        popoverOpen = false;
    };

    this.isPopoverOpen = function () {
        return popoverOpen;
    };

    // Copiar HEX al portapapeles con feedback visual
    this.copyHex = function (btnElm) {
        if (!navigator.clipboard) return;
        navigator.clipboard.writeText(currentHex.toUpperCase()).then(() => {
            if (btnElm) {
                let orig = btnElm.innerHTML;
                btnElm.innerHTML = `<i class="fa-solid fa-check" style="color: #00ff87;"></i>`;
                setTimeout(() => { btnElm.innerHTML = orig; }, 1500);
            }
        }).catch(console.warn);
    };

};
