import { ensureTables, getCurrentUser, readJsonBody } from './_db.js';

export default async function handler(req, res) {
  try {
    const user = await getCurrentUser(req);
    if (!user) {
      return res.status(401).json({ error: '請先登入' });
    }

    const sql = await ensureTables();

    if (req.method === 'GET') {
      const pets = await sql`
        SELECT id, name, species, size, note, created_at
        FROM pets
        WHERE user_id = ${user.id}
        ORDER BY created_at DESC, id DESC
      `;
      return res.status(200).json({ pets });
    }

    if (req.method === 'POST') {
      const body = await readJsonBody(req);
      const name = String(body.name || '').trim();
      const species = String(body.species || '').trim();
      const size = String(body.size || '').trim();
      const note = String(body.note || '').trim();

      if (!name) return res.status(400).json({ error: '請輸入毛孩名字' });
      if (!species) return res.status(400).json({ error: '請選擇種類' });
      if (!size) return res.status(400).json({ error: '請選擇體型' });

      const rows = await sql`
        INSERT INTO pets (user_id, name, species, size, note)
        VALUES (${user.id}, ${name}, ${species}, ${size}, ${note})
        RETURNING id, name, species, size, note, created_at
      `;
      return res.status(201).json({ pet: rows[0] });
    }

    if (req.method === 'DELETE') {
      const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
      const id = Number(url.searchParams.get('id'));
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: '無效的毛孩編號' });
      }

      const deleted = await sql`
        DELETE FROM pets
        WHERE id = ${id} AND user_id = ${user.id}
        RETURNING id
      `;
      if (deleted.length === 0) {
        return res.status(404).json({ error: '找不到這筆毛孩資料' });
      }
      return res.status(200).json({ ok: true, id });
    }

    return res.status(405).json({ error: '不支援的請求方法' });
  } catch (err) {
    console.error('pets error:', err);
    return res.status(500).json({ error: '伺服器發生錯誤，請稍後再試' });
  }
}
