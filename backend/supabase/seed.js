import 'dotenv/config';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { supabaseAdmin, isSupabaseConfigured } from './client.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORTFOLIO_FILE = path.join(__dirname, '..', 'data', 'portfolio.json');

async function seed() {
  if (!isSupabaseConfigured()) {
    console.error('❌ Supabase credentials missing. Copy .env.example to .env and fill in your Supabase keys first.');
    process.exit(1);
  }

  const raw = await fs.readFile(PORTFOLIO_FILE, 'utf8');
  const data = JSON.parse(raw);

  console.log('Seeding profile & education...');
  const { error: profErr } = await supabaseAdmin.from('profile').upsert({
    id: 1,
    brand_name: data.profile.brandName,
    first_name: data.profile.firstName,
    last_name: data.profile.lastName,
    full_name: data.profile.fullName,
    role: data.profile.role,
    badge: data.profile.badge,
    availability: data.profile.availability,
    location: data.profile.location,
    university: data.education.institution,
    degree: data.education.degree,
    education_period: data.education.period,
    education_details: data.education.details,
    bio: data.profile.bio,
    about_intro: data.profile.aboutIntro,
    email: data.profile.email,
    cv_url: data.profile.cvUrl,
    stats: data.profile.stats,
    services: data.services
  });
  if (profErr) throw profErr;

  console.log('Seeding projects...');
  const projectRows = data.projects.map((p, idx) => ({
    slug: p.slug,
    badge: p.badge,
    title: p.title,
    role_label: p.role || null,
    short_desc: p.shortDesc,
    summary: p.summary || p.shortDesc,
    categories: p.categories || [],
    tags: p.tags || [],
    highlights: p.highlights || [],
    stack: p.stack || [],
    year: p.year || '',
    featured: Boolean(p.featured),
    confidential: Boolean(p.confidential),
    theme: p.theme || 'seesay',
    cover_image_url: p.coverImageUrl || null,
    gallery_urls: p.gallery || [],
    github_url: p.githubUrl || null,
    live_url: p.liveUrl || null,
    sort_order: idx
  }));
  const { error: projErr } = await supabaseAdmin
    .from('projects')
    .upsert(projectRows, { onConflict: 'slug' });
  if (projErr) throw projErr;

  console.log('Seeding skills...');
  await supabaseAdmin.from('skills').delete().neq('category', '');
  const { error: skillErr } = await supabaseAdmin.from('skills').insert(
    data.skills.map((s, idx) => ({
      idx: s.index || String(idx + 1).padStart(2, '0'),
      category: s.category,
      items: s.items || [],
      sort_order: idx
    }))
  );
  if (skillErr) throw skillErr;

  console.log('Seeding experience...');
  await supabaseAdmin.from('experience').delete().neq('role', '');
  const { error: expErr } = await supabaseAdmin.from('experience').insert(
    data.experience.map((e, idx) => ({
      role: e.role,
      company: e.company,
      period: e.period,
      summary: e.summary,
      sort_order: idx
    }))
  );
  if (expErr) throw expErr;

  console.log('Seeding certificates...');
  await supabaseAdmin.from('certificates').delete().neq('title', '');
  const { error: certErr } = await supabaseAdmin.from('certificates').insert(
    data.certificates.map((title, idx) => ({ title, sort_order: idx }))
  );
  if (certErr) throw certErr;

  console.log('Seeding social links...');
  await supabaseAdmin.from('social_links').delete().neq('label', '');
  const { error: socErr } = await supabaseAdmin.from('social_links').insert(
    data.socials.map((s, idx) => ({ label: s.label, url: s.url, sort_order: idx }))
  );
  if (socErr) throw socErr;

  console.log('✅ Supabase seeded successfully from backend/data/portfolio.json!');
}

seed().catch((err) => {
  console.error('❌ Seed failed:', err.message || err);
  process.exit(1);
});
