export default function handler(req, res) {
  const authBaseUrl = (process.env.NEON_AUTH_BASE_URL || '').replace(/\/+$/, '');
  return res.status(200).json({ authBaseUrl });
}
