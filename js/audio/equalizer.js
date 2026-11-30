// EqualizerStudio: Controlador del Ecualizador de Audio (EQ) de 5 y 10 Bandas Pro para Trap Nation
let EqualizerStudio = new function () {

    let popoverOpen = false;

    this.setUp = function () {
        this.renderPresetChips();
        this.syncUI();

        // Cerrar popover si se hace click fuera
        document.addEventListener("click", (e) => {
            if (!popoverOpen) return;
            let pop = document.getElementById("eq-studio-popover");
            let btn = document.getElementById("btn-eq");
            if (pop && !pop.contains(e.target) && btn && !btn.contains(e.target)) {
                this.closePopover();
            }
        });

        // Escuchar redimensionamiento de ventana para reposicionar si está abierto
        window.addEventListener("resize", () => {
            if (popoverOpen) this.repositionPopover();
        });
    };

    this.setMode = function (mode) {
        if (typeof Nodes !== 'undefined' && Nodes.setEQMode) {
            Nodes.setEQMode(mode);
        }
        this.syncModeUI(mode);
        this.renderPresetChips();
        this.syncUI();
        this.repositionPopover();
    };

    this.syncModeUI = function (mode) {
        let btn5 = document.getElementById("btn-eq-mode-5");
        let btn10 = document.getElementById("btn-eq-mode-10");
        let view5 = document.getElementById("eq-view-5band");
        let view10 = document.getElementById("eq-view-10band");
        let pop = document.getElementById("eq-studio-popover");

        let is10 = (mode === '10band');
        if (btn5) btn5.classList.toggle("active", !is10);
        if (btn10) btn10.classList.toggle("active", is10);
        if (view5) view5.style.display = is10 ? "none" : "block";
        if (view10) view10.style.display = is10 ? "block" : "none";
        if (pop) pop.classList.toggle("mode-10band", is10);
    };

    this.repositionPopover = function () {
        let pop = document.getElementById("eq-studio-popover");
        let btn = document.getElementById("btn-eq");
        if (!pop || !btn) return;

        let mode = (typeof Nodes !== 'undefined' && Nodes.getEQMode) ? Nodes.getEQMode() : '5band';
        let popWidth = (mode === '10band') ? 640 : 380;

        let rect = btn.getBoundingClientRect();
        let left = rect.left + (rect.width / 2) - (popWidth / 2);
        left = Math.max(12, Math.min(window.innerWidth - popWidth - 12, left));
        let top = rect.bottom + 12;

        pop.style.position = 'fixed';
        pop.style.top = `${top}px`;
        pop.style.left = `${left}px`;
        pop.style.right = 'auto';
    };

    this.togglePopover = function () {
        if (popoverOpen) {
            this.closePopover();
        } else {
            this.openPopover();
        }
    };

    this.openPopover = function () {
        if (typeof ColorPickerStudio !== 'undefined' && ColorPickerStudio.closePopover) {
            ColorPickerStudio.closePopover();
        }

        let pop = document.getElementById("eq-studio-popover");
        let btn = document.getElementById("btn-eq");
        if (pop && btn) {
            let mode = (typeof Nodes !== 'undefined' && Nodes.getEQMode) ? Nodes.getEQMode() : '5band';
            this.syncModeUI(mode);
            this.repositionPopover();

            pop.classList.add("show");
            popoverOpen = true;
            btn.classList.add("active");
            this.renderPresetChips();
            this.syncUI();
        }
    };

    this.closePopover = function () {
        let pop = document.getElementById("eq-studio-popover");
        let btn = document.getElementById("btn-eq");
        if (pop) {
            pop.classList.remove("show");
            popoverOpen = false;
            if (btn) btn.classList.remove("active");
        }
    };

    this.renderPresetChips = function () {
        let container = document.getElementById("eq-preset-chips");
        if (!container || typeof Nodes === 'undefined') return;

        let mode = Nodes.getEQMode ? Nodes.getEQMode() : '5band';
        let presets = (mode === '10band') ? Nodes.eq10Presets : Nodes.eqPresets;
        if (!presets) return;

        let current = Nodes.getCurrentEQPreset ? Nodes.getCurrentEQPreset() : 'flat';
        let html = "";

        Object.keys(presets).forEach(key => {
            let p = presets[key];
            let isSelected = current === key;
            let label = p.label || p.name.split(' ')[0];
            html += `
                <button type="button" class="eq-preset-chip ${isSelected ? 'active' : ''}" 
                        onclick="Nodes.applyEQPreset('${key}')" 
                        title="${p.name}">
                    <span>${label}</span>
                </button>
            `;
        });

        container.innerHTML = html;
    };

    this.updateBandTag = function (bandIndex, value) {
        let tag = document.getElementById(`eq-tag-${bandIndex}`);
        let num = parseFloat(value);
        if (tag) {
            tag.textContent = (num > 0 ? `+${num}` : num) + "dB";
            tag.classList.toggle("positive", num > 0);
            tag.classList.toggle("negative", num < 0);
        }
        let hint = document.getElementById("eq-status-hint");
        if (hint) hint.textContent = "Modo: Personalizado";
    };

    this.update10BandTag = function (bandIndex, value) {
        let tag = document.getElementById(`eq-tag10-${bandIndex}`);
        let num = parseFloat(value);
        if (tag) {
            tag.textContent = (num > 0 ? `+${num}` : num) + "dB";
            tag.classList.toggle("positive", num > 0);
            tag.classList.toggle("negative", num < 0);
        }
        let hint = document.getElementById("eq-status-hint");
        if (hint) hint.textContent = "Modo: Pro Personalizado";
    };

    this.updatePreampTag = function (value) {
        let tag = document.getElementById("eq-preamp-tag");
        let num = parseFloat(value);
        if (tag) {
            tag.textContent = (num > 0 ? `+${num}` : num) + "dB";
            tag.classList.toggle("positive", num > 0);
            tag.classList.toggle("negative", num < 0);
        }
        let hint = document.getElementById("eq-status-hint");
        if (hint) hint.textContent = "Modo: Pro Personalizado";
    };

    this.updatePowerState = function (isEnabled) {
        let pop = document.getElementById("eq-studio-popover");
        if (pop) pop.classList.toggle("eq-bypassed", !isEnabled);
        let btn = document.getElementById("btn-eq");
        if (btn) {
            btn.classList.toggle("eq-active-glow", isEnabled && Nodes.hasActiveEQBoost());
        }
        if (typeof GuiWrapper !== 'undefined' && GuiWrapper.showToast) {
            GuiWrapper.showToast(isEnabled ? "Ecualizador: Activado ✨" : "Ecualizador: Desactivado (Bypass)", "fa-sliders");
        }
    };

    this.syncUI = function () {
        if (typeof Nodes === 'undefined') return;

        let mode = Nodes.getEQMode ? Nodes.getEQMode() : '5band';
        let isEnabled = Nodes.isEQEnabled ? Nodes.isEQEnabled() : true;
        let currentPreset = Nodes.getCurrentEQPreset ? Nodes.getCurrentEQPreset() : 'flat';

        this.syncModeUI(mode);

        // 1. Sincronizar 5 Bandas
        let bands5 = Nodes.getEQBands ? Nodes.getEQBands() : [0, 0, 0, 0, 0];
        for (let i = 0; i < 5; i++) {
            let slider = document.getElementById(`eq-slider-${i}`);
            let val = bands5[i] !== undefined ? bands5[i] : 0;
            if (slider) slider.value = val;
            this.updateBandTag(i, val);
        }

        // 2. Sincronizar 10 Bandas Pro
        let bands10 = Nodes.getEQ10Bands ? Nodes.getEQ10Bands() : [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
        for (let i = 0; i < 10; i++) {
            let slider = document.getElementById(`eq-slider10-${i}`);
            let val = bands10[i] !== undefined ? bands10[i] : 0;
            if (slider) slider.value = val;
            this.update10BandTag(i, val);
        }

        // 3. Sincronizar Preamp
        let preampVal = Nodes.getPreamp ? Nodes.getPreamp() : 0;
        let preampSlider = document.getElementById("eq-preamp-slider");
        if (preampSlider) preampSlider.value = preampVal;
        this.updatePreampTag(preampVal);

        // 4. Switch de encendido
        let sw = document.getElementById("switch-eq-enable");
        if (sw) sw.checked = isEnabled;

        let pop = document.getElementById("eq-studio-popover");
        if (pop) pop.classList.toggle("eq-bypassed", !isEnabled);

        let hint = document.getElementById("eq-status-hint");
        if (hint) {
            let presets = (mode === '10band') ? Nodes.eq10Presets : Nodes.eqPresets;
            let pObj = presets && presets[currentPreset];
            hint.textContent = isEnabled ? `Modo: ${pObj ? pObj.name : 'Personalizado'}` : 'Bypass (Apagado)';
        }

        // 5. Chips activos
        let chips = document.querySelectorAll(".eq-preset-chip");
        chips.forEach(c => {
            let onclickAttr = c.getAttribute("onclick") || "";
            let match = onclickAttr.match(/applyEQPreset\('([^']+)'\)/);
            if (match && match[1]) {
                c.classList.toggle("active", match[1] === currentPreset);
            }
        });

        let btn = document.getElementById("btn-eq");
        if (btn) {
            btn.classList.toggle("eq-active-glow", isEnabled && Nodes.hasActiveEQBoost());
        }
    };

};
