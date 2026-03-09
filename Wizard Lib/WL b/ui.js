import { addToCart } from './cart.js';

const safeParse = (value, fallback = null) => {
  try {
    const parsed = JSON.parse(value);
    return parsed == null ? fallback : parsed;
  } catch {
    return fallback;
  }
};

const safeUrl = (rawUrl) => {
  try {
    const url = new URL(String(rawUrl || ''), window.location.href);
    if (url.protocol === 'http:' || url.protocol === 'https:') return url.href;
    return '';
  } catch {
    return '';
  }
};

const loadWishlist = () => {
  const wishlist = safeParse(localStorage.getItem('wishlist'), []);
  return Array.isArray(wishlist) ? wishlist : [];
};

export function createBookCard(book) {
  const card = document.createElement('div');
  card.className = 'book-card';
  card.setAttribute('data-category', String(book.category || ''));
  card.setAttribute('data-id', String(book.id));

  if (book.isNew) {
    card.classList.add('new-arrival');
  }

  const wishlist = loadWishlist();
  const isWishlisted = wishlist.includes(book.id);

  const coverWrapper = document.createElement('div');
  coverWrapper.className = 'book-cover-wrapper';

  const cover = document.createElement('img');
  cover.className = 'book-cover';
  cover.src = safeUrl(book.cover) || '';
  cover.alt = String(book.title || 'Book cover');
  coverWrapper.appendChild(cover);

  const bookInfo = document.createElement('div');
  bookInfo.className = 'book-info';

  const title = document.createElement('h3');
  title.textContent = String(book.title || 'Untitled');

  const author = document.createElement('p');
  author.textContent = `By ${String(book.author || 'Unknown')}`;

  bookInfo.appendChild(title);
  bookInfo.appendChild(author);

  if (book.youtubeUrl) {
    const ytUrl = safeUrl(book.youtubeUrl);
    if (ytUrl) {
      const ytLink = document.createElement('a');
      ytLink.href = ytUrl;
      ytLink.className = 'youtube-link';
      ytLink.target = '_blank';
      ytLink.rel = 'noopener noreferrer';
      ytLink.title = 'Watch Review';
      ytLink.textContent = '▶ Watch Review';
      ytLink.addEventListener('click', (e) => e.stopPropagation());
      bookInfo.appendChild(ytLink);
    }
  }

  const priceWrap = document.createElement('div');
  priceWrap.className = 'book-price';

  const price = document.createElement('p');
  const numericPrice = Number(book.price) || 0;
  price.textContent = `${numericPrice.toLocaleString()} MMK`;

  const cartBtn = document.createElement('button');
  cartBtn.className = 'add-to-cart-btn';
  cartBtn.title = 'Add to Cart';
  cartBtn.type = 'button';
  cartBtn.textContent = '𖠩';

  cartBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    addToCart(book);
    cartBtn.style.transform = 'scale(0.8)';
    setTimeout(() => {
      cartBtn.style.transform = 'scale(1)';
    }, 150);
  });

  priceWrap.appendChild(price);
  priceWrap.appendChild(cartBtn);
  bookInfo.appendChild(priceWrap);

  const wishlistBtn = document.createElement('button');
  wishlistBtn.className = `wishlist-btn ${isWishlisted ? 'active' : ''}`;
  wishlistBtn.title = 'Add to Wishlist';
  wishlistBtn.type = 'button';
  wishlistBtn.textContent = isWishlisted ? '❤️' : '🤍';

  card.appendChild(coverWrapper);
  card.appendChild(bookInfo);
  card.appendChild(wishlistBtn);

  return card;
}

export function renderBooks(bookList, container) {
  if (!container) return;

  container.innerHTML = '';
  bookList.forEach((book) => {
    const card = createBookCard(book);
    container.appendChild(card);
  });
}
