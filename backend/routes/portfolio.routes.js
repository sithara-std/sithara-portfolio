import { Router } from 'express';
import {
  getPortfolioData,
  getProjectBySlug,
  saveContactMessage
} from '../services/content.service.js';

const router = Router();

// GET /api/portfolio — Full dynamic portfolio payload (Profile, Projects, Skills, Experience, Education, Socials)
router.get('/portfolio', async (_req, res) => {
  try {
    const data = await getPortfolioData();
    res.json(data);
  } catch (err) {
    console.error('Error loading portfolio data:', err);
    res.status(500).json({ ok: false, error: 'Failed to load portfolio content.' });
  }
});

// GET /api/projects/:slug — Single project case study
router.get('/projects/:slug', async (req, res) => {
  try {
    const project = await getProjectBySlug(req.params.slug);
    if (!project) {
      return res.status(404).json({ ok: false, error: 'Project not found.' });
    }
    res.json(project);
  } catch (err) {
    console.error('Error loading project:', err);
    res.status(500).json({ ok: false, error: 'Failed to load project.' });
  }
});

// POST /api/contact — Validate and persist contact inquiry
router.post('/contact', async (req, res) => {
  const { name, email, message } = req.body || {};
  const cleanName = String(name || '').trim();
  const cleanEmail = String(email || '').trim();
  const cleanMessage = String(message || '').trim();

  if (!cleanName || !cleanEmail || !cleanMessage) {
    return res.status(400).json({ ok: false, error: 'Please fill in your name, email, and message.' });
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(cleanEmail)) {
    return res.status(400).json({ ok: false, error: 'Please enter a valid email address.' });
  }

  try {
    const saved = await saveContactMessage({
      name: cleanName,
      email: cleanEmail,
      message: cleanMessage
    });
    console.log(`[Contact] ${saved.name} <${saved.email}>`);
    return res.status(201).json({
      ok: true,
      message: 'Message received! Sithara will get back to you soon.'
    });
  } catch (err) {
    console.error('Failed to save contact message:', err);
    return res.status(500).json({ ok: false, error: 'Could not save your message right now.' });
  }
});

export default router;
