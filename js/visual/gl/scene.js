// Three.js Scene Setup (Vanilla JS)
let Scene = new function() {

    const FOV = 45;
    let ASPECT;
    const Z_NEAR = 0.1;
    const Z_FAR = 10000;

    this.glScene;
    this.glCamera;
    let frustum;

    this.setUp = function() {
        ASPECT = window.innerWidth / window.innerHeight;

        this.glScene = new THREE.Scene();
        this.glCamera = new THREE.PerspectiveCamera(FOV, ASPECT, Z_NEAR, Z_FAR);
        frustum = new THREE.Frustum();

        this.glCamera.position.z = Config.cameraZPlane;
        this.glCamera.updateMatrixWorld();
        frustum.setFromMatrix(new THREE.Matrix4().multiplyMatrices(
            this.glCamera.projectionMatrix, this.glCamera.matrixWorldInverse
        ));
    };

    this.updateAspect = function() {
        if (!this.glCamera) return;
        this.glCamera.aspect = window.innerWidth / window.innerHeight;
        this.glCamera.updateProjectionMatrix();
    };

};
