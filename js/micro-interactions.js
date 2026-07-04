/* ============================================
   VELARO - Micro-interactions
   Cursor glow, magnetic buttons, scroll reveals,
   parallax effects, and entrance animations
   ============================================ */

'use strict';

class MicroInteractions {
    constructor() {
        this.mouseX = 0;
        this.mouseY = 0;
        this.cursorGlow = document.getElementById('cursor-glow');
        this.magneticButtons = [];
        this.scrollRevealElements = [];
        this.rafId = null;
        this.isMobile = window.matchMedia('(max-width: 768px)').matches;

        this._init();
    }

    _init() {
        this._initCursorGlow();
        this._initMagneticButtons();
        this._initScrollReveals();
        this._startLoop();
    }

    // --- Cursor Glow ---
    _initCursorGlow() {
        if (this.isMobile || !this.cursorGlow) return;

        document.addEventListener('mousemove', (e) => {
            this.mouseX = e.clientX;
            this.mouseY = e.clientY;
            this.cursorGlow.classList.add('cursor-glow--visible');
        });

        document.addEventListener('mouseleave', () => {
            this.cursorGlow.classList.remove('cursor-glow--visible');
        });
    }

    _updateCursorGlow() {
        if (this.isMobile || !this.cursorGlow) return;
        this.cursorGlow.style.left = this.mouseX + 'px';
        this.cursorGlow.style.top = this.mouseY + 'px';
    }

    // --- Magnetic Buttons ---
    _initMagneticButtons() {
        if (this.isMobile) return;

        this.magneticButtons = Array.from(document.querySelectorAll('.magnetic-btn'));

        for (const btn of this.magneticButtons) {
            btn.addEventListener('mousemove', (e) => this._onMagneticMove(e, btn));
            btn.addEventListener('mouseleave', () => this._onMagneticLeave(btn));
        }
    }

    _onMagneticMove(e, btn) {
        const rect = btn.getBoundingClientRect();
        const centerX = rect.left + rect.width / 2;
        const centerY = rect.top + rect.height / 2;

        const deltaX = (e.clientX - centerX) * 0.2;
        const deltaY = (e.clientY - centerY) * 0.2;

        btn.style.transform = `translate(${deltaX}px, ${deltaY}px)`;
    }

    _onMagneticLeave(btn) {
        btn.style.transform = 'translate(0, 0)';
    }

    // --- Scroll Reveals ---
    _initScrollReveals() {
        this.scrollRevealElements = Array.from(document.querySelectorAll('.scroll-reveal'));

        // Use IntersectionObserver for efficient detection
        const observer = new IntersectionObserver(
            (entries) => {
                for (const entry of entries) {
                    if (entry.isIntersecting) {
                        entry.target.classList.add('scroll-reveal--visible');
                        observer.unobserve(entry.target);
                    }
                }
            },
            {
                threshold: 0.15,
                rootMargin: '0px 0px -50px 0px'
            }
        );

        for (const el of this.scrollRevealElements) {
            observer.observe(el);
        }
    }

    // --- Parallax ---
    updateParallax(scrollY) {
        if (this.isMobile) return;

        const parallaxElements = document.querySelectorAll('.parallax-element');
        for (const el of parallaxElements) {
            const speed = parseFloat(el.dataset.parallaxSpeed) || 0.3;
            const offset = scrollY * speed;
            el.style.transform = `translateY(${offset}px)`;
        }

        // Hero content parallax
        const heroContent = document.querySelector('.hero__content');
        if (heroContent && scrollY < window.innerHeight) {
            const opacity = 1 - (scrollY / window.innerHeight) * 1.5;
            const translateY = scrollY * 0.4;
            heroContent.style.opacity = Math.max(0, opacity);
            heroContent.style.transform = `translateY(${translateY}px)`;
        }
    }

    // --- Animation Loop ---
    _startLoop() {
        const loop = () => {
            this._updateCursorGlow();
            this.rafId = requestAnimationFrame(loop);
        };
        this.rafId = requestAnimationFrame(loop);
    }

    destroy() {
        if (this.rafId) cancelAnimationFrame(this.rafId);
    }
}
