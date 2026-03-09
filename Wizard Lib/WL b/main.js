import { books } from './books.js';
import { renderBooks } from './ui.js';
import { addToCart, updateCartIcon } from './cart.js';
import './book-details-modal.js';
import './shopping-cart-modal-v2.js';

document.addEventListener('DOMContentLoaded', () => {
  const booksContainer = document.querySelector('.books');
  const filterButtons = document.querySelectorAll('.filters button');
  const searchInput = document.getElementById('searchInput');
  const themeToggle = document.getElementById('themeToggle');
  const body = document.body;
  const modalPlaceholder = document.getElementById('modal-placeholder');
  const cartIcon = document.getElementById('cartIcon');
  const navLinks = document.querySelectorAll('nav a');
  const sectionIds = ['home', 'books', 'reviews', 'account'];
  const navSections = sectionIds.map((id) => document.getElementById(id)).filter(Boolean);
  const nav = document.querySelector('header nav');

  const AUTH_USERS_KEY = 'wizardLibrary.users.v1';
  const AUTH_SESSION_KEY = 'wizardLibrary.sessionUser.v1';
  const AUTH_TOKEN_KEY = 'wizardLibrary.authToken.v1';

  let mobileMenuBtn = null;
  let backendAvailable = false;

  const safeParse = (value, fallback = null) => {
    try {
      const parsed = JSON.parse(value);
      return parsed == null ? fallback : parsed;
    } catch {
      return fallback;
    }
  };

  const getSafeHashId = (hash) => {
    const raw = String(hash || '').replace(/^#/, '').trim();
    if (!raw) return null;
    if (!/^[A-Za-z][A-Za-z0-9_-]*$/.test(raw)) return null;
    return raw;
  };

  const getWishlist = () => {
    const list = safeParse(localStorage.getItem('wishlist'), []);
    return Array.isArray(list) ? list : [];
  };

  const setWishlist = (list) => {
    localStorage.setItem('wishlist', JSON.stringify(Array.isArray(list) ? list : []));
  };

  const closeMobileMenu = () => {
    if (nav) nav.classList.remove('mobile-open');
    if (mobileMenuBtn) {
      mobileMenuBtn.setAttribute('aria-expanded', 'false');
      mobileMenuBtn.textContent = '☰';
    }
  };

  const toggleMobileMenu = () => {
    if (!nav || !mobileMenuBtn) return;
    const isOpen = nav.classList.toggle('mobile-open');
    mobileMenuBtn.setAttribute('aria-expanded', String(isOpen));
    mobileMenuBtn.textContent = isOpen ? '✕' : '☰';
  };

  if (nav) {
    mobileMenuBtn = document.createElement('button');
    mobileMenuBtn.type = 'button';
    mobileMenuBtn.className = 'mobile-menu-toggle';
    mobileMenuBtn.setAttribute('aria-label', 'Toggle navigation menu');
    mobileMenuBtn.setAttribute('aria-expanded', 'false');
    mobileMenuBtn.textContent = '☰';
    nav.insertBefore(mobileMenuBtn, nav.firstChild);
    mobileMenuBtn.addEventListener('click', toggleMobileMenu);

    navLinks.forEach((link) => {
      link.addEventListener('click', () => {
        if (window.innerWidth <= 900) closeMobileMenu();
      });
    });

    window.addEventListener('resize', () => {
      if (window.innerWidth > 900) closeMobileMenu();
    });

    document.addEventListener('click', (event) => {
      if (window.innerWidth > 900 || !nav.classList.contains('mobile-open')) return;
      if (!nav.contains(event.target) && !event.target.closest('.mobile-menu-toggle')) {
        closeMobileMenu();
      }
    });
  }

  const setActiveNavLink = (activeId) => {
    navLinks.forEach((link) => {
      const href = link.getAttribute('href') || '';
      link.classList.toggle('active', href === `#${activeId}`);
    });
  };

  const getCurrentSectionId = () => {
    const headerHeight = document.querySelector('header')?.offsetHeight || 0;
    const trigger = headerHeight + 90;
    let currentId = 'home';

    navSections.forEach((section) => {
      const rect = section.getBoundingClientRect();
      if (rect.top <= trigger) currentId = section.id;
    });

    return currentId;
  };

  const scrollToSection = (id, options = {}) => {
    const { push = true } = options;
    const target = document.getElementById(id);
    if (!target) return;

    if (window.innerWidth <= 900) closeMobileMenu();

    const headerHeight = document.querySelector('header')?.offsetHeight || 0;
    const top = target.getBoundingClientRect().top + window.pageYOffset - headerHeight - 12;

    window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
    setActiveNavLink(id);

    if (push) history.pushState(null, '', `#${id}`);
  };

  navLinks.forEach((link) => {
    link.addEventListener('click', (event) => {
      const href = link.getAttribute('href') || '';
      if (!href.startsWith('#')) return;

      const id = getSafeHashId(href);
      if (!id || !document.getElementById(id)) return;

      event.preventDefault();
      scrollToSection(id);
    });
  });

  window.addEventListener(
    'scroll',
    () => {
      setActiveNavLink(getCurrentSectionId());
    },
    { passive: true }
  );

  window.addEventListener('hashchange', () => {
    const id = getSafeHashId(window.location.hash);
    if (id && document.getElementById(id)) {
      scrollToSection(id, { push: false });
    }
  });

  const initialHashId = getSafeHashId(window.location.hash);
  if (initialHashId && document.getElementById(initialHashId)) {
    setTimeout(() => scrollToSection(initialHashId, { push: false }), 0);
  } else {
    setActiveNavLink(getCurrentSectionId());
  }

  const booksSection = document.getElementById('books');
  const searchBar = document.querySelector('.search-bar');
  if (booksSection && searchBar && 'IntersectionObserver' in window) {
    const searchObserver = new IntersectionObserver(
      (entries) => {
        const isVisible = entries.some((entry) => entry.isIntersecting);
        document.body.classList.toggle('search-visible', isVisible);
      },
      {
        threshold: 0.12,
        rootMargin: '-90px 0px -40% 0px',
      }
    );
    searchObserver.observe(booksSection);
  } else if (searchBar) {
    document.body.classList.add('search-visible');
  }

  renderBooks(books, booksContainer);
  updateCartIcon();

  const savedTheme = localStorage.getItem('theme');
  if (savedTheme === 'light') {
    body.classList.add('light-mode');
    if (themeToggle) themeToggle.textContent = '☾';
  }

  if (themeToggle) {
    themeToggle.addEventListener('click', () => {
      body.classList.toggle('light-mode');
      const isLight = body.classList.contains('light-mode');
      localStorage.setItem('theme', isLight ? 'light' : 'dark');
      themeToggle.textContent = isLight ? '☾' : '☀';
    });
  }

  filterButtons.forEach((button) => {
    button.addEventListener('click', () => {
      const category = button.getAttribute('data-filter');
      filterButtons.forEach((btn) => btn.classList.remove('active'));
      button.classList.add('active');

      let filteredBooks = books;
      if (category === 'new-arrivals') {
        filteredBooks = books.filter((book) => book.isNew);
      } else if (category !== 'all') {
        filteredBooks = books.filter((book) => book.category === category);
      }

      renderBooks(filteredBooks, booksContainer);
    });
  });

  if (searchInput) {
    searchInput.addEventListener('input', () => {
      const query = searchInput.value.toLowerCase();
      const filteredBooks = books.filter((book) => {
        const title = String(book.title || '').toLowerCase();
        const author = String(book.author || '').toLowerCase();
        return title.includes(query) || author.includes(query);
      });
      renderBooks(filteredBooks, booksContainer);
    });
  }

  booksContainer.addEventListener('click', (event) => {
    const card = event.target.closest('.book-card');
    if (!card) return;

    const bookId = Number.parseInt(card.getAttribute('data-id'), 10);
    const book = books.find((b) => b.id === bookId);
    if (!book) return;

    if (event.target.classList.contains('buy-icon') || event.target.closest('.add-to-cart-btn')) {
      event.stopPropagation();
      addToCart(book);
      return;
    }

    if (event.target.classList.contains('wishlist-btn')) {
      event.stopPropagation();

      const wishlist = getWishlist();
      const index = wishlist.indexOf(bookId);

      if (index > -1) {
        wishlist.splice(index, 1);
        event.target.classList.remove('active');
        event.target.textContent = '🤍';
      } else {
        wishlist.push(bookId);
        event.target.classList.add('active');
        event.target.textContent = '❤️';
      }

      setWishlist(wishlist);
      return;
    }

    const bookDetailsModal = document.createElement('book-details-modal');
    modalPlaceholder.appendChild(bookDetailsModal);
    bookDetailsModal.open(book);
  });

  if (cartIcon) {
    cartIcon.addEventListener('click', () => {
      const cartModal = document.createElement('shopping-cart-modal');
      document.body.appendChild(cartModal);
      cartModal.open();
    });
  }

  const reviewForm = document.getElementById('magicalReviewForm');
  const reviewsFeed = document.getElementById('reviewsFeed');

  if (reviewForm && reviewsFeed) {
    reviewForm.addEventListener('submit', (e) => {
      e.preventDefault();

      const authorInput = document.getElementById('reviewAuthor');
      const starsInput = document.getElementById('reviewStars');
      const textInput = document.getElementById('reviewText');
      const author = String(authorInput?.value || '').trim();
      const text = String(textInput?.value || '').trim();
      const starsCount = Math.max(1, Math.min(5, Number.parseInt(starsInput?.value || '5', 10)));

      if (!author || !text) return;

      const stars = `${'★'.repeat(starsCount)}${'☆'.repeat(5 - starsCount)}`;

      const reviewItem = document.createElement('div');
      reviewItem.className = 'review-item';

      const header = document.createElement('div');
      header.className = 'review-header';

      const authorNode = document.createElement('span');
      authorNode.className = 'author';
      authorNode.textContent = author;

      const starsNode = document.createElement('span');
      starsNode.className = 'stars';
      starsNode.textContent = stars;

      header.appendChild(authorNode);
      header.appendChild(starsNode);

      const quote = document.createElement('p');
      quote.className = 'quote';
      quote.textContent = `"${text}"`;

      reviewItem.appendChild(header);
      reviewItem.appendChild(quote);

      reviewsFeed.prepend(reviewItem);
      reviewForm.reset();
      reviewItem.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  }

  const authTabs = document.getElementById('authTabs');
  const loginForm = document.getElementById('loginForm');
  const registerForm = document.getElementById('registerForm');
  const authMessage = document.getElementById('authMessage');
  const accountWelcome = document.getElementById('accountWelcome');
  const currentUserName = document.getElementById('currentUserName');
  const currentUserEmail = document.getElementById('currentUserEmail');
  const logoutBtn = document.getElementById('logoutBtn');
  let activeAuthView = 'login';

  const toHex = (buffer) => Array.from(new Uint8Array(buffer)).map((b) => b.toString(16).padStart(2, '0')).join('');

  const hashPassword = async (password, salt) => {
    const encoder = new TextEncoder();
    const payload = encoder.encode(`${salt}:${password}`);
    const digest = await crypto.subtle.digest('SHA-256', payload);
    return toHex(digest);
  };

  const randomSalt = () => {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    return toHex(bytes.buffer);
  };

  const apiRequest = async (url, options = {}) => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    try {
      const response = await fetch(url, { ...options, signal: controller.signal });
      const data = await response.json().catch(() => ({}));
      return { ok: response.ok, status: response.status, data };
    } finally {
      clearTimeout(timeout);
    }
  };

  const detectBackend = async () => {
    try {
      const res = await apiRequest('/api/health');
      backendAvailable = Boolean(res.ok && res.data && res.data.ok);
    } catch {
      backendAvailable = false;
    }
  };

  const loadUsers = () => {
    const users = safeParse(localStorage.getItem(AUTH_USERS_KEY), []);
    return Array.isArray(users) ? users : [];
  };

  const saveUsers = (users) => {
    localStorage.setItem(AUTH_USERS_KEY, JSON.stringify(users));
  };

  const getSessionUser = () => {
    const localSession = safeParse(localStorage.getItem(AUTH_SESSION_KEY), null);
    if (localSession) return localSession;
    return safeParse(sessionStorage.getItem(AUTH_SESSION_KEY), null);
  };

  const getAuthToken = () => {
    return localStorage.getItem(AUTH_TOKEN_KEY) || sessionStorage.getItem(AUTH_TOKEN_KEY) || '';
  };

  const setSessionUser = (user, remember = true, token = '') => {
    const sessionData = {
      name: user.name || user.username,
      email: user.email,
      username: user.username,
      loggedInAt: new Date().toISOString(),
    };

    if (remember) {
      localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(sessionData));
      sessionStorage.removeItem(AUTH_SESSION_KEY);
      if (token) {
        localStorage.setItem(AUTH_TOKEN_KEY, token);
        sessionStorage.removeItem(AUTH_TOKEN_KEY);
      }
    } else {
      sessionStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(sessionData));
      localStorage.removeItem(AUTH_SESSION_KEY);
      if (token) {
        sessionStorage.setItem(AUTH_TOKEN_KEY, token);
        localStorage.removeItem(AUTH_TOKEN_KEY);
      }
    }
  };

  const clearSessionUser = () => {
    localStorage.removeItem(AUTH_SESSION_KEY);
    sessionStorage.removeItem(AUTH_SESSION_KEY);
    localStorage.removeItem(AUTH_TOKEN_KEY);
    sessionStorage.removeItem(AUTH_TOKEN_KEY);
  };

  const setAuthMessage = (message, type = 'info') => {
    if (!authMessage) return;
    authMessage.textContent = message;
    authMessage.classList.remove('is-success', 'is-error', 'is-info');
    authMessage.classList.add(`is-${type}`);
  };

  const switchAuthView = (target) => {
    if (!loginForm || !registerForm || !authTabs) return;

    activeAuthView = target === 'register' ? 'register' : 'login';
    const showLogin = activeAuthView === 'login';

    loginForm.classList.toggle('hidden', !showLogin);
    registerForm.classList.toggle('hidden', showLogin);

    authTabs.querySelectorAll('.auth-tab').forEach((tab) => {
      const active = tab.getAttribute('data-auth-target') === activeAuthView;
      tab.classList.toggle('active', active);
      tab.setAttribute('aria-selected', String(active));
    });

    setAuthMessage('');
  };

  const renderAccountState = () => {
    if (!loginForm || !registerForm || !accountWelcome) return;

    const user = getSessionUser();
    const loggedIn = Boolean(user);

    if (loggedIn) {
      loginForm.classList.add('hidden');
      registerForm.classList.add('hidden');
      accountWelcome.classList.remove('hidden');
      if (currentUserName) currentUserName.textContent = user.name || user.username;
      if (currentUserEmail) currentUserEmail.textContent = user.email || '';
      setAuthMessage(`You are signed in as ${user.username}.`, 'success');
      return;
    }

    accountWelcome.classList.add('hidden');
    loginForm.classList.toggle('hidden', activeAuthView !== 'login');
    registerForm.classList.toggle('hidden', activeAuthView === 'login');
  };

  const registerWithLocal = async ({ name, email, username, password }) => {
    const users = loadUsers();
    const exists = users.some((u) => u.email === email || u.username === username);
    if (exists) {
      return { ok: false, message: 'Email or username already exists. Please choose another.' };
    }

    const salt = randomSalt();
    const passwordHash = await hashPassword(password, salt);

    users.push({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      name,
      email,
      username,
      passwordHash,
      passwordSalt: salt,
      createdAt: new Date().toISOString(),
    });

    saveUsers(users);
    return { ok: true };
  };

  const loginWithLocal = async ({ identity, password }) => {
    const users = loadUsers();
    const user = users.find((u) => u.username === identity || u.email === identity);
    if (!user) return { ok: false, message: 'Invalid login details. Please try again.' };

    if (user.password) {
      if (user.password !== password) return { ok: false, message: 'Invalid login details. Please try again.' };
      const salt = randomSalt();
      const passwordHash = await hashPassword(password, salt);
      user.passwordHash = passwordHash;
      user.passwordSalt = salt;
      delete user.password;
      saveUsers(users);
    } else {
      const computed = await hashPassword(password, user.passwordSalt || 'legacy');
      if (computed !== user.passwordHash) return { ok: false, message: 'Invalid login details. Please try again.' };
    }

    return { ok: true, user };
  };

  if (authTabs) {
    authTabs.addEventListener('click', (event) => {
      const tab = event.target.closest('.auth-tab');
      if (!tab || getSessionUser()) return;
      switchAuthView(tab.getAttribute('data-auth-target'));
    });
  }

  if (registerForm) {
    registerForm.addEventListener('submit', async (event) => {
      event.preventDefault();

      const name = String(document.getElementById('registerName')?.value || '').trim();
      const email = String(document.getElementById('registerEmail')?.value || '').trim().toLowerCase();
      const username = String(document.getElementById('registerUsername')?.value || '').trim().toLowerCase();
      const password = String(document.getElementById('registerPassword')?.value || '');
      const confirmPassword = String(document.getElementById('registerConfirm')?.value || '');

      if (!name || !email || !username) {
        setAuthMessage('Name, email and username are required.', 'error');
        return;
      }

      if (password !== confirmPassword) {
        setAuthMessage('Passwords do not match.', 'error');
        return;
      }

      if (password.length < 6) {
        setAuthMessage('Password must be at least 6 characters.', 'error');
        return;
      }

      if (backendAvailable) {
        const res = await apiRequest('/api/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username, email, password }),
        });

        if (!res.ok) {
          setAuthMessage(res.data?.message || 'Could not create account.', 'error');
          return;
        }
      } else {
        const localRes = await registerWithLocal({ name, email, username, password });
        if (!localRes.ok) {
          setAuthMessage(localRes.message, 'error');
          return;
        }
      }

      setAuthMessage('Account created successfully. You can login now.', 'success');
      registerForm.reset();
      switchAuthView('login');
      const loginIdentifier = document.getElementById('loginIdentifier');
      if (loginIdentifier) loginIdentifier.value = username;
    });
  }

  if (loginForm) {
    loginForm.addEventListener('submit', async (event) => {
      event.preventDefault();

      const identifier = String(document.getElementById('loginIdentifier')?.value || '').trim().toLowerCase();
      const password = String(document.getElementById('loginPassword')?.value || '');
      const remember = Boolean(document.getElementById('loginRemember')?.checked);

      if (!identifier || !password) {
        setAuthMessage('Username/email and password are required.', 'error');
        return;
      }

      if (backendAvailable) {
        const res = await apiRequest('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ identity: identifier, password }),
        });

        if (!res.ok) {
          setAuthMessage(res.data?.message || 'Invalid login details. Please try again.', 'error');
          return;
        }

        const user = {
          name: res.data?.user?.username || identifier,
          email: res.data?.user?.email || '',
          username: res.data?.user?.username || identifier,
        };
        setSessionUser(user, remember, res.data?.token || '');
      } else {
        const localRes = await loginWithLocal({ identity: identifier, password });
        if (!localRes.ok) {
          setAuthMessage(localRes.message, 'error');
          return;
        }

        const user = localRes.user;
        setSessionUser({ name: user.name, email: user.email, username: user.username }, remember, '');
      }

      loginForm.reset();
      renderAccountState();
    });
  }

  if (logoutBtn) {
    logoutBtn.addEventListener('click', async () => {
      const token = getAuthToken();
      if (backendAvailable && token) {
        await apiRequest('/api/auth/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
        });
      }

      clearSessionUser();
      switchAuthView('login');
      renderAccountState();
      setAuthMessage('You have been logged out.', 'info');
    });
  }

  const hydrateSession = async () => {
    await detectBackend();

    const token = getAuthToken();
    if (backendAvailable && token) {
      const res = await apiRequest('/api/auth/me', {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (res.ok && res.data?.user) {
        const remember = Boolean(localStorage.getItem(AUTH_TOKEN_KEY));
        setSessionUser(
          {
            name: res.data.user.username,
            email: res.data.user.email,
            username: res.data.user.username,
          },
          remember,
          token
        );
      } else {
        clearSessionUser();
      }
    }

    renderAccountState();
  };

  switchAuthView('login');
  hydrateSession();

  const revealTargets = document.querySelectorAll('.featured-section, .library, .testimonials-section, .reviews-container, #account, .book-card, .review-item, .testimonial-card');
  if ('IntersectionObserver' in window) {
    const revealObserver = new IntersectionObserver(
      (entries, observer) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.14 }
    );

    revealTargets.forEach((el, idx) => {
      el.classList.add('js-reveal');
      el.style.transitionDelay = `${Math.min(idx * 25, 220)}ms`;
      revealObserver.observe(el);
    });
  }

  new Swiper('.swiper', {
    loop: true,
    speed: 760,
    centeredSlides: true,
    grabCursor: true,
    watchSlidesProgress: true,
    slidesPerView: 1.22,
    spaceBetween: 16,
    pagination: {
      el: '.swiper-pagination',
      clickable: true,
      dynamicBullets: true,
      dynamicMainBullets: 3,
    },
    autoplay: {
      delay: 3000,
      disableOnInteraction: false,
      pauseOnMouseEnter: true,
    },
    effect: 'coverflow',
    breakpoints: {
      640: { slidesPerView: 1.55, spaceBetween: 16 },
      900: { slidesPerView: 2.2, spaceBetween: 18 },
      1200: { slidesPerView: 2.8, spaceBetween: 22 },
    },
    coverflowEffect: {
      rotate: 14,
      stretch: 0,
      depth: 120,
      modifier: 1.1,
      slideShadows: false,
    },
  });
});

