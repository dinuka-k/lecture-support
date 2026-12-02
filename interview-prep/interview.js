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
      case 'o': case 'O': btnOutline.click(); break;
      case 't': case 'T': document.getElementById('btnTheme').click(); break;
      case 'f': case 'F': document.getElementById('btnFull').click(); break;
      case '?': openHelp(); break;
      default: return;
    }
    e.preventDefault();
  });

  let touchX = null;
  stage.addEventListener('touchstart', (e) => { touchX = e.touches[0].clientX; }, { passive: true });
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
  let divN = 0;
  // A different small icon for each content slide, matched to its topic.
  const PAGE_ICONS = {
    thought: '<path class="d-line" d="M18 40a10 10 0 0 1 0-20 14 14 0 0 1 27-3 11 11 0 0 1 3 23z"/><circle class="d-acc" cx="16" cy="50" r="3.5"/><circle class="d-acc" cx="9" cy="58" r="2.2"/>',
    chat: '<path class="d-line" d="M6 10h30a4 4 0 0 1 4 4v16a4 4 0 0 1-4 4H18l-8 8v-8H6a4 4 0 0 1-4-4V14a4 4 0 0 1 4-4z"/><path class="d-acc-line" d="M46 24h12a4 4 0 0 1 4 4v14a4 4 0 0 1-4 4h-2v7l-7-7H34a4 4 0 0 1-4-4v-2"/>',
    checklist: '<rect class="d-line" x="12" y="8" width="40" height="50" rx="5"/><path class="d-line" d="M24 8v-2h16v2"/><path class="d-acc-line" d="M20 24l3 3 6-6M20 38l3 3 6-6"/><path class="d-line" d="M34 25h10M34 39h10"/>',
    rising: '<path class="d-line" d="M6 58h52"/><rect class="d-line" x="10" y="40" width="10" height="18" rx="2"/><rect class="d-line" x="27" y="30" width="10" height="28" rx="2"/><rect class="d-line" x="44" y="18" width="10" height="40" rx="2"/><path class="d-acc-line" d="M10 26l16-12 10 8 18-16M46 6h8v8"/>',
    puzzle: '<path class="d-line" d="M10 18h14a6 6 0 1 1 12 0h14v14a6 6 0 1 0 0 12v14H36a6 6 0 1 0-12 0H10V44a6 6 0 1 1 0-12z"/><circle class="d-acc" cx="30" cy="38" r="4"/>',
    scale: '<path class="d-line" d="M32 8v48M18 56h28M12 16h40"/><path class="d-line" d="M12 16l-8 18h16zM52 16l-8 18h16z"/><circle class="d-acc" cx="32" cy="10" r="4"/>',
    search: '<circle class="d-line" cx="26" cy="26" r="16"/><path class="d-line" d="M38 38l18 18"/><path class="d-acc-line" d="M18 24a9 9 0 0 1 8-8"/>',
    folder: '<path class="d-line" d="M4 16a4 4 0 0 1 4-4h14l6 6h28a4 4 0 0 1 4 4v28a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z"/><path class="d-acc-line" d="M24 34l-6 5 6 5M40 34l6 5-6 5"/>',
    badge: '<circle class="d-line" cx="26" cy="20" r="10"/><path class="d-line" d="M8 56c0-11 8-18 18-18s18 7 18 18"/><path class="d-acc" d="M50 26l2.6 5.4 5.9.8-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z"/>',
    layers: '<path class="d-line" d="M32 6l26 13-26 13L6 19z"/><path class="d-line" d="M6 32l26 13 26-13"/><path class="d-acc-line" d="M6 45l26 13 26-13"/>',
    book: '<path class="d-line" d="M32 14c-6-5-16-6-26-4v40c10-2 20-1 26 4 6-5 16-6 26-4V10c-10-2-20-1-26 4z"/><path class="d-line" d="M32 14v40"/><path class="d-acc-line" d="M12 22h12M12 30h12M40 22h12"/>',
    direct: '<path class="d-line" d="M6 18c6-8 10 8 16 0s10 8 16 0 10 8 16 0"/><path class="d-acc-line" d="M6 44h46M44 36l8 8-8 8"/>',
    target: '<circle class="d-line" cx="30" cy="34" r="24"/><circle class="d-line" cx="30" cy="34" r="14"/><circle class="d-acc" cx="30" cy="34" r="5"/><path class="d-line" d="M30 34L56 8M48 8h8v8"/>',
    help: '<circle class="d-line" cx="32" cy="32" r="26"/><path class="d-line" d="M24 24a8 8 0 1 1 11 7.5c-2 1-3 2.5-3 4.5v2"/><circle class="d-acc" cx="32" cy="46" r="3"/>',
    sliders: '<path class="d-line" d="M8 16h48M8 32h48M8 48h48"/><circle class="d-acc" cx="22" cy="16" r="5"/><circle class="d-acc" cx="40" cy="32" r="5"/><circle class="d-acc" cx="28" cy="48" r="5"/>',
    two: '<rect class="d-line" x="6" y="8" width="52" height="20" rx="5"/><rect class="d-line" x="6" y="36" width="52" height="20" rx="5"/><text class="d-num" x="13" y="24">1</text><text class="d-num" x="13" y="52">2</text><path class="d-acc-line" d="M26 18h24M26 46h18"/>',
    gear: '<circle class="d-line" cx="32" cy="32" r="9"/><path class="d-line" d="M32 4v8M32 52v8M4 32h8M52 32h8M12 12l6 6M46 46l6 6M12 52l6-6M46 18l6-6"/><circle class="d-acc" cx="32" cy="32" r="3"/>',
    signpost: '<path class="d-line" d="M30 4v56M22 60h16"/><path class="d-line" d="M30 12h20l6 6-6 6H30z"/><path class="d-acc-line" d="M30 30H12l-6 6 6 6h18"/>',
    megaphone: '<path class="d-line" d="M8 26h10l24-14v40L18 38H8z"/><path class="d-line" d="M16 38l4 14h8l-3-12"/><path class="d-acc-line" d="M50 24a10 10 0 0 1 0 16M56 18a18 18 0 0 1 0 28"/>',
    hash: '<path class="d-line" d="M24 8l-6 48M44 8l-6 48M10 22h46M8 42h46"/><circle class="d-acc" cx="31" cy="32" r="3.5"/>',
    calendar: '<rect class="d-line" x="6" y="12" width="52" height="46" rx="5"/><path class="d-line" d="M6 24h52M18 6v10M46 6v10"/><rect class="d-acc" x="16" y="32" width="10" height="8" rx="2"/><rect class="d-acc" x="38" y="42" width="10" height="8" rx="2"/>',
    gauge: '<path class="d-line" d="M8 44a24 24 0 0 1 48 0"/><path class="d-line" d="M12 52h40"/><path class="d-acc-line" d="M32 44l12-14"/><circle class="d-acc" cx="32" cy="44" r="4"/>',
    shapes: '<circle class="d-line" cx="18" cy="18" r="10"/><rect class="d-line" x="36" y="8" width="20" height="20" rx="3"/><path class="d-line" d="M18 36l11 20H7z"/><path class="d-acc-line" d="M46 36l10 10-10 10-10-10z"/>',
    stopwatch: '<circle class="d-line" cx="32" cy="36" r="22"/><path class="d-line" d="M26 6h12M32 6v8M50 16l4-4"/><path class="d-acc-line" d="M32 36V24"/><circle class="d-acc" cx="32" cy="36" r="3"/>',
    swap: '<path class="d-line" d="M8 22h44M42 12l10 10-10 10"/><path class="d-acc-line" d="M56 44H12M22 34L12 44l10 10"/>',
    compass: '<circle class="d-line" cx="32" cy="32" r="26"/><path class="d-line" d="M24 40l5-11 11-5-5 11z"/><circle class="d-acc" cx="32" cy="32" r="3"/><path class="d-line" d="M32 6v5M32 53v5M6 32h5M53 32h5"/>',
    link: '<path class="d-line" d="M28 36a10 10 0 0 0 14 0l10-10a10 10 0 0 0-14-14l-4 4"/><path class="d-acc-line" d="M36 28a10 10 0 0 0-14 0L12 38a10 10 0 0 0 14 14l4-4"/>',
    mic: '<rect class="d-line" x="24" y="6" width="16" height="30" rx="8"/><path class="d-line" d="M16 30a16 16 0 0 0 32 0M32 46v10M24 56h16"/><path class="d-acc-line" d="M8 22v12M56 22v12"/>',
    sparkle: '<path class="d-line" d="M28 8c2 12 6 16 18 18-12 2-16 6-18 18-2-12-6-16-18-18 12-2 16-6 18-18z"/><path class="d-acc" d="M50 38c1 5 3 7 8 8-5 1-7 3-8 8-1-5-3-7-8-8 5-1 7-3 8-8z"/>',
    rocket: '<path class="d-line" d="M40 8c8 0 16 8 16 16L34 46l-16-16z"/><path class="d-line" d="M22 34l-10 2-6 8 12 2M30 42l-2 10-8 6-2-12"/><circle class="d-acc" cx="42" cy="22" r="5"/>',
    briefcase: '<rect class="d-line" x="6" y="18" width="52" height="38" rx="5"/><path class="d-line" d="M24 18v-6a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v6M6 34h52"/><rect class="d-acc" x="28" y="30" width="8" height="8" rx="2"/>',
    gift: '<rect class="d-line" x="8" y="24" width="48" height="12" rx="3"/><path class="d-line" d="M12 36v20h40V36M32 24v32"/><path class="d-acc-line" d="M32 24c-4-10-16-12-16-4s12 4 16 4c4 0 16 4 16-4s-12-6-16 4z"/>'
  };
  const PAGE_ICON_FOR = {
    'How an interview feels from your side': 'thought', 'An interview is a two-way conversation': 'chat',
    "Today's plan": 'checklist', 'The bar for entry-level roles is higher now': 'rising',
    'Not selected does not mean not good enough': 'puzzle', 'It is a comparison between candidates': 'scale',
    'Research the company first': 'search', 'Projects are your experience': 'folder',
    'We care about your contribution': 'badge', 'Know your project in four layers': 'layers',
    'True story, practised delivery': 'book', 'Rambling vs answer first': 'direct',
    'Answer first, then the reasons': 'target', "Say I don't know, then add what you do know": 'help',
    'Simple, but not awkwardly simple': 'sliders', 'Two questions in one: answer both': 'two',
    'We grade the thinking, not just the answer': 'gear', 'Example: stuck in silence vs stuck out loud': 'signpost',
    'Think out loud': 'megaphone', 'Worked example 1: pair with a target sum': 'hash',
    'Worked example 2: how many meeting rooms': 'calendar', 'Worked example 3: a rate limiter': 'gauge',
    'Learn patterns, not problems': 'shapes', 'Constraints hint at the algorithm': 'stopwatch',
    'System design is about trade-offs': 'swap', 'Ask before you design': 'compass',
    'Walkthrough: a URL shortener': 'link', 'Articulation only comes with practice': 'mic',
    'Use AI as a coach, not a crutch': 'sparkle', 'Your two-week plan': 'rocket',
    'What to take with you': 'briefcase', 'Advice passed on': 'gift'
  };
  slides.forEach((s) => {
    if (s.classList.contains('title-slide') || s.classList.contains('thanks-slide') || s.classList.contains('closing')) return;
    const icon = s.classList.contains('divider') ? ICONS[s.dataset.part] : PAGE_ICONS[PAGE_ICON_FOR[s.dataset.title]];
    if (!icon) return;
    const d = document.createElement('div');
    const head = s.querySelector('.head');
    if (s.classList.contains('divider') || !head) {
      d.className = 'deco big v' + (divN++ % 3);
      d.setAttribute('aria-hidden', 'true');
      d.innerHTML = '<svg viewBox="0 0 64 64">' + icon + '</svg>';
      s.appendChild(d);
      return;
    }
    // Content slides: the icon opens the headline, as a marker for the topic.
    const mark = document.createElement('span');
    mark.className = 'head-icon';
    mark.setAttribute('aria-hidden', 'true');
    mark.innerHTML = '<svg viewBox="0 0 64 64">' + icon + '</svg>';
    head.prepend(mark);
  });

  DemoShell.initThemeToggle(document.getElementById('btnTheme'));
  DemoShell.initFullscreen(document.getElementById('btnFull'));

  const start = parseInt(location.hash.slice(1), 10);
  if (start >= 1 && start <= slides.length) go(start - 1, start > 1);
  else go(0);
})();
