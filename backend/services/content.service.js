import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { supabaseAdmin, isSupabaseConfigured } from '../supabase/client.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.join(__dirname, '..', 'data');
const PORTFOLIO_FILE = path.join(DATA_DIR, 'portfolio.json');
const MESSAGES_FILE = path.join(DATA_DIR, 'messages.json');

async function readLocalPortfolio() {
  const raw = await fs.readFile(PORTFOLIO_FILE, 'utf8');
  return JSON.parse(raw);
}

/**
 * Fetch complete portfolio payload.
 * Uses Supabase PostgreSQL automatically when configured; falls back to local JSON otherwise.
 */
export async function getPortfolioData() {
  if (!isSupabaseConfigured()) {
    return readLocalPortfolio();
  }

  try {
    const [profRes, projRes, skillRes, expRes, certRes, socRes] = await Promise.all([
      supabaseAdmin.from('profile').select('*').eq('id', 1).maybeSingle(),
      supabaseAdmin.from('projects').select('*').order('sort_order', { ascending: true }),
      supabaseAdmin.from('skills').select('*').order('sort_order', { ascending: true }),
      supabaseAdmin.from('experience').select('*').order('sort_order', { ascending: true }),
      supabaseAdmin.from('certificates').select('*').order('sort_order', { ascending: true }),
      supabaseAdmin.from('social_links').select('*').order('sort_order', { ascending: true })
    ]);

    if (profRes.error || !profRes.data) {
      return readLocalPortfolio();
    }

    const p = profRes.data;
    return {
      source: 'supabase',
      profile: {
        brandName: p.brand_name,
        firstName: p.first_name,
        lastName: p.last_name,
        fullName: p.full_name,
        role: p.role,
        badge: p.badge,
        availability: p.availability,
        location: p.location,
        university: p.university,
        degree: p.degree,
        bio: p.bio,
        aboutIntro: p.about_intro,
        email: p.email,
        cvUrl: p.cv_url,
        stats: Array.isArray(p.stats) ? p.stats : []
      },
      services: Array.isArray(p.services) ? p.services : [],
      education: {
        period: p.education_period || '2020/2021 Batch',
        institution: p.university || 'South Eastern University of Sri Lanka',
        degree: p.degree || 'BICT (Hons) — Software Technology',
        details: p.education_details || ''
      },
      projects: (projRes.data || []).map((row) => ({
        id: row.id,
        slug: row.slug,
        badge: row.badge,
        title: row.title,
        role: row.role_label || undefined,
        shortDesc: row.short_desc,
        summary: row.summary || row.short_desc,
        categories: row.categories || [],
        tags: row.tags || [],
        highlights: row.highlights || [],
        stack: row.stack || [],
        year: row.year || '',
        featured: Boolean(row.featured),
        confidential: Boolean(row.confidential),
        theme: row.theme || 'seesay',
        coverImageUrl: row.cover_image_url || null,
        gallery: row.gallery_urls || [],
        githubUrl: row.github_url || null,
        liveUrl: row.live_url || null
      })),
      skills: (skillRes.data || []).map((s, idx) => ({
        id: s.id,
        index: s.idx || String(idx + 1).padStart(2, '0'),
        category: s.category,
        items: s.items || []
      })),
      experience: (expRes.data || []).map((e) => ({
        id: e.id,
        role: e.role,
        company: e.company,
        period: e.period,
        summary: e.summary
      })),
      certificates: (certRes.data || []).map((c) => c.title),
      socials: (socRes.data || []).map((s) => ({
        id: s.id,
        label: s.label,
        url: s.url
      }))
    };
  } catch (err) {
    console.warn('Supabase read failed, falling back to local JSON:', err.message);
    return readLocalPortfolio();
  }
}

export async function getProjectBySlug(slug) {
  const data = await getPortfolioData();
  return data.projects.find((p) => p.slug === slug) || null;
}

export async function saveContactMessage({ name, email, message }) {
  if (isSupabaseConfigured()) {
    const { data, error } = await supabaseAdmin
      .from('contact_messages')
      .insert({ name, email, message })
      .select()
      .single();
    if (!error && data) return data;
  }

  await fs.mkdir(DATA_DIR, { recursive: true });
  let existing = [];
  try {
    const raw = await fs.readFile(MESSAGES_FILE, 'utf8');
    existing = JSON.parse(raw);
  } catch {
    existing = [];
  }

  const entry = {
    id: String(Date.now()),
    name,
    email,
    message,
    created_at: new Date().toISOString()
  };

  existing.unshift(entry);
  await fs.writeFile(MESSAGES_FILE, JSON.stringify(existing, null, 2), 'utf8');
  return entry;
}
