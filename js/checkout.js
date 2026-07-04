/* ============================================
   VELARO - Checkout Module
   Immersive one-page checkout overlay
   ============================================ */

'use strict';

class Checkout {
    constructor() {
        this.overlay = document.getElementById('checkout-overlay');
        this.form = document.getElementById('checkout-form');
        this.closeBtn = document.getElementById('checkout-close');
        this.successEl = document.getElementById('checkout-success');
        this.cartCount = 0;
        this.isOpen = false;

        this._init();
    }

    _init() {
        // Close button
        if (this.closeBtn) {
            this.closeBtn.addEventListener('click', () => this.close());
        }

        // Click outside to close
        if (this.overlay) {
            this.overlay.addEventListener('click', (e) => {
                if (e.target === this.overlay) this.close();
            });
        }

        // Escape key to close
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && this.isOpen) this.close();
        });

        // Form submission
        if (this.form) {
            this.form.addEventListener('submit', (e) => this._onSubmit(e));
        }

        // Cart button
        const cartBtn = document.getElementById('cart-btn');
        if (cartBtn) {
            cartBtn.addEventListener('click', () => {
                if (this.cartCount > 0) this.open();
            });
        }

        // Format card number input
        const cardInput = document.getElementById('checkout-card');
        if (cardInput) {
            cardInput.addEventListener('input', (e) => this._formatCard(e));
        }

        // Format expiry input
        const expiryInput = document.getElementById('checkout-expiry');
        if (expiryInput) {
            expiryInput.addEventListener('input', (e) => this._formatExpiry(e));
        }
    }

    /**
     * Open checkout overlay
     */
    open() {
        if (!this.overlay) return;
        this.isOpen = true;
        this.overlay.classList.add('checkout-overlay--active');
        document.body.style.overflow = 'hidden';

        // Reset to form view
        if (this.form) this.form.classList.remove('hidden');
        if (this.successEl) this.successEl.classList.add('hidden');
    }

    /**
     * Close checkout overlay
     */
    close() {
        if (!this.overlay) return;
        this.isOpen = false;
        this.overlay.classList.remove('checkout-overlay--active');
        document.body.style.overflow = '';
    }

    /**
     * Add item to cart
     */
    addToCart() {
        this.cartCount++;
        this._updateCartBadge();
        this.open();
    }

    _updateCartBadge() {
        const cartBtn = document.getElementById('cart-btn');
        if (cartBtn) {
            cartBtn.textContent = `Cart (${this.cartCount})`;
        }
    }

    /**
     * Handle form submission
     */
    _onSubmit(e) {
        e.preventDefault();

        // Validate form
        if (!this.form.checkValidity()) {
            this.form.reportValidity();
            return;
        }

        // Simulate processing
        const submitBtn = this.form.querySelector('button[type="submit"]');
        if (submitBtn) {
            submitBtn.textContent = 'Processing...';
            submitBtn.disabled = true;
        }

        setTimeout(() => {
            // Show success
            this.form.classList.add('hidden');
            if (this.successEl) this.successEl.classList.remove('hidden');

            // Reset cart
            this.cartCount = 0;
            this._updateCartBadge();

            // Reset button
            if (submitBtn) {
                submitBtn.textContent = 'Complete Purchase \u2014 $890';
                submitBtn.disabled = false;
            }
        }, 1500);
    }

    /**
     * Format card number with spaces
     */
    _formatCard(e) {
        let value = e.target.value.replace(/\D/g, '');
        value = value.replace(/(.{4})/g, '$1 ').trim();
        e.target.value = value.substring(0, 19);
    }

    /**
     * Format expiry as MM/YY
     */
    _formatExpiry(e) {
        let value = e.target.value.replace(/\D/g, '');
        if (value.length >= 2) {
            value = value.substring(0, 2) + '/' + value.substring(2);
        }
        e.target.value = value.substring(0, 5);
    }
}
