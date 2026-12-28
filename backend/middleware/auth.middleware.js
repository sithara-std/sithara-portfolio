import { supabaseAdmin, isSupabaseConfigured } from '../supabase/client.js';

const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();

/**
 * Protects all /api/admin/* endpoints using Supabase Auth JWTs.
 */
export async function requireAdmin(req, res, next) {
  if (!isSupabaseConfigured()) {
    return res.status(503).json({
      ok: false,
      error: 'Supabase is not configured yet. Add SUPABASE_URL, SUPABASE_ANON_KEY, and SUPABASE_SERVICE_ROLE_KEY to .env.'
    });
  }

  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';

  if (!token) {
    return res.status(401).json({ ok: false, error: 'Unauthorized: Please sign in.' });
  }

  try {
    const { data, error } = await supabaseAdmin.auth.getUser(token);
    if (error || !data?.user) {
      return res.status(401).json({ ok: false, error: 'Session expired. Please sign in again.' });
    }

    const userEmail = (data.user.email || '').toLowerCase();
    if (ADMIN_EMAIL && userEmail !== ADMIN_EMAIL) {
      return res.status(403).json({ ok: false, error: 'Forbidden: Not an authorized admin account.' });
    }

    req.adminUser = data.user;
    return next();
  } catch (err) {
    console.error('Auth verification error:', err);
    return res.status(401).json({ ok: false, error: 'Invalid authentication token.' });
  }
}
