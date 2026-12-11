/* Interview prep deck: slide and build navigation, outline, speaker notes, scaling. */
(function () {
  'use strict';

  const W = 1280;
  const H = 720;
  const stage = document.getElementById('stage');
  const deck = document.getElementById('deck');
  const slides = Array.from(deck.querySelectorAll('.slide'));
  const builds = slides.map((s) => Array.from(s.querySelectorAll('.f')));
  const caption = document.getElementById('caption');
  const counter = document.getElementById('counter');
  const progress = document.getElementById('progress');
  const notesPanel = document.getElementById('notesPanel');
  const outline = document.getElementById('outline');
  const outlineList = document.getElementById('outlineList');
  const help = document.getElementById('help');
  const pageNum = document.getElementById('pageNum');
  document.getElementById('footYear').textContent = String(new Date().getFullYear());
  const btnPrev = document.getElementById('btnPrev');
  const btnNext = document.getElementById('btnNext');
  const btnNotes = document.getElementById('btnNotes');
  const btnOutline = document.getElementById('btnOutline');

  const UI_KEY = 'interview-prep.ui';
  let ui = { notes: false, outline: false };
  try { Object.assign(ui, JSON.parse(localStorage.getItem(UI_KEY) || '{}')); } catch (e) { /* storage unavailable */ }
  function saveUi() { try { localStorage.setItem(UI_KEY, JSON.stringify(ui)); } catch (e) { /* storage unavailable */ } }

  let cur = 0;   // slide index
  let step = 0;  // how many builds of the current slide are shown

  /* ---------- Step-by-step pattern visualisations ----------
     An .arrviz draws an array from data-arr; a .gridviz draws a BFS grid from data-grid.
     Each build step (.vstep) carries the state to show: data-l, data-r, data-mid,
     data-lo/data-hi (search range), data-win="from,to", data-found, data-lvl. */
  const vizSlides = slides.filter((s) => s.querySelector('.arrviz, .gridviz, .bd-panel'));
  vizSlides.forEach((s) => {
    s.querySelectorAll('.arrviz').forEach((v) => {
      v.innerHTML = v.dataset.arr.split(',').map((x, i) =>
        '<div class="av-cell"><span class="av-v">' + x.trim() + '</span><span class="av-i">' + i + '</span><span class="av-tag"></span></div>').join('');
    });
    s.querySelectorAll('.gridviz').forEach((v) => {
      const rows = v.dataset.grid.split('/');
      const g = rows.map((r) => r.split(''));
      const R = g.length, C = g[0].length;
      let S, T;
      g.forEach((row, r) => row.forEach((ch, c) => { if (ch === 'S') S = [r, c]; if (ch === 'T') T = [r, c]; }));
      const dist = g.map((row) => row.map(() => -1));
      const q = [S]; dist[S[0]][S[1]] = 0;
      while (q.length) {
        const [r, c] = q.shift();
        [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dr, dc]) => {
          const nr = r + dr, nc = c + dc;
          if (nr < 0 || nc < 0 || nr >= R || nc >= C || g[nr][nc] === '#' || dist[nr][nc] !== -1) return;
          dist[nr][nc] = dist[r][c] + 1; q.push([nr, nc]);
        });
      }
      v.style.gridTemplateColumns = 'repeat(' + C + ', 1fr)';
      v.innerHTML = g.map((row, r) => row.map((ch, c) => '<div class="gv-cell' + (ch === '#' ? ' wall' : '') + (ch === 'S' ? ' start' : '') + (ch === 'T' ? ' target' : '') +
        '" data-d="' + dist[r][c] + '">' + (ch === 'S' ? 'S' : ch === 'T' ? 'T' : '') + '</div>').join('')).join('');
    });
  });
  function updateViz(s) {
    const shown = s.querySelectorAll('.vstep.shown');
    const st = shown.length ? shown[shown.length - 1].dataset : {};
    s.querySelectorAll('.arrviz').forEach((v) => {
      const cells = v.querySelectorAll('.av-cell');
      const num = (k) => (st[k] === undefined ? -1 : Number(st[k]));
      const win = st.win ? st.win.split(',').map(Number) : null;
      cells.forEach((cell, i) => {
        const tags = [];
        if (i === num('l')) tags.push('L');
        if (i === num('r')) tags.push('R');
        if (i === num('mid')) tags.push('mid');
        cell.querySelector('.av-tag').textContent = tags.join(' ');
        cell.classList.toggle('ptr', tags.length > 0);
        cell.classList.toggle('in-win', !!win && i >= win[0] && i <= win[1]);
        cell.classList.toggle('out', st.lo !== undefined && (i < num('lo') || i > num('hi')));
        cell.classList.toggle('found', st.found !== undefined && st.found.split(',').map(Number).includes(i));
      });
    });
    s.querySelectorAll('.bd-panel').forEach((p) => {
      const k = s.querySelectorAll('.vstep.shown').length;
      const order = p.dataset.order.split('');
      const states = p.dataset.states.split('|');
      p.querySelectorAll('.tv-node').forEach((g) => {
        const idx = order.indexOf(g.dataset.n);
        g.classList.toggle('visited', idx < k);
        g.classList.toggle('current', idx === k - 1);
        g.querySelector('.tv-ord').textContent = idx < k ? idx + 1 : '';
      });
      p.querySelector('.bd-order').textContent = order.slice(0, k).join(' ');
      p.querySelector('.bd-state').textContent = k ? states[k - 1] : (p.querySelector('.bd-state').dataset.empty || p.querySelector('.bd-state').textContent);
    });
    s.querySelectorAll('.gridviz').forEach((v) => {
      const lvl = st.lvl === undefined ? -1 : Number(st.lvl);
      v.querySelectorAll('.gv-cell').forEach((cell) => {
        const d = Number(cell.dataset.d);
        const on = d >= 0 && d <= lvl && !cell.classList.contains('wall');
        cell.classList.toggle('seen', on);
        cell.classList.toggle('front', on && d === lvl);
        if (!cell.classList.contains('start') && !cell.classList.contains('target')) cell.textContent = on ? d : '';
        if (cell.classList.contains('target')) cell.classList.toggle('reached', on);
      });
    });
  }

  /* ---------- Scaling ---------- */

  function fit() {
    const w = stage.clientWidth;
    const h = stage.clientHeight;
    const pad = w < 700 ? 8 : 24;
    const s = Math.min((w - pad * 2) / W, (h - pad * 2) / H);
    const edge = Math.min(w / W, h / H);
    // In fullscreen or on small screens, use every pixel.
    const useEdge = !!document.fullscreenElement || w < 700;
    deck.style.setProperty('--scale', String(useEdge ? edge : s));
    stage.classList.toggle('edge', useEdge);
  }
  new ResizeObserver(fit).observe(stage);
  document.addEventListener('fullscreenchange', fit);

  /* ---------- Rendering ---------- */

  function titleOf(i) { return slides[i].dataset.title || ''; }

  function render() {
    slides.forEach((s, i) => {
      s.classList.toggle('on', i === cur);
      s.classList.toggle('past', i < cur);
      s.setAttribute('aria-hidden', i === cur ? 'false' : 'true');
    });
    builds[cur].forEach((el, k) => el.classList.toggle('shown', k < step));
    // Slides you have left keep everything visible, so going back looks complete.
    slides.forEach((s, i) => {
      if (i !== cur) builds[i].forEach((el) => el.classList.toggle('shown', i < cur));
    });
    vizSlides.forEach(updateViz);
    if (typeof redrawInk === 'function') redrawInk();

    const total = builds[cur].length;
    const part = slides[cur].dataset.part || '';
    caption.innerHTML = '';
    const b = document.createElement('b');
    b.textContent = part;
    caption.append(b, document.createTextNode(titleOf(cur) + (total ? '  ·  point ' + step + ' of ' + total : '')));
    counter.textContent = (cur + 1) + ' / ' + slides.length;
    pageNum.textContent = String(cur + 1);
    const done = cur + (total ? step / total : 1);
    progress.style.width = (100 * done / slides.length) + '%';
    btnPrev.disabled = cur === 0 && step === 0;
    btnNext.disabled = cur === slides.length - 1 && step === total;

    const notes = slides[cur].querySelector('.notes');
    notesPanel.innerHTML = '<h4>Speaker notes · ' + (cur + 1) + '</h4>' + (notes ? notes.innerHTML : '<p>No notes for this slide.</p>');
    notesPanel.hidden = !ui.notes;
    btnNotes.classList.toggle('on', ui.notes);

    outline.hidden = !ui.outline;
    btnOutline.classList.toggle('on', ui.outline);
    outlineList.querySelectorAll('button').forEach((btn) => {
      const on = Number(btn.dataset.i) === cur;
      btn.classList.toggle('on', on);
      if (on && ui.outline) btn.scrollIntoView({ block: 'nearest' });
    });

    const hash = '#' + (cur + 1);
    if (location.hash !== hash) history.replaceState(null, '', hash);
    fit();
  }

  /* ---------- Navigation ---------- */

  function go(i, showAll) {
    cur = Math.max(0, Math.min(slides.length - 1, i));
    step = showAll ? builds[cur].length : 0;
    render();
  }
  function next() {
    if (step < builds[cur].length) { step++; render(); }
    else if (cur < slides.length - 1) go(cur + 1);
  }
  function prev() {
    if (step > 0) { step--; render(); }
    else if (cur > 0) go(cur - 1, true);
  }

  btnNext.addEventListener('click', next);
  btnPrev.addEventListener('click', prev);
  btnNotes.addEventListener('click', () => { ui.notes = !ui.notes; saveUi(); render(); });
  btnOutline.addEventListener('click', () => { ui.outline = !ui.outline; saveUi(); render(); });

  /* ---------- Outline ---------- */

  let lastPart = '';
  slides.forEach((s, i) => {
    const part = s.dataset.part || '';
    if (part !== lastPart) {
      const h = document.createElement('li');
      h.className = 'part';
      h.textContent = part;
      outlineList.appendChild(h);
      lastPart = part;
    }
    const li = document.createElement('li');
    const btn = document.createElement('button');
    btn.dataset.i = String(i);
    btn.innerHTML = '<span class="n"></span><span class="t"></span>';
    btn.querySelector('.n').textContent = String(i + 1);
    btn.querySelector('.t').textContent = titleOf(i);
    btn.addEventListener('click', () => go(i, true));
    li.appendChild(btn);
    outlineList.appendChild(li);
  });

  /* ---------- Help ---------- */

  function openHelp() { help.hidden = false; }
  function closeHelp() { help.hidden = true; }
  document.getElementById('btnHelp').addEventListener('click', openHelp);
  document.getElementById('btnHelpClose').addEventListener('click', closeHelp);
  help.addEventListener('click', (e) => { if (e.target === help) closeHelp(); });


  /* ---------- Marker: draw on the current slide ---------- */
  const ink = document.getElementById('ink');
  const ctx = ink.getContext('2d');
  const btnPen = document.getElementById('btnPen');
  const penTools = document.getElementById('penTools');
  const drawings = new Map();  // slide index -> list of strokes
  let penOn = false;
  let pen = { color: '#ff0000', hl: false };
  let stroke = null;

  function strokesFor(i) { if (!drawings.has(i)) drawings.set(i, []); return drawings.get(i); }
  function paint(s) {
    if (!s.pts.length) return;
    ctx.save();
    ctx.scale(2, 2);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = s.color;
    ctx.lineWidth = s.hl ? 22 : 4;
    ctx.globalAlpha = s.hl ? 0.35 : 1;
    ctx.beginPath();
    ctx.moveTo(s.pts[0][0], s.pts[0][1]);
    if (s.pts.length === 1) ctx.lineTo(s.pts[0][0] + 0.1, s.pts[0][1]);
    s.pts.forEach(([x, y]) => ctx.lineTo(x, y));
    ctx.stroke();
    ctx.restore();
  }
  function redrawInk() {
    ctx.clearRect(0, 0, ink.width, ink.height);
    (drawings.get(cur) || []).forEach(paint);
  }
  function inkPoint(e) {
    const r = ink.getBoundingClientRect();
    return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height];
  }
  function setPen(on) {
    penOn = on;
    ink.classList.toggle('active', on);
    penTools.hidden = !on;
    btnPen.classList.toggle('on', on);
  }
  btnPen.addEventListener('click', () => setPen(!penOn));
  penTools.querySelectorAll('.pen-color').forEach((b) => b.addEventListener('click', () => {
    penTools.querySelectorAll('.pen-color').forEach((x) => x.classList.toggle('on', x === b));
    pen = { color: b.dataset.c, hl: !!b.dataset.hl };
  }));
  function undoInk() { strokesFor(cur).pop(); redrawInk(); }
  function clearInk() { drawings.set(cur, []); redrawInk(); }
  document.getElementById('btnUndo').addEventListener('click', undoInk);
  document.getElementById('btnClear').addEventListener('click', clearInk);
  ink.addEventListener('pointerdown', (e) => {
    if (!penOn) return;
    ink.setPointerCapture(e.pointerId);
    stroke = { color: pen.color, hl: pen.hl, pts: [inkPoint(e)] };
    strokesFor(cur).push(stroke);
    redrawInk();
  });
  ink.addEventListener('pointermove', (e) => {
    if (!stroke) return;
    stroke.pts.push(inkPoint(e));
    redrawInk();
  });
  ['pointerup', 'pointercancel'].forEach((t) => ink.addEventListener(t, () => { stroke = null; }));

  /* ---------- Keyboard, swipe ---------- */

  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (!help.hidden) {
      if (e.key === 'Escape' || e.key === '?') { closeHelp(); e.preventDefault(); }
      return;
    }
    switch (e.key) {
      case 'ArrowRight': case ' ': case 'PageDown': case 'Enter': next(); break;
      case 'ArrowLeft': case 'PageUp': case 'Backspace': prev(); break;
      case 'ArrowDown': go(cur + 1); break;
      case 'ArrowUp': go(cur - 1, true); break;
      case 'Home': go(0); break;
      case 'End': go(slides.length - 1, true); break;
      case 'n': case 'N': btnNotes.click(); break;
      case 'p': case 'P': setPen(!penOn); break;
      case 'z': case 'Z': undoInk(); break;
      case 'c': case 'C': clearInk(); break;
      case 'Escape': if (penOn) setPen(false); else return; break;
      case 'o': case 'O': btnOutline.click(); break;
      case 't': case 'T': document.getElementById('btnTheme').click(); break;
      case 'f': case 'F': document.getElementById('btnFull').click(); break;
      case '?': openHelp(); break;
      default: return;
    }
    e.preventDefault();
  });

  let touchX = null;
  stage.addEventListener('touchstart', (e) => { touchX = penOn ? null : e.touches[0].clientX; }, { passive: true });
  stage.addEventListener('touchend', (e) => {
    if (touchX === null) return;
    const dx = e.changedTouches[0].clientX - touchX;
    touchX = null;
    if (Math.abs(dx) > 50) (dx < 0 ? next : prev)();
  });

  window.addEventListener('hashchange', () => {
    const n = parseInt(location.hash.slice(1), 10);
    if (n >= 1 && n <= slides.length && n - 1 !== cur) go(n - 1, true);
  });

  // This deck adds the presenter's designation and company to the shared watermark.
  const DESIGNATION = 'Technical Lead';
  const mark = deck.querySelector('.author-watermark');
  if (mark) {
    const role = document.createElement('span');
    role.className = 'aw-role';
    role.textContent = DESIGNATION;
    mark.querySelector('.aw-name').after(role);
    const org = document.createElement('span');
    org.className = 'aw-org';
    const logo = document.createElement('img');
    logo.src = 'sysco-labs.png';
    logo.alt = 'Sysco LABS';
    org.appendChild(logo);
    mark.appendChild(org);
  }

  // Small animated icon per section, in the empty top-right corner of each slide
  // (larger on the section pages). Purely decorative.
  const ICONS = {
    'Mindset': '<path class="d-line" d="M24 40c-5-3-8-8-8-14a16 16 0 0 1 32 0c0 6-3 11-8 14v6H24z"/><path class="d-line" d="M26 52h12"/><g class="d-rays"><path d="M32 2v5M8 12l4 4M56 12l-4 4M2 26h5M57 26h5"/></g>',
    'Projects': '<rect class="d-line" x="6" y="10" width="52" height="42" rx="6"/><path class="d-line" d="M6 20h52"/><circle class="d-dot" cx="12" cy="15" r="1.6"/><circle class="d-dot" cx="17" cy="15" r="1.6"/><path class="d-code" d="M14 30h18M14 38h28M14 46h12"/><rect class="d-cursor" x="29" y="43" width="3" height="6"/>',
    'Answering': '<path class="d-line" d="M8 12h48a4 4 0 0 1 4 4v24a4 4 0 0 1-4 4H26l-10 10V44H8a4 4 0 0 1-4-4V16a4 4 0 0 1 4-4z"/><circle class="d-type t1" cx="22" cy="28" r="3"/><circle class="d-type t2" cx="32" cy="28" r="3"/><circle class="d-type t3" cx="42" cy="28" r="3"/>',
    'Problem solving': '<text class="d-brace" x="6" y="45">{</text><text class="d-brace" x="44" y="45">}</text><rect class="d-cursor" x="30" y="22" width="4" height="22"/>',
    'DSA patterns': '<path class="d-line" d="M32 14L16 36M32 14l16 22M16 36l-8 16M16 36l8 16"/><circle class="d-node n1" cx="32" cy="12" r="6"/><circle class="d-node n2" cx="16" cy="36" r="6"/><circle class="d-node n3" cx="48" cy="36" r="6"/><circle class="d-node n4" cx="8" cy="54" r="5"/><circle class="d-node n5" cx="24" cy="54" r="5"/>',
    'System design': '<rect class="d-line" x="2" y="24" width="16" height="16" rx="3"/><rect class="d-line" x="24" y="24" width="16" height="16" rx="3"/><rect class="d-line" x="46" y="8" width="16" height="16" rx="3"/><rect class="d-line" x="46" y="40" width="16" height="16" rx="3"/><path class="d-flow" d="M18 32h6M40 30l6-14M40 34l6 14"/>',
    'Practice': '<rect class="d-line" x="24" y="6" width="16" height="30" rx="8"/><path class="d-line" d="M16 30a16 16 0 0 0 32 0M32 46v10M24 56h16"/><path class="d-wave w1" d="M8 22v12"/><path class="d-wave w2" d="M56 22v12"/>',
    'Wrap-up': '<circle class="d-line" cx="32" cy="32" r="26"/><path class="d-check" d="M20 33l8 8 16-18"/>'
  };
  // Section pages: a small animated scene per part (calm, slow loops).
  const PERSON = (x, body, skin) => '<circle cx="' + x + '" cy="214" r="17" fill="' + skin + '"/><rect x="' + (x - 24) + '" y="234" width="48" height="46" rx="20" fill="' + body + '"/>';
  const SCENES = {
    'Mindset':
      PERSON(70, 'var(--b-blue)', '#d9a77c') +
      '<circle class="il-soft" cx="102" cy="178" r="6"/><circle class="il-soft" cx="122" cy="150" r="9"/>' +
      '<path class="il-cloud" d="M140 130a30 30 0 0 1 8-58 40 40 0 0 1 74-18 34 34 0 0 1 60 22 30 30 0 0 1-8 58z"/>' +
      '<g class="il-swap-a"><rect x="178" y="58" width="58" height="72" rx="6" class="il-paper"/><path class="il-ink" d="M188 74h38M188 86h38M188 98h26"/><text x="226" y="124" class="il-mark">?</text></g>' +
      '<g class="il-swap-b"><rect x="168" y="62" width="56" height="34" rx="10" class="il-bub-blue"/><rect x="200" y="94" width="56" height="34" rx="10" class="il-bub-green"/><path class="il-ink-w" d="M178 79h36M210 111h36"/></g>',
    'Projects':
      '<rect x="30" y="30" width="150" height="200" rx="10" class="il-paper"/><circle cx="62" cy="64" r="16" class="il-soft-fill"/><path class="il-ink" d="M88 56h70M88 72h50"/>' +
      '<path class="il-ink" d="M50 108h110M50 128h110M50 168h110M50 188h80"/>' +
      '<rect x="44" y="140" width="122" height="16" rx="4" class="il-highlight"/><path class="il-ink-strong" d="M50 148h110"/>' +
      '<rect x="196" y="110" width="110" height="74" rx="8" class="il-screen"/><path d="M186 192h130l-10 12H196z" fill="var(--b-gray)"/>' +
      '<path class="il-code c1" d="M210 130h40"/><path class="il-code c2" d="M220 146h56"/><path class="il-code c3" d="M220 162h34"/>',
    'Answering':
      '<line x1="20" y1="280" x2="320" y2="280" class="il-floor"/>' + PERSON(70, 'var(--b-dark-blue)', '#e0b48c') + PERSON(250, 'var(--b-green)', '#c08657') +
      '<rect x="120" y="230" width="90" height="8" rx="4" fill="var(--b-gray)"/>' +
      '<path class="il-bubble" d="M120 30h176a14 14 0 0 1 14 14v96a14 14 0 0 1-14 14h-30l-14 26-6-26H120a14 14 0 0 1-14-14V44a14 14 0 0 1 14-14z"/>' +
      '<path class="il-line l1" d="M130 62h120"/><path class="il-line-soft l2" d="M130 92h150"/><path class="il-line-soft l3" d="M130 120h110"/>',
    'Problem solving':
      '<rect x="40" y="20" width="250" height="170" rx="10" class="il-paper"/><path d="M110 190l-20 80M220 190l20 80" class="il-stand"/>' +
      '<path class="il-draw" d="M90 150L140 80 190 120 250 50"/>' +
      '<circle cx="90" cy="150" r="9" class="il-node"/><circle cx="140" cy="80" r="9" class="il-node"/><circle cx="190" cy="120" r="9" class="il-node"/><circle cx="250" cy="50" r="9" class="il-node-end"/>' +
      '<text x="70" y="62" class="il-brace">{</text><text x="258" y="176" class="il-brace">}</text>',
    'DSA patterns':
      [0, 1, 2].map((r) => [0, 1, 2].map((c) => '<rect x="' + (60 + c * 72) + '" y="' + (40 + r * 72) + '" width="60" height="60" rx="12" class="il-tile"/>').join('')).join('') +
      '<text x="90" y="80" class="il-glyph">#</text><path class="il-gl" d="M168 70h36M174 64l-6 6 6 6M198 64l6 6-6 6"/><rect x="250" y="58" width="32" height="24" rx="3" class="il-gl"/>' +
      '<path class="il-gl" d="M90 128l-10 16M90 128l10 16"/><circle cx="90" cy="126" r="4" class="il-gl-fill"/><path class="il-gl" d="M170 130h36M170 142h24M170 154h30"/><path class="il-gl" d="M256 132l20 20M276 132l-20 20"/>' +
      '<path class="il-gl" d="M78 210h28l-6-8M106 210l-6 8"/><circle cx="188" cy="210" r="14" class="il-gl"/><path class="il-gl" d="M252 222l14-24 14 24z"/>' +
      '<rect class="il-ring" x="56" y="36" width="68" height="68" rx="15"/>',
    'System design':
      '<rect x="14" y="118" width="64" height="44" rx="8" class="il-box"/><rect x="124" y="118" width="64" height="44" rx="8" class="il-box-hl"/>' +
      '<rect x="236" y="40" width="70" height="44" rx="8" class="il-box"/><rect x="236" y="196" width="70" height="44" rx="8" class="il-box"/>' +
      '<path class="il-wire" d="M78 140h46M188 132l48-70M188 148l48 70"/>' +
      '<text x="46" y="145" class="il-label">App</text><text x="156" y="145" class="il-label">API</text><text x="271" y="67" class="il-label">Cache</text><text x="271" y="223" class="il-label">DB</text>' +
      '<circle r="6" class="il-packet"><animateMotion dur="5s" repeatCount="indefinite" path="M78 140h46l64-8 48-70"/></circle>' +
      '<circle r="6" class="il-packet2"><animateMotion dur="5s" begin="2.5s" repeatCount="indefinite" path="M78 140h46l64 8 48 70"/></circle>',
    'Practice':
      '<line x1="30" y1="250" x2="310" y2="250" class="il-floor"/>' +
      '<rect class="il-bar b1" x="60" y="150" width="50" height="100" rx="8"/><rect class="il-bar b2" x="140" y="100" width="50" height="150" rx="8"/><rect class="il-bar b3" x="220" y="40" width="50" height="210" rx="8"/>' +
      '<text x="85" y="274" class="il-label">Day 1</text><text x="165" y="274" class="il-label">Day 7</text><text x="245" y="274" class="il-label">Day 14</text>' +
      '<path class="il-star" d="M245 8l5 10 11 2-8 8 2 11-10-5-10 5 2-11-8-8 11-2z"/>'
  };
  let divN = 0;
  slides.forEach((s) => {
    if (s.classList.contains('title-slide') || s.classList.contains('thanks-slide') || s.classList.contains('closing')) return;
    if (!s.classList.contains('divider')) return;
    const scene = SCENES[s.dataset.part];
    if (!scene) return;
    const d = document.createElement('div');
    d.className = 'illus';
    d.setAttribute('aria-hidden', 'true');
    d.innerHTML = '<svg viewBox="0 0 320 290">' + scene + '</svg>';
    s.appendChild(d);
  });

  DemoShell.initThemeToggle(document.getElementById('btnTheme'));
  DemoShell.initFullscreen(document.getElementById('btnFull'));

  const start = parseInt(location.hash.slice(1), 10);
  if (start >= 1 && start <= slides.length) go(start - 1, start > 1);
  else go(0);
})();
