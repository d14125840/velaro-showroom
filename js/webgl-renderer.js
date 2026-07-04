/* ============================================
   VELARO - WebGL2 PBR Renderer
   Custom physically-based rendering engine
   with 3-point studio lighting
   ============================================ */

'use strict';

class WebGLRenderer {
    constructor(canvas, options = {}) {
        this.canvas = canvas;
        this.gl = canvas.getContext('webgl2', {
            antialias: true,
            alpha: true,
            premultipliedAlpha: false,
            preserveDrawingBuffer: false
        });

        if (!this.gl) {
            console.error('WebGL2 not supported');
            return;
        }

        this.gl.enable(this.gl.DEPTH_TEST);
        this.gl.enable(this.gl.CULL_FACE);
        this.gl.cullFace(this.gl.BACK);
        this.gl.clearColor(0.04, 0.04, 0.04, 1.0);

        this.programs = {};
        this.buffers = {};
        this.uniforms = {};
        this.meshes = [];
        this.time = 0;

        this.camera = {
            position: [0, 0, 5],
            target: [0, 0, 0],
            fov: options.fov || 45,
            near: 0.1,
            far: 100
        };

        this.rotation = { x: 0, y: 0 };
        this.targetRotation = { x: 0, y: 0 };
        this.zoom = options.zoom || 1.0;
        this.targetZoom = this.zoom;

        this._initShaders();
        this._resize();
        this._resizeObserver = new ResizeObserver(() => this._resize());
        this._resizeObserver.observe(this.canvas.parentElement || this.canvas);
    }

    // --- Shader Source ---
    get vertexShaderSource() {
        return `#version 300 es
        precision highp float;

        layout(location = 0) in vec3 a_position;
        layout(location = 1) in vec3 a_normal;

        uniform mat4 u_model;
        uniform mat4 u_view;
        uniform mat4 u_projection;
        uniform mat3 u_normalMatrix;

        out vec3 v_worldPos;
        out vec3 v_normal;

        void main() {
            vec4 worldPos = u_model * vec4(a_position, 1.0);
            v_worldPos = worldPos.xyz;
            v_normal = normalize(u_normalMatrix * a_normal);
            gl_Position = u_projection * u_view * worldPos;
        }`;
    }

