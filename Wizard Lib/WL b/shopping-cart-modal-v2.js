import { getCart, removeFromCart, clearCart } from './cart.js';

class ShoppingCartModal extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this.paymentScreenshot = null;
    this.rentalTicker = null;
  }

  connectedCallback() {
    this.render();
  }

  disconnectedCallback() {
    this.stopRentalTicker();
  }

  escapeHTML(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  safeUrl(rawUrl) {
    try {
      const url = new URL(String(rawUrl || ''), window.location.href);
      if (url.protocol === 'http:' || url.protocol === 'https:') return url.href;
      return '';
    } catch {
      return '';
    }
  }

  getAuthToken() {
    return localStorage.getItem('wizardLibrary.authToken.v1') || sessionStorage.getItem('wizardLibrary.authToken.v1') || '';
  }

  getRentals() {
    try {
      const parsed = JSON.parse(localStorage.getItem('wizard_rentals') || '[]');
      if (!Array.isArray(parsed)) return [];
      return parsed
        .map((item) => {
          const bookId = Number(item?.bookId);
          const expiryTime = Number(item?.expiryTime || new Date(item?.returnDate || 0).getTime());
          if (!Number.isFinite(bookId) || !Number.isFinite(expiryTime) || expiryTime <= 0) return null;
          return {
            bookId,
            expiryTime,
            returnDate: new Date(expiryTime).toISOString(),
          };
        })
        .filter(Boolean);
    } catch {
      return [];
    }
  }

  getRentalByBookId(bookId) {
    return this.getRentals().find((r) => Number(r.bookId) === Number(bookId)) || null;
  }

  isRentalActive(rental) {
    return Number(rental?.expiryTime || 0) > Date.now();
  }

  formatRemaining(expiryTime) {
    const minutes = Math.max(0, Math.floor((Number(expiryTime) - Date.now()) / 60000));
    const days = Math.floor(minutes / (60 * 24));
    const hours = Math.floor((minutes % (60 * 24)) / 60);
    const mins = minutes % 60;
    return `${days}d ${hours}h ${mins}m`;
  }

  startRentalTicker() {
    this.stopRentalTicker();
    this.rentalTicker = window.setInterval(() => {
      if (!this.isConnected) {
        this.stopRentalTicker();
        return;
      }
      this.render('cart');
    }, 60000);
  }

  stopRentalTicker() {
    if (this.rentalTicker) {
      window.clearInterval(this.rentalTicker);
      this.rentalTicker = null;
    }
  }

  render(view = 'cart', data = {}) {
    if (view === 'cart') {
      this.startRentalTicker();
    } else {
      this.stopRentalTicker();
    }

    this.shadowRoot.innerHTML = `
      <style>
        * { box-sizing: border-box; }

        :host {
          --wl-gold: #eeba30;
          --wl-gold-deep: #946b2d;
          --wl-ink: #f4e4bc;
          --wl-panel: rgba(10, 10, 16, 0.54);
          --wl-panel-soft: rgba(255, 255, 255, 0.06);
          --wl-stroke: rgba(238, 186, 48, 0.2);
        }

        @keyframes cartGlassPulse {
          0%, 100% {
            border-color: rgba(238, 186, 48, 0.2);
            box-shadow: 0 16px 36px rgba(0, 0, 0, 0.42), inset 0 0 0 1px rgba(255, 255, 255, 0.04);
          }
          50% {
            border-color: rgba(238, 186, 48, 0.34);
            box-shadow: 0 20px 44px rgba(0, 0, 0, 0.48), 0 0 18px rgba(238, 186, 48, 0.14), inset 0 0 0 1px rgba(255, 255, 255, 0.06);
          }
        }

        .modal-overlay {
          position: fixed;
          inset: 0;
          background: rgba(3, 5, 10, 0.7);
          display: flex;
          justify-content: center;
          align-items: center;
          z-index: 2000;
          backdrop-filter: blur(22px) saturate(140%);
          padding: 14px;
        }

        .modal-content {
          background: var(--wl-panel);
          padding: 1.3rem;
          border-radius: 24px;
          border: 1px solid var(--wl-stroke);
          max-width: 560px;
          width: min(560px, 96vw);
          position: relative;
          color: var(--wl-ink);
          backdrop-filter: blur(36px) saturate(190%);
          animation: cartGlassPulse 4.8s ease-in-out infinite;
        }

        .modal-close {
          position: absolute;
          top: 0.6rem;
          right: 0.75rem;
          width: 38px;
          height: 38px;
          border-radius: 999px;
          border: 1px solid rgba(238, 186, 48, 0.28);
          background: rgba(255, 255, 255, 0.08);
          color: var(--wl-gold);
          font-size: 1.5rem;
          cursor: pointer;
          line-height: 1;
          display: grid;
          place-items: center;
        }

        .modal-close:hover {
          background: rgba(238, 186, 48, 0.16);
          box-shadow: 0 0 14px rgba(238, 186, 48, 0.22);
        }

        h2, h3 {
          color: var(--wl-gold);
          margin-top: 0;
          letter-spacing: 0.02em;
        }

        .cart-items {
          list-style: none;
          padding: 0;
          max-height: 360px;
          overflow-y: auto;
          margin: 0;
          scrollbar-width: thin;
          scrollbar-color: rgba(238, 186, 48, 0.45) transparent;
        }

        .cart-item {
          display: flex;
          align-items: center;
          margin-bottom: 0.72rem;
          padding: 0.72rem;
          border: 1px solid rgba(238, 186, 48, 0.16);
          border-radius: 16px;
          gap: 0.65rem;
          background: rgba(255, 255, 255, 0.04);
        }

        .cart-item img {
          width: 54px;
          height: 76px;
          object-fit: cover;
          border-radius: 12px;
          border: 1px solid rgba(255, 255, 255, 0.2);
          flex: 0 0 auto;
        }

        .item-details {
          flex-grow: 1;
          min-width: 0;
        }

        .item-details h4 {
          margin: 0 0 0.35rem;
          line-height: 1.26;
          display: -webkit-box;
          -webkit-line-clamp: 2;
          -webkit-box-orient: vertical;
          overflow: hidden;
          text-overflow: ellipsis;
          color: #f5e6bf;
        }

        .item-details p {
          margin: 0;
          color: rgba(244, 228, 188, 0.86);
          font-size: 0.9rem;
        }

        .rental-badge {
          display: inline-flex;
          margin-top: 0.45rem;
          padding: 3px 9px;
          border-radius: 999px;
          border: 1px solid rgba(238, 186, 48, 0.36);
          color: #f4d685;
          font-size: 0.73rem;
          font-weight: 700;
          background: rgba(238, 186, 48, 0.12);
          box-shadow: 0 0 10px rgba(238, 186, 48, 0.1);
        }

        .remove-btn {
          border: 1px solid rgba(255, 126, 126, 0.35);
          background: rgba(255, 84, 84, 0.08);
          color: #ff9e9e;
          cursor: pointer;
          font-weight: 700;
          border-radius: 12px;
          padding: 0.45rem 0.62rem;
          flex: 0 0 auto;
        }

        .remove-btn:hover {
          background: rgba(255, 84, 84, 0.16);
        }

        .magic-btn,
        .payment-method-btn,
        .complete-purchase-btn,
        .close-btn {
          background: linear-gradient(140deg, rgba(255, 238, 189, 0.5), rgba(238, 186, 48, 0.58), rgba(148, 107, 45, 0.38));
          color: #26190b;
          border: 1px solid rgba(238, 186, 48, 0.38);
          padding: 0.88rem 1rem;
          font-weight: 800;
          cursor: pointer;
          border-radius: 16px;
          margin-top: 0.78rem;
          transition: transform 0.2s ease, box-shadow 0.2s ease;
          width: 100%;
          letter-spacing: 0.02em;
        }

        .magic-btn:hover,
        .payment-method-btn:hover,
        .complete-purchase-btn:hover,
        .close-btn:hover {
          transform: translateY(-2px);
          box-shadow: 0 12px 18px rgba(0, 0, 0, 0.28), 0 0 12px rgba(238, 186, 48, 0.18);
        }

        .magic-btn:disabled,
        .complete-purchase-btn:disabled {
          background: rgba(120, 120, 120, 0.45);
          color: #ddd;
          border-color: rgba(180, 180, 180, 0.2);
          cursor: not-allowed;
          transform: none;
          box-shadow: none;
        }

        .payment-options {
          display: flex;
          flex-direction: column;
          gap: 0.7rem;
        }

        .payment-details img {
          max-width: 220px;
          margin: 1rem auto;
          display: block;
          border-radius: 14px;
          border: 1px solid rgba(238, 186, 48, 0.24);
          box-shadow: 0 10px 18px rgba(0, 0, 0, 0.32);
        }

        .upload-btn {
          display: inline-block;
          padding: 0.8rem 1rem;
          background: rgba(255, 255, 255, 0.08);
          color: var(--wl-gold);
          border: 1px solid rgba(238, 186, 48, 0.24);
          border-radius: 14px;
          cursor: pointer;
          text-align: center;
          width: 100%;
          margin-top: 0.35rem;
        }

        #file-upload-input { display: none; }

        .file-upload-status {
          font-size: 0.86rem;
          color: rgba(244, 228, 188, 0.82);
          margin-top: 0.48rem;
          text-align: center;
        }

        :host-context(body.light-mode) .modal-overlay {
          background: rgba(182, 170, 150, 0.36);
          backdrop-filter: blur(18px) saturate(140%);
        }

        :host-context(body.light-mode) .modal-content {
          background: rgba(255, 249, 238, 0.72);
          border-color: rgba(146, 105, 42, 0.25);
          color: #3f2f1b;
          box-shadow: 0 18px 34px rgba(102, 78, 42, 0.18), inset 0 0 0 1px rgba(255, 255, 255, 0.52);
        }

        :host-context(body.light-mode) h2,
        :host-context(body.light-mode) h3 {
          color: #9b6a21;
        }

        :host-context(body.light-mode) .cart-item {
          background: rgba(255, 255, 255, 0.58);
          border-color: rgba(146, 105, 42, 0.2);
        }

        :host-context(body.light-mode) .item-details h4,
        :host-context(body.light-mode) .item-details p,
        :host-context(body.light-mode) p,
        :host-context(body.light-mode) strong {
          color: #4d3a23;
        }

        :host-context(body.light-mode) .upload-btn {
          background: rgba(255, 255, 255, 0.74);
          color: #8b5d1d;
          border-color: rgba(146, 105, 42, 0.25);
        }
      </style>

      <div class="modal-overlay">
        <div class="modal-content">
          <button class="modal-close" type="button">&times;</button>
          ${this.getViewHtml(view, data)}
        </div>
      </div>
    `;

    this.addEventListeners(view, data);
  }

  getViewHtml(view, data) {
    if (view === 'cart') {
      const cart = getCart();
      if (!cart.length) return '<h2>Your Cart</h2><p>Your cauldron is empty.</p>';

      const total = cart.reduce((sum, item) => sum + Number(item.price || 0) * Number(item.quantity || 1), 0);
      const items = cart.map((item) => {
        const rawTitle = String(item.title || 'Untitled');
        const title = this.escapeHTML(rawTitle.replace(/\s*\(7 Day Rental\)/i, '').trim() || rawTitle);
        const cover = this.escapeHTML(this.safeUrl(item.cover));
        const price = Number(item.price || 0).toLocaleString();
        const qty = Number(item.quantity || 1);

        const isRental = /\(7 Day Rental\)/i.test(rawTitle);
        const rental = this.getRentalByBookId(item.id);
        const rentalInfo = isRental && rental
          ? `<span class="rental-badge">${this.isRentalActive(rental) ? `Time Left: ${this.formatRemaining(rental.expiryTime)}` : 'Expired - Renew'}</span>`
          : '';

        return `<li class="cart-item"><img src="${cover}" alt="${title}"><div class="item-details"><h4>${title}</h4><p>${price} MMK ${qty > 1 ? `(x${qty})` : ''}</p>${rentalInfo}</div><button class="remove-btn" data-id="${Number(item.id || 0)}" type="button">Remove</button></li>`;
      }).join('');

      return `<h2>Your Cart</h2><ul class="cart-items">${items}</ul><h3>Total: ${total.toLocaleString()} MMK</h3><button class="magic-btn checkout-btn" type="button">Proceed to Checkout</button>`;
    }

    if (view === 'checkout') {
      return `<h2>Checkout</h2><p>Please select a payment method:</p><div class="payment-options"><button class="magic-btn payment-method-btn" data-method="KBZ Pay" type="button">KBZ Pay</button><button class="magic-btn payment-method-btn" data-method="Wave Pay" type="button">Wave Pay</button><button class="magic-btn payment-method-btn" data-method="Banking" type="button">Banking</button></div>`;
    }

    if (view === 'payment') {
      const method = String(data.method || 'KBZ Pay');
      const phone = method === 'KBZ Pay' ? '09123456789' : '09987654321';
      if (method === 'Banking') {
        return `<h2>Banking Details</h2><p>Please transfer to the following account:</p><p><strong>Bank:</strong> Yoma Bank</p><p><strong>Account Name:</strong> Magical Books Inc.</p><p><strong>Account Number:</strong> 123-456-7890</p><p>After making the transfer, upload payment proof screenshot.</p><label for="file-upload-input" class="upload-btn">Upload Payment Screenshot</label><input id="file-upload-input" type="file" accept="image/*"><div class="file-upload-status">No file selected.</div><button class="magic-btn complete-purchase-btn" type="button" disabled>Complete Purchase</button>`;
      }
      return `<h2>${this.escapeHTML(method)}</h2><div class="payment-details"><p>Please scan the QR code or pay to the number below:</p><p><strong>Phone:</strong> ${this.escapeHTML(phone)}</p><img src="${this.escapeHTML(this.safeUrl('OIP.webp'))}" alt="QR Code"><p>After payment, upload payment proof screenshot.</p><label for="file-upload-input" class="upload-btn">Upload Payment Screenshot</label><input id="file-upload-input" type="file" accept="image/*"><div class="file-upload-status">No file selected.</div><button class="magic-btn complete-purchase-btn" type="button" disabled>Complete Purchase</button></div>`;
    }

    if (view === 'confirmation') {
      return `<div style="text-align:center"><h2>Order Received</h2><p>Your payment proof was submitted successfully.</p><p><strong>Order ID:</strong> ${this.escapeHTML(data.orderId || 'N/A')}</p><button class="magic-btn close-btn" type="button">Back to Shop</button></div>`;
    }

    return '<p>Invalid view.</p>';
  }

  addEventListeners(view, data) {
    this.shadowRoot.querySelector('.modal-close')?.addEventListener('click', () => this.close());

    if (view === 'cart') {
      this.shadowRoot.querySelectorAll('.remove-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          removeFromCart(Number.parseInt(btn.dataset.id, 10));
          this.render('cart');
        });
      });

      this.shadowRoot.querySelector('.checkout-btn')?.addEventListener('click', () => this.render('checkout'));
    }

    if (view === 'checkout') {
      this.shadowRoot.querySelectorAll('.payment-method-btn').forEach((btn) => {
        btn.addEventListener('click', () => this.render('payment', { method: btn.dataset.method }));
      });
    }

    if (view === 'payment') {
      const fileInput = this.shadowRoot.querySelector('#file-upload-input');
      const completeBtn = this.shadowRoot.querySelector('.complete-purchase-btn');
      const statusDiv = this.shadowRoot.querySelector('.file-upload-status');

      fileInput?.addEventListener('change', (e) => {
        const file = e.target.files && e.target.files[0] ? e.target.files[0] : null;
        this.paymentScreenshot = file;
        if (file) {
          completeBtn.disabled = false;
          statusDiv.textContent = `File selected: ${file.name}`;
        } else {
          completeBtn.disabled = true;
          statusDiv.textContent = 'No file selected.';
        }
      });

      completeBtn?.addEventListener('click', async () => {
        if (!this.paymentScreenshot) return;

        const token = this.getAuthToken();
        if (!token) {
          alert('Please login before completing purchase.');
          return;
        }

        completeBtn.disabled = true;
        completeBtn.textContent = 'Processing...';

        try {
          const cart = getCart();
          const total = cart.reduce((sum, item) => sum + Number(item.price || 0) * Number(item.quantity || 1), 0);
          const payload = {
            books: cart.map((item) => ({ id: Number(item.id), quantity: Number(item.quantity || 1) })),
            paymentMethod: String(data.method || ''),
            screenshotName: this.paymentScreenshot.name,
            total,
          };

          const response = await fetch('/api/orders', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
            body: JSON.stringify(payload),
          });

          const result = await response.json().catch(() => ({}));
          if (!response.ok || !result.ok) throw new Error(result.message || 'Could not submit order.');

          clearCart();
          this.render('confirmation', { orderId: result.orderId || 'N/A' });
        } catch (error) {
          console.error('Order submit failed:', error);
          completeBtn.disabled = false;
          completeBtn.textContent = 'Complete Purchase';
          alert(error.message || 'There was an error processing your order. Please try again.');
        }
      });
    }

    this.shadowRoot.querySelector('.close-btn')?.addEventListener('click', () => this.close());
  }

  open() {
    if (!this.isConnected) document.body.appendChild(this);
  }

  close() {
    this.stopRentalTicker();
    this.remove();
  }
}

customElements.define('shopping-cart-modal', ShoppingCartModal);

