// Three.js Renderer Setup (Vanilla JS)
let Renderer = new function() {

    let renderer;
    this.domElement = null;

    this.setUp = function() {
        renderer = new THREE.WebGLRenderer({ alpha: true, preserveDrawingBuffer: true });
        this.domElement = renderer.domElement;
        const maxDpr = (typeof window.MOBILE_MAX_DPR !== 'undefined') ? window.MOBILE_MAX_DPR : 2;
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
        renderer.setSize(window.innerWidth, window.innerHeight);
        renderer.domElement.id = "canvas-gl";

        let content = document.getElementById("content");
        if (content) {
            content.appendChild(renderer.domElement);
        }

        if (typeof Particles !== 'undefined' && Particles.applyLayer) {
            Particles.applyLayer();
        }

        this.updateSize();
        requestAnimationFrame(render);
    };

    let render = function() {
        if (!Config.drawParticles) return;

        requestAnimationFrame(render);
        if (renderer && Scene.glScene && Scene.glCamera) {
            let isTriangle = typeof VisualizerModeManager !== "undefined" && VisualizerModeManager.getMode() === "triangle";
            let triangleParticles = (typeof TriangleSpectrum !== "undefined" && TriangleSpectrum.getShowParticles) ? TriangleSpectrum.getShowParticles() : true;
            let isPhonk = typeof VisualizerModeManager !== "undefined" && VisualizerModeManager.getMode() === "phonk";
            let phonkParticles = (typeof PhonkSpectrum !== "undefined" && PhonkSpectrum.getShowParticles) ? PhonkSpectrum.getShowParticles() : true;
            let isAura = typeof VisualizerModeManager !== "undefined" && VisualizerModeManager.getMode() === "aura";
            let auraParticles = (typeof AuraSpectrum !== "undefined" && AuraSpectrum.getShowParticles) ? AuraSpectrum.getShowParticles() : true;
            let isAvee = typeof VisualizerModeManager !== "undefined" && VisualizerModeManager.getMode() === "avee";
            let aveeParticles = (typeof AveeTriangleSpectrum !== "undefined" && AveeTriangleSpectrum.getShowParticles) ? AveeTriangleSpectrum.getShowParticles() : true;
            let isFire = typeof VisualizerModeManager !== "undefined" && VisualizerModeManager.getMode() === "fire";
            let fireParticles = (typeof FireSpectrum !== "undefined" && FireSpectrum.getShowParticles) ? FireSpectrum.getShowParticles() : true;
            let isFrost = typeof VisualizerModeManager !== "undefined" && VisualizerModeManager.getMode() === "frost";
            let frostParticles = (typeof FrostSpectrum !== "undefined" && FrostSpectrum.getShowParticles) ? FrostSpectrum.getShowParticles() : true;

            let shouldHide = (isTriangle && !triangleParticles) || 
                             (isPhonk && !phonkParticles) || 
                             (isAura && !auraParticles) ||
                             (isAvee && !aveeParticles) ||
                             (isFire && !fireParticles) ||
                             (isFrost && !frostParticles);

            if (shouldHide) {
                renderer.clear();
            } else {
                renderer.render(Scene.glScene, Scene.glCamera);
            }
        }
    };

    this.clear = function() {
        if (renderer) renderer.clear();
    };

    this.renderManual = function() {
        if (!Config.drawParticles) return;
        if (renderer && Scene.glScene && Scene.glCamera) {
            renderer.render(Scene.glScene, Scene.glCamera);
        }
    };

    this.updateSize = function() {
        if (!renderer) return;
        renderer.setSize(window.innerWidth, window.innerHeight);
        if (typeof Scene !== 'undefined' && Scene.updateAspect) {
            Scene.updateAspect();
        }
    };

};
