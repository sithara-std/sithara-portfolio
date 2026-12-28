import { Router } from 'express';
import multer from 'multer';
import path from 'node:path';
import { supabasePublic, supabaseAdmin, isSupabaseConfigured } from '../supabase/client.js';
import { requireAdmin } from '../middleware/auth.middleware.js';

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 } // 15 MB max (PDFs / HD screenshots)
});

// =====================================================================
// AUTH: LOGIN & SESSION CHECK
// =====================================================================
router.get('/status', (_req, res) => {
  res.json({
    ok: true,
    supabaseConfigured: isSupabaseConfigured()
  });
});

router.post('/login', async (req, res) => {
  if (!isSupabaseConfigured()) {
    return res.status(503).json({
      ok: false,
      error: 'Supabase is not configured. Copy .env.example to .env and add your Supabase keys.'
    });
  }

  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');

  if (!email || !password) {
    return res.status(400).json({ ok: false, error: 'Email and password are required.' });
  }

  const allowedEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  if (allowedEmail && email !== allowedEmail) {
    return res.status(403).json({ ok: false, error: 'This email is not authorized for Admin access.' });
  }

  const { data, error } = await supabasePublic.auth.signInWithPassword({ email, password });
  if (error || !data?.session) {
    return res.status(401).json({ ok: false, error: error?.message || 'Invalid credentials.' });
  }

  return res.json({
    ok: true,
    accessToken: data.session.access_token,
    user: { email: data.user.email }
  });
});

router.get('/session', requireAdmin, (req, res) => {
  res.json({ ok: true, user: { email: req.adminUser.email } });
});

// =====================================================================
// FILE UPLOADS TO SUPABASE STORAGE (IMAGES & CV PDF)
// =====================================================================
router.post('/upload', requireAdmin, upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ ok: false, error: 'No file uploaded.' });
    }

    const type = req.body?.type === 'cv' ? 'cv' : 'image';
    const bucket = type === 'cv' ? 'resumes' : 'portfolio-images';

    const ext = path.extname(req.file.originalname || '').toLowerCase() || (type === 'cv' ? '.pdf' : '.png');
    const safeBase = path
      .basename(req.file.originalname || 'file', ext)
      .toLowerCase()
      .replace(/[^a-z0-9-_]/g, '-')
      .slice(0, 40);
    const objectPath = `${Date.now()}-${safeBase}${ext}`;

    const { error: uploadErr } = await supabaseAdmin.storage
      .from(bucket)
      .upload(objectPath, req.file.buffer, {
        contentType: req.file.mimetype || (type === 'cv' ? 'application/pdf' : 'image/png'),
        upsert: true
      });

    if (uploadErr) {
      return res.status(500).json({ ok: false, error: uploadErr.message });
    }

    const { data: publicData } = supabaseAdmin.storage.from(bucket).getPublicUrl(objectPath);
    return res.status(201).json({
      ok: true,
      url: publicData.publicUrl,
      bucket,
      path: objectPath
    });
  } catch (err) {
    console.error('Upload error:', err);
    return res.status(500).json({ ok: false, error: 'Upload failed.' });
  }
});

// =====================================================================
// PROFILE & EDUCATION
// =====================================================================
router.put('/profile', requireAdmin, async (req, res) => {
  const b = req.body || {};
  const payload = {
    id: 1,
    brand_name: b.brandName || 'SITHARA',
    first_name: b.firstName || 'Sithara',
    last_name: b.lastName || 'Sewwandi',
    full_name: b.fullName || 'B.S. Sithara Sewwandi',
    role: b.role || 'UI/UX & Mobile App Developer',
    badge: b.badge || 'SEUSL · BICT',
    location: b.location || '',
    university: b.university || '',
    degree: b.degree || '',
    education_period: b.educationPeriod || '',
    education_details: b.educationDetails || '',
    bio: b.bio || '',
    about_intro: b.aboutIntro || '',
    email: b.email || '',
    cv_url: b.cvUrl || '',
    updated_at: new Date().toISOString()
  };

  const { error } = await supabaseAdmin.from('profile').upsert(payload);
  if (error) return res.status(500).json({ ok: false, error: error.message });
  return res.json({ ok: true, message: 'Profile & CV saved!' });
});