    get fragmentShaderSource() {
        return `#version 300 es
        precision highp float;

        in vec3 v_worldPos;
        in vec3 v_normal;

        // Material uniforms
        uniform vec3 u_albedo;
        uniform float u_metallic;
        uniform float u_roughness;
        uniform float u_ao;
        uniform vec3 u_fresnel;
        uniform vec3 u_emissive;
        uniform float u_clearcoat;
        uniform float u_clearcoatRoughness;

        // Lighting uniforms
        uniform vec3 u_lightPos[3];
        uniform vec3 u_lightColor[3];
        uniform float u_lightIntensity[3];
        uniform vec3 u_ambientColor;
        uniform float u_ambientIntensity;

        // Camera
        uniform vec3 u_cameraPos;
        uniform float u_exposure;

        out vec4 fragColor;

        const float PI = 3.14159265359;

        // GGX/Trowbridge-Reitz Normal Distribution
        float distributionGGX(vec3 N, vec3 H, float roughness) {
            float a = roughness * roughness;
            float a2 = a * a;
            float NdotH = max(dot(N, H), 0.0);
            float NdotH2 = NdotH * NdotH;
            float denom = (NdotH2 * (a2 - 1.0) + 1.0);
            denom = PI * denom * denom;
            return a2 / max(denom, 0.0001);
        }

        // Schlick-GGX Geometry function
        float geometrySchlickGGX(float NdotV, float roughness) {
            float r = roughness + 1.0;
            float k = (r * r) / 8.0;
            return NdotV / (NdotV * (1.0 - k) + k);
        }

        // Smith's method
        float geometrySmith(vec3 N, vec3 V, vec3 L, float roughness) {
            float NdotV = max(dot(N, V), 0.0);
            float NdotL = max(dot(N, L), 0.0);
            float ggx2 = geometrySchlickGGX(NdotV, roughness);
            float ggx1 = geometrySchlickGGX(NdotL, roughness);
            return ggx1 * ggx2;
        }

        // Fresnel-Schlick approximation
        vec3 fresnelSchlick(float cosTheta, vec3 F0) {
            return F0 + (1.0 - F0) * pow(clamp(1.0 - cosTheta, 0.0, 1.0), 5.0);
        }

        // Tone mapping (ACES filmic)
        vec3 ACESFilmic(vec3 x) {
            float a = 2.51;
            float b = 0.03;
            float c = 2.43;
            float d = 0.59;
            float e = 0.14;
            return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
        }

        void main() {
            vec3 N = normalize(v_normal);
            vec3 V = normalize(u_cameraPos - v_worldPos);

            vec3 F0 = mix(u_fresnel, u_albedo, u_metallic);

            // Accumulate lighting
            vec3 Lo = vec3(0.0);

            for (int i = 0; i < 3; i++) {
                vec3 L = normalize(u_lightPos[i] - v_worldPos);
                vec3 H = normalize(V + L);
                float distance = length(u_lightPos[i] - v_worldPos);
                float attenuation = u_lightIntensity[i] / (distance * distance);
                vec3 radiance = u_lightColor[i] * attenuation;

                // Cook-Torrance BRDF
                float NDF = distributionGGX(N, H, u_roughness);
                float G = geometrySmith(N, V, L, u_roughness);
                vec3 F = fresnelSchlick(max(dot(H, V), 0.0), F0);

                vec3 numerator = NDF * G * F;
                float denominator = 4.0 * max(dot(N, V), 0.0) * max(dot(N, L), 0.0) + 0.0001;
                vec3 specular = numerator / denominator;

                vec3 kS = F;
                vec3 kD = vec3(1.0) - kS;
                kD *= 1.0 - u_metallic;

                float NdotL = max(dot(N, L), 0.0);
                Lo += (kD * u_albedo / PI + specular) * radiance * NdotL;
            }

            // Clearcoat layer
            if (u_clearcoat > 0.0) {
                vec3 L = normalize(u_lightPos[0] - v_worldPos);
                vec3 H = normalize(V + L);
                float NDF_cc = distributionGGX(N, H, u_clearcoatRoughness);
                float G_cc = geometrySmith(N, V, L, u_clearcoatRoughness);
                vec3 F_cc = fresnelSchlick(max(dot(H, V), 0.0), vec3(0.04));
                vec3 spec_cc = (NDF_cc * G_cc * F_cc) / (4.0 * max(dot(N, V), 0.0) * max(dot(N, L), 0.0) + 0.0001);
                Lo += spec_cc * u_clearcoat * u_lightIntensity[0] * 0.3;
            }

            // Ambient / IBL approximation
            vec3 ambient = u_ambientColor * u_ambientIntensity * u_albedo * u_ao;

            vec3 color = ambient + Lo + u_emissive;

            // Exposure & Tone mapping
            color *= u_exposure;
            color = ACESFilmic(color);

            // Gamma correction
            color = pow(color, vec3(1.0 / 2.2));

            fragColor = vec4(color, 1.0);
        }`;
    }

    _initShaders() {
        const gl = this.gl;
        const vs = this._compileShader(gl.VERTEX_SHADER, this.vertexShaderSource);
        const fs = this._compileShader(gl.FRAGMENT_SHADER, this.fragmentShaderSource);

        if (!vs || !fs) return;

        const program = gl.createProgram();
        gl.attachShader(program, vs);
        gl.attachShader(program, fs);
        gl.linkProgram(program);

        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
            console.error('Program link failed:', gl.getProgramInfoLog(program));
            return;
        }

        this.programs.pbr = program;
        gl.useProgram(program);

        // Cache uniform locations
        this.uniforms = {
            u_model: gl.getUniformLocation(program, 'u_model'),
            u_view: gl.getUniformLocation(program, 'u_view'),
            u_projection: gl.getUniformLocation(program, 'u_projection'),
            u_normalMatrix: gl.getUniformLocation(program, 'u_normalMatrix'),
            u_albedo: gl.getUniformLocation(program, 'u_albedo'),
            u_metallic: gl.getUniformLocation(program, 'u_metallic'),
            u_roughness: gl.getUniformLocation(program, 'u_roughness'),
            u_ao: gl.getUniformLocation(program, 'u_ao'),
            u_fresnel: gl.getUniformLocation(program, 'u_fresnel'),
            u_emissive: gl.getUniformLocation(program, 'u_emissive'),
            u_clearcoat: gl.getUniformLocation(program, 'u_clearcoat'),
            u_clearcoatRoughness: gl.getUniformLocation(program, 'u_clearcoatRoughness'),
            u_lightPos: gl.getUniformLocation(program, 'u_lightPos'),
            u_lightColor: gl.getUniformLocation(program, 'u_lightColor'),
            u_lightIntensity: gl.getUniformLocation(program, 'u_lightIntensity'),
            u_ambientColor: gl.getUniformLocation(program, 'u_ambientColor'),
            u_ambientIntensity: gl.getUniformLocation(program, 'u_ambientIntensity'),
            u_cameraPos: gl.getUniformLocation(program, 'u_cameraPos'),
            u_exposure: gl.getUniformLocation(program, 'u_exposure')
        };

