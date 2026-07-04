/* ============================================
   VELARO - Scroll Controller
   Scrollytelling: model rotation and zoom
   based on scroll position
   ============================================ */

'use strict';

class ScrollController {
    constructor() {
        this.scrollY = 0;
        this.maxScroll = 0;
        this.progress = 0;
        this.sections = [];
        this.callbacks = [];
        this.navHidden = false;
        this.lastScrollY = 0;
        this.scrollDirection = 'down';

        this._init();
    }

    _init() {
        this._calculateMaxScroll();

        window.addEventListener('scroll', () => this._onScroll(), { passive: true });
        window.addEventListener('resize', () => this._calculateMaxScroll(), { passive: true });

        // Initial state
        this._onScroll();
    }

    _calculateMaxScroll() {
        this.maxScroll = document.documentElement.scrollHeight - window.innerHeight;
    }

    _onScroll() {
        this.scrollY = window.pageYOffset || document.documentElement.scrollTop;
        this.progress = this.maxScroll > 0 ? this.scrollY / this.maxScroll : 0;

        // Scroll direction detection
        this.scrollDirection = this.scrollY > this.lastScrollY ? 'down' : 'up';

        // Nav hide/show
        const nav = document.getElementById('nav');
        if (nav) {
            if (this.scrollY > 100 && this.scrollDirection === 'down' && !this.navHidden) {
                nav.classList.add('nav--hidden');
                this.navHidden = true;
            } else if (this.scrollDirection === 'up' && this.navHidden) {
                nav.classList.remove('nav--hidden');
                this.navHidden = false;
            }

            // Scrolled state (compact nav)
            if (this.scrollY > 50) {
                nav.classList.add('nav--scrolled');
            } else {
                nav.classList.remove('nav--scrolled');
            }
        }

        this.lastScrollY = this.scrollY;

        // Fire callbacks
        for (const cb of this.callbacks) {
            cb(this.progress, this.scrollY);
        }
    }

    /**
     * Register a callback for scroll updates
     */
    onScroll(callback) {
        this.callbacks.push(callback);
    }

    /**
     * Get rotation values for the 3D model based on scroll
     * Maps overall scroll progress to rotation angles
     */
    getModelTransform() {
        const p = this.progress;

        // Phase 1: Hero (0-0.2) - gentle rotation
        // Phase 2: Collection (0.2-0.6) - rotate to show details
        // Phase 3: Engineering (0.6-1.0) - close-up

        let rotX, rotY, zoom;

        if (p < 0.2) {
            // Gentle idle rotation in hero
            const t = p / 0.2;
            rotX = t * 0.1;
            rotY = t * 0.3;
            zoom = 1.0 + t * 0.1;
        } else if (p < 0.6) {
            // Rotate to show side/detail
            const t = (p - 0.2) / 0.4;
            rotX = 0.1 + t * 0.3;
            rotY = 0.3 + t * 1.2;
            zoom = 1.1 + t * 0.5;
        } else {
            // Close-up engineering view
            const t = (p - 0.6) / 0.4;
            rotX = 0.4 - t * 0.2;
            rotY = 1.5 + t * 0.8;
            zoom = 1.6 + t * 0.4;
        }

        return { rotX, rotY, zoom };
    }

    /**
     * Get section visibility (0 to 1) for a given section element
     */
    getSectionVisibility(element) {
        if (!element) return 0;
        const rect = element.getBoundingClientRect();
        const viewHeight = window.innerHeight;

        if (rect.top >= viewHeight || rect.bottom <= 0) return 0;

        const visibleHeight = Math.min(rect.bottom, viewHeight) - Math.max(rect.top, 0);
        return Math.min(visibleHeight / viewHeight, 1);
    }

    /**
     * Check if element is in viewport
     */
    isInView(element, threshold = 0.2) {
        if (!element) return false;
        const rect = element.getBoundingClientRect();
        const viewHeight = window.innerHeight;
        return rect.top < viewHeight * (1 - threshold) && rect.bottom > viewHeight * threshold;
    }
}
