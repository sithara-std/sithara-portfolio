/* =====================================================================
   Sithara Sewwandi Portfolio — Dynamic Frontend Engine
   Hydrates all content from /api/portfolio (Supabase/Admin ready)
   ===================================================================== */

(() => {
  'use strict';

  const FRAME_COUNT = 192;
  const framePath = (index) =>
    `/frames/ezgif-frame-${String(index).padStart(3, '0')}.jpg`;
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Core DOM refs
  const canvas = document.getElementById('heroCanvas');
  const ctx = canvas.getContext('2d', { alpha: false });
  const heroTrack = document.getElementById('heroTrack');
  const frameCounter = document.getElementById('frameCounter');
  const scrollProgress = document.getElementById('scrollProgress');
  const scrollCue = document.getElementById('scrollCue');
  const navbar = document.getElementById('navbar');
  const preloader = document.getElementById('preloader');
  const preloaderFill = document.getElementById('preloaderFill');
  const preloaderPercent = document.getElementById('preloaderPercent');
  const autoplayToggle = document.getElementById('autoplayToggle');
  const autoplayDot = document.getElementById('autoplayDot');
  const autoplayLabel = document.getElementById('autoplayLabel');
  const beats = Array.from(document.querySelectorAll('.hero-beat'));
  const beatDots = Array.from(document.querySelectorAll('.beat-dot'));

  // State
  const images = new Array(FRAME_COUNT);
  const loaded = new Array(FRAME_COUNT).fill(false);
  let currentFrame = 0;
  let targetFrame = 0;
  let lastDrawnIndex = -1;
  let autoplay = false;
  let autoplayDir = 1;
  let portfolioData = null;

  // ===================================================================
  // 1. CANVAS RENDERER (192-FRAME SCROLL-DRIVEN SEQUENCE)
  // ===================================================================
  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = window.innerWidth;
    const height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    lastDrawnIndex = -1;
    drawFrame(Math.round(currentFrame));
  }

  function findNearestLoaded(index) {
    if (loaded[index]) return index;
    for (let offset = 1; offset < FRAME_COUNT; offset++) {
      if (index - offset >= 0 && loaded[index - offset]) return index - offset;
      if (index + offset < FRAME_COUNT && loaded[index + offset]) return index + offset;
    }
    return -1;
  }

  function drawFrame(rawIndex) {
    const clamped = Math.max(0, Math.min(FRAME_COUNT - 1, rawIndex));
    const drawIdx = findNearestLoaded(clamped);
    if (drawIdx === -1 || drawIdx === lastDrawnIndex) return;

    const img = images[drawIdx];
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    ctx.fillStyle = '#030305';
    ctx.fillRect(0, 0, vw, vh);

    const imgRatio = img.naturalWidth / img.naturalHeight;
    const viewRatio = vw / vh;
    let drawW, drawH, offsetX, offsetY;

    if (viewRatio > imgRatio) {
      drawW = vw;
      drawH = vw / imgRatio;
      offsetX = 0;
      offsetY = (vh - drawH) * 0.25;
    } else {
      drawH = vh;
      drawW = vh * imgRatio;
      offsetX = (vw - drawW) * 0.5;
      offsetY = 0;
    }

    ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
    lastDrawnIndex = drawIdx;
  }

  function loadSingleFrame(index, onLoad) {
    if (images[index]) return;
    const img = new Image();
    img.decoding = 'async';
    img.src = framePath(index + 1);
    img.onload = () => {
      loaded[index] = true;
      if (onLoad) onLoad(index);
    };
    img.onerror = () => {
      if (onLoad) onLoad(index);
    };
    images[index] = img;
  }

  function updatePreloaderUI(pct) {
    preloaderFill.style.width = `${pct}%`;
    preloaderPercent.textContent = `${Math.round(pct)}%`;
  }

  function finishPreloader() {
    updatePreloaderUI(100);
    setTimeout(() => preloader.classList.add('is-done'), 180);
  }

  function initFrameSequence() {
    loadSingleFrame(0, () => {
      drawFrame(0);
      updatePreloaderUI(12);

      const keyframes = [];
      for (let i = 8; i < FRAME_COUNT; i += 8) keyframes.push(i);
      keyframes.push(FRAME_COUNT - 1);

      let kfDone = 0;
      keyframes.forEach((idx) => {
        loadSingleFrame(idx, () => {
          kfDone++;
          updatePreloaderUI(12 + (kfDone / keyframes.length) * 88);
          if (kfDone >= Math.min(8, keyframes.length)) finishPreloader();
        });
      });

      setTimeout(finishPreloader, 2400);

      const remaining = [];
      for (let i = 1; i < FRAME_COUNT; i++) {
        if (!images[i]) remaining.push(i);
      }
      let cursor = 0;
      function loadNextBatch() {
        for (let b = 0; b < 6 && cursor < remaining.length; b++, cursor++) {
          loadSingleFrame(remaining[cursor]);
        }
        if (cursor < remaining.length) {
          if ('requestIdleCallback' in window) requestIdleCallback(loadNextBatch, { timeout: 120 });
          else setTimeout(loadNextBatch, 32);
        }
      }
      setTimeout(loadNextBatch, 150);
    });
  }

  // ===================================================================
  // 2. DYNAMIC CONTENT RENDERING (FROM BACKEND /api/portfolio)
  // ===================================================================
  function renderProjectVisual(project) {
    if (project.coverImageUrl) {
      return `
        <div class="relative ${project.featured ? 'h-60' : 'h-52'} overflow-hidden border-b border-white/10">
          <span class="absolute top-4 left-4 z-[2] font-mono text-[11px] uppercase tracking-wider px-3 py-1 rounded-full bg-obsidian/70 border border-white/15 text-white/85 backdrop-blur-md">${project.badge}</span>
          <img src="${project.coverImageUrl}" alt="${project.title}" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700" loading="lazy" />
        </div>`;
    }

    switch (project.theme) {
      case 'seesay':
        return `
          <div class="relative h-60 overflow-hidden grid place-items-center border-b border-white/10 bg-[radial-gradient(circle_at_25%_25%,rgba(236,42,134,0.34),transparent_55%),radial-gradient(circle_at_80%_70%,rgba(59,130,246,0.34),transparent_55%),#070912]">
            <span class="absolute top-4 left-4 z-[2] font-mono text-[11px] uppercase tracking-wider px-3 py-1 rounded-full bg-obsidian/70 border border-white/15 text-white/85 backdrop-blur-md">${project.badge}</span>
            <div class="absolute w-56 h-56 rounded-full border border-dashed border-white/15 animate-slow-spin"></div>
            <div class="relative z-[2] w-40 h-44 rounded-t-3xl rounded-b-lg bg-[#0c0e18]/95 border border-white/20 p-3 translate-y-5 group-hover:translate-y-2.5 group-hover:scale-[1.03] transition-transform duration-500 shadow-2xl">
              <div class="w-10 h-1 rounded-full bg-white/20 mx-auto mb-3.5"></div>
              <div class="font-mono text-[10px] text-center py-1 px-2 rounded-full bg-gradient-to-r from-magenta/35 to-cobalt/35 border border-white/15 mb-3">Context Detected</div>
              <div class="grid grid-cols-3 gap-1.5 mb-3.5">
                <span class="grid place-items-center h-11 rounded-lg bg-white/[0.06] border border-white/10 text-lg">💧</span>
                <span class="grid place-items-center h-11 rounded-lg bg-white/[0.06] border border-white/10 text-lg">🍎</span>
                <span class="grid place-items-center h-11 rounded-lg bg-white/[0.06] border border-white/10 text-lg">👋</span>
              </div>
              <div class="flex justify-center items-center gap-1 h-5">
                <i class="w-[3px] h-2.5 rounded-full bg-pinkglow animate-soundbar"></i>
                <i class="w-[3px] h-4 rounded-full bg-purple-400 animate-soundbar [animation-delay:150ms]"></i>
                <i class="w-[3px] h-3.5 rounded-full bg-cobalt animate-soundbar [animation-delay:300ms]"></i>
                <i class="w-[3px] h-5 rounded-full bg-pinkglow animate-soundbar [animation-delay:450ms]"></i>
                <i class="w-[3px] h-2.5 rounded-full bg-cobalt animate-soundbar [animation-delay:600ms]"></i>
              </div>
            </div>
          </div>`;
      case 'zappsell':
        return `
          <div class="relative h-52 overflow-hidden grid place-items-center border-b border-white/10 bg-[radial-gradient(circle_at_70%_30%,rgba(234,88,12,0.32),transparent_58%),#09090d]">
            <span class="absolute top-4 left-4 z-[2] font-mono text-[11px] uppercase tracking-wider px-3 py-1 rounded-full bg-obsidian/70 border border-white/15 text-white/85 backdrop-blur-md">${project.badge}</span>
            <div class="text-center">
              <span class="block font-display text-4xl font-bold text-orange-400 leading-none">1–2 GB</span>
              <small class="font-mono text-[11px] text-[#9aa4b8] uppercase tracking-wider">RAM Optimized</small>
            </div>
          </div>`;
      case 'bell2home':
        return `
          <div class="relative h-52 overflow-hidden grid place-items-center border-b border-white/10 bg-[radial-gradient(circle_at_30%_70%,rgba(245,158,11,0.28),transparent_58%),#080a10]">
            <span class="absolute top-4 left-4 z-[2] font-mono text-[11px] uppercase tracking-wider px-3 py-1 rounded-full bg-obsidian/70 border border-white/15 text-white/85 backdrop-blur-md">${project.badge}</span>
            <div class="flex items-center w-2/3">
              <span class="w-3 h-3 rounded-full bg-amber-500 shadow-[0_0_14px_rgba(245,158,11,0.85)]"></span>
              <span class="flex-1 h-[2px] bg-gradient-to-r from-amber-500 to-cobalt opacity-75"></span>
              <span class="w-3 h-3 rounded-full bg-cobalt shadow-[0_0_14px_rgba(59,130,246,0.85)]"></span>
            </div>
          </div>`;
      case 'kusumsiri':
        return `
          <div class="relative h-52 overflow-hidden grid place-items-center border-b border-white/10 bg-[radial-gradient(circle_at_60%_25%,rgba(34,197,94,0.25),transparent_58%),#070a09]">
            <span class="absolute top-4 left-4 z-[2] font-mono text-[11px] uppercase tracking-wider px-3 py-1 rounded-full bg-obsidian/70 border border-white/15 text-white/85 backdrop-blur-md">${project.badge}</span>
            <div class="grid grid-cols-4 gap-1.5 p-3.5 rounded-2xl bg-white/[0.05] border border-white/15">
              ${Array.from({ length: 16 }, (_, i) => `<span class="w-3.5 h-3.5 rounded-[3px] ${[2,4,9,10,14].includes(i) ? 'bg-white/15' : 'bg-emerald-400/75'}"></span>`).join('')}
            </div>
          </div>`;
      case 'ui':
        return `
          <div class="relative h-52 overflow-hidden grid place-items-center border-b border-white/10 bg-[radial-gradient(circle_at_40%_30%,rgba(236,42,134,0.28),transparent_60%),#090812]">
            <span class="absolute top-4 left-4 z-[2] font-mono text-[11px] uppercase tracking-wider px-3 py-1 rounded-full bg-obsidian/70 border border-white/15 text-white/85 backdrop-blur-md">${project.badge}</span>
            <div class="grid grid-cols-[1.4fr_1fr] grid-rows-2 gap-2 w-36 h-24">
              <div class="row-span-2 rounded-xl bg-gradient-to-br from-magenta/35 to-cobalt/25 border border-white/15"></div>
              <div class="rounded-xl bg-white/[0.08] border border-white/15"></div>
              <div class="rounded-xl bg-white/[0.08] border border-white/15"></div>
            </div>
          </div>`;
      default:
        return `
          <div class="relative h-60 overflow-hidden grid place-items-center border-b border-white/10 bg-[radial-gradient(circle_at_50%_50%,rgba(59,130,246,0.3),transparent_58%),#060912]">
            <span class="absolute top-4 left-4 z-[2] font-mono text-[11px] uppercase tracking-wider px-3 py-1 rounded-full bg-obsidian/70 border border-white/15 text-white/85 backdrop-blur-md">${project.badge}</span>
            <div class="relative grid place-items-center">
              <span class="absolute w-28 h-28 rounded-full border border-blue-400/55 animate-ripple"></span>
              <span class="font-mono text-sm font-medium px-5 py-4 rounded-full bg-cobalt/20 border border-blue-400/45 backdrop-blur-md">AI · IoT</span>
            </div>
          </div>`;
    }
  }

  function hydratePortfolio(data) {
    portfolioData = data;
    const { profile, services, projects, education, experience, certificates, skills, socials } = data;

    // Profile fields
    document.getElementById('navBrand').textContent = profile.brandName;
    document.getElementById('navBadge').textContent = profile.badge;
    document.getElementById('heroRole').textContent = profile.role;
    document.getElementById('heroFirstName').textContent = profile.firstName;
    document.getElementById('heroLastName').textContent = profile.lastName;
    document.getElementById('heroBio').textContent = profile.bio;
    document.getElementById('aboutIntro').textContent = profile.aboutIntro;
    document.getElementById('footerName').textContent = profile.fullName;
    document.getElementById('footerLocation').textContent = profile.location;
    document.getElementById('copyEmailBtn').dataset.email = profile.email;

    // Services
    document.getElementById('servicesGrid').innerHTML = services
      .map(
        (s) => `
        <div class="spotlight-card tilt-card reveal rounded-[24px] bg-[#0e1019]/65 border border-white/10 hover:border-white/20 p-7 backdrop-blur-xl transition-all duration-300">
          <div class="flex items-center justify-between mb-5">
            <span class="font-mono text-xs text-pinkglow">${s.index}</span>
            <span class="font-mono text-[11px] text-[#647087]">${s.subtitle}</span>
          </div>
          <h3 class="font-display text-xl font-semibold mb-2.5">${s.title}</h3>
          <p class="text-sm text-[#9aa4b8] leading-relaxed">${s.description}</p>
        </div>`
      )
      .join('');

    // Projects
    const projectsGrid = document.getElementById('projectsGrid');
    projectsGrid.innerHTML = projects
      .map((p) => {
        const isConf = Boolean(p.confidential);
        return `
        <article class="project-card spotlight-card tilt-card reveal ${p.featured ? 'lg:col-span-2' : ''} group rounded-[28px] bg-[#0e1019]/65 border border-white/10 backdrop-blur-xl flex flex-col hover:border-white/25 hover:shadow-[0_24px_60px_rgba(0,0,0,0.55)] transition-all duration-500" data-category="${p.categories.join(' ')}" data-slug="${p.slug}" data-confidential="${isConf}" ${isConf ? '' : 'tabindex="0" role="button"'}>
          ${renderProjectVisual(p)}
          <div class="p-6 flex flex-col flex-1 relative z-[2]">
            <div class="flex items-center flex-wrap gap-2 mb-3.5">
              ${p.tags.map((t) => `<span class="font-mono text-[11px] px-2.5 py-1 rounded-full bg-white/[0.05] border border-white/10 text-[#9aa4b8]">${t}</span>`).join('')}
              <span class="ml-auto font-mono text-[11px] text-[#647087]">${p.year}</span>
            </div>
            <h3 class="font-display text-xl font-semibold mb-1.5">${p.title}</h3>
            ${p.role ? `<p class="font-mono text-[11px] text-pinkglow mb-2.5">${p.role}</p>` : ''}
            <p class="text-sm text-[#9aa4b8] leading-relaxed mb-5 flex-1">${p.shortDesc}</p>
            ${isConf
              ? `<span class="font-mono text-[11px] text-[#647087] inline-flex items-center gap-1.5">🔒 Company Property · Details Confidential</span>`
              : `<span class="text-sm font-medium text-white group-hover:text-pinkglow group-hover:translate-x-1 transition-all inline-flex items-center gap-1.5">View Case Study ↗</span>`
            }
          </div>
        </article>`;
      })
      .join('');

    // Education
    document.getElementById('educationCard').innerHTML = `
      <span class="inline-block font-mono text-[11px] uppercase tracking-[0.12em] text-pinkglow mb-3.5">Education · ${education.period}</span>
      <h3 class="font-display text-2xl font-semibold mb-1.5">${education.institution}</h3>
      <p class="text-sm text-blue-400 font-medium mb-3.5">${education.degree}</p>
      <p class="text-sm text-[#9aa4b8] leading-relaxed">${education.details}</p>`;

    // Experience
    document.getElementById('experienceList').innerHTML = experience
      .map(
        (e) => `
        <li class="relative pl-5 border-l border-white/15">
          <span class="absolute -left-[4.5px] top-1.5 w-2 h-2 rounded-full bg-magenta shadow-[0_0_10px_#ec2a86]"></span>
          <div class="flex flex-wrap justify-between gap-2 mb-1">
            <strong class="font-display text-base">${e.role}</strong>
            <span class="font-mono text-xs text-[#647087]">${e.period}</span>
          </div>
          <p class="text-sm text-[#9aa4b8]"><span class="text-white/90">${e.company}</span> — ${e.summary}</p>
        </li>`
      )
      .join('');

    // Stats
    document.getElementById('statsCard').innerHTML = profile.stats
      .map(
        (st) => `
        <div>
          <span class="font-display text-3xl md:text-4xl font-bold gradient-text" data-count="${st.value}">0</span>${st.suffix ? `<span class="font-display text-xl text-cobalt">${st.suffix}</span>` : ''}
          <span class="block mt-1.5 text-xs text-[#9aa4b8]">${st.label}</span>
        </div>`
      )
      .join('');

    // Certificates
    document.getElementById('certificatesList').innerHTML = certificates
      .map((c) => `<span class="text-sm px-4 py-2 rounded-full bg-white/[0.04] border border-white/10 text-white/90">${c}</span>`)
      .join('');

    // Skills
    document.getElementById('skillsGrid').innerHTML = skills
      .map(
        (sk) => `
        <div class="spotlight-card reveal rounded-[28px] bg-[#0e1019]/65 border border-white/10 p-7 backdrop-blur-xl">
          <div class="flex items-baseline gap-3.5 mb-5">
            <span class="font-mono text-xs text-pinkglow">${sk.index}</span>
            <h3 class="font-display text-xl font-semibold">${sk.category}</h3>
          </div>
          <div class="flex flex-wrap gap-2">
            ${sk.items.map((item) => `<span class="text-sm px-3.5 py-1.5 rounded-full bg-white/[0.045] border border-white/10 hover:border-magenta/50 hover:bg-magenta/10 transition-all">${item}</span>`).join('')}
          </div>
        </div>`
      )
      .join('');

    // Socials
    document.getElementById('socialsRow').innerHTML = socials
      .map((s) => {
        const external = s.url.startsWith('http');
        return `<a href="${s.url}" ${external ? 'target="_blank" rel="noopener noreferrer"' : ''} class="magnetic font-mono text-xs px-4 py-2 rounded-full bg-white/[0.04] border border-white/10 text-[#9aa4b8] hover:text-white hover:border-pinkglow transition-all">${s.label} ↗</a>`;
      })
      .join('');

    bindInteractiveEffects();
    applyProjectFilterAndLimit();
  }

  // ===================================================================
  // 3. INTERACTIVE EFFECTS (SPOTLIGHT, 3D TILT, REVEALS, MODAL, FILTERS)
  // ===================================================================
  function bindInteractiveEffects() {
    // Scroll reveals
    const revealObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            revealObserver.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1, rootMargin: '0px 0px -30px 0px' }
    );
    document.querySelectorAll('.reveal').forEach((el) => revealObserver.observe(el));

    // Animated counters
    const countObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const el = entry.target;
          const target = parseInt(el.dataset.count, 10);
          if (isNaN(target)) return;
          const start = performance.now();
          const tick = (now) => {
            const t = Math.min(1, (now - start) / 1100);
            el.textContent = String(Math.round(target * (1 - Math.pow(1 - t, 3))));
            if (t < 1) requestAnimationFrame(tick);
          };
          requestAnimationFrame(tick);
          countObserver.unobserve(el);
        });
      },
      { threshold: 0.4 }
    );
    document.querySelectorAll('[data-count]').forEach((el) => countObserver.observe(el));

    // Spotlight + subtle 3D perspective tilt on desktop
    const isDesktop = window.matchMedia('(pointer: fine)').matches && !prefersReducedMotion;
    document.querySelectorAll('.spotlight-card').forEach((card) => {
      card.addEventListener('mousemove', (e) => {
        const rect = card.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        card.style.setProperty('--mx', `${x}px`);
        card.style.setProperty('--my', `${y}px`);

        if (isDesktop && card.classList.contains('tilt-card')) {
          const rx = ((y / rect.height) - 0.5) * -5;
          const ry = ((x / rect.width) - 0.5) * 5;
          card.style.transform = `perspective(1000px) rotateX(${rx}deg) rotateY(${ry}deg) translateY(-4px)`;
        }
      });
      card.addEventListener('mouseleave', () => {
        if (card.classList.contains('tilt-card')) {
          card.style.transform = '';
        }
      });
    });

    // Cursor hover bindings for newly rendered cards/links
    const ring = document.querySelector('.cursor-ring');
    if (ring && window.matchMedia('(pointer: fine)').matches) {
      document.querySelectorAll('a, button, [role="button"], .magnetic').forEach((el) => {
        el.addEventListener('mouseenter', () => ring.classList.add('is-hovering'));
        el.addEventListener('mouseleave', () => ring.classList.remove('is-hovering'));
      });
    }

    // Project card clicks -> Case Study Modal (disabled for confidential company projects)
    document.querySelectorAll('.project-card').forEach((card) => {
      if (card.dataset.confidential === 'true') return;
      const slug = card.dataset.slug;
      card.addEventListener('click', () => openModal(slug));
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openModal(slug);
        }
      });
    });
  }

  // Filter Tabs + Initial 6 Projects Limit ("View All Projects" / "Show Less")
  const INITIAL_PROJECTS_LIMIT = 6;
  let activeFilter = 'all';
  let showAllProjects = false;

  const filterTabs = document.querySelectorAll('.filter-tab');
  const projectsToggleWrap = document.getElementById('projectsToggleWrap');
  const projectsToggleBtn = document.getElementById('projectsToggleBtn');
  const projectsToggleLabel = document.getElementById('projectsToggleLabel');
  const projectsToggleIcon = document.getElementById('projectsToggleIcon');

  function applyProjectFilterAndLimit() {
    const cards = Array.from(document.querySelectorAll('.project-card'));
    const matched = cards.filter((card) => {
      if (activeFilter === 'all') return true;
      const cats = (card.dataset.category || '').toLowerCase().split(/\s+/);
      return cats.includes(activeFilter);
    });

    cards.forEach((card) => card.classList.add('hidden'));

    const visibleCards = showAllProjects ? matched : matched.slice(0, INITIAL_PROJECTS_LIMIT);
    visibleCards.forEach((card) => {
      card.classList.remove('hidden');
      card.classList.add('is-visible');
    });

    const hiddenCount = matched.length - INITIAL_PROJECTS_LIMIT;
    if (projectsToggleWrap) {
      if (hiddenCount > 0) {
        projectsToggleWrap.classList.remove('hidden');
        if (projectsToggleLabel) {
          projectsToggleLabel.textContent = showAllProjects
            ? 'Show Less'
            : `View All Projects (+${hiddenCount} more)`;
        }
        if (projectsToggleIcon) {
          projectsToggleIcon.style.transform = showAllProjects ? 'rotate(180deg)' : 'rotate(0deg)';
        }
      } else {
        projectsToggleWrap.classList.add('hidden');
      }
    }
  }

  filterTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      activeFilter = tab.dataset.filter;
      showAllProjects = false;
      filterTabs.forEach((t) => {
        const active = t === tab;
        t.setAttribute('aria-selected', String(active));
        t.classList.toggle('bg-white/15', active);
        t.classList.toggle('text-white', active);
        t.classList.toggle('text-[#9aa4b8]', !active);
      });
      applyProjectFilterAndLimit();
    });
  });

  projectsToggleBtn?.addEventListener('click', () => {
    showAllProjects = !showAllProjects;
    applyProjectFilterAndLimit();
    if (!showAllProjects) {
      document.getElementById('work')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  });

  // Case Study Modal
  const modal = document.getElementById('projectModal');
  const modalGalleryWrap = document.getElementById('modalGalleryWrap');
  const modalGallery = document.getElementById('modalGallery');

  function openModal(slug) {
    const project = portfolioData?.projects?.find((p) => p.slug === slug);
    if (!project) return;

    document.getElementById('modalMeta').textContent = `${project.badge} · ${project.year}`;
    document.getElementById('modalTitle').textContent = project.title;
    document.getElementById('modalSummary').textContent = project.summary || project.shortDesc;

    // Render project images (gallery[] or coverImageUrl)
    const imgs = [];
    if (Array.isArray(project.gallery) && project.gallery.length > 0) {
      imgs.push(...project.gallery);
    } else if (project.coverImageUrl) {
      imgs.push(project.coverImageUrl);
    }

    if (imgs.length > 0) {
      modalGalleryWrap.classList.remove('hidden');
      modalGallery.innerHTML = imgs
        .map(
          (src, idx) => `
          <a href="${src}" target="_blank" rel="noopener noreferrer" class="group relative block overflow-hidden rounded-2xl border border-white/10 bg-obsidian/60 aspect-video">
            <img src="${src}" alt="${project.title} screenshot ${idx + 1}" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" loading="lazy" />
            <span class="absolute bottom-2 right-2 font-mono text-[10px] px-2 py-0.5 rounded-full bg-obsidian/75 border border-white/15 text-white/80 opacity-0 group-hover:opacity-100 transition-opacity">Open ↗</span>
          </a>`
        )
        .join('');
    } else {
      modalGalleryWrap.classList.add('hidden');
      modalGallery.innerHTML = '';
    }

    document.getElementById('modalHighlights').innerHTML = (project.highlights || [])
      .map((h) => `<li>${h}</li>`)
      .join('');
    document.getElementById('modalStack').innerHTML = (project.stack || [])
      .map((s) => `<span class="text-xs px-3 py-1 rounded-full bg-white/[0.06] border border-white/10 text-white/90">${s}</span>`)
      .join('');

    const footerBtns = [];
    if (project.githubUrl) {
      footerBtns.push(`
        <a href="${project.githubUrl}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-medium text-white bg-white/[0.07] border border-white/15 hover:border-pinkglow hover:bg-white/10 transition-all">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12z"/></svg>
          <span>View on GitHub ↗</span>
        </a>`);
    }
    if (project.liveUrl) {
      footerBtns.push(`
        <a href="${project.liveUrl}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-medium text-white bg-gradient-to-r from-magenta to-cobalt hover:opacity-95 transition-opacity">
          <span>Visit Live Site ↗</span>
        </a>`);
    }

    const modalFooter = document.getElementById('modalFooter');
    if (footerBtns.length > 0) {
      modalFooter.classList.remove('hidden');
      modalFooter.innerHTML = footerBtns.join('');
    } else {
      modalFooter.classList.add('hidden');
      modalFooter.innerHTML = '';
    }

    modal.classList.add('is-open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  }

  function closeModal() {
    modal.classList.remove('is-open');
    modal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  }

  modal.querySelectorAll('[data-close-modal]').forEach((el) => el.addEventListener('click', closeModal));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modal.classList.contains('is-open')) closeModal();
  });

  // ===================================================================
  // 4. FULL-PAGE SCROLL CHOREOGRAPHY & CURSOR
  // ===================================================================
  const bgScrollScrim = document.getElementById('bgScrollScrim');

  function onScroll() {
    const scrollY = window.scrollY || window.pageYOffset;
    const maxDocScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const docProgress = Math.max(0, Math.min(1, scrollY / maxDocScroll));

    scrollProgress.style.width = `${docProgress * 100}%`;
    navbar.classList.toggle('is-scrolled', scrollY > 40);
    if (scrollCue) scrollCue.style.opacity = scrollY > 80 ? '0' : '1';

    // Keep portrait crystal clear in hero, gently veil lower sections so glass cards stay legible over live frames
    if (bgScrollScrim) {
      const veil = Math.min(0.65, Math.max(0, (scrollY - window.innerHeight * 0.3) / (window.innerHeight * 0.7)));
      bgScrollScrim.style.opacity = String(veil);
    }

    // Scrub all 192 frames smoothly across the entire website scroll
    if (!autoplay) targetFrame = docProgress * (FRAME_COUNT - 1);
  }

  function animationLoop() {
    if (autoplay && !prefersReducedMotion) {
      targetFrame += autoplayDir * 0.45;
      if (targetFrame >= FRAME_COUNT - 1) { targetFrame = FRAME_COUNT - 1; autoplayDir = -1; }
      else if (targetFrame <= 0) { targetFrame = 0; autoplayDir = 1; }
    }

    const ease = prefersReducedMotion ? 1 : 0.14;
    currentFrame += (targetFrame - currentFrame) * ease;
    if (Math.abs(targetFrame - currentFrame) < 0.02) currentFrame = targetFrame;

    const idx = Math.round(currentFrame);
    drawFrame(idx);
    if (frameCounter) frameCounter.textContent = `${String(idx + 1).padStart(3, '0')} / ${FRAME_COUNT}`;
    requestAnimationFrame(animationLoop);
  }

  // Custom Cursor
  const dot = document.querySelector('.cursor-dot');
  const ring = document.querySelector('.cursor-ring');
  let mx = -100, my = -100, rx = -100, ry = -100;
  if (window.matchMedia('(pointer: fine)').matches && dot && ring) {
    document.addEventListener('mousemove', (e) => {
      mx = e.clientX; my = e.clientY;
      dot.style.opacity = '1'; ring.style.opacity = '1';
      dot.style.transform = `translate(${mx}px, ${my}px) translate(-50%, -50%)`;
    });
    const cursorLoop = () => {
      rx += (mx - rx) * 0.16; ry += (my - ry) * 0.16;
      ring.style.transform = `translate(${rx}px, ${ry}px) translate(-50%, -50%)`;
      requestAnimationFrame(cursorLoop);
    };
    requestAnimationFrame(cursorLoop);
  }

  // ===================================================================
  // 5. ACTIONS (AUTOPLAY, CV, CONTACT FORM, COPY EMAIL, MOBILE MENU)
  // ===================================================================
  const toast = document.getElementById('toast');
  let toastTimer = null;
  function showToast(msg) {
    toast.textContent = msg;
    toast.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('is-visible'), 2800);
  }

  autoplayToggle?.addEventListener('click', () => {
    autoplay = !autoplay;
    autoplayToggle.setAttribute('aria-pressed', String(autoplay));
    autoplayLabel.textContent = autoplay ? 'Pause Bg' : 'Auto-Play Bg';
    autoplayDot.classList.toggle('bg-pinkglow', autoplay);
    autoplayDot.classList.toggle('shadow-[0_0_10px_#ff5ca8]', autoplay);
    autoplayDot.classList.toggle('bg-[#9aa4b8]', !autoplay);
    showToast(autoplay ? 'Ambient frame playback enabled' : 'Scroll-linked playback active');
  });

  document.getElementById('cvBtn')?.addEventListener('click', () => {
    const url = portfolioData?.profile?.cvUrl;
    if (url && url.startsWith('http')) {
      window.open(url, '_blank', 'noopener');
    } else {
      showToast('Place your PDF in frontend/public/cv/ or upload via Admin later');
    }
  });

  const contactForm = document.getElementById('contactForm');
  const contactSubmit = document.getElementById('contactSubmit');
  contactForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(contactForm);
    contactSubmit.disabled = true;
    const label = contactSubmit.querySelector('span');
    const orig = label.textContent;
    label.textContent = 'Sending...';
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: fd.get('name'), email: fd.get('email'), message: fd.get('message') })
      });
      const data = await res.json();
      if (res.ok && data.ok) { showToast(data.message); contactForm.reset(); }
      else showToast(data.error || 'Could not send message.');
    } catch {
      showToast('Server connection error. Make sure Node backend is running.');
    } finally {
      contactSubmit.disabled = false;
      label.textContent = orig;
    }
  });

  const copyEmailBtn = document.getElementById('copyEmailBtn');
  copyEmailBtn?.addEventListener('click', async () => {
    const email = copyEmailBtn.dataset.email || 'sithara@yourdomain.com';
    try { await navigator.clipboard.writeText(email); showToast(`Copied: ${email}`); }
    catch { showToast(`Email: ${email}`); }
  });

  const mobileMenuBtn = document.getElementById('mobileMenuBtn');
  const mobileDrawer = document.getElementById('mobileDrawer');
  mobileMenuBtn?.addEventListener('click', () => {
    const open = mobileDrawer.classList.toggle('is-open');
    mobileMenuBtn.setAttribute('aria-expanded', String(open));
    mobileDrawer.setAttribute('aria-hidden', String(!open));
    document.body.style.overflow = open ? 'hidden' : '';
  });
  mobileDrawer?.querySelectorAll('a').forEach((a) => {
    a.addEventListener('click', () => {
      mobileDrawer.classList.remove('is-open');
      mobileMenuBtn.setAttribute('aria-expanded', 'false');
      mobileDrawer.setAttribute('aria-hidden', 'true');
      document.body.style.overflow = '';
    });
  });

  document.getElementById('currentYear').textContent = String(new Date().getFullYear());

  // ===================================================================
  // 6. INTERACTIVE DUAL-SIDE DOT MATRIX ANIMATION (MAGENTA / COBALT)
  // ===================================================================
  const dotCanvas = document.getElementById('dotMatrixCanvas');
  const dotCtx = dotCanvas ? dotCanvas.getContext('2d') : null;
  let dotCols = [];
  let dotW = 0;
  let dotH = 0;

  function resizeDotMatrix() {
    if (!dotCanvas || !dotCtx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    dotW = window.innerWidth;
    dotH = window.innerHeight;
    dotCanvas.width = Math.floor(dotW * dpr);
    dotCanvas.height = Math.floor(dotH * dpr);
    dotCanvas.style.width = `${dotW}px`;
    dotCanvas.style.height = `${dotH}px`;
    dotCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Precompute side-flank dot positions (strictly left 0-31% & right 69-100% so center portrait stays crystal clear)
    dotCols = [];
    const spacing = dotW < 768 ? 26 : 22;
    const leftEdge = dotW * 0.31;
    const rightEdge = dotW * 0.69;

    for (let x = spacing * 0.5; x < dotW; x += spacing) {
      let side = null;
      let edgeWeight = 0;

      if (x < leftEdge) {
        side = 'left';
        edgeWeight = Math.pow(1 - x / leftEdge, 1.35);
      } else if (x > rightEdge) {
        side = 'right';
        edgeWeight = Math.pow((x - rightEdge) / (dotW - rightEdge), 1.35);
      } else {
        continue;
      }

      const colIdx = Math.round(x / spacing);
      for (let y = spacing * 0.5; y < dotH; y += spacing) {
        const vNorm = y / dotH;
        const vMask = Math.sin(Math.PI * Math.min(1, Math.max(0, vNorm)));
        const rowIdx = Math.round(y / spacing);
        const seed = Math.sin(colIdx * 12.9898 + rowIdx * 78.233) * 43758.5453;
        const phase = (seed - Math.floor(seed)) * Math.PI * 2;
        dotCols.push({ x, y, colIdx, rowIdx, side, weight: edgeWeight * (0.35 + 0.65 * vMask), phase });
      }
    }
  }

  function drawDotMatrix(now) {
    if (!dotCtx || dotCols.length === 0) return;
    dotCtx.clearRect(0, 0, dotW, dotH);

    const t = prefersReducedMotion ? 0 : now * 0.001;
    const hasCursor = mx > -50 && my > -50;
    const hoverRadiusSq = 155 * 155;

    for (let i = 0; i < dotCols.length; i++) {
      const d = dotCols[i];

      const dir = d.side === 'left' ? 1 : -1;
      const wave =
        Math.sin(d.colIdx * 0.32 * dir - t * 1.35 + d.rowIdx * 0.18) * 0.5 + 0.5;
      const pulse =
        Math.sin(d.rowIdx * 0.24 - t * 2.1 + d.phase) * 0.5 + 0.5;
      const spark = pulse > 0.92 ? (pulse - 0.92) * 8 : 0;

      let boost = 0;
      if (hasCursor) {
        const dx = d.x - mx;
        const dy = d.y - my;
        const distSq = dx * dx + dy * dy;
        if (distSq < hoverRadiusSq) {
          boost = 1 - Math.sqrt(distSq) / 155;
        }
      }

      const intensity = Math.min(1, (0.14 + wave * 0.36 + spark * 0.55 + boost * 0.75) * d.weight);
      if (intensity < 0.03) continue;

      const radius = 1.05 + wave * 0.85 + spark * 0.9 + boost * 1.65;

      const rgb =
        d.side === 'left'
          ? (spark > 0.2 || boost > 0.35 ? '255, 110, 185' : '236, 42, 134')
          : (spark > 0.2 || boost > 0.35 ? '125, 190, 255' : '59, 130, 246');

      dotCtx.beginPath();
      dotCtx.arc(d.x, d.y, radius, 0, Math.PI * 2);
      dotCtx.fillStyle = `rgba(${rgb}, ${intensity.toFixed(3)})`;
      dotCtx.fill();
    }
  }

  function dotMatrixLoop(now) {
    drawDotMatrix(now);
    requestAnimationFrame(dotMatrixLoop);
  }

  // ===================================================================
  // BOOT: FETCH DYNAMIC DATA + START CANVAS & DOT MATRIX
  // ===================================================================
  window.addEventListener('resize', () => {
    resizeCanvas();
    resizeDotMatrix();
  });
  window.addEventListener('scroll', onScroll, { passive: true });
  resizeCanvas();
  resizeDotMatrix();
  initFrameSequence();
  onScroll();
  animationLoop();
  requestAnimationFrame(dotMatrixLoop);

  fetch('/api/portfolio')
    .then((r) => r.json())
    .then(hydratePortfolio)
    .catch((err) => {
      console.error('Failed to hydrate portfolio:', err);
      showToast('Could not load /api/portfolio');
    });
})();
