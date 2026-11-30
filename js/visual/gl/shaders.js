let Shaders = new function() {

    this.vertShader =
        "attribute float size; \
        attribute float alpha; \
        attribute float rotation; \
        uniform vec3 color; \
        varying float vAlpha; \
        varying vec3 vColor; \
        varying float vRotation; \
        void main() { \
            vColor = color; \
            vAlpha = alpha; \
            vRotation = rotation; \
            vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); \
            gl_PointSize = 100.0 * size / length(mvPosition.xyz); \
            gl_Position = projectionMatrix * mvPosition; \
        }";

    this.fragShader =
        "uniform sampler2D texture; \
        varying float vAlpha; \
        varying vec3 vColor; \
        varying float vRotation; \
        void main() { \
            vec2 pt = vec2(gl_PointCoord.x - 0.5, 0.5 - gl_PointCoord.y); \
            float c = cos(vRotation); \
            float s = sin(vRotation); \
            vec2 rotated = vec2(pt.x * c - pt.y * s, pt.x * s + pt.y * c); \
            vec2 uv = rotated + vec2(0.5); \
            if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) discard; \
            vec4 texColor = texture2D(texture, uv); \
            if (texColor.a < 0.02) discard; \
            gl_FragColor = vec4(vColor, vAlpha) * texColor; \
        }";

}