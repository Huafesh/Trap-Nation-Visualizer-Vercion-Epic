// Main Initialization Entry Point (Vanilla JS)
let Main = new function () {

    this.init = function () {
        Callbacks.setUp();
        Util.setUp();

        IoHandler.setUp();
        Nodes.setUp();

        // Inicializar temas de Nation
        if (typeof ThemePresets !== 'undefined') {
            ThemePresets.setUp();
        }

        // Inicializar fondo de pantalla garantizado
        if (typeof Background !== 'undefined' && Background.setUp) {
            Background.setUp();
        }

        Canvas.setUp();
        Emblem.setUp();
        Spectrum.setUp();
        if (typeof SadSpectrum !== 'undefined' && SadSpectrum.setUp) {
            SadSpectrum.setUp();
        }
        if (typeof TriangleSpectrum !== 'undefined' && TriangleSpectrum.setUp) {
            TriangleSpectrum.setUp();
        }
        if (typeof AveeTriangleSpectrum !== 'undefined' && AveeTriangleSpectrum.setUp) {
            AveeTriangleSpectrum.setUp();
        }
        if (typeof PhonkSpectrum !== 'undefined' && PhonkSpectrum.setUp) {
            PhonkSpectrum.setUp();
        }
        if (typeof FireSpectrum !== 'undefined' && FireSpectrum.setUp) {
            FireSpectrum.setUp();
        }
        if (typeof AuraSpectrum !== 'undefined' && AuraSpectrum.setUp) {
            AuraSpectrum.setUp();
        }
        if (typeof FrostSpectrum !== 'undefined' && FrostSpectrum.setUp) {
            FrostSpectrum.setUp();
        }

        Scene.setUp();
        Particles.setUp();
        if (typeof Lighting !== 'undefined' && Lighting.setUp) {
            Lighting.setUp();
        }
        Renderer.setUp();

        Database.setUp();
        GuiWrapper.setUp();
        AudioWrap.setUp();

        if (typeof MediaSessionHandler !== 'undefined') {
            MediaSessionHandler.setUp();
        }

        if (typeof ColorPickerStudio !== 'undefined') {
            ColorPickerStudio.setUp();
        }

        if (typeof EqualizerStudio !== 'undefined') {
            EqualizerStudio.setUp();
        }

        if (typeof FaviconManager !== 'undefined') {
            FaviconManager.setUp();
        }

        if (typeof VisitorCounter !== 'undefined') {
            VisitorCounter.setUp();
        }

        if (typeof FlowCursor !== 'undefined' && FlowCursor.setUp) {
            FlowCursor.setUp();
        }

        if (typeof StageSmoke !== 'undefined' && StageSmoke.setUp) {
            StageSmoke.setUp();
        }

        if (typeof GravitationalLens !== 'undefined' && GravitationalLens.setUp) {
            GravitationalLens.setUp();
        }

        if (typeof VideoExporter !== 'undefined' && VideoExporter.setUp) {
            VideoExporter.setUp();
        }

    };

    this.resizeCallback = function () {
        if (typeof Canvas !== 'undefined' && Canvas.setStyling) {
            Canvas.setStyling();
        }
        if (typeof Particles !== 'undefined' && Particles.updateSizes) {
            Particles.updateSizes();
        }
        if (typeof Renderer !== 'undefined' && Renderer.updateSize) {
            Renderer.updateSize();
        }
        if (typeof StageSmoke !== 'undefined' && StageSmoke.updateSize) {
            StageSmoke.updateSize();
        }
    };

    window.addEventListener("load", () => {
        Main.init();
    });

    window.addEventListener("resize", () => {
        Main.resizeCallback();
    });

};
