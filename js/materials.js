/* ============================================
   VELARO - PBR Materials Library
   Physically Based Rendering material definitions
   ============================================ */

'use strict';

const VelaroMaterials = (() => {

    // PBR Material definitions
    const materials = {
        titanium: {
            name: 'Grade-5 Titanium',
            albedo: [0.72, 0.77, 0.80],        // Brushed titanium color
            metallic: 0.95,
            roughness: 0.35,
            ao: 1.0,
            fresnel: [0.56, 0.57, 0.58],       // F0 for titanium
            emissive: [0.0, 0.0, 0.0],
            anisotropy: 0.4,                     // Brushed metal anisotropy
            clearcoat: 0.1,
            clearcoatRoughness: 0.3
        },
        acetate: {
            name: 'Mazzucchelli Acetate',
            albedo: [0.15, 0.12, 0.10],         // Dark tortoise acetate
            metallic: 0.0,
            roughness: 0.15,
            ao: 1.0,
            fresnel: [0.04, 0.04, 0.04],        // F0 for dielectric
            emissive: [0.0, 0.0, 0.0],
            anisotropy: 0.0,
            clearcoat: 0.8,
            clearcoatRoughness: 0.1
        },
        lens: {
            name: 'Premium Lens',
            albedo: [0.05, 0.07, 0.10],         // Dark tinted lens
            metallic: 0.0,
            roughness: 0.05,
            ao: 1.0,
            fresnel: [0.04, 0.04, 0.06],
            emissive: [0.0, 0.0, 0.0],
            anisotropy: 0.0,
            clearcoat: 1.0,
            clearcoatRoughness: 0.02,
            transparency: 0.6,
            ior: 1.52
        },
        nosepad: {
            name: 'Silicone Nose Pad',
            albedo: [0.85, 0.85, 0.83],
            metallic: 0.0,
            roughness: 0.7,
            ao: 0.9,
            fresnel: [0.04, 0.04, 0.04],
            emissive: [0.0, 0.0, 0.0],
            anisotropy: 0.0,
            clearcoat: 0.0,
            clearcoatRoughness: 0.5
        }
    };

    // Studio Lighting Setup - 3-point lighting
    const studioLights = {
        key: {
            position: [3.0, 4.0, 5.0],
            color: [1.0, 0.98, 0.95],
            intensity: 2.5,
            type: 'point'
        },
        fill: {
            position: [-4.0, 2.0, 3.0],
            color: [0.85, 0.9, 1.0],
            intensity: 1.2,
            type: 'point'
        },
        rim: {
            position: [0.0, 3.0, -4.0],
            color: [1.0, 0.95, 0.85],
            intensity: 1.8,
            type: 'point'
        },
        ambient: {
            color: [0.08, 0.08, 0.10],
            intensity: 0.3
        }
    };

    // Environment map approximation (precomputed irradiance)
    const environment = {
        irradiance: [0.12, 0.12, 0.14],
        specularIntensity: 1.0,
        exposure: 1.2,
        gamma: 2.2
    };

    /**
     * Interpolate between two materials
     */
    function lerpMaterial(matA, matB, t) {
        const result = {};
        for (const key in matA) {
            if (Array.isArray(matA[key])) {
                result[key] = matA[key].map((v, i) => v + (matB[key][i] - v) * t);
            } else if (typeof matA[key] === 'number') {
                result[key] = matA[key] + (matB[key] - matA[key]) * t;
            } else {
                result[key] = t < 0.5 ? matA[key] : matB[key];
            }
        }
        return result;
    }

    /**
     * Get GLSL uniform values for a material
     */
    function getUniforms(materialName) {
        const mat = materials[materialName];
        if (!mat) return null;
        return {
            u_albedo: mat.albedo,
            u_metallic: mat.metallic,
            u_roughness: mat.roughness,
            u_ao: mat.ao,
            u_fresnel: mat.fresnel,
            u_emissive: mat.emissive,
            u_clearcoat: mat.clearcoat,
            u_clearcoatRoughness: mat.clearcoatRoughness
        };
    }

    return {
        materials,
        studioLights,
        environment,
        lerpMaterial,
        getUniforms
    };

})();
