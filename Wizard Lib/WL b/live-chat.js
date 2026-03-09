document.addEventListener('DOMContentLoaded', () => {
  const CHAT_STORAGE_KEY = 'wizardLibrary.chatHistory.v2';
  const CHAT_UI_KEY = 'wizardLibrary.chatUi.v1';
  const MAX_HISTORY = 40;
  let unreadCount = 0;

  const style = document.createElement('style');
  style.textContent = `
    @import url('https://fonts.googleapis.com/css2?family=Cinzel:wght@500;700&family=Playfair+Display:ital,wght@0,500;0,700;1,400&display=swap');

    #chat-fab {
      position: fixed;
      right: 24px;
      bottom: 24px;
      width: 62px;
      height: 62px;
      border: 1px solid rgba(212, 175, 55, 0.5);
      border-radius: 50%;
      background: radial-gradient(circle at 30% 30%, #f6d373 0%, var(--gold) 58%, #b07b14 100%);
      color: var(--obsidian);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 28px;
      cursor: pointer;
      z-index: 2100;
      box-shadow: 0 8px 26px rgba(0, 0, 0, 0.35), 0 0 18px var(--gold-glow);
      transition: transform 0.25s ease, box-shadow 0.25s ease;
      animation: chatFabPulse 2s ease-in-out infinite;
    }

    @keyframes chatFabPulse {
      0% { box-shadow: 0 8px 26px rgba(0, 0, 0, 0.35), 0 0 10px var(--gold-glow); }
      100% { box-shadow: 0 8px 26px rgba(0, 0, 0, 0.35), 0 0 20px var(--gold); }
    }

    #chat-fab:hover {
      transform: translateY(-2px) scale(1.05);
      box-shadow: 0 12px 30px rgba(0, 0, 0, 0.45), 0 0 24px var(--gold);
      animation: none;
    }

    #chat-fab.has-unread {
      animation: none;
      box-shadow: 0 10px 30px rgba(0, 0, 0, 0.45), 0 0 26px var(--gold);
    }

    #chat-fab-badge {
      position: absolute;
      top: -5px;
      right: -4px;
      min-width: 20px;
      height: 20px;
      padding: 0 5px;
      border-radius: 999px;
      border: 1px solid rgba(255, 255, 255, 0.25);
      background: #d13a3a;
      color: #fff;
      font-size: 0.68rem;
      font-weight: 700;
      display: none;
      align-items: center;
      justify-content: center;
      line-height: 1;
    }

    #chat-fab:focus-visible,
    #chat-send:focus-visible,
    #chat-minimize:focus-visible,
    #chat-clear:focus-visible,
    .chat-quick-btn:focus-visible {
      outline: 2px solid var(--gold);
      outline-offset: 2px;
    }

    #chat-container {
      position: fixed;
      right: 24px;
      bottom: 98px;
      width: min(390px, calc(100vw - 20px));
      height: min(620px, calc(100vh - 126px));
      max-height: calc(100vh - 126px);
      display: none;
      opacity: 0;
      transform: translateY(16px) scale(0.98);
      transition: opacity 0.25s ease, transform 0.25s ease;
      border-radius: 22px;
      border: 1px solid rgba(212, 175, 55, 0.35);
      background:
        radial-gradient(1200px 400px at 0% 0%, rgba(234, 183, 73, 0.08), transparent 45%),
        radial-gradient(900px 500px at 100% 100%, rgba(234, 183, 73, 0.06), transparent 45%),
        color-mix(in srgb, var(--obsidian) 92%, #141414 8%);
      backdrop-filter: blur(10px);
      box-shadow: 0 24px 60px rgba(0, 0, 0, 0.55), inset 0 0 0 1px rgba(255, 255, 255, 0.04);
      overflow: hidden;
      z-index: 2100;
      grid-template-rows: auto minmax(0, 1fr) auto auto;
    }

    #chat-container.active {
      display: grid;
      opacity: 1;
      transform: translateY(0) scale(1);
    }

    #chat-header {
      padding: 12px 14px;
      display: grid;
      grid-template-columns: 1fr auto;
      align-items: center;
      gap: 10px;
      border-bottom: 1px solid rgba(212, 175, 55, 0.25);
      background: linear-gradient(135deg, rgba(234, 183, 73, 0.2), rgba(234, 183, 73, 0.06));
    }

    .chat-brand {
      display: flex;
      align-items: center;
      gap: 10px;
      min-width: 0;
    }

    .chat-brand-rune {
      width: 34px;
      height: 34px;
      border-radius: 50%;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 16px;
      background: rgba(234, 183, 73, 0.18);
      border: 1px solid rgba(234, 183, 73, 0.4);
      box-shadow: inset 0 0 10px rgba(234, 183, 73, 0.15);
      flex-shrink: 0;
    }

    .chat-brand-text {
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: 2px;
    }

    .chat-title {
      font-family: 'Cinzel', serif;
      color: var(--gold);
      font-size: 0.95rem;
      letter-spacing: 0.6px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .chat-status {
      font-size: 0.74rem;
      color: var(--parchment);
      opacity: 0.85;
      display: flex;
      align-items: center;
      gap: 6px;
    }

    .chat-status::before {
      content: '';
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: #7ef67e;
      box-shadow: 0 0 8px rgba(126, 246, 126, 0.8);
      flex-shrink: 0;
    }

    .chat-header-actions {
      display: flex;
      align-items: center;
      gap: 6px;
    }

    #chat-minimize,
    #chat-clear {
      width: 30px;
      height: 30px;
      border-radius: 50%;
      border: 1px solid rgba(212, 175, 55, 0.35);
      background: rgba(255, 255, 255, 0.06);
      color: var(--parchment);
      cursor: pointer;
      transition: transform 0.2s ease, background 0.2s ease;
      line-height: 1;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }

    #chat-minimize:hover,
    #chat-clear:hover {
      background: rgba(234, 183, 73, 0.18);
      transform: translateY(-1px);
    }

    #chat-messages {
      overflow-y: auto;
      padding: 14px;
      display: flex;
      flex-direction: column;
      gap: 10px;
      scrollbar-width: thin;
      scrollbar-color: var(--gold) transparent;
      background: linear-gradient(180deg, rgba(255, 255, 255, 0.02), rgba(255, 255, 255, 0));
    }

    .chat-msg {
      max-width: 87%;
      padding: 10px 12px 8px;
      border-radius: 14px;
      line-height: 1.45;
      font-size: 0.92rem;
      border: 1px solid transparent;
      animation: chatMsgIn 0.2s ease-out;
      word-break: break-word;
    }

    @keyframes chatMsgIn {
      from { opacity: 0; transform: translateY(6px); }
      to { opacity: 1; transform: translateY(0); }
    }

    .bot-msg {
      align-self: flex-start;
      background: color-mix(in srgb, var(--glass) 72%, rgba(234, 183, 73, 0.12) 28%);
      color: var(--parchment);
      border-color: rgba(234, 183, 73, 0.26);
      border-bottom-left-radius: 6px;
      font-family: 'Playfair Display', serif;
    }

    .user-msg {
      align-self: flex-end;
      background: linear-gradient(135deg, rgba(234, 183, 73, 1), #c98d22);
      color: #23180a;
      border-color: rgba(34, 24, 10, 0.15);
      border-bottom-right-radius: 6px;
      box-shadow: 0 6px 14px rgba(0, 0, 0, 0.2);
    }

    .chat-time {
      margin-top: 5px;
      font-size: 0.7rem;
      opacity: 0.7;
    }

    #typing {
      display: none;
      margin: 0 14px 8px;
      color: var(--gold);
      font-size: 0.82rem;
      font-style: italic;
      opacity: 0.95;
    }

    #chat-quick-replies {
      display: flex;
      gap: 8px;
      padding: 0 14px 10px;
      overflow-x: auto;
      scrollbar-width: none;
      mask-image: linear-gradient(to right, transparent 0, #000 12px, #000 calc(100% - 12px), transparent 100%);
    }

    #chat-quick-replies::-webkit-scrollbar { display: none; }

    .chat-quick-btn {
      border: 1px solid rgba(212, 175, 55, 0.35);
      background: rgba(234, 183, 73, 0.1);
      color: var(--parchment);
      border-radius: 999px;
      padding: 6px 11px;
      font-size: 0.76rem;
      white-space: nowrap;
      cursor: pointer;
      transition: transform 0.2s ease, background 0.2s ease;
      flex-shrink: 0;
    }

    .chat-quick-btn:hover {
      background: rgba(234, 183, 73, 0.2);
      transform: translateY(-1px);
    }

    #chat-input-area {
      display: grid;
      grid-template-columns: 1fr auto;
      gap: 8px;
      padding: 10px 14px 14px;
      border-top: 1px solid rgba(212, 175, 55, 0.22);
      background: linear-gradient(0deg, rgba(255, 255, 255, 0.02), transparent);
    }

    #chat-input {
      width: 100%;
      min-width: 0;
      height: 42px;
      border-radius: 999px;
      border: 1px solid rgba(212, 175, 55, 0.34);
      background: rgba(0, 0, 0, 0.34);
      color: var(--parchment);
      padding: 0 14px;
      font-size: 0.9rem;
      outline: none;
      transition: border-color 0.2s ease, box-shadow 0.2s ease;
    }

    #chat-input::placeholder {
      color: color-mix(in srgb, var(--parchment) 70%, transparent);
    }

    #chat-input:focus {
      border-color: var(--gold);
      box-shadow: 0 0 0 3px rgba(234, 183, 73, 0.15);
    }

    #chat-send {
      width: 42px;
      height: 42px;
      border-radius: 50%;
      border: 1px solid rgba(212, 175, 55, 0.5);
      background: linear-gradient(135deg, #f6d373, var(--gold));
      color: #261a0b;
      cursor: pointer;
      transition: transform 0.2s ease, box-shadow 0.2s ease;
    }

    #chat-send:hover {
      transform: translateY(-1px) scale(1.03);
      box-shadow: 0 5px 14px rgba(234, 183, 73, 0.35);
    }

    #chat-messages::-webkit-scrollbar {
      width: 5px;
    }

    #chat-messages::-webkit-scrollbar-thumb {
      border-radius: 999px;
      background: rgba(234, 183, 73, 0.7);
    }

    @media (max-width: 680px) {
      #chat-fab {
        right: 12px;
        bottom: calc(12px + env(safe-area-inset-bottom));
      }

      #chat-container {
        top: auto;
        left: auto;
        right: 10px;
        bottom: calc(76px + env(safe-area-inset-bottom));
        width: min(330px, calc(100vw - 20px));
        height: min(66vh, 500px);
        max-height: min(66vh, 500px);
        border-radius: 16px;
      }

      #chat-header {
        padding: 11px 12px;
      }

      #chat-messages {
        padding: 12px;
      }

      #chat-input-area {
        padding: 10px 12px 12px;
      }
    }

    @media (max-width: 420px) {
      #chat-container {
        right: 8px;
        width: calc(100vw - 16px);
        height: min(62vh, 460px);
        max-height: min(62vh, 460px);
      }
    }
  `;
  document.head.appendChild(style);

  const fab = document.createElement('button');
  fab.id = 'chat-fab';
  fab.type = 'button';
  fab.setAttribute('aria-label', 'Open chat assistant');
  fab.innerHTML = '💬<span id="chat-fab-badge" aria-hidden="true">0</span>';

  const container = document.createElement('section');
  container.id = 'chat-container';
  container.setAttribute('aria-label', 'Live chat assistant');
  container.innerHTML = `
    <div id="chat-header">
      <div class="chat-brand">
        <span class="chat-brand-rune">✦</span>
        <div class="chat-brand-text">
          <span class="chat-title">Wizard Library Assistant</span>
          <span class="chat-status">Online now</span>
        </div>
      </div>
      <div class="chat-header-actions">
        <button id="chat-clear" type="button" aria-label="Clear chat">🗘</button>
        <button id="chat-minimize" type="button" aria-label="Minimize chat">X</button>
      </div>
    </div>
    <div id="chat-messages" role="log" aria-live="polite" aria-relevant="additions"></div>
    <div id="typing">Assistant is consulting the scrolls...</div>
    <div id="chat-quick-replies"></div>
    <div id="chat-input-area">
      <input type="text" id="chat-input" placeholder="Ask about books, shipping, or your cart..." aria-label="Chat message">
      <button id="chat-send" type="button" aria-label="Send message">➤</button>
    </div>
  `;

  document.body.appendChild(fab);
  document.body.appendChild(container);

  const input = document.getElementById('chat-input');
  const sendBtn = document.getElementById('chat-send');
  const messages = document.getElementById('chat-messages');
  const typing = document.getElementById('typing');
  const minimize = document.getElementById('chat-minimize');
  const clearBtn = document.getElementById('chat-clear');
  const quickReplies = document.getElementById('chat-quick-replies');
  const fabBadge = document.getElementById('chat-fab-badge');

  const getTimeLabel = () => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const isChatOpen = () => container.classList.contains('active');

  const saveUiState = () => {
    localStorage.setItem(CHAT_UI_KEY, JSON.stringify({ unreadCount }));
  };

  const updateFabBadge = () => {
    if (!fabBadge) return;
    if (unreadCount > 0) {
      fabBadge.style.display = 'inline-flex';
      fabBadge.textContent = unreadCount > 99 ? '99+' : String(unreadCount);
      fab.classList.add('has-unread');
    } else {
      fabBadge.style.display = 'none';
      fabBadge.textContent = '0';
      fab.classList.remove('has-unread');
    }
    saveUiState();
  };

  const markChatRead = () => {
    unreadCount = 0;
    updateFabBadge();
  };

  const incrementUnread = () => {
    if (isChatOpen()) return;
    unreadCount += 1;
    updateFabBadge();
  };

  const saveHistory = () => {
    const history = Array.from(messages.querySelectorAll('.chat-msg')).map((msg) => ({
      sender: msg.classList.contains('user-msg') ? 'user' : 'bot',
      text: msg.querySelector('.chat-text') ? msg.querySelector('.chat-text').textContent : msg.textContent,
      time: msg.getAttribute('data-time') || getTimeLabel()
    }));

    localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(history.slice(-MAX_HISTORY)));
  };

  const displayMessage = (sender, text, options = {}) => {
    const { shouldSave = true, time = getTimeLabel() } = options;
    const msg = document.createElement('div');
    msg.classList.add('chat-msg', `${sender}-msg`);
    msg.setAttribute('data-time', time);

    const textNode = document.createElement('div');
    textNode.className = 'chat-text';
    textNode.textContent = text;

    const timeNode = document.createElement('div');
    timeNode.className = 'chat-time';
    timeNode.textContent = time;

    msg.appendChild(textNode);
    msg.appendChild(timeNode);

    messages.appendChild(msg);
    messages.scrollTop = messages.scrollHeight;

    if (sender === 'bot') incrementUnread();
    if (shouldSave) saveHistory();
  };

  const loadHistory = () => {
    try {
      const saved = JSON.parse(localStorage.getItem(CHAT_STORAGE_KEY)) || [];
      saved.forEach((entry) => {
        displayMessage(entry.sender, entry.text, { shouldSave: false, time: entry.time });
      });
      return saved.length > 0;
    } catch (error) {
      console.error('Unable to load chat history', error);
      return false;
    }
  };

  const setQuickReplies = (items) => {
    quickReplies.innerHTML = '';

    items.forEach((item) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'chat-quick-btn';
      button.setAttribute('data-reply', item);
      button.textContent = item;
      quickReplies.appendChild(button);
    });
  };

  const goToSection = (hash) => {
    if (window.location.hash === hash) {
      const section = document.querySelector(hash);
      if (section) section.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      window.location.hash = hash;
    }
  };

  const openCartModal = () => {
    const cartIcon = document.getElementById('cartIcon');
    if (!cartIcon) return false;

    cartIcon.click();
    return true;
  };

  const runSearch = (queryText) => {
    const searchInput = document.getElementById('searchInput');
    if (!searchInput) return false;

    goToSection('#books');
    searchInput.value = queryText;
    searchInput.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  };

  const cartCount = () => {
    try {
      const cart = JSON.parse(localStorage.getItem('wizardLibrary.cart')) || [];
      return cart.reduce((sum, item) => sum + (item.quantity || 0), 0);
    } catch (error) {
      return 0;
    }
  };

  const clearConversation = () => {
    messages.innerHTML = '';
    localStorage.removeItem(CHAT_STORAGE_KEY);
    displayMessage('bot', 'Fresh scroll activated. I am ready for your next question.');
    setQuickReplies(['Show books', 'Recommend a book', 'Shipping info', 'Open cart']);
  };

  const buildRecommendations = () => (
    "Try these picks: 'Cottonwood' for crime fiction, 'The Lord of the Rings' for epic fantasy, and 'Atomic Habits' for personal growth."
  );

  const detectIntent = (rawText) => {
    const query = rawText.trim().toLowerCase();

    if (!query) {
      return {
        response: 'Send me a question and I will gladly help.',
        quick: ['Show books', 'Recommend a book', 'Open cart', 'Help']
      };
    }

    const searchMatch = query.match(/^(find|search|look up)\s+(.{2,})$/i);
    if (searchMatch) {
      const term = searchMatch[2].trim();
      const worked = runSearch(term);
      return {
        response: worked
          ? `Done. I searched the library for "${term}" in the Books section.`
          : 'I could not access the search bar right now, but you can use the search field in the Books section.',
        quick: ['Show books', 'Recommend a book', 'Open cart', 'Help']
      };
    }

    if (/(hello|hi|hey|good morning|good afternoon|good evening|yo)\b/.test(query)) {
      return {
        response: 'Hi there. Happy to help you find books, answer delivery questions, or open your cart.',
        quick: ['Show books', 'Recommend a book', 'Shipping info', 'Open cart']
      };
    }

    if (/(book|library|browse|collection|catalog|show books)/.test(query)) {
      goToSection('#books');
      return {
        response: 'You are all set. I moved you to the Books section so you can browse the full collection.',
        quick: ['Find Atomic Habits', 'Find Sapiens', 'Open cart', 'Help']
      };
    }

    if (/(recommend|suggest|what should i read|best book)/.test(query)) {
      return {
        response: buildRecommendations(),
        quick: ['Find Atomic Habits', 'Find Sapiens', 'Find 1984', 'More help']
      };
    }

    if (/(hour|open|close|time)/.test(query)) {
      return {
        response: 'This digital library is open 24/7, so you can browse any time.',
        quick: ['Show books', 'Shipping info', 'Open cart', 'Help']
      };
    }

    if (/(shipping|delivery|ship|owl|arrive|tracking)/.test(query)) {
      return {
        response: 'Standard delivery usually takes 3-5 business days. Expedited owl delivery takes 1-2 business days.',
        quick: ['Payment options', 'Open cart', 'Show books', 'Help']
      };
    }

    if (/(payment|pay|card|cash|checkout|price|cost)/.test(query)) {
      return {
        response: 'At checkout, you can review total price and complete your purchase securely from the cart modal.',
        quick: ['Open cart', 'Shipping info', 'Show books', 'Help']
      };
    }

    if (/(buy|order|cart|basket|checkout)/.test(query)) {
      const count = cartCount();
      const opened = openCartModal();
      return {
        response: opened
          ? `Your cart is open now. You currently have ${count} item${count === 1 ? '' : 's'} in it.`
          : `You have ${count} item${count === 1 ? '' : 's'} in your cart. I could not open the cart automatically this time.`,
        quick: ['Show books', 'Shipping info', 'Payment options', 'Help']
      };
    }

    if (/(account|login|sign in|profile)/.test(query)) {
      goToSection('#account');
      return {
        response: 'I moved you to the Account section so you can sign in.',
        quick: ['Show books', 'Open cart', 'Help', 'Hours']
      };
    }

    if (/(review|rating|testimonial)/.test(query)) {
      goToSection('#reviews');
      return {
        response: 'You are now in the Reviews section. You can read reviews or submit your own scroll.',
        quick: ['Show books', 'Recommend a book', 'Open cart', 'Help']
      };
    }

    if (/(clear chat|reset chat|start over)/.test(query)) {
      clearConversation();
      return {
        response: 'Chat cleared successfully.',
        quick: ['Show books', 'Recommend a book', 'Shipping info', 'Open cart'],
        skipReply: true
      };
    }

    if (/(help|support|commands|what can you do|more help)/.test(query)) {
      return {
        response: 'I can help you browse books, run search (try "find sapiens"), open the cart, explain delivery, and navigate to account or reviews.',
        quick: ['Show books', 'Find 1984', 'Open cart', 'Shipping info']
      };
    }

    return {
      response: "I did not fully catch that yet. Try 'show books', 'find atomic habits', 'open cart', or 'shipping info'.",
      quick: ['Show books', 'Find Atomic Habits', 'Open cart', 'Help']
    };
  };

  const handleBotResponse = (userText) => {
    typing.style.display = 'block';
    messages.scrollTop = messages.scrollHeight;

    const { response, quick, skipReply } = detectIntent(userText);

    const delay = Math.min(1400, Math.max(480, response.length * 7));

    setTimeout(() => {
      typing.style.display = 'none';
      if (!skipReply) displayMessage('bot', response);
      if (Array.isArray(quick) && quick.length) setQuickReplies(quick);
    }, delay);
  };

  const sendMessage = () => {
    const text = input.value.trim();
    if (!text) return;

    displayMessage('user', text);
    input.value = '';
    handleBotResponse(text);
  };

  const openChat = () => {
    container.style.display = 'grid';
    requestAnimationFrame(() => container.classList.add('active'));
    markChatRead();
    setTimeout(() => input.focus(), 200);
  };

  const closeChat = () => {
    container.classList.remove('active');
    setTimeout(() => {
      if (!container.classList.contains('active')) container.style.display = 'none';
    }, 250);
  };

  const toggleChat = () => {
    if (container.classList.contains('active')) {
      closeChat();
    } else {
      openChat();
    }
  };

  const hasHistory = loadHistory();
  try {
    const uiState = JSON.parse(localStorage.getItem(CHAT_UI_KEY)) || {};
    unreadCount = Number.isFinite(uiState.unreadCount) ? Math.max(0, uiState.unreadCount) : 0;
  } catch (error) {
    unreadCount = 0;
  }
  updateFabBadge();
  if (!hasHistory) {
    const hour = new Date().getHours();
    const dayGreeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
    displayMessage('bot', `${dayGreeting}. I am your friendly Magical Assistant. Ask me to find books, open your cart, or help with delivery.`);
  }

  setQuickReplies(['Show books', 'Recommend a book', 'Shipping info', 'Open cart']);

  fab.addEventListener('click', toggleChat);
  minimize.addEventListener('click', closeChat);
  clearBtn.addEventListener('click', clearConversation);
  sendBtn.addEventListener('click', sendMessage);
  quickReplies.addEventListener('click', (event) => {
    const button = event.target.closest('[data-reply]');
    if (!button) return;
    input.value = button.getAttribute('data-reply') || '';
    sendMessage();
  });

  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') sendMessage();
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === '/' && !container.classList.contains('active')) {
      const tag = document.activeElement ? document.activeElement.tagName.toLowerCase() : '';
      if (!['input', 'textarea'].includes(tag)) {
        event.preventDefault();
        openChat();
        return;
      }
    }

    if (event.key === 'Escape' && container.classList.contains('active')) {
      closeChat();
    }
  });
});