// =====================================================================
// PROJECTS CRUD
// =====================================================================
router.post('/projects', requireAdmin, async (req, res) => {
  const p = req.body || {};
  const slug = String(p.slug || p.title || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');

  if (!slug || !p.title) {
    return res.status(400).json({ ok: false, error: 'Project title is required.' });
  }

  const row = {
    slug,
    badge: p.badge || 'Project',
    title: p.title,
    role_label: p.role || null,
    short_desc: p.shortDesc || '',
    summary: p.summary || p.shortDesc || '',
    categories: Array.isArray(p.categories) ? p.categories : ['mobile'],
    tags: Array.isArray(p.tags) ? p.tags : [],
    highlights: Array.isArray(p.highlights) ? p.highlights : [],
    stack: Array.isArray(p.stack) ? p.stack : [],
    year: p.year || String(new Date().getFullYear()),
    featured: Boolean(p.featured),
    confidential: Boolean(p.confidential),
    theme: p.theme || 'seesay',
    cover_image_url: p.coverImageUrl || null,
    gallery_urls: Array.isArray(p.gallery) ? p.gallery : [],
    github_url: p.githubUrl || null,
    live_url: p.liveUrl || null,
    sort_order: Number.isFinite(p.sortOrder) ? p.sortOrder : 0
  };

  const { data, error } = await supabaseAdmin
    .from('projects')
    .upsert(row, { onConflict: 'slug' })
    .select()
    .single();

  if (error) return res.status(500).json({ ok: false, error: error.message });
  return res.status(201).json({ ok: true, project: data });
});

router.delete('/projects/:slug', requireAdmin, async (req, res) => {
  const { error } = await supabaseAdmin.from('projects').delete().eq('slug', req.params.slug);
  if (error) return res.status(500).json({ ok: false, error: error.message });
  return res.json({ ok: true, message: 'Project deleted.' });
});

// =====================================================================
// SKILLS, EXPERIENCE, CERTIFICATES, SOCIALS
// =====================================================================
router.put('/skills', requireAdmin, async (req, res) => {
  const list = Array.isArray(req.body?.skills) ? req.body.skills : [];
  await supabaseAdmin.from('skills').delete().neq('category', '');
  if (list.length > 0) {
    const { error } = await supabaseAdmin.from('skills').insert(
      list.map((s, idx) => ({
        idx: String(idx + 1).padStart(2, '0'),
        category: s.category,
        items: s.items || [],
        sort_order: idx
      }))
    );
    if (error) return res.status(500).json({ ok: false, error: error.message });
  }
  return res.json({ ok: true, message: 'Skills updated!' });
});

router.put('/experience', requireAdmin, async (req, res) => {
  const list = Array.isArray(req.body?.experience) ? req.body.experience : [];
  await supabaseAdmin.from('experience').delete().neq('role', '');
  if (list.length > 0) {
    const { error } = await supabaseAdmin.from('experience').insert(
      list.map((e, idx) => ({
        role: e.role,
        company: e.company,
        period: e.period,
        summary: e.summary,
        sort_order: idx
      }))
    );
    if (error) return res.status(500).json({ ok: false, error: error.message });
  }
  return res.json({ ok: true, message: 'Experience updated!' });
});

router.put('/certificates', requireAdmin, async (req, res) => {
  const list = Array.isArray(req.body?.certificates) ? req.body.certificates : [];
  await supabaseAdmin.from('certificates').delete().neq('title', '');
  if (list.length > 0) {
    const { error } = await supabaseAdmin.from('certificates').insert(
      list.map((title, idx) => ({ title, sort_order: idx }))
    );
    if (error) return res.status(500).json({ ok: false, error: error.message });
  }
  return res.json({ ok: true, message: 'Certificates updated!' });
});

router.put('/socials', requireAdmin, async (req, res) => {
  const list = Array.isArray(req.body?.socials) ? req.body.socials : [];
  await supabaseAdmin.from('social_links').delete().neq('label', '');
  if (list.length > 0) {
    const { error } = await supabaseAdmin.from('social_links').insert(
      list.map((s, idx) => ({ label: s.label, url: s.url, sort_order: idx }))
    );
    if (error) return res.status(500).json({ ok: false, error: error.message });
  }
  return res.json({ ok: true, message: 'Social links updated!' });
});

// =====================================================================
// CONTACT MESSAGES INBOX
// =====================================================================
router.get('/messages', requireAdmin, async (_req, res) => {
  const { data, error } = await supabaseAdmin
    .from('contact_messages')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) return res.status(500).json({ ok: false, error: error.message });
  return res.json({ ok: true, messages: data || [] });
});

router.delete('/messages/:id', requireAdmin, async (req, res) => {
  const { error } = await supabaseAdmin.from('contact_messages').delete().eq('id', req.params.id);
  if (error) return res.status(500).json({ ok: false, error: error.message });
  return res.json({ ok: true });
});

export default router;
