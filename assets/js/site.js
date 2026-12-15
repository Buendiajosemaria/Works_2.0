// Project sidebar, case sheets, collapsible projects, showreel, contact form. No dependencies.
(() => {
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;

  // The films' case sheets (from the theatre's Project details) and the theatre itself.
  const projects = [
    {
      slug: 'aston-martin', title: 'Aston Martin', discipline: 'Fluid simulation', context: 'Personal project',
      vimeo: '1167886315', poster: 'assets/video/aston-preview.jpg', tag: '01',
      text: 'Personal project; 30s motorsport homage exploring aerodynamics through fluid simulation. 644k poly vehicle model fully rigged and animated across Embergen and Blender. Rendered at 3840×2160 in Blender Cycles.',
      tools: 'Rigging → fluid sim → texturing → lighting → rendering → post production. Blender, Embergen, Cycles.'
    },
    {
      slug: 'andrea-lounge-chair', title: 'Andrea Lounge Chair', discipline: 'Product visualization', context: 'Recreation in two weeks',
      vimeo: '943452326', tag: '02',
      text: 'Recreation of the Andrea Lounge Chair by Claesson Koivisto Rune. 4 sequences across 6 camera angles. Hair simulation with 50K+ strands for fabric detail. Rendered at 3840×2160 in Blender Cycles. Turnaround: 2 weeks.',
      tools: 'Blender, hair simulation, Cycles.'
    },
    {
      slug: 'xo-archviz', title: 'XO Archviz', discipline: 'Architectural visualization', context: 'Own studio, Quito, 2023–2024',
      vimeo: '939863488', poster: 'assets/img/strips/xo-1920.webp', tag: '03',
      text: 'Co-founded boutique archviz studio in Quito, Ecuador (2023–2024). Converted CAD data into a detailed 5-story mixed-use building. 23 interior spaces, 6 exterior angles. 42 final deliverables across 3 client projects.',
      tools: 'CAD → Houdini → UE5 Blueprints → final render.'
    },
    {
      slug: 'kara-solar', title: 'Kara Solar · Wiñajai', discipline: 'Post-production & CG', context: 'Kara Solar (NGO), remote, 2021–22',
      vimeo: '1252570304', link: 'https://karasolar.com/', poster: 'assets/img/strips/kara-1920.webp', tag: '04',
      hook: 'Wiñajai: one word that means both “welcome” and “I am arriving.”',
      text: 'Kara Solar started with the Achuar of Ecuador, who run their own fleet of solar river boats. Now it’s taking that model to Indigenous partners on three continents. Wiñajai is one of a series of regionalized shorts that introduce new communities to the program in the Achuar’s own voice. I took the live footage through the whole post-production process and created every CG shot.',
      process: [
        '<b>Map.</b> Rebuilt the Achuar village of Sharamentsa from drone LiDAR maps for the opening top-down flyover.',
        '<b>Globe.</b> One continuous camera move rises from the village, up through the clouds and into orbit, then traces light paths to each new territory: Wampis (Peru), Ayari (Brazil), Tapanahony (Suriname) and Malaita (Solomon Islands).',
        '<b>Boat.</b> Turned the solar boat’s CAD models into a render-ready asset and sailed it through a CG mangrove lagoon in Malaita.',
        '<b>Integrate.</b> Cut about 50 seconds of CG into the documentary footage so the move from real river to planet and back plays as one journey.'
      ],
      tools: 'Unreal Engine · drone LiDAR · CAD → render-ready asset · compositing · post-production. 2:05.'
    },
    {
      slug: 'auditiva', title: 'AUDITIVA', discipline: 'Real-time audiovisual', context: 'TouchDesigner × Unreal Engine',
      vimeo: '939834458', poster: 'assets/video/auditiva-td.jpg', tag: '05',
      text: 'Driftwood overgrowing with leaves and flowers, rendered out of Unreal Engine as an EXR image sequence. A 100+ node TouchDesigner network plays that sequence live and reacts to 48 kHz audio at 60 fps: the analysis of the sound drives how the frames move, mirror and displace.',
      tools: 'Unreal Engine → EXR sequence → TouchDesigner (audio analysis, 100+ nodes) → real-time output.'
    }
  ];
  const showreel = {
    slug: 'showreel', title: 'Showreel', discipline: 'Selected work', context: '3D and post production',
    youtube: 'KkAI6kBD7p8', poster: 'assets/video/reel-fallback.jpg',
    text: 'Intention creates presence. Converting ideas to images, working internationally.', tools: ''
  };
  // AI evaluation roles. Wording and numbers follow the CV; nothing here beyond what it states.
  const ai = [
    {
      slug: 'spacex-super-intelligence', title: 'SpaceX Super Intelligence', short: 'SpaceX SI',
      discipline: 'AI Tutor, Image (contractor)', context: '04/2026 – present', period: '2026 – now',
      text: 'Trains and evaluates Grok models across image, video, audio and 3D/interactive at SpaceX Super Intelligence (formerly xAI): 5,700+ tasks over 700+ hours of logged task time in 1,400+ evaluation queues. Remote, Starbase, Texas.',
      bullets: [
        'Trained and evaluated Grok models in 4 modalities (image, video, audio and 3D/interactive), submitting 5,700+ tasks over 700+ hours of logged task time in 1,400+ evaluation queues, including blind side-by-side comparisons against competitor models.',
        'Rated generated and edited images and video on 8 criteria: visual quality, composition, motion quality, motion engagement, prompt adherence, subject consistency, audio quality and sync, and voice consistency. Wrote justifications tied to specific frames and timestamps for use as training data.',
        'Hold the Express Lane badge for P0 (top-priority) video evaluations, which require watching every video in full with sound and citing concrete moments. Also rated long-form agent-generated videos of 16–180 seconds.',
        'Applied 6+ years of film production and post-production experience to video understanding: wrote shot-level annotations of camera movement, camera angle, shot depth and depth of field, and audited AI-generated captions describing edits between source and target videos. Caught errors such as handheld footage labeled as a static camera.',
        'Evaluated a speech-to-speech voice model against a competitor in spoken conversations of 4+ turns, rating transcription, pronunciation, accent, content and naturalness. Transcribed film-clip dialogue with speaker attribution, millisecond timestamps, and non-speech sounds.',
        'Judged 307 Grok-generated 3D assets, animations and playable game prototypes on graphics, playability, quality of life and audio. For image-to-3D, scored shape and texture fidelity (thin parts, holes, floating geometry, baked-in lighting) as one of 3 blind raters per item.'
      ],
      tools: 'Multimodal model evaluation, side-by-side preference rating, speech and audio evaluation, 3D asset evaluation, shot-level video annotation.'
    },
    {
      slug: 'alignerr', title: 'Alignerr', discipline: 'AI Data Analyst (contractor)', context: '03/2025 – 04/2026', period: '2025 – 2026',
      text: 'Evaluated and annotated multimedia content for generative and analytical AI, including AI evaluation for Netflix. Remote, Fremont, California.',
      bullets: [
        'Evaluated and annotated multimedia content in 50+ projects, focusing on temporal structure, narrative flow, and visual composition to inform generative and analytical AI performance.',
        'Identified key visual attributes across frames and sequences for research-driven initiatives advancing AI visual understanding.'
      ],
      tools: 'Multimedia content annotation, video understanding, training data curation, Labelbox.'
    },
    {
      slug: 'outlier', title: 'Outlier', discipline: 'AI Data Analyst (contractor)', context: '10/2024 – 04/2026', period: '2024 – 2026',
      text: 'Created training data and rated model outputs across business, advertising and creative domains, including RLHF training data for Meta, multimodal evaluation for OpenAI and voice data generation for xAI. Remote, Oakland, California.',
      bullets: [
        'Created and organized training data across business, advertising, and creative domains; wrote and refined prompts and model responses to improve output accuracy.',
        'Assessed model outputs for factuality, relevance and quality, providing structured feedback to strengthen AI understanding and generation capabilities as part of an international team.'
      ],
      tools: 'RLHF, prompt engineering, response writing and rating, training data curation.'
    }
  ];
  ai.forEach(a => { a.group = ai; });
  projects.forEach(p => { p.group = projects; });
  const bySlug = Object.fromEntries([...projects, ...ai, showreel].map(p => [p.slug, p]));

  /* ---------- AI evaluation ---------- */
  const aiList = document.querySelector('[data-ai]');
  aiList.innerHTML = ai.map(a => `
    <li>
      <a class="row" href="#${a.slug}" data-slug="${a.slug}">
        <span class="row-title">${a.title}</span>
        <span class="row-discipline">${a.discipline.replace(' (contractor)', '')}</span>
        <span class="row-context">${a.period}</span>
      </a>
    </li>`).join('');

  /* The Alignerr card's bust (≈50 KB) loads as the section comes near, so the first hover has it. */
  if (window.AsciiCards && AsciiCards.preload && 'IntersectionObserver' in window) {
    const near = new IntersectionObserver(entries => {
      if (entries.some(e => e.isIntersecting)) { AsciiCards.preload(); near.disconnect(); }
    }, { rootMargin: '600px 0px' });
    near.observe(document.querySelector('#ai'));
  }

  /* Hover: an ASCII motion card with the role's highlights trails the cursor (fine pointers). */
  const asciiBox = document.querySelector('[data-ascii-preview]');
  if (finePointer && window.AsciiCards) {
    const card = AsciiCards.mount(asciiBox.querySelector('canvas'));
    card.fit(innerWidth > 1700 ? 14 : innerWidth > 1240 ? 13 : 12);
    let x = 0, y = 0, tx = 0, ty = 0, raf = 0, active = null;
    const move = () => {
      x += (tx - x) * 0.18; y += (ty - y) * 0.18;
      asciiBox.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.3 ? requestAnimationFrame(move) : 0;
    };
    aiList.addEventListener('pointermove', e => {
      const w = asciiBox.offsetWidth, h = asciiBox.offsetHeight;
      tx = e.clientX + 28; ty = Math.min(Math.max(12, e.clientY - h / 2), innerHeight - h - 12);
      if (tx + w > innerWidth - 16) tx = e.clientX - w - 28;
      if (!active) { x = tx; y = ty; }
      if (!raf) raf = requestAnimationFrame(move);
    });
    aiList.addEventListener('pointerover', e => {
      const row = e.target.closest('.row'); if (!row || row.dataset.slug === active) return;
      active = row.dataset.slug;
      card.show(active);
      asciiBox.classList.add('is-visible');
    });
    aiList.addEventListener('pointerleave', () => { active = null; asciiBox.classList.remove('is-visible'); setTimeout(() => { if (!active) card.hide(); }, 240); });
  }

  /* ---------- Case sheet ---------- */
  const sheet = document.querySelector('[data-case]');
  const $ = s => sheet.querySelector(s);
  let current = null, opener = null;

  let sheetCard = null;
  const media = p => {
    if (p.bullets) return `<canvas class="ascii-canvas" aria-hidden="true"></canvas>`;
    if (p.youtube) return `<iframe src="https://www.youtube-nocookie.com/embed/${p.youtube}?autoplay=1&rel=0&modestbranding=1&playsinline=1" title="${p.title}" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe>`;
    if (p.vimeo) return `<iframe src="https://player.vimeo.com/video/${p.vimeo}?autoplay=1&dnt=1&color=ededed&title=0&byline=0&portrait=0" title="${p.title}" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe>`;
    return `<figure class="case-still"><img src="${p.poster}" alt="The Kara Solar boat in the site's real-time scene"><a class="btn" href="${p.link}" target="_blank" rel="noopener">Visit Kara Solar <span aria-hidden="true">↗</span><span class="visually-hidden"> (opens in a new tab)</span></a></figure>`;
  };

  const openCase = (slug, fromHash) => {
    const p = bySlug[slug]; if (!p) return;
    current = p;
    const isAI = !!p.bullets;
    const labels = isAI ? ['Company', 'Role', 'Period'] : ['Project', 'Discipline', 'Context'];
    sheet.querySelectorAll('[data-case-label]').forEach((el, i) => { el.textContent = labels[i]; });
    $('[data-case-tools-label]').textContent = isAI ? 'Skills' : 'Pipeline & tools';
    const list = $('[data-case-list]');
    const items = p.bullets || p.process;
    list.hidden = !items;
    list.querySelector('.mono').textContent = isAI ? 'What I did' : 'Process';
    list.querySelector('ul').innerHTML = items ? items.map(b => `<li>${b}</li>`).join('') : '';
    $('[data-case-title]').textContent = p.title;
    $('[data-case-discipline]').textContent = p.discipline;
    $('[data-case-context]').textContent = p.context;
    $('[data-case-text]').textContent = p.text;
    const hook = $('[data-case-hook]');
    hook.textContent = p.hook || ''; hook.hidden = !p.hook;
    const out = $('[data-case-link]');
    out.hidden = !p.link; if (p.link) out.href = p.link;
    $('[data-case-tools]').textContent = p.tools;
    $('[data-case-tools]').parentElement.hidden = !p.tools;
    const group = p.group || [], i = group.indexOf(p);
    $('[data-case-count]').textContent = i >= 0 ? `${i + 1} / ${group.length}` : '';
    $('[data-case-next]').hidden = i < 0;
    $('[data-case-next]').textContent = isAI ? 'Next role' : 'Next project';
    $('[data-case-media]').classList.toggle('is-still', !!p.link && !p.vimeo);
    $('[data-case-media]').classList.toggle('is-ascii', isAI);
    if (sheetCard) { sheetCard.hide(); sheetCard = null; }
    $('[data-case-media]').innerHTML = media(p);
    if (isAI && window.AsciiCards) {
      const box = $('[data-case-media]');
      sheetCard = AsciiCards.mount(box.querySelector('canvas'));
      const avail = Math.min(box.clientWidth || innerWidth, 860) - 32;
      sheetCard.fit(Math.max(8, Math.min(16, Math.floor(avail / (sheetCard.cols * 0.6)))));
      sheetCard.show(p.slug);
    }
    if (!sheet.open) { opener = fromHash ? null : document.activeElement; sheet.showModal(); }
    sheet.scrollTop = 0;
    if (location.hash !== '#' + slug) history.replaceState(null, '', '#' + slug);
  };
  const closeCase = () => sheet.open && sheet.close();

  sheet.addEventListener('close', () => {
    if (sheetCard) { sheetCard.hide(); sheetCard = null; }
    setTimeout(() => { if (!sheet.open) $('[data-case-media]').innerHTML = ''; }, 280);
    if (location.hash && bySlug[location.hash.slice(1)]) history.replaceState(null, '', location.pathname + location.search);
    if (opener && opener.focus) opener.focus();
  });
  $('[data-close]').addEventListener('click', closeCase);
  sheet.addEventListener('click', e => { if (e.target === sheet) closeCase(); });
  $('[data-case-next]').addEventListener('click', () => {
    const group = current.group, i = group.indexOf(current);
    openCase(group[(i + 1) % group.length].slug);
  });

  let crawlLayout = () => {};
  /* ---------- Crawl: the pinned sections slow to a crawl but never stop ----------
     Each 3D stage and AUDITIVA used to pin dead still while you scrolled through it. Now its pin
     keeps moving up: at normal speed as it arrives, easing down to 4% of the scroll over about a
     third of a screen, crawling, then easing back up as it leaves. The pin is taller than the
     screen by the distance it crawls (S), so nothing shows beneath it, and the section gives that
     distance back (negative margin) so the next one follows straight on.
     Browsers with scroll-driven animations run it on the compositor (no lag behind the scroll): the
     pinned stretch is the section's view timeline from `cover <screen height>` for T pixels.
     Others update it on scroll. */
  (() => {
    const items = [...document.querySelectorAll('[data-stage], [data-auditiva]')]
      .map(sec => ({ sec, pin: sec.querySelector('.stage-pin, .aud-pin'), name: sec.id.replace(/\W/g, '') }));
    if (reduceMotion || !items.length) return;
    const K = 0.04;
    // Distance travelled at progress p (0..1 through the pinned stretch), in units of that stretch.
    const F = (p, r) => {
      const a = Math.min(p / r, 1), b = Math.max(0, (p - 1 + r) / r);
      return K * p + (1 - K) * r / 3 * (1 - (1 - a) ** 3 + b ** 3);
    };
    const css = 'CSS' in window && CSS.supports('animation-timeline: view()');
    const style = document.createElement('style');
    document.head.append(style);
    const layout = () => {
      const vh = innerHeight;
      let rules = '';
      for (const it of items) {
        if (it.sec.classList.contains('is-fallback') || (it.sec.hasAttribute('data-collapsible') && !it.sec.classList.contains('is-open'))) {
          Object.assign(it.pin.style, { height: '', transform: '', animation: '' });
          it.sec.style.marginBottom = ''; it.sec.style.removeProperty('--crawl'); it.sec.style.removeProperty('--settle'); it.sec.style.removeProperty('--drift'); delete it.sec.dataset.crawl; it.T = 0;
          continue;
        }
        const span = it.sec.offsetHeight - vh;
        it.r = Math.min(0.3, (vh * 0.3) / span);
        const F1 = F(1, it.r);
        it.S = (F1 * span) / (1 + F1);
        it.T = span - it.S;
        it.pin.style.height = `${vh + it.S}px`;
        it.sec.style.marginBottom = `${-it.S}px`;
        it.sec.style.setProperty('--crawl', `${it.S}px`);
        // How far the pin has moved up by the middle of its crawl: the project's layout is drawn
        // that much lower, so it sits where it was designed while you read it.
        it.sec.style.setProperty('--settle', `${(F(0.5, it.r) * it.T).toFixed(1)}px`);
        // ...and it keeps creeping up by twice this over the crawl: the foot starts where it was
        // designed when the crawl begins, and the model window is shortened to match.
        it.sec.style.setProperty('--drift', `${((F(0.5, it.r) - F(it.r, it.r)) * it.T).toFixed(1)}px`);
        it.sec.dataset.crawl = it.S.toFixed(2);
        if (css) {
          let kf = '';
          for (let i = 0; i <= 40; i++) kf += `${(i * 2.5).toFixed(1)}%{transform:translate3d(0,${(-F(i / 40, it.r) * it.T).toFixed(2)}px,0)}`;
          const n = it.name, id = CSS.escape(it.sec.id);
          rules += `@keyframes crawl-${n}{${kf}}#${id}{view-timeline:--crawl-${n} block}` +
            `#${id}>.stage-pin,#${id}>.aud-pin{animation:crawl-${n} linear both;animation-timeline:--crawl-${n};animation-range:cover ${vh}px cover ${(vh + it.T).toFixed(2)}px}`;
        }
      }
      style.textContent = rules;
      update();
    };
    const update = () => {
      if (css) return;
      for (const it of items) {
        if (!it.T) continue;
        const p = Math.min(1, Math.max(0, -it.sec.getBoundingClientRect().top / it.T));
        it.pin.style.transform = p > 0 ? `translate3d(0,${(-F(p, it.r) * it.T).toFixed(2)}px,0)` : '';
      }
    };
    if (!css) addEventListener('scroll', update, { passive: true });
    addEventListener('resize', layout);
    // A stage that falls back (no WebGL) loses its pin, so lay out again when that happens.
    const fallbacks = () => items.map(it => `${it.sec.classList.contains('is-fallback')}${it.sec.classList.contains('is-open')}`).join();
    let seen = fallbacks();
    const mo = new MutationObserver(() => { const now = fallbacks(); if (now !== seen) { seen = now; layout(); } });
    items.forEach(it => mo.observe(it.sec, { attributes: true, attributeFilter: ['class'] }));
    layout();
    crawlLayout = () => { seen = fallbacks(); layout(); };
  })();


  /* ---------- Projects open and close themselves as you scroll ----------
     Each project is a strip (its still, its first line) until you scroll down to it: as the
     strip comes up into the lower part of the screen it opens in place, fading in (the crawl lays
     it out, the page below moves down, nothing above moves); scrolling back up, once its top has
     dropped back to the bottom of the screen, it folds back into its strip. Running is separate from open: a project runs
     ('stage:open': stage.js boots its 3D, auditiva.js loads its frames) while it is on or near the
     screen, including the strip coming up next, which loads unseen so it's ready the moment it
     opens; beyond that it stops and frees what it holds ('stage:close'). Phones hold two at once
     (the one on screen and the next), wider screens three. New ones start once the scroll pauses,
     so loading never stutters the scroll, except the one you're looking at. A project you jumped
     over opens unseen, keeping the screen where it is. The strip's Open and the ✕ in the foot still
     work; one closed with ✕ stays closed until it has left the screen. Links (#s-…: hero, sidebar,
     clients, address bar) open the project and go to it; the strips they pass stay shut until the
     scroll settles. */
  const sections = [...document.querySelectorAll('[data-collapsible]')];
  let openPage = () => false;
  const scrollToTop = (el, smooth) => scrollTo({ top: el.getBoundingClientRect().top + scrollY, behavior: smooth && !reduceMotion ? 'smooth' : 'auto' });
  const awake = new Set(), held = new Set(), primed = new Set();
  const isOpen = sec => sec.classList.contains('is-open');
  const wake = sec => { if (!awake.has(sec)) { awake.add(sec); sec.dispatchEvent(new CustomEvent('stage:open')); } };
  const sleep = sec => { if (awake.delete(sec)) sec.dispatchEvent(new CustomEvent('stage:close')); };
  const pageFor = sec => document.querySelector(`[data-project][data-for="${sec.id}"]`);
  const setOpen = (sec, on) => {
    if (isOpen(sec) === on) return;
    if (!on) { const pg = pageFor(sec); if (pg && !pg.hidden) pg.hidden = true; }
    sec.classList.toggle('is-open', on);
    if (on && !reduceMotion) { sec.classList.remove('is-entering'); void sec.offsetWidth; sec.classList.add('is-entering'); }
    sec.querySelector('[data-stage-open]').setAttribute('aria-expanded', String(on));
    crawlLayout();
    sec.dispatchEvent(new CustomEvent(on ? 'stage:shown' : 'stage:hidden'));
  };
  // Opening something that reaches above the screen: hold the view still while it grows.
  const expand = (sec, r) => {
    let next = sec.nextElementSibling;
    while (next && next.hidden) next = next.nextElementSibling;
    const before = next ? next.getBoundingClientRect().top : 0;
    setOpen(sec, true);
    if (r.top < 0 && next) { const d = next.getBoundingClientRect().top - before; if (d) scrollBy(0, d); }
  };
  // Its stills load ahead, so a strip never opens onto black.
  const prime = sec => { if (!primed.has(sec)) { primed.add(sec); sec.querySelectorAll('img[loading="lazy"]').forEach(img => { img.loading = 'eager'; }); } };
  const maxAwake = () => matchMedia('(max-width: 1023px), (pointer: coarse)').matches ? 2 : 3;
  let jumping = false, ticking = false, lastScroll = 0, idleTimer = 0;
  const tick = (idle = false) => {
    ticking = false;
    const H = innerHeight;
    for (const sec of sections) {
      const r = sec.getBoundingClientRect();
      if (held.has(sec) && (r.top > H || r.bottom < 0)) held.delete(sec);
      if (r.top < H * 2.5 && r.bottom > -H) prime(sec);
      if (jumping) continue;
      if (!isOpen(sec)) { if (!held.has(sec) && r.top < H * 0.85) expand(sec, r); }
      else if (r.top > H * 0.9) setOpen(sec, false);
    }
    // Which to run: open ones by how much of them is on screen, then the strips coming up next.
    const ranked = sections.map(sec => {
      const r = sec.getBoundingClientRect();
      if (isOpen(sec)) return r.bottom > -H * 0.5 && r.top < H * 1.5 ? { sec, score: H + Math.min(H, r.bottom) - Math.max(0, r.top), urgent: Math.min(H, r.bottom) - Math.max(0, r.top) > H * 0.25 } : null;
      return r.top >= 0 && r.top < H * 1.3 ? { sec, score: H - r.top, urgent: false } : null;
    }).filter(Boolean).sort((x, y) => y.score - x.score);
    const max = maxAwake();
    const keep = ranked.slice(0, max);
    const keepSet = new Set(keep.map(k => k.sec));
    if (idle) {
      [...awake].forEach(sec => { if (!keepSet.has(sec)) sleep(sec); });
      keep.forEach(k => wake(k.sec));
    } else {
      // Mid-scroll, only what's on screen starts (making room if it must); the rest waits for a pause.
      keep.filter(k => k.urgent && !awake.has(k.sec)).forEach(k => {
        const spare = [...awake].filter(sec => !keepSet.has(sec));
        while (awake.size >= max && spare.length) sleep(spare.pop());
        wake(k.sec);
      });
    }
  };
  const queue = () => { if (!ticking) { ticking = true; requestAnimationFrame(() => tick(false)); } };
  const idleCheck = () => {
    const quiet = performance.now() - lastScroll;
    if (quiet >= 160) { idleTimer = 0; if (!jumping) tick(true); } else idleTimer = setTimeout(idleCheck, 170 - quiet);
  };
  const onScroll = () => { lastScroll = performance.now(); queue(); if (!idleTimer) idleTimer = setTimeout(idleCheck, 170); };
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll);
  // A jump to a project: the strips it passes stay shut until the scroll has settled.
  const settle = () => {
    let last = -1, still = 0;
    const check = () => {
      if (Math.abs(scrollY - last) < 1) still++; else still = 0;
      last = scrollY;
      if (still >= 6) { jumping = false; tick(true); } else requestAnimationFrame(check);
    };
    requestAnimationFrame(check);
  };
  const openProject = (sec, { smooth = true } = {}) => {
    held.delete(sec);
    jumping = true;
    setOpen(sec, true);
    [...awake].forEach(s => { if (s !== sec) sleep(s); });
    wake(sec);
    scrollToTop(sec, smooth);
    settle();
  };
  const closeProject = sec => { held.add(sec); setOpen(sec, false); };
  sections.forEach(sec => {
    sec.querySelector('[data-stage-open]').addEventListener('click', () => openProject(sec));
    sec.querySelector('[data-stage-close]')?.addEventListener('click', () => {
      closeProject(sec);
      const head = sec.querySelector('[data-stage-open]');
      scrollToTop(sec, false);
      head.focus({ preventScroll: true });
    });
  });
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#s-"]');
    const sec = a && document.getElementById(a.getAttribute('href').slice(1));
    if (!sec || !sec.hasAttribute('data-collapsible')) return;
    e.preventDefault();
    history.replaceState(null, '', a.getAttribute('href'));
    openProject(sec);
  });
  /* ---------- Project pages: below each film ----------
     Clicking a film (or Project page in its foot) opens the project's page right below the
     project and goes to it; one page is open at a time. Back to the film closes it and returns to
     the top of the project. A page folds away with its project. #<slug> links open it. */
  const pages = new Map([...document.querySelectorAll('[data-project]')].map(pg => [pg.dataset.project, pg]));
  const headerOffset = () => (document.querySelector('.bar')?.offsetHeight || 0) + 8;
  openPage = (slug, { smooth = true } = {}) => {
    const page = pages.get(slug);
    if (!page) return false;
    const sec = document.getElementById(page.dataset.for);
    pages.forEach(pg => { if (pg !== page) pg.hidden = true; });
    if (sec) { held.delete(sec); setOpen(sec, true); }
    if (page.hidden) {
      page.hidden = false;
      if (!reduceMotion) { page.classList.remove('is-entering'); void page.offsetWidth; page.classList.add('is-entering'); }
    }
    crawlLayout();
    jumping = true;
    scrollTo({ top: page.getBoundingClientRect().top + scrollY - headerOffset(), behavior: smooth && !reduceMotion ? 'smooth' : 'auto' });
    settle();
    if (location.hash !== '#' + slug) history.replaceState(null, '', '#' + slug);
    const hook = page.querySelector('.project-hook');
    hook.tabIndex = -1; hook.focus({ preventScroll: true });
    return true;
  };
  const closePage = page => {
    const sec = document.getElementById(page.dataset.for);
    page.hidden = true;
    crawlLayout();
    if (sec) { jumping = true; scrollToTop(sec, false); settle(); history.replaceState(null, '', '#' + sec.id); sec.querySelector('.film-hit, .stage-film canvas')?.focus({ preventScroll: true }); }
  };
  document.addEventListener('click', e => {
    const open = e.target.closest('[data-details]');
    if (open) { e.preventDefault(); openPage(open.dataset.details); return; }
    const close = e.target.closest('[data-details-close]');
    if (close) { e.preventDefault(); closePage(close.closest('[data-project]')); }
  });

  /* ---------- Films: the centre of each project ----------
     A muted loop: our own video (Aston Martin) or a Vimeo background player. The player is made
     when the project starts running and removed when it stops (with the 3D, site.js above), and
     plays only while the project is open and on screen. Pointing at a film with the mouse (a
     moment's pause) grows it to fill the project; any scroll puts it back. */
  const vimeoSay = (frame, method, value) => {
    try { frame.contentWindow.postMessage(JSON.stringify(value === undefined ? { method } : { method, value }), 'https://player.vimeo.com'); } catch (err) { /* not ready */ }
  };
  document.querySelectorAll('.stage-film').forEach(fig => {
    const sec = fig.closest('section');
    const pin = fig.closest('.stage-pin, .aud-pin');
    let player = null, onMessage = null, running = !sec.hasAttribute('data-collapsible'), inView = false;
    const shown = () => !sec.hasAttribute('data-collapsible') || sec.classList.contains('is-open');
    const want = () => running && inView && shown() && !document.hidden;
    const sync = () => {
      if (!player) return;
      if (player.tagName === 'VIDEO') { if (want()) player.play().catch(() => {}); else player.pause(); }
      else vimeoSay(player, want() ? 'play' : 'pause');
    };
    const mount = () => {
      if (player || reduceMotion) return;
      if (fig.dataset.video) {
        player = document.createElement('video');
        player.muted = true; player.loop = true; player.playsInline = true; player.preload = 'auto';
        player.setAttribute('muted', ''); player.setAttribute('playsinline', '');
        player.src = fig.dataset.video;
        player.addEventListener('playing', () => fig.classList.add('is-playing'));
      } else if (fig.dataset.vimeo) {
        player = document.createElement('iframe');
        player.src = `https://player.vimeo.com/video/${fig.dataset.vimeo}?background=1&autoplay=1&muted=1&loop=1&dnt=1`;
        player.allow = 'autoplay'; player.tabIndex = -1; player.title = '';
        const frame = player;
        onMessage = e => {
          if (e.origin !== 'https://player.vimeo.com' || e.source !== frame.contentWindow) return;
          let d = e.data; try { if (typeof d === 'string') d = JSON.parse(d); } catch (err) { return; }
          if (!d) return;
          if (d.event === 'ready') { vimeoSay(frame, 'addEventListener', 'play'); sync(); }
          if (d.event === 'play') fig.classList.add('is-playing');
        };
        addEventListener('message', onMessage);
        player.addEventListener('load', () => { vimeoSay(frame, 'addEventListener', 'play'); sync(); });
      } else return;
      player.className = 'film-player';
      player.setAttribute('aria-hidden', 'true');
      fig.querySelector('.film-hit').before(player);
      sync();
    };
    const unmount = () => {
      if (!player) return;
      if (player.tagName === 'VIDEO') { player.pause(); player.removeAttribute('src'); player.load(); }
      if (onMessage) removeEventListener('message', onMessage);
      player.remove(); player = null; onMessage = null;
      fig.classList.remove('is-playing');
    };
    sec.addEventListener('stage:open', () => { running = true; mount(); sync(); });
    sec.addEventListener('stage:close', () => { running = false; unmount(); });
    sec.addEventListener('stage:shown', sync);
    sec.addEventListener('stage:hidden', sync);
    document.addEventListener('visibilitychange', sync);
    new IntersectionObserver(([e]) => { inView = e.isIntersecting; sync(); }).observe(fig);
    if (running) mount();

    if (!finePointer || reduceMotion) return;
    let timer = 0;
    const grow = () => { timer = 0; fig.classList.add('is-big'); pin.classList.add('is-film-big'); };
    const shrink = () => {
      clearTimeout(timer); timer = 0;
      if (fig.classList.contains('is-big')) { fig.classList.remove('is-big'); pin.classList.remove('is-film-big'); }
    };
    // Real mouse moves only: the browser's own pointer events after a scroll have no movement.
    fig.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse' || (!e.movementX && !e.movementY) || e.buttons) return;
      if (!fig.classList.contains('is-big') && !timer) timer = setTimeout(grow, 300);
    });
    fig.addEventListener('pointerleave', shrink);
    addEventListener('scroll', () => { if (timer || fig.classList.contains('is-big')) shrink(); }, { passive: true });
    sec.addEventListener('stage:hidden', shrink);
  });

  const moved = { '#wingman': '#s-wingman' };     // projects that used to open a case sheet
  const fromProjectHash = () => {
    if (moved[location.hash]) history.replaceState(null, '', moved[location.hash]);
    const sec = location.hash.startsWith('#s-') && document.getElementById(location.hash.slice(1));
    if (sec && sec.hasAttribute('data-collapsible')) openProject(sec, { smooth: false });
    return sec;
  };
  addEventListener('hashchange', fromProjectHash);
  // Arriving on a project link: open it now, and line it up again once fonts and images have
  // settled the page above it.
  const arrived = fromProjectHash();
  if (arrived) addEventListener('load', () => { if (arrived.classList.contains('is-open')) scrollToTop(arrived, false); }, { once: true });
  queue(); idleTimer = setTimeout(idleCheck, 400);

  /* ---------- Project sidebar under the name ----------
     Wide screens: fixed beside the work. It comes in once the hero's own list has scrolled away
     and goes once the AI section has, and marks the project on screen. Narrow screens: Work in the
     header drops it down; picking a project (or tapping elsewhere) puts it away. */
  const sideNav = document.querySelector('[data-side]');
  const sideToggle = document.querySelector('[data-side-toggle]');
  if (sideNav) {
    const docked = () => getComputedStyle(sideNav).position === 'fixed';
    const heroList = document.querySelector('.hero-next');
    const aiSec = document.getElementById('ai');
    const links = [...sideNav.querySelectorAll('a')].map(a => ({ a, el: document.getElementById(a.getAttribute('href').slice(1)) })).filter(l => l.el);
    let ticking = false;
    const place = () => {
      ticking = false;
      if (!docked()) return;
      const top = sideNav.getBoundingClientRect().top;
      const shown = (!heroList || heroList.getBoundingClientRect().bottom < top) && aiSec.getBoundingClientRect().bottom > top + sideNav.offsetHeight;
      sideNav.classList.toggle('is-shown', shown);
      document.documentElement.classList.toggle('has-side', shown);
      // The project on screen: the one across the line 40% down the screen.
      const line = innerHeight * 0.4;
      // A project's page (below its film) counts as the project.
      const across = el => { if (!el || el.hidden) return false; const r = el.getBoundingClientRect(); return r.top <= line && r.bottom > line; };
      const on = links.find(l => across(l.el) || across(document.querySelector(`[data-project][data-for="${l.el.id}"]`)));
      links.forEach(l => l.a.classList.toggle('is-current', l === on));
    };
    const queue = () => { if (!ticking) { ticking = true; requestAnimationFrame(place); } };
    addEventListener('scroll', queue, { passive: true });
    addEventListener('resize', queue);
    place();

    const setMenu = open => {
      sideNav.classList.toggle('is-menu', open);
      sideToggle?.setAttribute('aria-expanded', String(open));
    };
    sideToggle?.addEventListener('click', e => {
      if (docked()) return;                 // wide screens: Work just goes to the work
      e.preventDefault();
      setMenu(!sideNav.classList.contains('is-menu'));
    });
    sideNav.addEventListener('click', e => { if (e.target.closest('a')) setMenu(false); });
    document.addEventListener('click', e => {
      if (sideNav.classList.contains('is-menu') && !sideNav.contains(e.target) && e.target !== sideToggle) setMenu(false);
    });
    addEventListener('keydown', e => { if (e.key === 'Escape' && sideNav.classList.contains('is-menu')) { setMenu(false); sideToggle?.focus(); } });
  }

  /* ---------- Clients: each one takes you to the work done for it ---------- */
  document.querySelectorAll('.client[data-goto]').forEach(a => a.addEventListener('click', e => {
    const row = document.querySelector(`.index-ai .row[data-slug="${a.dataset.goto}"]`);
    if (!row) return;
    e.preventDefault();
    row.scrollIntoView({ block: 'center', behavior: reduceMotion ? 'auto' : 'smooth' });
    row.classList.remove('is-flash'); void row.offsetWidth; row.classList.add('is-flash');
    row.focus({ preventScroll: true });
  }));

  /* ---------- Theatre: the full film, grown out of the preview or button that opened it ---------- */
  const theatre = document.querySelector('[data-theatre]');
  const screen = theatre.querySelector('[data-theatre-screen]');
  let playing = null, theatreOpener = null;
  const player = p => p.youtube
    ? `<iframe src="https://www.youtube-nocookie.com/embed/${p.youtube}?autoplay=1&rel=0&modestbranding=1&playsinline=1" title="${p.title}" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe>`
    : `<iframe src="https://player.vimeo.com/video/${p.vimeo}?autoplay=1&dnt=1&color=ededed&title=0&byline=0&portrait=0" title="${p.title}" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe>`;
  const openTheatre = (slug, trigger) => {
    const p = bySlug[slug]; if (!p || !(p.vimeo || p.youtube)) return;
    playing = p; theatreOpener = trigger || null;
    theatre.querySelector('[data-theatre-tag]').textContent = p.tag ? `${p.tag} ${p.title}` : p.title;
    theatre.querySelector('[data-theatre-title]').textContent = p.discipline;
    theatre.querySelector('[data-theatre-case]').hidden = p === showreel;
    screen.innerHTML = player(p);
    const frame = screen.querySelector('iframe');
    theatre.showModal();
    // Flight: the preview's rectangle grows into the screen, then the player fades in over it.
    let from = null;
    if (trigger) {
      try { from = trigger.dataset.from ? JSON.parse(trigger.dataset.from) : null; } catch (err) { from = null; }
      delete trigger.dataset.from;
      if (!from) { const r = trigger.getBoundingClientRect(); from = { x: r.x, y: r.y, w: r.width, h: r.height }; }
    }
    // The flight (or, with reduced motion, a still) covers the screen until the player says it is
    // ready; if it never does (blocked, offline), the still stays with a link to the film's page.
    const to = screen.getBoundingClientRect();
    const flight = document.createElement('div');
    flight.className = 'theatre-flight';
    if (p.poster) flight.style.backgroundImage = `url("${p.poster}")`;
    Object.assign(flight.style, { left: to.x + 'px', top: to.y + 'px', width: to.width + 'px', height: to.height + 'px' });
    theatre.append(flight);
    if (from && !reduceMotion) {
      const sx = from.w / to.width, sy = from.h / to.height;
      flight.animate([
        { transform: `translate(${from.x - to.x}px, ${from.y - to.y}px) scale(${sx}, ${sy})`, opacity: 0.85 },
        { transform: 'none', opacity: 1 }
      ], { duration: 620, easing: 'cubic-bezier(0.23, 1, 0.32, 1)', fill: 'forwards' });
    }
    let landed = false;
    const land = () => {
      if (landed || playing !== p) return; landed = true;
      removeEventListener('message', onMessage);
      setTimeout(() => flight.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 420, fill: 'forwards' }).finished.then(() => flight.remove()), 300);
    };
    const onMessage = e => {
      if (e.source !== frame.contentWindow) return;
      let d = e.data; try { if (typeof d === 'string') d = JSON.parse(d); } catch (err) { return; }
      if (d && (d.event === 'ready' || d.event === 'onReady' || d.event === 'initialDelivery')) land();
    };
    addEventListener('message', onMessage);
    if (p.youtube) frame.addEventListener('load', () => setTimeout(land, 400));
    setTimeout(() => {
      if (landed || playing !== p) return;
      removeEventListener('message', onMessage);
      const url = p.youtube ? `https://www.youtube.com/watch?v=${p.youtube}` : `https://vimeo.com/${p.vimeo}`;
      const note = document.createElement('div');
      note.className = 'theatre-fallback';
      note.innerHTML = `<p class="mono">The player did not load here.</p><a class="btn" href="${url}" target="_blank" rel="noopener">Watch on ${p.youtube ? 'YouTube' : 'Vimeo'} <span aria-hidden="true">↗</span><span class="visually-hidden"> (opens in a new tab)</span></a>`;
      theatre.append(note);
    }, 7000);
  };
  const closeTheatre = () => theatre.open && theatre.close();
  theatre.addEventListener('close', () => {
    screen.innerHTML = '';
    theatre.querySelectorAll('.theatre-flight, .theatre-fallback').forEach(el => el.remove());
    if (theatreOpener && theatreOpener.isConnected && getComputedStyle(theatreOpener).visibility !== 'hidden') theatreOpener.focus({ preventScroll: true });
    playing = null;
  });
  theatre.querySelector('[data-theatre-close]').addEventListener('click', closeTheatre);
  theatre.querySelector('[data-theatre-case]').addEventListener('click', () => { const p = playing; closeTheatre(); if (p && !openPage(p.slug)) openCase(p.slug); });
  theatre.addEventListener('click', e => { if (e.target === theatre) closeTheatre(); });

  document.addEventListener('click', e => {
    const row = e.target.closest('.row[data-slug]');
    const play = e.target.closest('[data-play]');
    const trigger = e.target.closest('[data-open]');
    if (play) { e.preventDefault(); openTheatre(play.dataset.play, play); }
    else if (row) { e.preventDefault(); openCase(row.dataset.slug); }
    else if (trigger) { e.preventDefault(); openCase(trigger.dataset.open); }
  });
  const fromHash = () => {
    const s = location.hash.slice(1);
    if (openPage(s, { smooth: false })) {
      // Arriving on a project page: line it up again once fonts and images have settled the page.
      if (document.readyState !== 'complete') addEventListener('load', () => openPage(s, { smooth: false }), { once: true });
      return;
    }
    if (bySlug[s]) openCase(s, true);
  };
  addEventListener('hashchange', fromHash);
  fromHash();

  /* ---------- Showreel hero: YouTube in the background, muted; a local stand-in if it cannot play ---------- */
  const hero = document.querySelector('[data-hero]');
  if (hero) {
    const yt = hero.querySelector('[data-yt]');
    const standIn = hero.querySelector('.hero-video');
    let ytPlayer = null, ytPlaying = false, heroVisible = true;
    const useStandIn = () => {
      if (ytPlaying || reduceMotion) return;
      if (!standIn.src) standIn.src = standIn.dataset.src;
      if (heroVisible) standIn.play().then(() => hero.classList.add('is-standin')).catch(() => {});
    };
    // The reel has its own play/pause button beside its tag (no sound toggle: the reel is due a
    // re-edit). YouTube draws its own
    // button for a few seconds whenever playback starts or changes, so the picture only shows once
    // it has been playing for a while; a pause the viewer asked for keeps the picture.
    const controls = hero.querySelector('[data-reel-controls]');
    const playBtn = hero.querySelector('[data-reel-play]');
    let reveal = 0, userPaused = false, ytReady = false;
    const show = on => {
      clearTimeout(reveal);
      if (on) reveal = setTimeout(() => hero.classList.add('is-playing'), 3000);
      else hero.classList.remove('is-playing');
    };
    const setPlay = playing => {
      playBtn.setAttribute('aria-pressed', String(!playing));
      playBtn.querySelector('[data-icon]').textContent = playing ? '❚❚' : '▶';
      playBtn.querySelector('[data-label]').textContent = playing ? 'Pause' : 'Play';
    };
    playBtn.addEventListener('click', () => {
      if (ytPlaying && ytPlayer) {
        if (ytPlayer.getPlayerState() === 1) { userPaused = true; ytPlayer.pauseVideo(); setPlay(false); }
        else { userPaused = false; ytPlayer.playVideo(); setPlay(true); }
      } else if (standIn.src) {
        if (standIn.paused) { userPaused = false; standIn.play().catch(() => {}); setPlay(true); }
        else { userPaused = true; standIn.pause(); setPlay(false); }
      }
    });
    if (!reduceMotion && !/[?&]noyt\b/.test(location.search)) {
      window.onYouTubeIframeAPIReady = () => {
        ytPlayer = new YT.Player(yt, {
          host: 'https://www.youtube-nocookie.com', videoId: yt.dataset.yt,
          playerVars: { autoplay: 1, mute: 1, controls: 0, playsinline: 1, rel: 0, modestbranding: 1, iv_load_policy: 3, disablekb: 1, fs: 0, cc_load_policy: 0 },
          events: {
            onReady: e => {
              e.target.mute();
              if (heroVisible) e.target.playVideo();
              setInterval(() => {
                const p = ytPlayer;
                if (p.getPlayerState?.() !== 1) return;
                if (p.getDuration() - p.getCurrentTime() < 0.6) p.seekTo(0, true);
              }, 200);
            },
            onStateChange: e => {
              if (e.data === 1) {
                if (!hero.classList.contains('is-playing')) show(true);
                ytPlaying = true; standIn.pause(); hero.classList.remove('is-standin');
                if (!ytReady) { ytReady = true; controls.hidden = false; setPlay(true); }
              }
              else if (e.data === 0) { e.target.seekTo(0, true); e.target.playVideo(); }
              else if (e.data === 2 && userPaused) clearTimeout(reveal);   // the viewer's pause keeps the picture
              else if (e.data !== 3) show(false);
            }
          }
        });
      };
      const tag = document.createElement('script');
      tag.src = 'https://www.youtube.com/iframe_api';
      tag.onerror = useStandIn;
      document.head.append(tag);
      setTimeout(useStandIn, 3500);
    } else if (!reduceMotion) useStandIn();
    standIn.addEventListener('playing', () => { if (!ytPlaying) { controls.hidden = false; setPlay(true); } });
    // Pause the reel while it is off screen (and, coming back, only resume what the viewer didn't pause).
    new IntersectionObserver(([e]) => {
      heroVisible = e.isIntersecting;
      if (ytPlayer && ytPlayer.playVideo && ytPlaying) {
        if (!heroVisible) { show(false); ytPlayer.pauseVideo(); }
        else if (!userPaused) ytPlayer.playVideo();
        else hero.classList.add('is-playing');
      }
      if (standIn.src && !ytPlaying) heroVisible && !userPaused ? standIn.play().catch(() => {}) : standIn.pause();
    }).observe(hero);
  }

  /* ---------- Display layer: ASCII artefacts that flicker up in the vignette now and then ---------- */
  // Same characters and greys as the AI section's cards: a small patch scrambles in through the
  // ramp, drifts as a noise field for a moment, and dissolves. One at a time, in the project on screen.
  if (!reduceMotion) {
    const RAMP = ' .,:;-=+*xo#%@';
    const hash = (x, y, t) => { const h = Math.sin(x * 127.1 + y * 311.7 + t * 74.7) * 43758.5453; return h - Math.floor(h); };
    const noise = (x, y) => (Math.sin(x * 1.7 + Math.sin(y * 1.3)) + Math.sin(y * 2.1 + Math.cos(x * 0.9)) + 2) / 4;
    const hosts = [...document.querySelectorAll('.fx-vig')].map(v => v.parentElement);
    const seen = new Map();
    const io = new IntersectionObserver(es => es.forEach(e => seen.set(e.target, e.intersectionRatio)), { threshold: [0, 0.25, 0.5, 0.75, 1] });
    hosts.forEach(h => io.observe(h));
    const spawn = () => {
      setTimeout(spawn, 900 + Math.random() * 2600);
      if (document.hidden) return;
      let host = null, best = 0.4;
      seen.forEach((r, h) => { if (r > best && !h.closest('[data-collapsible]:not(.is-open)') && !h.closest('.stage-head')) { best = r; host = h; } });
      if (!host) return;
      const box = host.getBoundingClientRect();
      const W = box.width, vh = innerHeight;
      const win = Math.min(W, vh * 16 / 9);
      const side = (W - win) / 2 + win * 0.1;               // the vignette's width on each side
      const fs = W < 720 ? 9 : 11, cw = fs * 0.6;
      const maxCols = Math.floor((side - 10) / cw);
      if (maxCols < 3) return;
      const cols = Math.min(maxCols, 3 + Math.floor(Math.random() * 9)), rows = 1 + Math.floor(Math.random() * 5);
      const left = Math.random() < 0.5;
      const x = left ? 6 + Math.random() * (side - cols * cw - 10) : W - 6 - cols * cw - Math.random() * (side - cols * cw - 10);
      let y = vh * (0.12 + Math.random() * 0.36);                    // upper part: the captions and the name live lower down
      if (left && sideNav && sideNav.classList.contains('is-shown')) y = Math.max(y, sideNav.getBoundingClientRect().bottom + 24 + Math.random() * vh * 0.2);
      y -= box.top;
      const el = document.createElement('pre');
      el.className = 'fx-glyph' + (Math.random() < 0.3 ? ' is-fg' : '');
      el.setAttribute('aria-hidden', 'true');
      el.style.left = `${x.toFixed(0)}px`; el.style.top = `${y.toFixed(0)}px`;
      host.append(el);
      const life = 900 + Math.random() * 1500, t0 = performance.now(), ox = Math.random() * 50, oy = Math.random() * 50;
      const tick = now => {
        const t = (now - t0) / life;
        if (t >= 1) { el.remove(); return; }
        const k = Math.floor((now - t0) / 70);                         // ~14 changes a second
        const settle = Math.min(1, t * 5), fade = Math.min(1, (1 - t) * 3);
        let out = '';
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const v = noise(ox + c * 0.55 + t * 2.2, oy + r * 0.8 - t * 1.3);
            if (hash(c, r, 1) >= Math.min(settle, fade) * 0.95) { out += ' '; continue; }   // grains come and go one by one
            out += settle < 1 && hash(c, r, k) > settle
              ? RAMP[1 + Math.floor(hash(c, r, k + 7) * (RAMP.length - 1))]                // scrambling in
              : RAMP[Math.max(1, Math.min(RAMP.length - 1, Math.round(v * (RAMP.length - 1))))];
          }
          if (r < rows - 1) out += '\n';
        }
        if (el.textContent !== out) el.textContent = out;
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    };
    setTimeout(spawn, 1500);
  }

  /* ---------- Header: clear over the showreel and the stages, solid over everything else ---------- */
  const bar = document.querySelector('.bar');
  const immersive = [...document.querySelectorAll('[data-hero], [data-stage], [data-auditiva]')];
  const setBar = () => {
    const y = 40;
    const over = immersive.some(el => { const r = el.getBoundingClientRect(); return r.top <= y && r.bottom > y + 40; });
    bar.classList.toggle('is-solid', !over);
  };
  setBar(); addEventListener('scroll', setBar, { passive: true });

  /* ---------- Contact form: errors under each field, success only after Formspree answers ---------- */
  const form = document.querySelector('[data-form]');
  const status = form.querySelector('[data-form-status]');
  const submit = form.querySelector('button[type="submit"]');
  const messages = {
    name: 'Please add your name.',
    email: 'Please add an email address I can reply to, like name@example.com.',
    message: 'Please write a short message about your project.'
  };
  const check = f => {
    const ok = f.checkValidity();
    f.setAttribute('aria-invalid', String(!ok));
    document.getElementById(f.id + '-error').textContent = ok ? '' : messages[f.name];
    return ok;
  };
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const fields = [...form.querySelectorAll('input, textarea')];
    const bad = fields.filter(f => !check(f));
    if (bad.length) { bad[0].focus(); status.textContent = ''; return; }
    submit.disabled = true; status.textContent = 'Sending…';
    try {
      const res = await fetch(form.action, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } });
      if (!res.ok) throw new Error(res.status);
      form.reset(); status.textContent = 'Thanks, your message is on its way. I will reply by email.';
    } catch (err) {
      status.textContent = 'The message could not be sent. Please try again in a moment.';
    } finally { submit.disabled = false; }
  });
  form.querySelectorAll('input, textarea').forEach(f => f.addEventListener('blur', () => { if (f.getAttribute('aria-invalid') === 'true') check(f); }));

  document.querySelector('[data-year]').textContent = new Date().getFullYear();
  if (reduceMotion) document.documentElement.classList.add('reduce-motion');
})();
