const express = require('express');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();
const crypto = require('crypto');

const app = express();
const PORT = process.env.PORT || 3000;
const DB_PATH = path.join(__dirname, 'wizard-library.db');

const db = new sqlite3.Database(DB_PATH);

function run(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function onRun(err) {
      if (err) reject(err);
      else resolve(this);
    });
  });
}

function get(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) reject(err);
      else resolve(row);
    });
  });
}

function all(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
}

async function initDb() {
  await run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      password_salt TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      expires_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS rentals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      book_id INTEGER NOT NULL,
      return_date TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(user_id, book_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);


  await run(`
    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      books_json TEXT NOT NULL,
      payment_method TEXT NOT NULL,
      screenshot_name TEXT NOT NULL,
      total INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  await run(`DELETE FROM sessions WHERE datetime(expires_at) <= datetime('now')`);
  await run(`DELETE FROM rentals WHERE datetime(return_date) <= datetime('now')`);
}

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash };
}

function verifyPassword(password, salt, expectedHash) {
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(expectedHash, 'hex'));
}

function createSessionToken() {
  return crypto.randomBytes(40).toString('hex');
}

function getAuthToken(req) {
  const header = req.get('authorization') || '';
  if (!header.startsWith('Bearer ')) return null;
  return header.slice(7).trim();
}

async function authRequired(req, res, next) {
  try {
    const token = getAuthToken(req);
    if (!token) return res.status(401).json({ ok: false, message: 'Unauthorized' });

    const row = await get(
      `
      SELECT s.token, s.user_id, s.expires_at, u.username, u.email, u.created_at
      FROM sessions s
      JOIN users u ON u.id = s.user_id
      WHERE s.token = ?
      LIMIT 1
      `,
      [token]
    );

    if (!row) return res.status(401).json({ ok: false, message: 'Unauthorized' });

    if (new Date(row.expires_at).getTime() <= Date.now()) {
      await run(`DELETE FROM sessions WHERE token = ?`, [token]);
      return res.status(401).json({ ok: false, message: 'Session expired' });
    }

    req.auth = {
      token,
      user: {
        id: row.user_id,
        username: row.username,
        email: row.email,
        createdAt: row.created_at
      }
    };

    return next();
  } catch (error) {
    return res.status(500).json({ ok: false, message: 'Auth check failed' });
  }
}

app.use(express.json());
app.use(express.static(__dirname));

app.post('/api/auth/register', async (req, res) => {
  try {
    const { username, email, password } = req.body || {};

    if (!username || !email || !password) {
      return res.status(400).json({ ok: false, message: 'Username, email and password are required.' });
    }

    if (String(password).length < 6) {
      return res.status(400).json({ ok: false, message: 'Password must be at least 6 characters.' });
    }

    const normalizedUsername = String(username).trim();
    const normalizedEmail = String(email).trim().toLowerCase();

    if (!normalizedUsername || !normalizedEmail) {
      return res.status(400).json({ ok: false, message: 'Username and email are required.' });
    }

    const { salt, hash } = hashPassword(password);

    const insertResult = await run(
      `
      INSERT INTO users (username, email, password_hash, password_salt)
      VALUES (?, ?, ?, ?)
      `,
      [normalizedUsername, normalizedEmail, hash, salt]
    );

    return res.json({
      ok: true,
      message: 'Account created successfully.',
      user: {
        id: insertResult.lastID,
        username: normalizedUsername,
        email: normalizedEmail
      }
    });
  } catch (error) {
    if (String(error.message).includes('users.username')) {
      return res.status(409).json({ ok: false, message: 'Username already exists.' });
    }
    if (String(error.message).includes('users.email')) {
      return res.status(409).json({ ok: false, message: 'Email already exists.' });
    }
    return res.status(500).json({ ok: false, message: 'Could not create account.' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const { identity, password } = req.body || {};

    if (!identity || !password) {
      return res.status(400).json({ ok: false, message: 'Username/email and password are required.' });
    }

    const lookup = String(identity).trim().toLowerCase();

    const user = await get(
      `
      SELECT id, username, email, password_hash, password_salt, created_at
      FROM users
      WHERE lower(username) = ? OR lower(email) = ?
      LIMIT 1
      `,
      [lookup, lookup]
    );

    if (!user) {
      return res.status(401).json({ ok: false, message: 'Invalid credentials.' });
    }

    const valid = verifyPassword(password, user.password_salt, user.password_hash);
    if (!valid) {
      return res.status(401).json({ ok: false, message: 'Invalid credentials.' });
    }

    const token = createSessionToken();
    const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 24 * 14).toISOString();

    await run(`INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)`, [token, user.id, expiresAt]);

    return res.json({
      ok: true,
      message: 'Login successful.',
      token,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        createdAt: user.created_at
      }
    });
  } catch {
    return res.status(500).json({ ok: false, message: 'Could not process login.' });
  }
});

app.get('/api/auth/me', authRequired, (req, res) => {
  return res.json({ ok: true, user: req.auth.user });
});

app.post('/api/auth/logout', authRequired, async (req, res) => {
  await run(`DELETE FROM sessions WHERE token = ?`, [req.auth.token]);
  return res.json({ ok: true, message: 'Logged out.' });
});

app.get('/api/rentals', authRequired, async (req, res) => {
  await run(`DELETE FROM rentals WHERE user_id = ? AND datetime(return_date) <= datetime('now')`, [req.auth.user.id]);

  const rentals = await all(
    `
    SELECT book_id as bookId, return_date as returnDate
    FROM rentals
    WHERE user_id = ?
    ORDER BY datetime(return_date) ASC
    `,
    [req.auth.user.id]
  );

  return res.json({ ok: true, rentals });
});

app.post('/api/rentals/borrow', authRequired, async (req, res) => {
  const { bookId } = req.body || {};
  const numericBookId = parseInt(bookId, 10);

  if (!numericBookId) {
    return res.status(400).json({ ok: false, message: 'Valid bookId is required.' });
  }

  await run(`DELETE FROM rentals WHERE user_id = ? AND datetime(return_date) <= datetime('now')`, [req.auth.user.id]);

  const existing = await get(
    `
    SELECT id, return_date as returnDate
    FROM rentals
    WHERE user_id = ? AND book_id = ?
    LIMIT 1
    `,
    [req.auth.user.id, numericBookId]
  );

  if (existing && new Date(existing.returnDate).getTime() > Date.now()) {
    return res.status(409).json({ ok: false, message: 'This book is already rented.', returnDate: existing.returnDate });
  }

  const returnDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

  await run(
    `
    INSERT INTO rentals (user_id, book_id, return_date)
    VALUES (?, ?, ?)
    ON CONFLICT(user_id, book_id) DO UPDATE SET return_date = excluded.return_date
    `,
    [req.auth.user.id, numericBookId, returnDate]
  );

  return res.json({ ok: true, message: 'Book borrowed for 7 days.', rental: { bookId: numericBookId, returnDate } });
});


app.post('/api/orders', authRequired, async (req, res) => {
  try {
    const { books: rawBooks, paymentMethod, screenshotName, total } = req.body || {};
    const booksList = Array.isArray(rawBooks) ? rawBooks : [];

    if (!booksList.length) {
      return res.status(400).json({ ok: false, message: 'Cart cannot be empty.' });
    }

    if (!paymentMethod || !screenshotName) {
      return res.status(400).json({ ok: false, message: 'Payment method and screenshot name are required.' });
    }

    const books = booksList
      .map((item) => ({
        id: parseInt(item.id, 10),
        quantity: Math.max(1, parseInt(item.quantity, 10) || 1)
      }))
      .filter((item) => Number.isFinite(item.id) && item.id > 0);

    if (!books.length) {
      return res.status(400).json({ ok: false, message: 'No valid books provided.' });
    }

    const normalizedPayment = String(paymentMethod).trim().slice(0, 40);
    const normalizedScreenshot = String(screenshotName).trim().slice(0, 180);
    const numericTotal = Math.max(0, parseInt(total, 10) || 0);

    const result = await run(
      `
      INSERT INTO orders (user_id, books_json, payment_method, screenshot_name, total)
      VALUES (?, ?, ?, ?, ?)
      `,
      [req.auth.user.id, JSON.stringify(books), normalizedPayment, normalizedScreenshot, numericTotal]
    );

    return res.json({ ok: true, orderId: result.lastID, message: 'Order submitted for verification.' });
  } catch (error) {
    return res.status(500).json({ ok: false, message: 'Could not submit order.' });
  }
});
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'wizard-library-v3' });
});

app.get('*', (_req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

initDb()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Wizard Library server running on http://localhost:${PORT}`);
    });
  })
  .catch((error) => {
    console.error('Failed to initialize database', error);
    process.exit(1);
  });




