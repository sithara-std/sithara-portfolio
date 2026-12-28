/* =====================================================================
   Sithara Portfolio — Private Admin Dashboard Controller
   Powered by Supabase Auth + PostgreSQL + Storage
   ===================================================================== */

(() => {
  'use strict';

  const TOKEN_KEY = 'sithara_admin_jwt';
  let token = localStorage.getItem(TOKEN_KEY) || '';
  let state = null;

  const loginView = document.getElementById('loginView');
  const dashboardView = document.getElementById('dashboardView');
  const setupNotice = document.getElementById('setupNotice');
  const toast = document.getElementById('toast');
  let toastTimer = null;

  function showToast(msg) {
    toast.textContent = msg;
    toast.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('is-visible'), 3000);
  }

  async function api(url, options = {}) {
    const headers = { ...(options.headers || {}) };
    if (token) headers.Authorization = `Bearer ${token}`;
    if (!(options.body instanceof FormData) && options.body && !headers['Content-Type']) {
      headers['Content-Type'] = 'application/json';
    }
    const res = await fetch(url, { ...options, headers });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
    return data;
  }

  // ===================================================================
  // AUTH & BOOT
  // ===================================================================
  async function boot() {
    try {
      const status = await api('/api/admin/status');
      if (!status.supabaseConfigured) {
        setupNotice.classList.remove('hidden');
      }
    } catch {
      // ignore
    }

    if (token) {
      try {
        const session = await api('/api/admin/session');
        enterDashboard(session.user.email);
        return;
      } catch {
        localStorage.removeItem(TOKEN_KEY);
        token = '';
      }
    }

    loginView.classList.remove('hidden');
    dashboardView.classList.add('hidden');
  }

  async function enterDashboard(email) {
    document.getElementById('adminEmailLabel').textContent = email;
    loginView.classList.add('hidden');
    dashboardView.classList.remove('hidden');
    await loadAllData();
  }

  document.getElementById('loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('loginEmail').value.trim();
    const password = document.getElementById('loginPassword').value;
    const btn = document.getElementById('loginSubmit');
    btn.disabled = true;
    btn.textContent = 'Signing in...';
    try {
      const res = await api('/api/admin/login', {
        method: 'POST',
        body: JSON.stringify({ email, password })
      });
      token = res.accessToken;
      localStorage.setItem(TOKEN_KEY, token);
      showToast('Signed in successfully!');
      await enterDashboard(res.user.email);
    } catch (err) {
      showToast(err.message);
    } finally {
      btn.disabled = false;
      btn.textContent = 'Sign In';
    }
  });

  document.getElementById('logoutBtn').addEventListener('click', () => {
    localStorage.removeItem(TOKEN_KEY);
    token = '';
    dashboardView.classList.add('hidden');
    loginView.classList.remove('hidden');
    showToast('Signed out');
  });

  // Tabs
  document.querySelectorAll('.admin-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.tab;
      document.querySelectorAll('.admin-tab').forEach((b) => {
        const active = b === btn;
        b.classList.toggle('bg-white/15', active);
        b.classList.toggle('text-white', active);
        b.classList.toggle('font-medium', active);
        b.classList.toggle('text-[#9aa4b8]', !active);
      });
      document.querySelectorAll('.tab-panel').forEach((p) => {
        p.classList.toggle('hidden', p.dataset.panel !== target);
      });
      if (target === 'inbox') loadInbox();
    });
  });

  // ===================================================================
  // LOAD PORTFOLIO DATA INTO EDITORS
  // ===================================================================
  async function loadAllData() {
    state = await api('/api/portfolio');
    renderProjectsList();
    fillProfileForm();
    renderSkillsEditor();
    renderExperienceEditor();
    document.getElementById('certsTextarea').value = (state.certificates || []).join('\n');
    renderSocialsEditor();
  }

  // ===================================================================
  // 1. PROJECTS MANAGER + SUPABASE IMAGE UPLOADS
  // ===================================================================
  const projectForm = document.getElementById('projectForm');

  function renderProjectsList() {
    const el = document.getElementById('adminProjectsList');
    el.innerHTML = (state.projects || [])
      .map(
        (p) => `
        <div class="rounded-2xl bg-[#0e1019]/80 border border-white/10 p-4 flex items-start justify-between gap-3">
          <div>
            <div class="flex items-center gap-2 mb-1">
              <strong class="font-display text-sm">${p.title}</strong>
              ${p.confidential ? '<span class="font-mono text-[10px] px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300">Confidential</span>' : ''}
            </div>
            <p class="font-mono text-[11px] text-[#9aa4b8]">${p.badge || ''} · ${p.year || ''}</p>
          </div>
          <div class="flex items-center gap-1.5 shrink-0">
            <button type="button" data-edit-slug="${p.slug}" class="font-mono text-[11px] px-3 py-1 rounded-full bg-white/10 hover:bg-white/20">Edit</button>
            <button type="button" data-del-slug="${p.slug}" class="font-mono text-[11px] px-3 py-1 rounded-full bg-rose-500/15 text-rose-300 hover:bg-rose-500/25">Del</button>
          </div>
        </div>`
      )
      .join('');

    el.querySelectorAll('[data-edit-slug]').forEach((b) => {
      b.addEventListener('click', () => fillProjectForm(b.dataset.editSlug));
    });
    el.querySelectorAll('[data-del-slug]').forEach((b) => {
      b.addEventListener('click', async () => {
        if (!confirm('Delete this project?')) return;
        try {
          await api(`/api/admin/projects/${encodeURIComponent(b.dataset.delSlug)}`, { method: 'DELETE' });
          showToast('Project deleted');
          await loadAllData();
        } catch (err) {
          showToast(err.message);
        }
      });
    });
  }

  function fillProjectForm(slug) {
    const p = (state.projects || []).find((x) => x.slug === slug);
    if (!p) return;
    document.getElementById('projectFormHeading').textContent = `Editing: ${p.title}`;
    projectForm.title.value = p.title || '';
    projectForm.slug.value = p.slug || '';
    projectForm.badge.value = p.badge || '';
    projectForm.year.value = p.year || '';
    projectForm.role.value = p.role || '';
    projectForm.shortDesc.value = p.shortDesc || '';
    projectForm.summary.value = p.summary || '';
    projectForm.categories.value = (p.categories || []).join(', ');
    projectForm.tags.value = (p.tags || []).join(', ');
    projectForm.stack.value = (p.stack || []).join(', ');
    projectForm.highlights.value = (p.highlights || []).join('\n');
    projectForm.githubUrl.value = p.githubUrl || '';
    projectForm.liveUrl.value = p.liveUrl || '';
    projectForm.coverImageUrl.value = p.coverImageUrl || '';
    projectForm.gallery.value = (p.gallery || []).join('\n');
    projectForm.featured.checked = Boolean(p.featured);
    projectForm.confidential.checked = Boolean(p.confidential);
    projectForm.sortOrder.value = p.sortOrder ?? 0;
    renderGalleryPreview();
  }

  function renderGalleryPreview() {
    const grid = document.getElementById('galleryPreviewGrid');
    if (!grid) return;
    const urls = projectForm.gallery.value
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    if (!urls.length) {
      grid.classList.add('hidden');
      grid.innerHTML = '';
      return;
    }

    grid.classList.remove('hidden');
    grid.innerHTML = urls
      .map(
        (url, idx) => `
        <div class="relative group rounded-xl overflow-hidden border border-white/15 bg-obsidian/70 aspect-video">
          <img src="${url}" alt="Gallery ${idx + 1}" class="w-full h-full object-cover" loading="lazy" />
          <button type="button" data-remove-gallery-idx="${idx}" title="Remove image" class="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-obsidian/85 border border-white/20 text-white text-xs grid place-items-center opacity-90 hover:bg-rose-500 transition-colors">✕</button>
        </div>`
      )
      .join('');

    grid.querySelectorAll('[data-remove-gallery-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = parseInt(btn.dataset.removeGalleryIdx, 10);
        const next = urls.filter((_, i) => i !== idx);
        projectForm.gallery.value = next.join('\n');
        renderGalleryPreview();
      });
    });
  }

  projectForm.gallery.addEventListener('input', renderGalleryPreview);

  document.getElementById('newProjectBtn').addEventListener('click', () => {
    projectForm.reset();
    document.getElementById('projectFormHeading').textContent = 'Add New Project';
    renderGalleryPreview();
  });

  async function uploadFile(file, type) {
    const fd = new FormData();
    fd.append('file', file);
    fd.append('type', type);
    return api('/api/admin/upload', { method: 'POST', body: fd });
  }

  document.getElementById('coverFileInput').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    showToast('Uploading cover image...');
    try {
      const res = await uploadFile(file, 'image');
      projectForm.coverImageUrl.value = res.url;
      showToast('Cover image uploaded!');
    } catch (err) {
      showToast(err.message);
    } finally {
      e.target.value = '';
    }
  });

  document.getElementById('galleryFileInput').addEventListener('change', async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;

    const uploadedUrls = [];
    try {
      for (let i = 0; i < files.length; i++) {
        showToast(`Uploading gallery image ${i + 1} of ${files.length}...`);
        const res = await uploadFile(files[i], 'image');
        if (res.url) uploadedUrls.push(res.url);
      }

      if (uploadedUrls.length) {
        const existing = projectForm.gallery.value.trim();
        projectForm.gallery.value = existing
          ? `${existing}\n${uploadedUrls.join('\n')}`
          : uploadedUrls.join('\n');
        renderGalleryPreview();
        showToast(`${uploadedUrls.length} screenshot${uploadedUrls.length > 1 ? 's' : ''} added to gallery!`);
      }
    } catch (err) {
      if (uploadedUrls.length) {
        const existing = projectForm.gallery.value.trim();
        projectForm.gallery.value = existing
          ? `${existing}\n${uploadedUrls.join('\n')}`
          : uploadedUrls.join('\n');
        renderGalleryPreview();
      }
      showToast(err.message);
    } finally {
      e.target.value = '';
    }
  });

  projectForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const splitComma = (v) => v.split(',').map((s) => s.trim()).filter(Boolean);
    const splitLines = (v) => v.split('\n').map((s) => s.trim()).filter(Boolean);

    const payload = {
      title: projectForm.title.value.trim(),
      slug: projectForm.slug.value.trim(),
      badge: projectForm.badge.value.trim(),
      year: projectForm.year.value.trim(),
      role: projectForm.role.value.trim(),
      shortDesc: projectForm.shortDesc.value.trim(),
      summary: projectForm.summary.value.trim(),
      categories: splitComma(projectForm.categories.value),
      tags: splitComma(projectForm.tags.value),
      stack: splitComma(projectForm.stack.value),
      highlights: splitLines(projectForm.highlights.value),
      githubUrl: projectForm.githubUrl.value.trim() || null,
      liveUrl: projectForm.liveUrl.value.trim() || null,
      coverImageUrl: projectForm.coverImageUrl.value.trim() || null,
      gallery: splitLines(projectForm.gallery.value),
      featured: projectForm.featured.checked,
      confidential: projectForm.confidential.checked,
      sortOrder: parseInt(projectForm.sortOrder.value, 10) || 0
    };

    try {
      await api('/api/admin/projects', { method: 'POST', body: JSON.stringify(payload) });
      showToast('Project published live!');
      await loadAllData();
    } catch (err) {
      showToast(err.message);
    }
  });

  // ===================================================================
  // 2. PROFILE & CV PDF UPLOAD
  // ===================================================================
  const profileForm = document.getElementById('profileForm');

  function fillProfileForm() {
    const p = state.profile || {};
    const edu = state.education || {};
    profileForm.firstName.value = p.firstName || '';
    profileForm.lastName.value = p.lastName || '';
    profileForm.fullName.value = p.fullName || '';
    profileForm.role.value = p.role || '';
    profileForm.email.value = p.email || '';
    profileForm.location.value = p.location || '';
    profileForm.bio.value = p.bio || '';
    profileForm.university.value = edu.institution || p.university || '';
    profileForm.degree.value = edu.degree || p.degree || '';
    profileForm.educationPeriod.value = edu.period || '';
    profileForm.educationDetails.value = edu.details || '';
    profileForm.cvUrl.value = p.cvUrl || '';
  }

  document.getElementById('cvFileInput').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    showToast('Uploading CV PDF to Supabase Storage...');
    try {
      const res = await uploadFile(file, 'cv');
      profileForm.cvUrl.value = res.url;
      showToast('CV PDF uploaded! Click Save Profile & CV.');
    } catch (err) {
      showToast(err.message);
    }
  });

  profileForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {
      brandName: state.profile?.brandName || 'SITHARA',
      badge: state.profile?.badge || 'SEUSL · BICT',
      aboutIntro: state.profile?.aboutIntro || '',
      firstName: profileForm.firstName.value.trim(),
      lastName: profileForm.lastName.value.trim(),
      fullName: profileForm.fullName.value.trim(),
      role: profileForm.role.value.trim(),
      email: profileForm.email.value.trim(),
      location: profileForm.location.value.trim(),
      bio: profileForm.bio.value.trim(),
      university: profileForm.university.value.trim(),
      degree: profileForm.degree.value.trim(),
      educationPeriod: profileForm.educationPeriod.value.trim(),
      educationDetails: profileForm.educationDetails.value.trim(),
      cvUrl: profileForm.cvUrl.value.trim()
    };

    try {
      await api('/api/admin/profile', { method: 'PUT', body: JSON.stringify(payload) });
      showToast('Profile & CV updated live!');
      await loadAllData();
    } catch (err) {
      showToast(err.message);
    }
  });

  // ===================================================================
  // 3. SKILLS EDITOR
  // ===================================================================
  function renderSkillsEditor() {
    const el = document.getElementById('skillsEditor');
    el.innerHTML = (state.skills || [])
      .map(
        (s) => `
        <div class="skill-row grid grid-cols-1 sm:grid-cols-12 gap-3 p-3.5 rounded-2xl bg-white/[0.03] border border-white/10">
          <input class="skill-cat sm:col-span-4 rounded-xl bg-obsidian/80 border border-white/15 px-3 py-2 text-sm" value="${s.category}" placeholder="Category" />
          <input class="skill-items sm:col-span-7 rounded-xl bg-obsidian/80 border border-white/15 px-3 py-2 text-sm" value="${(s.items || []).join(', ')}" placeholder="Flutter, Dart, Figma..." />
          <button type="button" class="remove-row sm:col-span-1 text-rose-300 font-mono text-xs">✕</button>
        </div>`
      )
      .join('');
    el.querySelectorAll('.remove-row').forEach((b) => b.addEventListener('click', () => b.closest('.skill-row').remove()));
  }

  document.getElementById('addSkillRowBtn').addEventListener('click', () => {
    state.skills.push({ category: 'New Category', items: [] });
    renderSkillsEditor();
  });

  document.getElementById('saveSkillsBtn').addEventListener('click', async () => {
    const skills = Array.from(document.querySelectorAll('.skill-row'))
      .map((row) => ({
        category: row.querySelector('.skill-cat').value.trim(),
        items: row.querySelector('.skill-items').value.split(',').map((s) => s.trim()).filter(Boolean)
      }))
      .filter((s) => s.category);

    try {
      await api('/api/admin/skills', { method: 'PUT', body: JSON.stringify({ skills }) });
      showToast('Skills saved!');
      await loadAllData();
    } catch (err) {
      showToast(err.message);
    }
  });

  // ===================================================================
  // 4. EXPERIENCE & CERTIFICATES
  // ===================================================================
  function renderExperienceEditor() {
    const el = document.getElementById('expEditor');
    el.innerHTML = (state.experience || [])
      .map(
        (e) => `
        <div class="exp-row p-4 rounded-2xl bg-white/[0.03] border border-white/10 space-y-2.5">
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input class="exp-role rounded-xl bg-obsidian/80 border border-white/15 px-3 py-2 text-sm" value="${e.role}" placeholder="Role" />
            <input class="exp-company rounded-xl bg-obsidian/80 border border-white/15 px-3 py-2 text-sm" value="${e.company}" placeholder="Company" />
          </div>
          <input class="exp-period w-full rounded-xl bg-obsidian/80 border border-white/15 px-3 py-2 text-xs" value="${e.period}" placeholder="2026 – Present" />
          <textarea class="exp-summary w-full rounded-xl bg-obsidian/80 border border-white/15 px-3 py-2 text-xs" rows="2">${e.summary}</textarea>
          <button type="button" class="remove-exp font-mono text-[11px] text-rose-300">Remove</button>
        </div>`
      )
      .join('');
    el.querySelectorAll('.remove-exp').forEach((b) => b.addEventListener('click', () => b.closest('.exp-row').remove()));
  }

  document.getElementById('addExpRowBtn').addEventListener('click', () => {
    state.experience.unshift({ role: '', company: '', period: '', summary: '' });
    renderExperienceEditor();
  });

  document.getElementById('saveExpBtn').addEventListener('click', async () => {
    const experience = Array.from(document.querySelectorAll('.exp-row'))
      .map((row) => ({
        role: row.querySelector('.exp-role').value.trim(),
        company: row.querySelector('.exp-company').value.trim(),
        period: row.querySelector('.exp-period').value.trim(),
        summary: row.querySelector('.exp-summary').value.trim()
      }))
      .filter((e) => e.role);

    try {
      await api('/api/admin/experience', { method: 'PUT', body: JSON.stringify({ experience }) });
      showToast('Experience saved!');
      await loadAllData();
    } catch (err) {
      showToast(err.message);
    }
  });

  document.getElementById('saveCertsBtn').addEventListener('click', async () => {
    const certificates = document
      .getElementById('certsTextarea')
      .value.split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    try {
      await api('/api/admin/certificates', { method: 'PUT', body: JSON.stringify({ certificates }) });
      showToast('Certificates saved!');
      await loadAllData();
    } catch (err) {
      showToast(err.message);
    }
  });

  // ===================================================================
  // 5. SOCIAL LINKS
  // ===================================================================
  function renderSocialsEditor() {
    const el = document.getElementById('socialsEditor');
    el.innerHTML = (state.socials || [])
      .map(
        (s) => `
        <div class="soc-row grid grid-cols-1 sm:grid-cols-12 gap-3 p-3 rounded-2xl bg-white/[0.03] border border-white/10">
          <input class="soc-label sm:col-span-4 rounded-xl bg-obsidian/80 border border-white/15 px-3 py-2 text-sm" value="${s.label}" placeholder="GitHub" />
          <input class="soc-url sm:col-span-7 rounded-xl bg-obsidian/80 border border-white/15 px-3 py-2 text-sm" value="${s.url}" placeholder="https://..." />
          <button type="button" class="remove-soc sm:col-span-1 text-rose-300 font-mono text-xs">✕</button>
        </div>`
      )
      .join('');
    el.querySelectorAll('.remove-soc').forEach((b) => b.addEventListener('click', () => b.closest('.soc-row').remove()));
  }

  document.getElementById('addSocialRowBtn').addEventListener('click', () => {
    state.socials.push({ label: '', url: '' });
    renderSocialsEditor();
  });

  document.getElementById('saveSocialsBtn').addEventListener('click', async () => {
    const socials = Array.from(document.querySelectorAll('.soc-row'))
      .map((r) => ({
        label: r.querySelector('.soc-label').value.trim(),
        url: r.querySelector('.soc-url').value.trim()
      }))
      .filter((s) => s.label && s.url);

    try {
      await api('/api/admin/socials', { method: 'PUT', body: JSON.stringify({ socials }) });
      showToast('Social links saved!');
      await loadAllData();
    } catch (err) {
      showToast(err.message);
    }
  });

  // ===================================================================
  // 6. CONTACT INBOX
  // ===================================================================
  async function loadInbox() {
    const el = document.getElementById('inboxList');
    el.innerHTML = '<p class="text-sm text-[#9aa4b8]">Loading messages...</p>';
    try {
      const res = await api('/api/admin/messages');
      if (!res.messages.length) {
        el.innerHTML = '<p class="text-sm text-[#9aa4b8]">No messages yet.</p>';
        return;
      }
      el.innerHTML = res.messages
        .map(
          (m) => `
          <div class="p-4 rounded-2xl bg-white/[0.03] border border-white/10 flex items-start justify-between gap-4">
            <div>
              <div class="flex flex-wrap items-center gap-2 mb-1">
                <strong class="font-display text-sm">${m.name}</strong>
                <span class="font-mono text-xs text-pinkglow">${m.email}</span>
                <span class="font-mono text-[11px] text-[#647087]">${new Date(m.created_at).toLocaleString()}</span>
              </div>
              <p class="text-sm text-white/85 whitespace-pre-line">${m.message}</p>
            </div>
            <button type="button" data-del-msg="${m.id}" class="font-mono text-xs text-rose-300 shrink-0">Delete</button>
          </div>`
        )
        .join('');

      el.querySelectorAll('[data-del-msg]').forEach((b) => {
        b.addEventListener('click', async () => {
          await api(`/api/admin/messages/${b.dataset.delMsg}`, { method: 'DELETE' });
          showToast('Message deleted');
          loadInbox();
        });
      });
    } catch (err) {
      el.innerHTML = `<p class="text-sm text-rose-300">${err.message}</p>`;
    }
  }

  document.getElementById('refreshInboxBtn').addEventListener('click', loadInbox);

  boot();
})();
