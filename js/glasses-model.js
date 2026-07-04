/* ============================================
   VELARO - Procedural Glasses Model
   Generates 3D sunglasses geometry:
   Torus rims, disc lenses, temples, bridge
   ============================================ */

'use strict';

class GlassesModel {
    constructor(renderer) {
        this.renderer = renderer;
        this.currentFrameMaterial = 'titanium';
        this.parts = [];
        this._generate();
    }

    /**
     * Generate all glasses geometry parts
     */
    _generate() {
        this._createRims();
        this._createLenses();
        this._createBridge();
        this._createTemples();
        this._createNosePads();
    }

    /**
     * Create torus-shaped rims (left and right)
     */
    _createRims() {
        const rimData = this._generateTorus(0.85, 0.06, 48, 16);

        // Left rim
        this.renderer.createMesh('rim-left', rimData.vertices, rimData.normals, rimData.indices);
        this.parts.push({
            meshId: 'rim-left',
            material: this.currentFrameMaterial,
            offset: [-0.95, 0, 0],
            scale: [1, 1, 0.3]
        });

        // Right rim
        this.renderer.createMesh('rim-right', rimData.vertices, rimData.normals, rimData.indices);
        this.parts.push({
            meshId: 'rim-right',
            material: this.currentFrameMaterial,
            offset: [0.95, 0, 0],
            scale: [1, 1, 0.3]
        });
    }

    /**
     * Create disc-shaped lenses
     */
    _createLenses() {
        const lensData = this._generateDisc(0.78, 32);

        this.renderer.createMesh('lens-left', lensData.vertices, lensData.normals, lensData.indices);
        this.parts.push({
            meshId: 'lens-left',
            material: 'lens',
            offset: [-0.95, 0, 0],
            scale: [1, 1, 0.05]
        });

        this.renderer.createMesh('lens-right', lensData.vertices, lensData.normals, lensData.indices);
        this.parts.push({
            meshId: 'lens-right',
            material: 'lens',
            offset: [0.95, 0, 0],
            scale: [1, 1, 0.05]
        });
    }

    /**
     * Create the bridge connecting left and right rims
     */
    _createBridge() {
        const bridgeData = this._generateCylinder(0.03, 0.4, 12, 1);

        this.renderer.createMesh('bridge', bridgeData.vertices, bridgeData.normals, bridgeData.indices);
        this.parts.push({
            meshId: 'bridge',
            material: this.currentFrameMaterial,
            offset: [0, 0.15, 0.05],
            scale: [1, 1, 1]
        });
    }

    /**
     * Create temple arms (left and right)
     */
    _createTemples() {
        const templeData = this._generateRoundedBar(0.03, 2.2, 8, 8);

        this.renderer.createMesh('temple-left', templeData.vertices, templeData.normals, templeData.indices);
        this.parts.push({
            meshId: 'temple-left',
            material: this.currentFrameMaterial,
            offset: [-1.75, 0.25, -1.0],
            scale: [0.3, 0.3, 1]
        });

        this.renderer.createMesh('temple-right', templeData.vertices, templeData.normals, templeData.indices);
        this.parts.push({
            meshId: 'temple-right',
            material: this.currentFrameMaterial,
            offset: [1.75, 0.25, -1.0],
            scale: [0.3, 0.3, 1]
        });
    }

    /**
     * Create nose pads
     */
    _createNosePads() {
        const padData = this._generateSphere(0.06, 8, 8);

        this.renderer.createMesh('nosepad-left', padData.vertices, padData.normals, padData.indices);
        this.parts.push({
            meshId: 'nosepad-left',
            material: 'nosepad',
            offset: [-0.35, -0.35, 0.15],
            scale: [1, 1.5, 1]
        });

        this.renderer.createMesh('nosepad-right', padData.vertices, padData.normals, padData.indices);
        this.parts.push({
            meshId: 'nosepad-right',
            material: 'nosepad',
            offset: [0.35, -0.35, 0.15],
            scale: [1, 1.5, 1]
        });
    }

    /**
     * Switch frame material (titanium or acetate)
     */
    setFrameMaterial(materialName) {
        this.currentFrameMaterial = materialName;
        for (const part of this.parts) {
            if (part.material !== 'lens' && part.material !== 'nosepad') {
                part.material = materialName;
            }
        }
    }

    /**
     * Get all model parts for rendering
     */
    getParts() {
        return this.parts;
    }

    // --- Geometry Generation ---

    /**
     * Generate torus geometry
     */
    _generateTorus(majorRadius, minorRadius, majorSegments, minorSegments) {
        const vertices = [];
        const normals = [];
        const indices = [];

        for (let i = 0; i <= majorSegments; i++) {
            const u = (i / majorSegments) * Math.PI * 2;
            const cu = Math.cos(u);
            const su = Math.sin(u);

            for (let j = 0; j <= minorSegments; j++) {
                const v = (j / minorSegments) * Math.PI * 2;
                const cv = Math.cos(v);
                const sv = Math.sin(v);

                const x = (majorRadius + minorRadius * cv) * cu;
                const y = (majorRadius + minorRadius * cv) * su;
                const z = minorRadius * sv;

                vertices.push(x, y, z);

                // Normal
                const nx = cv * cu;
                const ny = cv * su;
                const nz = sv;
                normals.push(nx, ny, nz);
            }
        }

        for (let i = 0; i < majorSegments; i++) {
            for (let j = 0; j < minorSegments; j++) {
                const a = i * (minorSegments + 1) + j;
                const b = a + minorSegments + 1;

                indices.push(a, b, a + 1);
                indices.push(b, b + 1, a + 1);
            }
        }

        return { vertices, normals, indices };
    }

