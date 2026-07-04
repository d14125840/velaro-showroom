/* ============================================
   VELARO - Main Application Controller
   Orchestrates all modules:
   WebGL rendering, scroll, interactions, checkout
   ============================================ */

'use strict';

(function () {
    // --- State ---
    let heroRenderer = null;
    let detailRenderer = null;
    let specsRenderer = null;
    let glassesModel = null;
    let detailModel = null;
    let specsModel = null;
    let scrollController = null;
    let microInteractions = null;
    let checkout = null;

    let userHasInteracted = false;
    let currentMaterial = 'titanium';
    let animationFrame = null;
    let time = 0;

    // --- Initialization ---
    function init() {
        initRenderers();
        initScrollController();
        initMicroInteractions();
        initCheckout();
        initMaterialSwitcher();
        initAddToCart();
        startRenderLoop();
    }

    // --- WebGL Renderers ---
    function initRenderers() {
        // Hero background renderer
        const heroCanvas = document.getElementById('webgl-canvas');
        if (heroCanvas) {
            heroRenderer = new WebGLRenderer(heroCanvas, { fov: 50, zoom: 1.0 });
            if (heroRenderer.gl) {
                glassesModel = new GlassesModel(heroRenderer);
            }
        }

        // Collection detail renderer
        const detailCanvas = document.getElementById('detail-canvas');
        if (detailCanvas) {
            detailRenderer = new WebGLRenderer(detailCanvas, { fov: 40, zoom: 1.3 });
            if (detailRenderer.gl) {
                detailModel = new GlassesModel(detailRenderer);
            }

            // Track user interaction with 3D viewer
            detailCanvas.addEventListener('mousedown', onViewerInteraction);
            detailCanvas.addEventListener('touchstart', onViewerInteraction, { passive: true });
            detailCanvas.addEventListener('wheel', onViewerInteraction, { passive: true });
        }

        // Specs renderer
        const specsCanvas = document.getElementById('specs-canvas');
        if (specsCanvas) {
            specsRenderer = new WebGLRenderer(specsCanvas, { fov: 35, zoom: 1.5 });
            if (specsRenderer.gl) {
                specsModel = new GlassesModel(specsRenderer);
            }
        }
    }

    // --- Scroll Controller ---
    function initScrollController() {
        scrollController = new ScrollController();
        scrollController.onScroll((progress, scrollY) => {
            if (microInteractions) {
                microInteractions.updateParallax(scrollY);
            }
        });
    }

    // --- Micro-interactions ---
    function initMicroInteractions() {
        microInteractions = new MicroInteractions();
    }

    // --- Checkout ---
    function initCheckout() {
        checkout = new Checkout();
    }

    // --- Material Switcher ---
    function initMaterialSwitcher() {
        const buttons = document.querySelectorAll('.specs__btn');
        const titaniumSpec = document.getElementById('spec-titanium');
        const acetateSpec = document.getElementById('spec-acetate');

        buttons.forEach((btn) => {
            btn.addEventListener('click', () => {
                const material = btn.dataset.material;
                if (material === currentMaterial) return;

                currentMaterial = material;

                // Update button states
                buttons.forEach((b) => b.classList.remove('specs__btn--active'));
                btn.classList.add('specs__btn--active');

                // Update spec display
                if (material === 'titanium') {
                    if (titaniumSpec) titaniumSpec.classList.remove('hidden');
                    if (acetateSpec) acetateSpec.classList.add('hidden');
                } else {
                    if (titaniumSpec) titaniumSpec.classList.add('hidden');
                    if (acetateSpec) acetateSpec.classList.remove('hidden');
                }

                // Update 3D models material
                if (glassesModel) glassesModel.setFrameMaterial(material);
                if (detailModel) detailModel.setFrameMaterial(material);
                if (specsModel) specsModel.setFrameMaterial(material);

                // Canvas transition flash
                const specsWrap = document.querySelector('.specs__canvas-wrap');
                if (specsWrap) {
                    specsWrap.classList.add('specs__canvas-wrap--transitioning');
                    setTimeout(() => {
                        specsWrap.classList.remove('specs__canvas-wrap--transitioning');
                    }, 400);
                }
            });
        });
    }

    // --- Add to Cart Logic ---
    function initAddToCart() {
        const addToCartBtn = document.getElementById('add-to-cart-btn');
        if (addToCartBtn) {
            addToCartBtn.addEventListener('click', () => {
                if (checkout) checkout.addToCart();
            });
        }
    }

    // --- Viewer Interaction ---
    function onViewerInteraction() {
        if (userHasInteracted) return;
        userHasInteracted = true;

        // Reveal the Add to Cart button
        const container = document.getElementById('add-to-cart-container');
        if (container) {
            container.style.opacity = '1';
            container.style.pointerEvents = 'auto';
        }
    }

    // --- Render Loop ---
    function startRenderLoop() {
        function render() {
            time += 0.016; // ~60fps time step

            const transform = scrollController ? scrollController.getModelTransform() : { rotX: 0, rotY: 0, zoom: 1 };

            // Hero renderer - subtle auto-rotation + scroll-driven
            if (heroRenderer && heroRenderer.gl && glassesModel) {
                const heroRotX = transform.rotX + Math.sin(time * 0.3) * 0.05;
                const heroRotY = transform.rotY + time * 0.15;
                heroRenderer.render(glassesModel.getParts(), heroRotX, heroRotY, transform.zoom * 0.9);
            }

            // Detail renderer - scroll-driven rotation
            if (detailRenderer && detailRenderer.gl && detailModel) {
                const detailRotX = Math.sin(time * 0.4) * 0.15 + transform.rotX * 0.5;
                const detailRotY = time * 0.25 + transform.rotY * 0.3;
                detailRenderer.render(detailModel.getParts(), detailRotX, detailRotY, 1.3);
            }

            // Specs renderer - slow rotation
            if (specsRenderer && specsRenderer.gl && specsModel) {
                const specsRotX = Math.sin(time * 0.2) * 0.1;
                const specsRotY = time * 0.2;
                specsRenderer.render(specsModel.getParts(), specsRotX, specsRotY, 1.5);
            }

            animationFrame = requestAnimationFrame(render);
        }

        animationFrame = requestAnimationFrame(render);
    }

    // --- Start ---
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
