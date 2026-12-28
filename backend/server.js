import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import portfolioRoutes from './routes/portfolio.routes.js';
import adminRoutes from './routes/admin.routes.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ROOT_DIR = path.resolve(__dirname, '..');
const FRONTEND_PUBLIC_DIR = path.join(ROOT_DIR, 'frontend', 'public');
const FRAMES_DIR = path.join(FRONTEND_PUBLIC_DIR, 'frames');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: '500kb' }));

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'sithara-portfolio-backend', timestamp: new Date().toISOString() });
});

// Public & Admin API routes
app.use('/api', portfolioRoutes);
app.use('/api/admin', adminRoutes);

// Serve 192 portrait frames with long-term immutable caching
app.use(
  '/frames',
  express.static(FRAMES_DIR, {
    maxAge: '30d',
    immutable: true
  })
);

// Serve compiled Tailwind frontend
app.use(express.static(FRONTEND_PUBLIC_DIR));

// Dedicated Admin Panel route
app.get('/admin', (_req, res) => {
  res.sendFile(path.join(FRONTEND_PUBLIC_DIR, 'admin.html'));
});

// Fallback to main portfolio
app.get('/{*splat}', (_req, res) => {
  res.sendFile(path.join(FRONTEND_PUBLIC_DIR, 'index.html'));
});

// Listen locally (skip when imported as a Vercel Serverless Function)
if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`\n  Portfolio Frontend : http://localhost:${PORT}`);
    console.log(`  Admin Dashboard    : http://localhost:${PORT}/admin`);
    console.log(`  Portfolio API      : http://localhost:${PORT}/api/portfolio\n`);
  });
}

export default app;