    /**
     * Generate disc geometry (flat circle)
     */
    _generateDisc(radius, segments) {
        const vertices = [0, 0, 0];
        const normals = [0, 0, 1];
        const indices = [];

        for (let i = 0; i <= segments; i++) {
            const angle = (i / segments) * Math.PI * 2;
            vertices.push(radius * Math.cos(angle), radius * Math.sin(angle), 0);
            normals.push(0, 0, 1);
        }

        // Back face
        const offset = segments + 2;
        vertices.push(0, 0, 0);
        normals.push(0, 0, -1);

        for (let i = 0; i <= segments; i++) {
            const angle = (i / segments) * Math.PI * 2;
            vertices.push(radius * Math.cos(angle), radius * Math.sin(angle), 0);
            normals.push(0, 0, -1);
        }

        // Front face indices
        for (let i = 1; i <= segments; i++) {
            indices.push(0, i, i + 1 > segments ? 1 : i + 1);
        }

        // Back face indices (reversed winding)
        for (let i = 1; i <= segments; i++) {
            const next = i + 1 > segments ? 1 : i + 1;
            indices.push(offset, offset + next, offset + i);
        }

        return { vertices, normals, indices };
    }

    /**
     * Generate cylinder geometry (used for bridge)
     */
    _generateCylinder(radius, length, radialSegments, heightSegments) {
        const vertices = [];
        const normals = [];
        const indices = [];

        const halfLen = length / 2;

        for (let y = 0; y <= heightSegments; y++) {
            const v = y / heightSegments;
            const py = -halfLen + v * length;

            for (let i = 0; i <= radialSegments; i++) {
                const angle = (i / radialSegments) * Math.PI * 2;
                const cx = Math.cos(angle);
                const cz = Math.sin(angle);

                vertices.push(cx * radius, py, cz * radius);
                normals.push(cx, 0, cz);
            }
        }

        for (let y = 0; y < heightSegments; y++) {
            for (let i = 0; i < radialSegments; i++) {
                const a = y * (radialSegments + 1) + i;
                const b = a + radialSegments + 1;
                indices.push(a, b, a + 1);
                indices.push(b, b + 1, a + 1);
            }
        }

        return { vertices, normals, indices };
    }

    /**
     * Generate rounded bar (capsule-like, for temples)
     */
    _generateRoundedBar(radius, length, radialSegments, lengthSegments) {
        const vertices = [];
        const normals = [];
        const indices = [];

        // Main cylinder body
        for (let y = 0; y <= lengthSegments; y++) {
            const v = y / lengthSegments;
            const pz = -v * length;

            for (let i = 0; i <= radialSegments; i++) {
                const angle = (i / radialSegments) * Math.PI * 2;
                const cx = Math.cos(angle);
                const cy = Math.sin(angle);

                vertices.push(cx * radius, cy * radius, pz);
                normals.push(cx, cy, 0);
            }
        }

        for (let y = 0; y < lengthSegments; y++) {
            for (let i = 0; i < radialSegments; i++) {
                const a = y * (radialSegments + 1) + i;
                const b = a + radialSegments + 1;
                indices.push(a, b, a + 1);
                indices.push(b, b + 1, a + 1);
            }
        }

        // Cap at end (hemisphere approximation)
        const capOffset = vertices.length / 3;
        const capSegs = 4;

        for (let lat = 0; lat <= capSegs; lat++) {
            const theta = (lat / capSegs) * (Math.PI / 2);
            const sinT = Math.sin(theta);
            const cosT = Math.cos(theta);

            for (let lon = 0; lon <= radialSegments; lon++) {
                const phi = (lon / radialSegments) * Math.PI * 2;
                const x = radius * cosT * Math.cos(phi);
                const y = radius * cosT * Math.sin(phi);
                const z = -length - radius * sinT;

                vertices.push(x, y, z);
                const nx = cosT * Math.cos(phi);
                const ny = cosT * Math.sin(phi);
                const nz = -sinT;
                normals.push(nx, ny, nz);
            }
        }

        for (let lat = 0; lat < capSegs; lat++) {
            for (let lon = 0; lon < radialSegments; lon++) {
                const a = capOffset + lat * (radialSegments + 1) + lon;
                const b = a + radialSegments + 1;
                indices.push(a, b, a + 1);
                indices.push(b, b + 1, a + 1);
            }
        }

        return { vertices, normals, indices };
    }

    /**
     * Generate sphere geometry (for nose pads)
     */
    _generateSphere(radius, widthSegments, heightSegments) {
        const vertices = [];
        const normals = [];
        const indices = [];

        for (let lat = 0; lat <= heightSegments; lat++) {
            const theta = (lat / heightSegments) * Math.PI;
            const sinT = Math.sin(theta);
            const cosT = Math.cos(theta);

            for (let lon = 0; lon <= widthSegments; lon++) {
                const phi = (lon / widthSegments) * Math.PI * 2;
                const x = radius * sinT * Math.cos(phi);
                const y = radius * cosT;
                const z = radius * sinT * Math.sin(phi);

                vertices.push(x, y, z);

                const nx = sinT * Math.cos(phi);
                const ny = cosT;
                const nz = sinT * Math.sin(phi);
                normals.push(nx, ny, nz);
            }
        }

        for (let lat = 0; lat < heightSegments; lat++) {
            for (let lon = 0; lon < widthSegments; lon++) {
                const a = lat * (widthSegments + 1) + lon;
                const b = a + widthSegments + 1;
                indices.push(a, b, a + 1);
                indices.push(b, b + 1, a + 1);
            }
        }

        return { vertices, normals, indices };
    }
}