        // Set up studio lighting
        this._setupLighting();
    }

    _setupLighting() {
        const gl = this.gl;
        const lights = VelaroMaterials.studioLights;

        const positions = [
            ...lights.key.position,
            ...lights.fill.position,
            ...lights.rim.position
        ];
        const colors = [
            ...lights.key.color,
            ...lights.fill.color,
            ...lights.rim.color
        ];
        const intensities = [
            lights.key.intensity,
            lights.fill.intensity,
            lights.rim.intensity
        ];

        gl.uniform3fv(this.uniforms.u_lightPos, new Float32Array(positions));
        gl.uniform3fv(this.uniforms.u_lightColor, new Float32Array(colors));
        gl.uniform1fv(this.uniforms.u_lightIntensity, new Float32Array(intensities));
        gl.uniform3fv(this.uniforms.u_ambientColor, new Float32Array(lights.ambient.color));
        gl.uniform1f(this.uniforms.u_ambientIntensity, lights.ambient.intensity);
        gl.uniform1f(this.uniforms.u_exposure, VelaroMaterials.environment.exposure);
    }

    _compileShader(type, source) {
        const gl = this.gl;
        const shader = gl.createShader(type);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);

        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
            console.error('Shader compile error:', gl.getShaderInfoLog(shader));
            gl.deleteShader(shader);
            return null;
        }
        return shader;
    }

    _resize() {
        const parent = this.canvas.parentElement || document.body;
        const rect = parent.getBoundingClientRect();
        const dpr = Math.min(window.devicePixelRatio || 1, 2);

        this.canvas.width = rect.width * dpr;
        this.canvas.height = rect.height * dpr;
        this.canvas.style.width = rect.width + 'px';
        this.canvas.style.height = rect.height + 'px';

        this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
        this.aspect = rect.width / rect.height;
    }

    /**
     * Upload mesh geometry as a VAO
     */
    createMesh(id, vertices, normals, indices) {
        const gl = this.gl;

        const vao = gl.createVertexArray();
        gl.bindVertexArray(vao);

        // Position buffer
        const posBuf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vertices), gl.STATIC_DRAW);
        gl.enableVertexAttribArray(0);
        gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);

        // Normal buffer
        const normBuf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, normBuf);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(normals), gl.STATIC_DRAW);
        gl.enableVertexAttribArray(1);
        gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);

        // Index buffer
        const idxBuf = gl.createBuffer();
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);

        gl.bindVertexArray(null);

        const mesh = { vao, indexCount: indices.length, id };
        this.meshes.push(mesh);
        this.buffers[id] = mesh;
        return mesh;
    }

    /**
     * Set material properties for rendering
     */
    setMaterial(materialName) {
        const gl = this.gl;
        const mat = VelaroMaterials.materials[materialName];
        if (!mat) return;

        gl.uniform3fv(this.uniforms.u_albedo, new Float32Array(mat.albedo));
        gl.uniform1f(this.uniforms.u_metallic, mat.metallic);
        gl.uniform1f(this.uniforms.u_roughness, mat.roughness);
        gl.uniform1f(this.uniforms.u_ao, mat.ao);
        gl.uniform3fv(this.uniforms.u_fresnel, new Float32Array(mat.fresnel));
        gl.uniform3fv(this.uniforms.u_emissive, new Float32Array(mat.emissive));
        gl.uniform1f(this.uniforms.u_clearcoat, mat.clearcoat);
        gl.uniform1f(this.uniforms.u_clearcoatRoughness, mat.clearcoatRoughness);
    }

    /**
     * Render a single frame
     */
    render(modelParts, rotX, rotY, zoomLevel) {
        const gl = this.gl;
        if (!this.programs.pbr) return;

        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.useProgram(this.programs.pbr);

        // Camera matrices
        const proj = this._perspective(
            this.camera.fov * Math.PI / 180,
            this.aspect,
            this.camera.near,
            this.camera.far
        );
        gl.uniformMatrix4fv(this.uniforms.u_projection, false, proj);

        const camDist = 5.0 / (zoomLevel || this.zoom);
        const camPos = [0, 0, camDist];
        const view = this._lookAt(camPos, this.camera.target, [0, 1, 0]);
        gl.uniformMatrix4fv(this.uniforms.u_view, false, view);
        gl.uniform3fv(this.uniforms.u_cameraPos, new Float32Array(camPos));

        // Draw each model part
        for (const part of modelParts) {
            if (!this.buffers[part.meshId]) continue;

            const model = this._modelMatrix(rotX, rotY, part.offset || [0, 0, 0], part.scale || [1, 1, 1]);
            gl.uniformMatrix4fv(this.uniforms.u_model, false, model);

            const normalMat = this._normalMatrix(model);
            gl.uniformMatrix3fv(this.uniforms.u_normalMatrix, false, normalMat);

            this.setMaterial(part.material);

            const mesh = this.buffers[part.meshId];
            gl.bindVertexArray(mesh.vao);
            gl.drawElements(gl.TRIANGLES, mesh.indexCount, gl.UNSIGNED_SHORT, 0);
        }

        gl.bindVertexArray(null);
    }

    // --- Matrix Math Utilities ---

    _perspective(fov, aspect, near, far) {
        const f = 1.0 / Math.tan(fov / 2);
        const nf = 1 / (near - far);
        return new Float32Array([
            f / aspect, 0, 0, 0,
            0, f, 0, 0,
            0, 0, (far + near) * nf, -1,
            0, 0, 2 * far * near * nf, 0
        ]);
    }

    _lookAt(eye, center, up) {
        const zAxis = this._normalize(this._subtract(eye, center));
        const xAxis = this._normalize(this._cross(up, zAxis));
        const yAxis = this._cross(zAxis, xAxis);

        return new Float32Array([
            xAxis[0], yAxis[0], zAxis[0], 0,
            xAxis[1], yAxis[1], zAxis[1], 0,
            xAxis[2], yAxis[2], zAxis[2], 0,
            -this._dot(xAxis, eye), -this._dot(yAxis, eye), -this._dot(zAxis, eye), 1
        ]);
    }

    _modelMatrix(rotX, rotY, offset, scale) {
        const cx = Math.cos(rotX), sx = Math.sin(rotX);
        const cy = Math.cos(rotY), sy = Math.sin(rotY);

        // Rotation Y * Rotation X
        const m = new Float32Array(16);
        m[0] = cy * scale[0];
        m[1] = sx * sy * scale[0];
        m[2] = -cx * sy * scale[0];
        m[3] = 0;
        m[4] = 0;
        m[5] = cx * scale[1];
        m[6] = sx * scale[1];
        m[7] = 0;
        m[8] = sy * scale[2];
        m[9] = -sx * cy * scale[2];
        m[10] = cx * cy * scale[2];
        m[11] = 0;
        m[12] = offset[0];
        m[13] = offset[1];
        m[14] = offset[2];
        m[15] = 1;

        return m;
    }

    _normalMatrix(model) {
        // Extract upper-left 3x3 and compute inverse-transpose
        const a = model;
        const out = new Float32Array(9);

        const a00 = a[0], a01 = a[1], a02 = a[2];
        const a10 = a[4], a11 = a[5], a12 = a[6];
        const a20 = a[8], a21 = a[9], a22 = a[10];

        const det = a00 * (a11 * a22 - a12 * a21)
                  - a01 * (a10 * a22 - a12 * a20)
                  + a02 * (a10 * a21 - a11 * a20);

        if (Math.abs(det) < 0.0001) {
            out[0] = 1; out[4] = 1; out[8] = 1;
            return out;
        }

        const invDet = 1.0 / det;

        out[0] = (a11 * a22 - a12 * a21) * invDet;
        out[1] = (a02 * a21 - a01 * a22) * invDet;
        out[2] = (a01 * a12 - a02 * a11) * invDet;
        out[3] = (a12 * a20 - a10 * a22) * invDet;
        out[4] = (a00 * a22 - a02 * a20) * invDet;
        out[5] = (a02 * a10 - a00 * a12) * invDet;
        out[6] = (a10 * a21 - a11 * a20) * invDet;
        out[7] = (a01 * a20 - a00 * a21) * invDet;
        out[8] = (a00 * a11 - a01 * a10) * invDet;

        return out;
    }

    _normalize(v) {
        const len = Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]);
        return len > 0 ? [v[0] / len, v[1] / len, v[2] / len] : [0, 0, 0];
    }

    _subtract(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
    _cross(a, b) { return [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]]; }
    _dot(a, b) { return a[0]*b[0] + a[1]*b[1] + a[2]*b[2]; }

    /**
     * Cleanup
     */
    destroy() {
        if (this._resizeObserver) this._resizeObserver.disconnect();
        const gl = this.gl;
        for (const key in this.buffers) {
            gl.deleteVertexArray(this.buffers[key].vao);
        }
        for (const key in this.programs) {
            gl.deleteProgram(this.programs[key]);
        }
    }
}
