import crypto from 'node:crypto';
import {
  ensureTables,
  hashPassword,
  verifyPassword,
  parseCookies,
  SESSION_COOKIE,
  getCurrentUser,
  setSessionCookie,
  clearSessionCookie,
  readJsonBody,
} from './_db.js';

export default async function handler(req, res) {
  try {
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const action = url.searchParams.get('action') || '';

    if (req.method === 'GET' && action === 'me') {
      const user = await getCurrentUser(req);
      return res.status(200).json({ user });
    }

    if (req.method === 'POST' && action === 'register') {
      const body = await readJsonBody(req);
      const email = String(body.email || '').trim().toLowerCase();
      const password = String(body.password || '');

      if (!email || !email.includes('@')) {
        return res.status(400).json({ error: '請輸入正確的 Email 格式' });
      }
      if (password.length < 6) {
        return res.status(400).json({ error: '密碼至少需要 6 個字元' });
      }

      const sql = await ensureTables();
      const existing = await sql`SELECT id FROM users WHERE email = ${email} LIMIT 1`;
      if (existing.length > 0) {
        return res.status(409).json({ error: '這個 Email 已經註冊過了' });
      }

      const passwordHash = hashPassword(password);
      const inserted = await sql`
        INSERT INTO users (email, password_hash)
        VALUES (${email}, ${passwordHash})
        RETURNING id, email
      `;
      const user = inserted[0];

      const token = crypto.randomBytes(32).toString('hex');
      const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 24 * 7);
      await sql`
        INSERT INTO sessions (token, user_id, expires_at)
        VALUES (${token}, ${user.id}, ${expiresAt.toISOString()})
      `;
      setSessionCookie(res, token);
      return res.status(201).json({ user });
    }

    if (req.method === 'POST' && action === 'login') {
      const body = await readJsonBody(req);
      const email = String(body.email || '').trim().toLowerCase();
      const password = String(body.password || '');

      if (!email || !password) {
        return res.status(400).json({ error: '請輸入 Email 和密碼' });
      }

      const sql = await ensureTables();
      const rows = await sql`
        SELECT id, email, password_hash
        FROM users
        WHERE email = ${email}
        LIMIT 1
      `;
      const user = rows[0];
      if (!user || !verifyPassword(password, user.password_hash)) {
        return res.status(401).json({ error: 'Email 或密碼錯誤' });
      }

      const token = crypto.randomBytes(32).toString('hex');
      const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 24 * 7);
      await sql`
        INSERT INTO sessions (token, user_id, expires_at)
        VALUES (${token}, ${user.id}, ${expiresAt.toISOString()})
      `;
      setSessionCookie(res, token);
      return res.status(200).json({ user: { id: user.id, email: user.email } });
    }

    if (req.method === 'POST' && action === 'logout') {
      const cookies = parseCookies(req);
      const token = cookies[SESSION_COOKIE];
      if (token) {
        const sql = await ensureTables();
        await sql`DELETE FROM sessions WHERE token = ${token}`;
      }
      clearSessionCookie(res);
      return res.status(200).json({ ok: true });
    }

    return res.status(400).json({ error: '不支援的操作' });
  } catch (err) {
    console.error('auth error:', err);
    return res.status(500).json({ error: '伺服器發生錯誤，請稍後再試' });
  }
}
