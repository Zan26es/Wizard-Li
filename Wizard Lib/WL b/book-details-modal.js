import { addToCart } from './cart.js';

class BookDetailsModal extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this.currentRental = null;
    this.rentalTimer = null;
  }

  connectedCallback() {
    this.render();
  }

  disconnectedCallback() {
    this.stopRentalTimer();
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

  normalizeRental(rental) {
    const bookId = Number(rental?.bookId);
    const expiryTime = Number(rental?.expiryTime || new Date(rental?.returnDate || 0).getTime());
    if (!Number.isFinite(bookId) || !Number.isFinite(expiryTime) || expiryTime <= 0) return null;

    return {
      bookId,
      expiryTime,
      returnDate: new Date(expiryTime).toISOString(),
    };
  }

  getRentalExpiry(rental) {
    return Number(rental?.expiryTime || new Date(rental?.returnDate || 0).getTime());
  }

  isRentalActive(rental) {
    return this.getRentalExpiry(rental) > Date.now();
  }

  getLocalRentals() {
    try {
      const rentals = JSON.parse(localStorage.getItem('wizard_rentals') || '[]');
      if (!Array.isArray(rentals)) return [];
      return rentals
        .map((item) => this.normalizeRental(item))
        .filter(Boolean);
    } catch {
      return [];
    }
  }

  setLocalRentals(rentals) {
    const normalized = (Array.isArray(rentals) ? rentals : [])
      .map((item) => this.normalizeRental(item))
      .filter(Boolean);

    localStorage.setItem('wizard_rentals', JSON.stringify(normalized));
    window.dispatchEvent(new CustomEvent('wizard:rentals-updated', { detail: { count: normalized.length } }));
  }

  formatDate(dateStr) {
    const date = new Date(dateStr);
    if (Number.isNaN(date.getTime())) return '';
    return date.toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  }

  formatRemaining(expiryTime) {
    const minutes = Math.max(0, Math.floor((Number(expiryTime) - Date.now()) / 60000));
    const days = Math.floor(minutes / (60 * 24));
    const hours = Math.floor((minutes % (60 * 24)) / 60);
    const mins = minutes % 60;
    return `${days}d ${hours}h ${mins}m`;
  }

  startRentalTimer() {
    this.stopRentalTimer();
    if (!this.currentRental || !this.isRentalActive(this.currentRental)) return;

    this.rentalTimer = window.setInterval(() => {
      if (!this.isConnected) {
        this.stopRentalTimer();
        return;
      }

      if (!this.isRentalActive(this.currentRental)) {
        this.currentRental = null;
        this.updateBorrowButton();
        this.stopRentalTimer();
        return;
      }

      this.updateBorrowButton();
    }, 60000);
  }

  stopRentalTimer() {
    if (this.rentalTimer) {
      window.clearInterval(this.rentalTimer);
      this.rentalTimer = null;
    }
  }

  async loadRentalState(bookId) {
    const token = this.getAuthToken();

    if (token) {
      try {
        const res = await fetch('/api/rentals', {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (res.ok) {
          const data = await res.json();
          const rentals = Array.isArray(data.rentals) ? data.rentals : [];
          const found = rentals.find((r) => Number(r.bookId) === Number(bookId));
          return this.normalizeRental(found);
        }
      } catch {
        // fallback to local rentals when offline
      }
    }

    const now = Date.now();
    const localActive = this.getLocalRentals().filter((r) => this.getRentalExpiry(r) > now);
    this.setLocalRentals(localActive);
    return localActive.find((r) => Number(r.bookId) === Number(bookId)) || null;
  }

  updateBorrowButton() {
    const borrowBtn = this.shadowRoot.querySelector('.borrow-button');
    if (!borrowBtn) return;

    if (this.currentRental && this.isRentalActive(this.currentRental)) {
      const expiry = this.getRentalExpiry(this.currentRental);
      borrowBtn.disabled = true;
      borrowBtn.innerHTML = `Rented until ${this.formatDate(this.currentRental.returnDate)}<span class="price-tag">${this.formatRemaining(expiry)}</span>`;
      return;
    }

    const book = this.book;
    if (!book) return;

    const borrowPrice = Math.round((Number(book.price) || 0) * 0.2);
    borrowBtn.disabled = false;
    borrowBtn.innerHTML = `Borrow (7 Days)<span class="price-tag">${borrowPrice.toLocaleString()} MMK</span>`;
  }

  async processBorrow() {
    const book = this.book;
    if (!book) return;

    const token = this.getAuthToken();
    const bookId = Number(book.id);

    if (this.currentRental && this.isRentalActive(this.currentRental)) {
      this.updateBorrowButton();
      this.startRentalTimer();
      return;
    }

    if (token) {
      try {
        const res = await fetch('/api/rentals/borrow', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ bookId }),
        });

        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          if (res.status === 409 && data.returnDate) {
            this.currentRental = this.normalizeRental({ bookId, returnDate: data.returnDate });
            this.updateBorrowButton();
            this.startRentalTimer();
            return;
          }
          alert(data.message || 'Unable to borrow this book right now.');
          return;
        }

        this.currentRental = this.normalizeRental(data.rental || { bookId, returnDate: data?.returnDate });
        if (this.currentRental) {
          const rentals = this.getLocalRentals().filter((r) => Number(r.bookId) !== bookId);
          rentals.push(this.currentRental);
          this.setLocalRentals(rentals);
        }

        this.updateBorrowButton();
        this.startRentalTimer();
        addToCart({ ...book, title: `${book.title} (7 Day Rental)`, price: Math.round((Number(book.price) || 0) * 0.2) });
        this.close();
        return;
      } catch {
        // continue to local fallback
      }
    }

    const expiryTime = Date.now() + 7 * 24 * 60 * 60 * 1000;
    const returnDate = new Date(expiryTime).toISOString();
    const rentals = this.getLocalRentals().filter((r) => Number(r.bookId) !== bookId);
    rentals.push({ bookId, returnDate, expiryTime });
    this.setLocalRentals(rentals);
    this.currentRental = { bookId, returnDate, expiryTime };
    this.updateBorrowButton();
    this.startRentalTimer();

    addToCart({ ...book, title: `${book.title} (7 Day Rental)`, price: Math.round((Number(book.price) || 0) * 0.2) });
    this.close();
  }

  async render() {
    const book = this.book;
    if (!book) return;

    const borrowPrice = Math.round((Number(book.price) || 0) * 0.2);
    const safeCover = this.safeUrl(book.cover);
    const safeFile = this.safeUrl(book.file);

    this.shadowRoot.innerHTML = `
      <style>
        .modal-overlay {
          position: fixed;
          top: 0;
          left: 0;
          width: 100%;
          height: 100%;
          background: rgba(0, 0, 0, 0.85);
          display: flex;
          justify-content: center;
          align-items: center;
          z-index: 1001;
          backdrop-filter: blur(5px);
        }
        .modal-content {
          background: var(--obsidian);
          padding: 2.5rem;
          border-radius: 12px;
          border: 1px solid var(--gold);
          max-width: 600px;
          width: 90%;
          text-align: center;
          position: relative;
          box-shadow: 0 0 30px var(--gold-glow);
          transition: all 0.3s ease;
        }
        .book-details-view { display: block; }
        .book-details-view.hidden { display: none; }
        .pdf-reader-view {
          display: none;
          height: 500px;
          width: 100%;
          flex-direction: column;
        }
        .pdf-reader-view.active { display: flex; }
        .modal-content img {
          max-width: 180px;
          border-radius: 8px;
          box-shadow: 0 5px 15px rgba(0,0,0,0.5);
          margin-bottom: 1.5rem;
        }
        .modal-content h2 {
          color: var(--gold);
          font-family: 'Playfair Display', serif;
          font-size: 2rem;
          margin-bottom: 0.5rem;
        }
        .author {
          color: var(--parchment);
          opacity: 0.8;
          font-style: italic;
          margin-bottom: 1.5rem;
        }
        .description {
          color: var(--parchment);
          line-height: 1.6;
          margin-bottom: 2rem;
          text-align: justify;
        }
        .action-group { display: flex; flex-direction: column; gap: 1rem; }
        .primary-actions { display: flex; gap: 1rem; justify-content: center; }
        button {
          padding: 0.8rem 1.5rem;
          border-radius: 4px;
          cursor: pointer;
          transition: all 0.3s;
          font-weight: 600;
          font-family: 'Inter', sans-serif;
          text-transform: uppercase;
          letter-spacing: 1px;
        }
        .buy-button {
          background: var(--gold);
          color: var(--obsidian);
          border: 1px solid var(--gold);
          flex: 1;
        }
        .buy-button:hover { background: transparent; color: var(--gold); box-shadow: 0 0 15px var(--gold-glow); }
        .borrow-button {
          background: transparent;
          color: var(--gold);
          border: 1px solid var(--gold);
          flex: 1;
        }
        .borrow-button:hover { background: var(--gold); color: var(--obsidian); }
        .borrow-button:disabled { opacity: 0.65; cursor: not-allowed; }
        .read-button {
          background: var(--gold);
          color: var(--obsidian);
          border: 1px solid var(--gold);
          width: 100%;
          font-size: 1.1rem;
        }
        .read-button:hover { background: transparent; color: var(--gold); box-shadow: 0 0 20px var(--gold-glow); }
        .back-button {
          background: transparent;
          color: var(--gold);
          border: 1px solid var(--gold);
          margin-bottom: 1rem;
          align-self: flex-start;
        }
        .back-button:hover { background: var(--gold); color: var(--obsidian); }
        iframe {
          width: 100%;
          height: 100%;
          border: 1px solid var(--gold);
          border-radius: 4px;
        }
        .modal-close {
          position: absolute;
          top: 1rem;
          right: 1rem;
          background: none;
          border: none;
          color: var(--gold);
          font-size: 2rem;
          cursor: pointer;
          line-height: 1;
        }
        .price-tag {
          font-size: 0.8rem;
          display: block;
          margin-top: 0.3rem;
          opacity: 0.9;
        }
      </style>
      <div class="modal-overlay">
        <div class="modal-content">
          <button class="modal-close" type="button">&times;</button>

          <div class="book-details-view">
            <img src="${this.escapeHTML(safeCover)}" alt="${this.escapeHTML(book.title || 'Book cover')}">
            <h2>${this.escapeHTML(book.title || 'Untitled')}</h2>
            <p class="author">By ${this.escapeHTML(book.author || 'Unknown')}</p>
            <p class="description">${this.escapeHTML(book.description || '')}</p>

            <div class="action-group">
              ${(Number(book.price) || 0) === 0
                ? `<button class="read-button" type="button">Read Online (Free)</button>`
                : `<div class="primary-actions">
                    <button class="buy-button" type="button">
                      Buy to Own
                      <span class="price-tag">${Number(book.price).toLocaleString()} MMK</span>
                    </button>
                    <button class="borrow-button" type="button">
                      Borrow (7 Days)
                      <span class="price-tag">${borrowPrice.toLocaleString()} MMK</span>
                    </button>
                  </div>`}
            </div>
          </div>

          <div class="pdf-reader-view">
            <button class="back-button" type="button">Back</button>
            <iframe src="${this.escapeHTML(safeFile)}#toolbar=0&navpanes=0" type="application/pdf"></iframe>
          </div>
        </div>
      </div>
    `;

    this.shadowRoot.querySelector('.modal-close')?.addEventListener('click', () => this.close());

    this.shadowRoot.querySelector('.modal-overlay')?.addEventListener('click', (e) => {
      if (e.target.classList.contains('modal-overlay')) this.close();
    });

    const readBtn = this.shadowRoot.querySelector('.read-button');
    if (readBtn) {
      readBtn.addEventListener('click', () => this.toggleReader(true));
    }

    const buyBtn = this.shadowRoot.querySelector('.buy-button');
    if (buyBtn) {
      buyBtn.addEventListener('click', () => {
        addToCart(book);
        this.close();
      });
    }

    const borrowBtn = this.shadowRoot.querySelector('.borrow-button');
    if (borrowBtn) {
      this.currentRental = await this.loadRentalState(book.id);
      this.updateBorrowButton();
      this.startRentalTimer();

      borrowBtn.addEventListener('click', async () => {
        borrowBtn.disabled = true;
        await this.processBorrow();
        if (this.isConnected) borrowBtn.disabled = false;
      });
    }

    this.shadowRoot.querySelector('.back-button')?.addEventListener('click', () => this.toggleReader(false));
  }

  toggleReader(active) {
    const details = this.shadowRoot.querySelector('.book-details-view');
    const reader = this.shadowRoot.querySelector('.pdf-reader-view');
    const modal = this.shadowRoot.querySelector('.modal-content');

    if (!details || !reader || !modal) return;

    if (active) {
      details.classList.add('hidden');
      reader.classList.add('active');
      modal.style.maxWidth = '90%';
      modal.style.width = '90%';
    } else {
      details.classList.remove('hidden');
      reader.classList.remove('active');
      modal.style.maxWidth = '600px';
      modal.style.width = '90%';
    }
  }

  open(book) {
    this.book = book;
    this.render();
  }

  close() {
    this.stopRentalTimer();
    this.remove();
  }
}

customElements.define('book-details-modal', BookDetailsModal);
