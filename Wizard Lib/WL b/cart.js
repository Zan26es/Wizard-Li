const CART_KEY = 'wizardLibrary.cart';

export function getCart() {
  try {
    return JSON.parse(localStorage.getItem(CART_KEY)) || [];
  } catch (e) {
    console.error('Error reading cart from localStorage', e);
    return [];
  }
}

function saveCart(cart) {
  localStorage.setItem(CART_KEY, JSON.stringify(cart));
}

export function addToCart(book) {
  const cart = getCart();
  const existingBook = cart.find(item => item.id === book.id);

  if (existingBook) {
    // Optimization: Increase quantity instead of just logging
    existingBook.quantity += 1;
  } else {
    cart.push({ ...book, quantity: 1 });
  }

  saveCart(cart);
  updateCartIcon();
}

export function removeFromCart(bookId) {
  let cart = getCart();
  cart = cart.filter(item => item.id !== bookId);
  saveCart(cart);
  updateCartIcon();
}

export function clearCart() {
  localStorage.removeItem(CART_KEY);
  updateCartIcon();
}

export function updateCartIcon() {
  const cart = getCart();
  // We look for the badge directly or via the parent
  const badge = document.querySelector('.cart-badge');
  
  if (badge) {
    const itemCount = cart.reduce((sum, item) => sum + item.quantity, 0);
    
    if (itemCount > 0) {
      badge.textContent = itemCount;
      badge.style.display = 'flex'; // Use flex to keep the number centered
    } else {
      badge.textContent = '0';
      badge.style.display = 'none';
    }
  }
}