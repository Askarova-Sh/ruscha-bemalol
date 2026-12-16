(function () {
'use strict';
const RD = window.RD;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const app = $('#app'), top = $('#top'), pop = $('#pop');
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = s => String(s).toLowerCase().replace(/ё/g, 'е').replace(/́/g, '').trim();
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pick = (a, n) => shuffle(a).slice(0, n);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const LV_ORDER = RD.levels.map(l => l.id);
const IV = [0, 1, 3, 7, 14, 30, 60, 120];
const MASTER = 3;

/* ================= storage & sync ================= */
const store = {
  get(k, d) { try { const v = localStorage.getItem('rb2_' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('rb2_' + k, JSON.stringify(v)); } catch (e) { toast("Xotiraga yozib bo'lmadi"); } }
};
const DEF = { name: '', rate: 0.9, voice: '', level: 'A1', unlocked: ['A1'], w: {}, t: {}, gp: {}, gt: {}, bk: {}, tr: {}, trs: {}, dd: {}, ex: {}, mine: {}, active: [], cur: {}, rv: {}, sp: {}, spa: {}, ea: {}, eas: {}, dls: {}, shs: {}, dv: 2, ts: 0 };
const S = Object.assign({}, DEF, store.get('state', {}));
S.cur = S.cur || {}; S.rv = S.rv || {}; S.sp = S.sp || {}; S.spa = S.spa || {}; ['ea', 'eas', 'dls', 'shs'].forEach(k => { S[k] = S[k] || {}; });
/* v3 migration: A1 texts were rewritten (longer) and lessons are now advanced manually */
if (S.dv !== 3) { Object.keys(S.t).forEach(k => { if (k.startsWith('A1:')) delete S.t[k]; }); Object.keys(S.dd).forEach(k => { if (k.startsWith('A1:')) delete S.dd[k]; }); S.cur.A1 = 1; S.dv = 3; try { localStorage.setItem('rb2_state', JSON.stringify(S)); } catch (e) {} }
const TG = (window.Telegram && window.Telegram.WebApp && window.Telegram.WebApp.initData) ? window.Telegram.WebApp : null;
const cloudOK = !!(TG && TG.CloudStorage && TG.isVersionAtLeast && TG.isVersionAtLeast('6.9'));
let cloudT = null;
function cloudSave() {
  if (!cloudOK) return; clearTimeout(cloudT);
  cloudT = setTimeout(() => { try { const js = JSON.stringify(S); const parts = []; for (let i = 0; i < js.length; i += 4000) parts.push(js.slice(i, i + 4000)); parts.forEach((p, i) => TG.CloudStorage.setItem('v2_' + i, p)); TG.CloudStorage.setItem('v2_n', String(parts.length)); } catch (e) {} }, 1500);
}
function cloudLoad(cb) {
  try { TG.CloudStorage.getItem('v2_n', (e, n) => { n = parseInt(n, 10); if (e || !n) return cb(null); const keys = Array.from({ length: n }, (_, i) => 'v2_' + i); TG.CloudStorage.getItems(keys, (e2, vals) => { if (e2 || !vals) return cb(null); try { cb(JSON.parse(keys.map(k => vals[k] || '').join(''))); } catch (x) { cb(null); } }); }); } catch (e) { cb(null); }
}
const save = () => { S.ts = Date.now(); store.set('state', S); cloudSave(); };
if (TG) {
  document.body.classList.add('tg');
  try { TG.ready(); TG.expand(); if (TG.setHeaderColor) TG.setHeaderColor('#4f46e5'); if (TG.setBackgroundColor) TG.setBackgroundColor('#f4f5fb'); } catch (e) {}
  const u = TG.initDataUnsafe && TG.initDataUnsafe.user;
  if (u && u.first_name && !S.name) S.name = u.first_name;
  try { TG.BackButton.onClick(() => goUp()); } catch (e) {}
}

/* ================= dates ================= */
function ymd(d = new Date()) { const z = n => String(n).padStart(2, '0'); return d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()); }
function addDays(s, n) { const [y, m, d] = s.split('-').map(Number); return ymd(new Date(y, m - 1, d + n)); }
function markActive() { const t = ymd(); if (!S.active.includes(t)) S.active.push(t); save(); }
function streak() { const set = new Set(S.active); let n = 0, d = ymd(); if (!set.has(d)) d = addDays(d, -1); while (set.has(d)) { n++; d = addDays(d, -1); } return n; }

/* ================= ui helpers ================= */
let tT;
function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.remove('hidden'); clearTimeout(tT); tT = setTimeout(() => t.classList.add('hidden'), 2600); }
const loaded = {};
function need(src) { return new Promise((res, rej) => { if (loaded[src]) return res(); const s = document.createElement('script'); s.src = src; s.onload = () => { loaded[src] = 1; res(); }; s.onerror = () => rej(new Error(src)); document.head.appendChild(s); }); }
const LV = () => RD.lv && RD.lv[S.level];
const lvMeta = id => RD.levels.find(l => l.id === id);

/* ================= speech ================= */
let voices = [];
function loadVoices() { if (!('speechSynthesis' in window)) return; voices = speechSynthesis.getVoices().filter(v => /^ru/i.test(v.lang)); }
if ('speechSynthesis' in window) { loadVoices(); speechSynthesis.onvoiceschanged = loadVoices; }
const getVoice = () => voices.find(v => v.name === S.voice) || voices.find(v => /google/i.test(v.name)) || voices[0] || null;
const auNorm = t => String(t).replace(/́/g, '').replace(/[«»„“"]/g, '').replace(/\s+/g, ' ').trim().toLowerCase().replace(/ё/g, 'е');
const fnv = t => { let h = 0x811c9dc5; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return ('0000000' + h.toString(16)).slice(-8); };
let auSet = null;
function auHas(h) { if (!auSet) auSet = new Set(((window.RD && RD.au) || '').split(',')); return auSet.has(h); }
const player = new Audio(); player.preload = 'auto';
let ttsWarned = false;
function ttsSay(text, opt, res) {
  if (!('speechSynthesis' in window)) { if (!ttsWarned) { ttsWarned = true; toast("Bu gap uchun audio yo'q"); } return res(); }
  const u = new SpeechSynthesisUtterance(String(text).replace(/́/g, '').replace(/[«»„“]/g, ''));
  u.lang = 'ru-RU'; const v = getVoice(); if (v) u.voice = v; u.rate = opt.slow ? 0.65 : S.rate;
  let done = false; const fin = () => { if (!done) { done = true; res(); } };
  u.onend = fin; u.onerror = fin; setTimeout(fin, 4000 + String(text).length * 170);
  if (!opt.queue) speechSynthesis.cancel(); speechSynthesis.speak(u);
}
function say(text, opt = {}) {
  return new Promise(res => {
    const h = fnv(auNorm(text));
    if (!auHas(h)) return ttsSay(text, opt, res);
    let done = false; const fin = () => { if (!done) { done = true; player.onended = player.onerror = null; res(); } };
    player.onended = fin;
    player.onerror = () => { player.onerror = null; if (!done) { done = true; ttsSay(text, opt, res); } };
    try { player.pause(); } catch (e) {}
    player.src = 'audio/' + h.slice(0, 2) + '/' + h + '.mp3';
    player.playbackRate = (opt.slow ? 0.75 : Math.min(1.2, Math.max(0.7, S.rate / 0.9))) * (opt.low ? 0.88 : 1);
    try { player.preservesPitch = player.webkitPreservesPitch = !opt.low; } catch (e) {}
    const pr = player.play(); if (pr && pr.catch) pr.catch(() => { if (!done) { done = true; ttsSay(text, opt, res); } });
  });
}
let seqId = 0;
function stopAll() { seqId++; try { player.pause(); player.onended && player.onended(); } catch (e) {} if ('speechSynthesis' in window) speechSynthesis.cancel(); }
async function playSeq(list, slow) { stopAll(); const id = seqId; await sleep(80); for (const t of list) { if (id !== seqId) return; await say(t, { slow, queue: true }); await sleep(300); } }
const sentences = t => String(t).split(/(?<=[.!?…])\s+/).filter(Boolean);
const playBtn = (t, slow) => `<button class="play${slow ? ' slow' : ''}" data-say="${esc(t)}"${slow ? ' data-slow="1"' : ''}>${slow ? '0.6×' : '▶'}</button>`;

/* ================= dictionary / tap-translate ================= */
function dictFor(lv) { return need(`data/dict/${lv}.js`).then(() => RD.dict[lv]); }
function lookup(dict, word) {
  if (!dict) return null; const k = norm(word); const g = RD.gx && RD.gx[k];
  const o = lookup0(dict, k); if (g && !(o && o.uz)) return { lemma: g[0], uz: g[1], en: o ? o.en : '' }; return o;
}
function lookup0(dict, k) {
  let f = dict.F[k];
  if (!f && k.includes('-')) f = dict.F[k.split('-')[0]];
  if (!f) return null; const L = dict.L[f[0]]; return { lemma: L[0], uz: f[1] || L[1], en: L[2] };
}
const TOK = /[А-Яа-яЁё́]+(?:-[А-Яа-яЁё́]+)*/g;
const tokenize = text => esc(text).replace(TOK, m => `<span class="w${S.mine[norm(m)] ? ' mine' : ''}">${m}</span>`);
let curDict = null;
function bindReader(root, lv) {
  dictFor(lv).then(d => { curDict = d; }).catch(() => {});
  root.addEventListener('click', e => { const w = e.target.closest('.w'); if (w) showWord(w); });
}
function showWord(el) {
  $$('.w.hl').forEach(x => x.classList.remove('hl')); el.classList.add('hl');
  const word = el.textContent; const o = lookup(curDict, word); const k = norm(word);
  pop.innerHTML = `<button class="x" id="px">×</button>
    <div class="row" style="gap:10px">${playBtn(word)}<div><div class="pw">${esc(word)}</div>${o && norm(o.lemma) !== k ? `<div class="pl">asl shakli: <b>${esc(o.lemma)}</b></div>` : (o && o.lemma.replace(/\u0301/g,'') !== word ? `<div class="pl">${esc(o.lemma)}</div>` : '')}</div></div>
    ${o ? `${o.uz ? `<div class="puz">🇺🇿 ${esc(o.uz)}</div>` : ''}${o.en ? `<div class="pen">🇬🇧 ${esc(o.en)}</div>` : ''}` : `<div class="pen" style="margin-top:6px">Bu so'z lug'atda topilmadi.</div>`}
    <div class="row" style="margin-top:10px">${o && (o.uz || o.en) ? `<button class="btn sm" id="padd">${S.mine[k] ? "✓ Lug'atimda" : "+ Lug'atimga"}</button>` : ''}<a class="btn sm ghost" target="_blank" rel="noopener" href="https://translate.google.com/?sl=ru&tl=uz&text=${encodeURIComponent(word)}">Google</a></div>`;
  pop.classList.remove('hidden'); say(word);
  $('#px').onclick = hidePop;
  const b = $('#padd'); if (b) b.onclick = () => { if (!S.mine[k]) { S.mine[k] = { ru: o.lemma || word, f: word, uz: o.uz || o.en, en: o.en, b: 0, d: ymd() }; save(); $$('.reader .w').forEach(x => { if (norm(x.textContent) === k) x.classList.add('mine'); }); toast("Mening so'zlarimga qo'shildi"); } hidePop(); };
}
function hidePop() { pop.classList.add('hidden'); $$('.w.hl').forEach(x => x.classList.remove('hl')); }

/* global click */
document.addEventListener('click', e => {
  const s = e.target.closest('[data-say]'); if (s) { e.preventDefault(); stopAll(); setTimeout(() => say(s.dataset.say, { slow: s.dataset.slow === '1' }), 60); return; }
  const ext = e.target.closest('a[target="_blank"]'); if (ext && TG) { e.preventDefault(); try { TG.openLink(ext.href); } catch (x) {} return; }
  if (!e.target.closest('#pop') && !e.target.closest('.w')) hidePop();
});

/* ================= progress model ================= */
const wkey = (lv, id) => lv + ':' + id;
function wordsOf(lv) { const L = RD.lv && RD.lv[lv]; return L ? L.words : []; }
function dayOf(lv, n) { const L = RD.lv && RD.lv[lv]; return L ? L.days[n - 1] : null; }
const tkey = (lv, d, k) => `${lv}:${d}:${k}`;
function dayStatus(lv, n) {
  const d = dayOf(lv, n); if (!d) return null;
  const tr = !!S.trs[`${lv}:${n}`];
  if (d.r) {
    const w = !!S.rv[`${lv}:${n}`], g = (S.gt[`${lv}:${d.g[0]}`] || 0) >= 80;
    return { r: 1, w, g, tr, done: w && g && tr };
  }
  const wl = d.w.filter(id => (S.w[wkey(lv, id)] || {}).b >= 1).length;
  const s = (S.t[tkey(lv, n, 's')] || 0) >= 4, l = (S.t[tkey(lv, n, 'l')] || 0) >= 4;
  const g = !!S.gp[`${lv}:${d.g[0]}:${d.g[1]}`];
  const sp = !d.p || !!S.sp[`${lv}:${n}`];
  return { words: wl, wordsN: d.w.length, s, l, g, tr, sp, done: wl === d.w.length && s && l && g && tr && sp };
}
function curDay(lv) {
  const L = RD.lv && RD.lv[lv]; if (!L) return 1;
  if (!S.cur[lv]) { let n = 1; while (n < L.days.length && S.dd[`${lv}:${n}`]) n++; S.cur[lv] = n; }
  return Math.min(Math.max(1, S.cur[lv]), L.days.length);
}
const isDone = (lv, n) => !!S.dd[`${lv}:${n}`];
function finishLesson(lv, n) {
  const L = LV(); const st = dayStatus(lv, n); if (!st || !st.done) return;
  if (!S.dd[`${lv}:${n}`]) S.dd[`${lv}:${n}`] = ymd();
  if (n === curDay(lv) && n < L.days.length) S.cur[lv] = n + 1;
  markActive(); save(); toast(`🎉 ${n}-dars yakunlandi!`); go('#/');
}
function checkDayDone(lv, n) { const st = dayStatus(lv, n); if (st && st.done && !S.dd[`${lv}:${n}`]) toast("✅ Barcha vazifalar bajarildi — «Darsni yakunlash» tugmasini bosing"); }
function gate(lv) {
  const L = RD.lv && RD.lv[lv]; if (!L) return null;
  const W = L.words.length, wm = L.words.filter(w => (S.w[wkey(lv, w.id)] || {}).b >= MASTER).length;
  const T = L.days.filter(d => !d.r).length * 2; let tp = 0; for (let n = 1; n <= L.days.length; n++) { if (L.days[n - 1].r) continue; if ((S.t[tkey(lv, n, 's')] || 0) >= 4) tp++; if ((S.t[tkey(lv, n, 'l')] || 0) >= 4) tp++; }
  const G = L.topics.length, gp = L.topics.filter(t => (S.gt[`${lv}:${t.id}`] || 0) >= 80).length;
  const bk = S.bk[lv] || { read: {} }; const book = RD.book && RD.book[lv]; const C = book ? book.ch.length : (lvMeta(lv).bookCh || 0);
  const cr = Object.keys(bk.read || {}).length;
  return { W, wm, T, tp, G, gp, C: C || cr || 1, cr, all: wm === W && tp === T && gp === G && C && cr >= C && L.days.length >= (L.total || 0) };
}
function dueWords() {
  const t = ymd(); const out = [];
  for (const lv of S.unlocked) { const ws = wordsOf(lv); ws.forEach(w => { const s = S.w[wkey(lv, w.id)]; if (s && s.b >= 1 && s.b < 7 && s.d <= t && !s.k) out.push({ lv, w, key: wkey(lv, w.id) }); }); }
  Object.keys(S.mine).forEach(k => { const m = S.mine[k]; if ((m.d || t) <= t) out.push({ mine: k, w: { ru: m.ru, a: m.ru, f: m.f, uz: m.uz, en: m.en }, key: 'm:' + k }); });
  return out;
}

/* ================= router ================= */
const routes = { home: vHome, lesson: vHome, rv: vRvWords, sp: vSp, ea: vEa, dl: vDl, sh: vSh, vocab: vVocab, learn: vLearn, review: vReview, allw: vAllWords, read: vRead, text: vText, gram: vGram, topic: vTopic, part: vPart, gtest: vGTest, book: vBook, ch: vChapter, tr: vTr, levels: vLevels, exam: vExam, set: vSettings, day: vDay };
const TABOF = { home: 'home', lesson: 'home', rv: 'home', sp: 'home', ea: 'home', dl: 'home', sh: 'home', day: 'home', tr: 'home', levels: 'home', exam: 'home', set: 'home', vocab: 'vocab', learn: 'vocab', review: 'vocab', allw: 'vocab', read: 'read', text: 'read', gram: 'gram', topic: 'gram', part: 'gram', gtest: 'gram', book: 'book', ch: 'book' };
/* Orqaga = bir pog'ona yuqoriga: ichki sahifa → bo'limi → bosh ekran (kirilgan bo'limlar ketma-ketligi emas) */
const HUBS = ['home', 'lesson', 'vocab', 'read', 'gram', 'topic', 'book'];
let hub = '#/';
const partsOf = h => { const p = String(h || '').replace(/^#\/?/, '').split('/'); if (!routes[p[0]]) p[0] = 'home'; return p; };
function upOf(h) {
  const p = partsOf(h), r = p[0];
  if (r === 'home') return null;
  if (['lesson', 'vocab', 'read', 'gram', 'book'].includes(r)) return '#/';
  if (r === 'topic') return '#/gram';
  if (r === 'gtest') return partsOf(hub)[0] === 'topic' || partsOf(hub)[0] === 'gram' ? '#/topic/' + p[1] : hub;
  if (r === 'part') return partsOf(hub)[0] === 'topic' ? '#/topic/' + p[1] : hub;
  if (['levels', 'set', 'exam', 'day'].includes(r)) return '#/';
  return hub;
}
function go(h) { if ((location.hash || '#/') !== h) history.replaceState({ c: 1 }, '', h); route(); }
function goUp() { const u = upOf(location.hash); if (u) go(u); }
function route() {
  stopAll(); hidePop(); kbHide();
  const parts = location.hash.replace(/^#\/?/, '').split('/'); const r = routes[parts[0]] ? parts[0] : 'home';
  $$('#tabs a').forEach(a => a.classList.toggle('on', a.dataset.t === TABOF[r]));
  if (TG) { try { r === 'home' ? TG.BackButton.hide() : TG.BackButton.show(); } catch (e) {} }
  here = location.hash || '#/';
  if (HUBS.includes(r)) hub = location.hash || '#/';
  renderTop(); routes[r](...parts.slice(1)); window.scrollTo(0, 0);
}
window.addEventListener('hashchange', route);
/* Telefonning "orqaga" tugmasi ham shu tartibda ishlaydi: tarixda faqat bitta qo'riqchi yozuv turadi */
if (!(history.state && history.state.c)) { const h = location.hash || '#/'; history.replaceState({ g: 1 }, '', h); history.pushState({ c: 1 }, '', h); }
let here = location.hash || '#/';
window.addEventListener('popstate', e => {
  if (!(e.state && e.state.g)) return;
  const u = upOf(here); if (!u) { history.back(); return; }
  history.pushState({ c: 1 }, '', u); route();
});
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="#"], [data-go]'); if (!a || e.defaultPrevented || e.ctrlKey || e.metaKey) return;
  e.preventDefault(); const h = a.dataset.go || a.getAttribute('href');
  go(h);
});
function renderTop() {
  const m = lvMeta(S.level); const L = LV();
  top.innerHTML = `<a class="lvchip" href="#/levels"><div class="lvbadge">${S.level}</div><div class="lvtxt"><b>${esc(m.name)}</b><span>${L ? `${curDay(S.level)}-dars / ${L.total || L.days.length}` : 'tayyorlanmoqda'}</span></div></a>
  <div class="row"><span class="streak">🔥 ${streak()}</span><a class="iconbtn" href="#/set">⚙️</a></div>`;
}
const backLink = (h, t) => `<a class="back" href="${h}">← ${esc(t)}</a>`;

/* ================= HOME ================= */
function vHome(nStr) {
  const L = LV(); const lv = S.level;
  if (!L) { app.innerHTML = `<div class="hero"><h1>${lv} darajasi</h1><p>Bu darajaning darslari tayyorlanmoqda. Kitobni hozirdan o'qishingiz mumkin.</p></div><a class="task" href="#/book"><div class="ic">📕</div><div class="tt"><b>Kitob</b><span>${esc(lvMeta(lv).book.uz)}</span></div></a><a class="task" href="#/review"><div class="ic">🔁</div><div class="tt"><b>Takrorlash</b><span>${dueWords().length} ta so'z</span></div></a>`; return; }
  const cur = curDay(lv); let n = +nStr || cur; if (n > cur) n = cur;
  const d = dayOf(lv, n); const st = dayStatus(lv, n); const g = gate(lv);
  const due = dueWords().length; const topic = L.topics[d.g[0]];
  const pct = Math.round((Object.keys(S.dd).filter(k => k.startsWith(lv + ':')).length / L.days.length) * 100);
  const bk = S.bk[lv] || {}; const done = isDone(lv, n);
  const nav = `<div class="row" style="justify-content:space-between;margin:-4px 0 10px">${n > 1 ? `<a class="btn sm ghost" href="#/lesson/${n - 1}">← ${n - 1}-dars</a>` : '<span></span>'}${n < cur ? `<a class="btn sm ghost" href="#/lesson/${n + 1}">${n + 1}-dars →</a>` : ''}</div>`;
  const hero = `<div class="hero ${d.r ? 'rv' : ''}"><div class="small" style="opacity:.85">${n}-dars${d.r ? ' · 🔁 takrorlash' : ''}${done ? ' · ✓ yakunlangan' : n === cur ? ' · joriy dars' : ''}</div><h1>${n === cur && !d.r ? `Salom${S.name ? ', ' + esc(S.name) : ''}!` : esc(d.r ? d.t : d.t)}</h1><p>${esc(d.goal)}</p><div class="bar"><i style="width:${pct}%"></i></div><div class="small" style="margin-top:6px;opacity:.85">${lv} darajasi: ${pct}%</div></div>`;
  let tasks;
  if (d.r) {
    tasks = `<a class="task ${st.w ? 'done' : ''}" href="#/rv/${n}"><div class="ic">🃏</div><div class="tt"><b>So'zlarni takrorlash</b><span>${d.b[0]}–${d.b[d.b.length - 1]}-darslar so'zlari (${d.w.length} ta) — 30 talik test</span></div><div class="st">${st.w ? '✓' : ''}</div></a>
    <a class="task ${st.g ? 'done' : ''}" href="#/gtest/${d.g[0]}"><div class="ic">🧩</div><div class="tt"><b>Grammatika testi (≥80%)</b><span>${esc(topic.t)} — barcha 6 qism aralash</span></div><div class="st">${S.gt[`${lv}:${d.g[0]}`] != null ? S.gt[`${lv}:${d.g[0]}`] + '%' : ''}</div></a>
    <a class="task ${st.tr ? 'done' : ''}" href="#/tr/${n}"><div class="ic">✍️</div><div class="tt"><b>Tarjima: 10 ta aralash gap</b><span>Oxirgi 6 ta darsdan</span></div><div class="st">${st.tr ? '✓' : ''}</div></a>
    ${moreTasks(lv, n, d)}
    <div class="card"><b>Ixtiyoriy: matnlarni qayta o'qing</b><p class="small muted" style="margin:4px 0 8px">Qayta o'qish so'z va grammatikani eslab qolishga eng yaxshi yordam beradi.</p>${d.b.map(m => { const x = dayOf(lv, m); return `<a class="chap" href="#/text/${m}/l"><div class="n">${m}</div><div style="flex:1">${esc(x.l.t)}</div></a>`; }).join('')}</div>`;
  } else {
    tasks = `<a class="task ${st.words === st.wordsN ? 'done' : ''}" href="#/learn/${n}"><div class="ic">🃏</div><div class="tt"><b>Yangi so'zlar</b><span>${d.w.length} ta so'z: ${esc(d.w.slice(0, 4).map(id => L.words[id].ru).join(', '))}…</span></div><div class="st">${st.words}/${st.wordsN}</div></a>
  <a class="task ${due ? '' : 'done'}" href="#/review"><div class="ic">🔁</div><div class="tt"><b>Takrorlash</b><span>Oldingi so'zlar — unutmaslik uchun</span></div><div class="st">${due ? due + ' ta' : '✓'}</div></a>
  <a class="task ${st.g ? 'done' : ''}" href="#/part/${d.g[0]}/${d.g[1]}"><div class="ic">🧩</div><div class="tt"><b>Grammatika</b><span>${esc(topic.t)} · ${d.g[1] + 1}-qism</span></div><div class="st">${st.g ? '✓' : ''}</div></a>
  <a class="task ${st.s ? 'done' : ''}" href="#/text/${n}/s"><div class="ic">💬</div><div class="tt"><b>Qisqa matn + 5 test</b><span>${esc(d.s.t)}</span></div><div class="st">${S.t[tkey(lv, n, 's')] != null ? S.t[tkey(lv, n, 's')] + '/5' : ''}</div></a>
  <a class="task ${st.l ? 'done' : ''}" href="#/text/${n}/l"><div class="ic">📰</div><div class="tt"><b>Uzun matn + 5 test</b><span>${esc(d.l.t)}</span></div><div class="st">${S.t[tkey(lv, n, 'l')] != null ? S.t[tkey(lv, n, 'l')] + '/5' : ''}</div></a>
  <a class="task ${st.tr ? 'done' : ''}" href="#/tr/${n}"><div class="ic">✍️</div><div class="tt"><b>Tarjima: 10 ta gap</b><span>Yozing → nusxa oling → Claude tekshiradi</span></div><div class="st">${st.tr ? '✓' : ''}</div></a>
  ${d.p ? `<a class="task ${st.sp ? 'done' : ''}" href="#/sp/${n}"><div class="ic">🗣</div><div class="tt"><b>Gapirish</b><span>Matnni qayta aytib berish + 4 ta savolga og'zaki javob</span></div><div class="st">${st.sp ? '✓' : ''}</div></a>` : ''}
  ${moreTasks(lv, n, d)}`;
  }
  const left = d.r ? [!st.w && "so'z testi", !st.g && 'grammatika testi', !st.tr && 'tarjima'] : [st.words < st.wordsN && `so'zlar (${st.wordsN - st.words} ta)`, !st.g && 'grammatika', !st.s && 'qisqa matn testi (≥4/5)', !st.l && 'uzun matn testi (≥4/5)', !st.tr && 'tarjima', !st.sp && 'gapirish'];
  const fin = done ? `<div class="card celebrate"><div class="em">✅</div><b>${n}-dars yakunlangan</b>${n === cur - 1 || n < cur ? `<p class="muted small">Xohlasangiz bu darsni qayta takrorlashingiz mumkin.</p><a class="btn big" href="#/lesson/${cur}">Joriy darsga (${cur}) →</a>` : ''}</div>`
    : st.done ? `<button class="btn big ok" id="fin">✓ Darsni yakunlash${n < L.days.length ? ` va ${n + 1}-darsga o'tish` : ''}</button>`
    : `<button class="btn big ghost" disabled>🔒 Darsni yakunlash</button><p class="small muted" style="text-align:center;margin-top:6px">Qolgan vazifalar: ${left.filter(Boolean).join(', ')}. Keyingi darsga faqat o'zingiz «Darsni yakunlash» ni bosganda o'tasiz.</p>`;
  app.innerHTML = nav + hero + (d.new === undefined && !d.r ? `<div class="card small muted">ℹ️ Bu dars matnlari tez orada uzunroq matnlarga yangilanadi.</div>` : '') + tasks + `
  <a class="task" href="#/book${bk.last != null ? '/' + bk.last : ''}"><div class="ic">📕</div><div class="tt"><b>Kitob</b><span>${esc(lvMeta(lv).book.uz)}</span></div><div class="st">${g.cr}/${g.C}</div></a>
  ${fin}
  <div class="card gate"><div class="spread"><b>${lv} → ${LV_ORDER[LV_ORDER.indexOf(lv) + 1] || '🏆'} ga o'tish sharti</b><a class="small" href="#/levels">Batafsil</a></div>${gateHtml(g)}
  <button class="btn big ${g.all ? 'acc' : 'ghost'}" style="margin-top:10px" ${g.all ? '' : 'disabled'} data-go="#/exam">${g.all ? '🏁 Daraja imtihoni' : '🔒 Imtihon — barcha shartlar bajarilganda'}</button></div>
  <a class="task" href="#/day/list"><div class="ic">📅</div><div class="tt"><b>Barcha darslar</b><span>O'tilgan darslarga qaytish</span></div></a>`;
  const fb = $('#fin'); if (fb) fb.onclick = () => finishLesson(lv, n);
  if (done && n === L.days.length && (L.total || 0) > L.days.length) { const c = document.createElement('div'); c.className = 'card'; c.innerHTML = `<b>⏳ Keyingi darslar tayyorlanmoqda</b><p class="small muted" style="margin:4px 0 0">${lv} darajasining ${L.days.length + 1}–${L.total}-darslari tez orada qo'shiladi. Hozircha takrorlash, kitob va o'tgan matnlar bilan shug'ullaning.</p>`; fb ? fb.after(c) : $('.celebrate') && $('.celebrate').after(c); }
}
function vRvWords(nStr) {
  const L = LV(); const lv = S.level; const n = +nStr; const d = dayOf(lv, n); if (!d || !d.r || n > curDay(lv)) return go('#/');
  const ws = d.w.map(id => L.words[id]);
  const sc = w => { const x = S.w[wkey(lv, w.id)] || {}; return (x.b || 0) + Math.random() * 2; };
  const items = ws.slice().sort((a, b) => sc(a) - sc(b)).slice(0, 30).map(w => ({ lv, w, key: wkey(lv, w.id) }));
  quiz(items, ws, 'block', () => { S.rv[`${lv}:${n}`] = ymd(); markActive(); save(); checkDayDone(lv, n); go('#/lesson/' + n); });
}
function gateHtml(g) {
  const row = (t, a, b) => `<div class="g"><div class="spread"><span>${t}</span><b>${a}/${b}</b></div><div class="bar ${a >= b ? 'ok' : ''}"><i style="width:${Math.min(100, Math.round(a / b * 100))}%"></i></div></div>`;
  return row("So'zlar o'zlashtirilgan", g.wm, g.W) + row('Matnlar (test ≥4/5)', g.tp, g.T) + row('Grammatika mavzulari (≥80%)', g.gp, g.G) + row("Kitob boblari o'qilgan", g.cr, g.C);
}
function vDay() {
  const L = LV(); if (!L) return vHome(); const lv = S.level; const cur = curDay(lv);
  app.innerHTML = backLink('#/', 'Dars') + `<h1>Darslar</h1><p class="sub">Yashil — yakunlangan, binafsha — joriy dars, 🔁 — takrorlash darsi. Har 6 ta darsdan keyin takrorlash bor.</p><div class="daygrid">${L.days.map(d => { const c = isDone(lv, d.n) ? 'done' : d.n === cur ? 'cur' : d.n > cur ? 'lock' : ''; return d.n > cur ? `<span class="${c} ${d.r ? 'rv' : ''}">${d.r ? '🔁' : d.n}</span>` : `<a href="#/lesson/${d.n}" class="${c} ${d.r ? 'rv' : ''}">${d.r ? '🔁' : d.n}</a>`; }).join('')}</div>`;
}

/* ================= VOCAB ================= */
function vVocab() {
  const L = LV(); const lv = S.level; const n = curDay(lv); const due = dueWords();
  const all = L ? L.words.length : 0; const m = L ? L.words.filter(w => (S.w[wkey(lv, w.id)] || {}).b >= MASTER).length : 0;
  const learning = L ? L.words.filter(w => { const b = (S.w[wkey(lv, w.id)] || {}).b; return b >= 1 && b < MASTER; }).length : 0;
  app.innerHTML = `<h1>Lug'at</h1><p class="sub">So'zlar 1, 3, 7, 14, 30 kundan keyin qayta chiqadi. 3 marta to'g'ri topsangiz — o'zlashtirildi.</p>
  <div class="card"><div class="spread"><b>${lv}: ${m} / ${all} o'zlashtirildi</b><span class="pill">${learning} o'rganilmoqda</span></div><div class="bar ok" style="margin-top:8px"><i style="width:${all ? m / all * 100 : 0}%"></i></div></div>
  ${L && !dayOf(lv, n).r ? `<a class="task" href="#/learn/${n}"><div class="ic">✨</div><div class="tt"><b>Joriy dars so'zlari (${n}-dars)</b><span>Tanishish + test</span></div></a>` : ''}
  <a class="task ${due.length ? '' : 'done'}" href="#/review"><div class="ic">🔁</div><div class="tt"><b>Takrorlash</b><span>${due.length ? due.length + " ta so'z kutyapti" : "Bugun takrorlash yo'q"}</span></div></a>
  <a class="task" href="#/allw"><div class="ic">📋</div><div class="tt"><b>Barcha so'zlar</b><span>Darslar bo'yicha ro'yxat va holat</span></div></a>
  <a class="task" href="#/allw/mine"><div class="ic">⭐</div><div class="tt"><b>Mening so'zlarim</b><span>Matn va kitobdan qo'shganlaringiz: ${Object.keys(S.mine).length}</span></div></a>`;
}
function wordRow(w, lv, withKnown) {
  const s = S.w[wkey(lv, w.id)] || {}; const b = s.b || 0;
  return `<div class="wcard">${playBtn(w.ru)}<div style="flex:1;min-width:0"><div class="ru">${esc(w.a || w.ru)}</div><div class="uz">${esc(w.uz)}</div>${w.en ? `<div class="en">${esc(w.en)}</div>` : ''}</div>${withKnown ? (b >= MASTER ? `<span class="pill ok known">✓ biladi</span>` : `<button class="btn sm ghost known" data-known="${w.id}">Bilaman</button>`) : `<span class="pill ${b >= MASTER ? 'ok' : b ? '' : 'gray'}">${b >= MASTER ? '✓' : b ? b + '/3' : 'yangi'}</span>`}</div>`;
}
function vLearn(nStr) {
  const L = LV(); if (!L) return vVocab(); const lv = S.level; const n = +nStr || curDay(lv);
  if (n > curDay(lv)) { go('#/learn/' + curDay(lv)); return; }
  const d = dayOf(lv, n); if (d.r) { go('#/rv/' + n); return; } const ws = d.w.map(id => L.words[id]);
  app.innerHTML = backLink('#/lesson/' + n, n + '-dars') + `<h1>${n}-dars so'zlari</h1><p class="sub">Har bir so'zni eshiting va ovoz chiqarib ayting. Bilgan so'zingizga «Bilaman» bosing — u darhol o'zlashtirilgan hisoblanadi.</p>
  <div class="card"><div class="row" style="margin-bottom:6px"><button class="btn sm ghost" id="allp">▶ Hammasini tinglash</button></div>${ws.map(w => wordRow(w, lv, true)).join('')}</div>
  <button class="btn big" id="startq">✍ Testni boshlash</button>`;
  $('#allp').onclick = () => playSeq(ws.map(w => w.ru));
  $$('[data-known]').forEach(b => b.onclick = () => { S.w[wkey(lv, +b.dataset.known)] = { b: 5, d: addDays(ymd(), 60), k: 1 }; save(); b.outerHTML = `<span class="pill ok known">✓ biladi</span>`; checkDayDone(lv, n); });
  $('#startq').onclick = () => {
    const pool = ws.filter(w => !((S.w[wkey(lv, w.id)] || {}).b >= 1));
    if (!pool.length) { toast("Bu darsning barcha so'zlari o'rganilgan!"); return; }
    quiz(pool.map(w => ({ lv, w, key: wkey(lv, w.id) })), L.words, 'learn', () => { checkDayDone(lv, n); go('#/lesson/' + n); });
  };
}
function vReview() {
  const due = shuffle(dueWords()).slice(0, 40);
  if (!due.length) { app.innerHTML = backLink('#/vocab', "Lug'at") + `<div class="card celebrate"><div class="em">✅</div><h2>Bugun takrorlash yo'q</h2><p class="muted">Yangi so'zlarni o'rganing — ertaga ular shu yerda chiqadi.</p></div>`; return; }
  const pool = [...wordsOf(S.level), ...Object.values(S.mine).map(m => ({ ru: m.ru, uz: m.uz }))];
  quiz(due, pool, 'review', () => go('#/vocab'));
}
function quiz(items, pool, mode, done) {
  let q = items.map(x => Object.assign({}, x)); const total = q.length; const res = []; let i = 0;
  const uzPool = [...new Set(pool.map(w => w.uz).filter(Boolean))], ruPool = [...new Set(pool.map(w => w.ru))];
  const next = () => {
    if (i >= q.length) {
      const ok = res.filter(Boolean).length; markActive();
      app.innerHTML = `<div class="card celebrate"><div class="em">${ok === res.length ? '🏆' : '👏'}</div><h2>${ok} / ${res.length} to'g'ri</h2><p class="muted">${mode === 'learn' ? "To'g'ri topilgan so'zlar ertaga takrorlashga chiqadi." : mode === 'block' ? "Blok so'zlari takrorlandi. Xato qilinganlari tez-tez chiqadi." : "Takrorlash tugadi."}</p><button class="btn big" id="qd">Davom etish</button></div>`;
      $('#qd').onclick = done; return;
    }
    const it = q[i]; const w = it.w; const s = it.mine ? S.mine[it.mine] : (S.w[it.key] || { b: 0 });
    const sayT = [w.ru, w.f].find(t => t && auHas(fnv(auNorm(t))));
    let type = ['ru2uz', 'audio', 'uz2ru'][(s.b || 0) >= 2 ? 2 : (i % 2 ? 1 : 0)];
    if (type === 'audio' && !sayT) type = i % 4 === 1 ? 'uz2ru' : 'ru2uz';
    const spk = sayT || w.ru;
    const right = type === 'uz2ru' ? w.ru : w.uz;
    const opts = shuffle([right, ...pick((type === 'uz2ru' ? ruPool : uzPool).filter(x => x !== right), 3)]);
    app.innerHTML = `<div class="spread"><a class="back" href="#/vocab">✕ Chiqish</a><span class="small muted">${i + 1} / ${q.length}</span></div>
      <div class="qprog">${q.map((_, j) => `<i class="${j < i ? (res[j] ? 'ok' : 'no') : j === i ? 'cur' : ''}"></i>`).join('')}</div>
      <div class="flash">${type === 'audio' ? `<div class="muted small">Tinglang va ma'nosini tanlang</div><div style="display:flex;justify-content:center;gap:10px">${playBtn(spk)}${playBtn(spk, 1)}</div>` : type === 'ru2uz' ? `<div class="muted small">Ma'nosini tanlang</div><div class="big">${esc(w.a || w.ru)}</div>${sayT ? playBtn(spk) : ''}` : `<div class="muted small">Ruschasini tanlang</div><div class="big" style="font-size:24px">${esc(w.uz)}</div>`}</div>
      <div class="opts">${opts.map(o => `<button class="opt" data-v="${esc(o)}">${esc(o)}</button>`).join('')}</div><div id="qfb"></div>`;
    if (type !== 'uz2ru' && sayT) setTimeout(() => say(spk), 150);
    $$('.opt').forEach(b => b.onclick = () => {
      if (b.dataset.done) return; $$('.opt').forEach(x => x.dataset.done = 1);
      const ok = b.dataset.v === right; b.classList.add(ok ? 'right' : 'wrong'); if (!ok) $$('.opt').find(x => x.dataset.v === right).classList.add('right');
      const first = res.length <= i ? true : false; res[i] = ok;
      apply(it, ok); if (!ok) q.push(Object.assign({}, it, { again: 1 }));
      if ((type === 'uz2ru' || !ok) && sayT) say(spk);
      $('#qfb').innerHTML = `<div class="fb ${ok ? 'ok' : 'no'}">${ok ? "✓ To'g'ri!" : "✗ " + esc(w.ru) + ' — ' + esc(w.uz)}</div><button class="btn big" style="margin-top:12px" id="qn">Keyingi →</button>`;
      let moved = false; const go2 = () => { if (moved) return; moved = true; i++; next(); };
      $('#qn').onclick = go2;
      const qn = $('#qn'); if (ok) setTimeout(() => { if (document.body.contains(qn)) go2(); }, 900);
    });
  };
  function apply(it, ok) {
    const t = ymd();
    if (it.mine) { const m = S.mine[it.mine]; if (it.again) { save(); return; } if (ok) { m.b = Math.min((m.b || 0) + 1, 7); m.d = addDays(t, IV[m.b]); } else { m.b = 0; m.d = addDays(t, 1); } save(); return; }
    const s = S.w[it.key] || { b: 0 };
    if (it.again) { if (ok && !s.b) { s.b = 1; s.d = addDays(t, 1); } S.w[it.key] = s; save(); return; }
    if (ok) { s.b = Math.min((s.b || 0) + 1, 7); s.d = addDays(t, IV[s.b]); } else { s.b = s.b >= 1 ? 1 : 0; s.d = addDays(t, 1); }
    S.w[it.key] = s; save();
  }
  next();
}
function vAllWords(which) {
  const lv = S.level; const L = LV();
  if (which === 'mine') {
    const ks = Object.keys(S.mine);
    app.innerHTML = backLink('#/vocab', "Lug'at") + `<h1>Mening so'zlarim</h1><p class="sub">Matn va kitoblardan qo'shgan so'zlaringiz. Ular ham takrorlashga chiqadi.</p><div class="card">${ks.length ? ks.map(k => { const m = S.mine[k]; return `<div class="wcard">${playBtn(m.ru)}<div style="flex:1"><div class="ru">${esc(m.ru)}</div><div class="uz">${esc(m.uz)}</div></div><button class="btn sm ghost" data-del="${esc(k)}">×</button></div>`; }).join('') : `<p class="muted">Hali so'z yo'q. Matndagi so'z ustiga bosib «+ Lug'atimga» ni tanlang.</p>`}</div>`;
    $$('[data-del]').forEach(b => b.onclick = () => { delete S.mine[b.dataset.del]; save(); vAllWords('mine'); }); return;
  }
  if (!L) { app.innerHTML = backLink('#/vocab', "Lug'at") + `<p class="muted">Bu daraja so'zlari tayyorlanmoqda.</p>`; return; }
  app.innerHTML = backLink('#/vocab', "Lug'at") + `<h1>${lv}: barcha so'zlar</h1><input class="txt" id="srch" placeholder="Qidirish (ruscha yoki o'zbekcha)..."><div id="wl" style="margin-top:12px"></div>`;
  const draw = q => {
    q = (q || '').toLowerCase(); const byDay = {};
    L.words.filter(w => !q || norm(w.ru).includes(norm(q)) || w.uz.toLowerCase().includes(q)).forEach(w => (byDay[w.d] = byDay[w.d] || []).push(w));
    $('#wl').innerHTML = Object.keys(byDay).slice(0, q ? 99 : 60).map(d => `<div class="card"><b>${d}-dars</b>${byDay[d].map(w => wordRow(w, lv, false)).join('')}</div>`).join('') || '<p class="muted">Topilmadi</p>';
  };
  draw(''); $('#srch').oninput = e => draw(e.target.value);
}

/* ================= READING ================= */
function vRead() {
  const L = LV(); const lv = S.level; if (!L) { app.innerHTML = `<h1>O'qish</h1><p class="muted">Bu daraja matnlari tayyorlanmoqda.</p>`; return; }
  const cur = curDay(lv);
  app.innerHTML = `<h1>O'qish</h1><p class="sub">Har darsda qisqa va uzun matn. Notanish so'zga bosing — tarjimasi chiqadi. O'qigach 5 ta test.</p>` +
    L.days.filter(d => d.n <= cur && !d.r).reverse().map(d => {
      const s = S.t[tkey(lv, d.n, 's')], l = S.t[tkey(lv, d.n, 'l')];
      return `<div class="card"><div class="small muted" style="margin-bottom:6px">${d.n}-dars</div>
      <a class="chap" href="#/text/${d.n}/s"><div class="n">💬</div><div style="flex:1">${esc(d.s.t)}</div>${s != null ? `<span class="pill ${s >= 4 ? 'ok' : ''}">${s}/5</span>` : ''}</a>
      <a class="chap" href="#/text/${d.n}/l"><div class="n">📰</div><div style="flex:1">${esc(d.l.t)}</div>${l != null ? `<span class="pill ${l >= 4 ? 'ok' : ''}">${l}/5</span>` : ''}</a></div>`;
    }).join('');
}
function vText(nStr, k) {
  const L = LV(); const lv = S.level; const n = +nStr; const d = dayOf(lv, n); if (!d || d.r || n > curDay(lv)) { go('#/read'); return; }
  const T = d[k]; const isS = k === 's' && !!T.dlg;
  const spk = isS ? [...new Set(T.dlg.map(x => x[0]))] : [];
  const lines = isS ? T.dlg.map(x => x[1]) : [T.t + '.', ...T.x.split('\n').flatMap(sentences)];
  app.innerHTML = backLink('#/lesson/' + n, n + '-dars') + `<div class="pill">${n}-dars · ${k === 's' ? 'qisqa matn' : 'uzun matn'} · ~${(isS ? T.dlg.map(x => x[1]).join(' ') : T.x).split(/\s+/).length} so'z</div>
  <div class="card" style="margin-top:10px"><div class="row" style="margin-bottom:10px"><button class="btn sm ghost" id="ps">▶ Sekin</button><button class="btn sm ghost" id="pn">▶ Normal</button><button class="btn sm ghost" id="px2">■</button></div>
  <div class="reader" id="rd">${isS ? `<h2 style="margin-top:0">${tokenize(T.t)}</h2><div class="dl">${T.dlg.map(x => `<div class="ln"><span class="who ${spk.indexOf(x[0]) ? 'b' : ''}">${esc(x[0])}</span><div>${tokenize(x[1])}</div></div>`).join('')}</div>` : `<h2 style="margin-top:0">${tokenize(T.t)}</h2>${T.x.split('\n').map(p => `<p>${tokenize(p)}</p>`).join('')}`}</div></div>
  <div class="card"><h3 style="margin-top:0">Matn bo'yicha test</h3><div id="tq"></div></div>`;
  bindReader($('#rd'), lv);
  $('#ps').onclick = () => playSeq(lines, true); $('#pn').onclick = () => playSeq(lines, false); $('#px2').onclick = stopAll;
  mcBlock($('#tq'), T.q, score => { const key = tkey(lv, n, k); S.t[key] = Math.max(S.t[key] || 0, score); markActive(); save(); checkDayDone(lv, n); }, 4);
}
function mcBlock(el, qs, onDone, pass) {
  const items = qs.map(q => ({ q: q.q, right: q.o[q.a], opts: shuffle(q.o) }));
  let answered = 0, right = 0;
  el.innerHTML = items.map((it, i) => `<div class="mc" data-i="${i}"><div class="qt">${i + 1}. ${esc(it.q)}</div><div class="opts">${it.opts.map(o => `<button class="opt" data-v="${esc(o)}">${esc(o)}</button>`).join('')}</div></div>`).join('') + `<div class="score hidden" id="sc"></div>`;
  $$('.mc', el).forEach(m => {
    const it = items[+m.dataset.i];
    $$('.opt', m).forEach(b => b.onclick = () => {
      if (m.dataset.done) return; m.dataset.done = 1; answered++;
      const ok = b.dataset.v === it.right; if (ok) right++;
      b.classList.add(ok ? 'right' : 'wrong'); if (!ok) $$('.opt', m).find(x => x.dataset.v === it.right).classList.add('right');
      if (answered === items.length) {
        const sc = $('#sc', el); sc.classList.remove('hidden'); const passed = pass == null ? true : right >= pass;
        sc.className = 'score' + (passed ? ' ok' : ''); sc.innerHTML = `${right} / ${items.length} ${passed ? '— ✓ topshirildi!' : '— yana urinib ko\'ring'} <div><button class="btn sm ghost" style="margin-top:8px" id="again">↻ Qayta</button></div>`;
        $('#again', el).onclick = () => mcBlock(el, qs, onDone, pass);
        onDone && onDone(right, items.length);
      }
    });
  });
}

/* ================= GRAMMAR ================= */
function vGram() {
  const L = LV(); const lv = S.level; if (!L) { app.innerHTML = `<h1>Grammatika</h1><p class="muted">Tayyorlanmoqda.</p>`; return; }
  app.innerHTML = `<h1>Grammatika</h1><p class="sub">${L.topics.length} ta katta mavzu. Har biri 6 qismdan iborat; barcha qismlardan so'ng mavzu testi (≥80%).</p>` +
    L.topics.map(t => { const dn = t.parts.filter((_, j) => S.gp[`${lv}:${t.id}:${j}`]).length; const sc = S.gt[`${lv}:${t.id}`];
      return `<a class="task ${sc >= 80 ? 'done' : ''}" href="#/topic/${t.id}"><div class="ic">${sc >= 80 ? '✅' : t.id + 1}</div><div class="tt"><b>${esc(t.t)}</b><span>${dn}/${t.parts.length} qism${sc != null ? ' · test ' + sc + '%' : ''}</span></div></a>`; }).join('');
}
function vTopic(id) {
  const L = LV(); const lv = S.level; const t = L.topics[+id]; if (!t) return vGram();
  const allDone = t.parts.every((_, j) => S.gp[`${lv}:${t.id}:${j}`]); const sc = S.gt[`${lv}:${t.id}`];
  app.innerHTML = backLink('#/gram', 'Grammatika') + `<h1>${esc(t.t)}</h1>
  <div class="card">${t.parts.map((p, j) => `<a class="chap ${S.gp[`${lv}:${t.id}:${j}`] ? 'done' : ''}" href="#/part/${t.id}/${j}"><div class="n">${S.gp[`${lv}:${t.id}:${j}`] ? '✓' : j + 1}</div><div style="flex:1">${esc(p.t)}</div></a>`).join('')}</div>
  <button class="btn big ${allDone ? 'acc' : 'ghost'}" ${allDone ? '' : 'disabled'} data-go="#/gtest/${t.id}">${allDone ? '📝 Mavzu testi' + (sc != null ? ` (oldingi: ${sc}%)` : '') : '🔒 Test — barcha qismlardan keyin'}</button>`;
}
function vPart(id, j) {
  const L = LV(); const lv = S.level; const t = L.topics[+id]; const p = t && t.parts[+j]; if (!p) return vGram();
  app.innerHTML = backLink('#/topic/' + id, t.t) + `<div class="pill">${+j + 1}-qism / ${t.parts.length}</div><h1>${esc(p.t)}</h1><div class="card gram reader" id="gh">${p.h}</div>
  <div class="card"><h3 style="margin-top:0">Mashqlar</h3><div id="gx"></div></div>${+j + 1 < t.parts.length ? `<a class="btn big ghost" href="#/part/${id}/${+j + 1}">Keyingi qism →</a>` : `<a class="btn big ghost" href="#/topic/${id}">Mavzuga qaytish</a>`}`;
  $$('#gh td, #gh .ex, #gh p, #gh li').forEach(el => { el.innerHTML = el.innerHTML.replace(/>([^<]+)</g, (m, txt) => '>' + txt.replace(TOK, w => `<span class="w">${w}</span>`) + '<'); });
  bindReader($('#gh'), lv);
  mcBlock($('#gx'), p.ex, () => { S.gp[`${lv}:${t.id}:${j}`] = ymd(); markActive(); save(); L.days.forEach(d => { if (d.g[0] === +id && d.g[1] === +j) checkDayDone(lv, d.n); }); });
}
function vGTest(id) {
  const L = LV(); const lv = S.level; const t = L.topics[+id]; if (!t) return vGram();
  const qs = pick(t.parts.flatMap(p => p.ex), 15);
  app.innerHTML = backLink('#/topic/' + id, t.t) + `<h1>Mavzu testi</h1><p class="sub">${qs.length} ta savol. O'tish uchun kamida 80%.</p><div class="card" id="gtq"></div>`;
  mcBlock($('#gtq'), qs, (r, n) => { const pct = Math.round(r / n * 100); S.gt[`${lv}:${t.id}`] = Math.max(S.gt[`${lv}:${t.id}`] || 0, pct); markActive(); save(); if (pct >= 80) toast('🎉 Mavzu o\'zlashtirildi!'); L.days.forEach(d => { if (d.r && d.g[0] === +id) checkDayDone(lv, d.n); }); }, Math.ceil(qs.length * 0.8));
}

/* ================= BOOK ================= */
function vBook() {
  const lv = S.level; const m = lvMeta(lv);
  app.innerHTML = `<h1>Kitob</h1><p class="sub">Yuklanmoqda...</p>`;
  need(`data/books/${lv}.js`).then(() => {
    const b = RD.book[lv]; const bk = S.bk[lv] || { read: {} }; const cr = Object.keys(bk.read || {}).length;
    app.innerHTML = `<h1>${esc(b.title)}</h1><p class="sub">${esc(b.author)} · ${esc(m.book.uz)}. Xohlagan vaqtingizda, xohlagancha o'qing. Bobni oxirigacha o'qib «O'qib bo'ldim» bosing.</p>
    <div class="card"><div class="spread"><b>${cr} / ${b.ch.length} bob o'qildi</b>${bk.last != null ? `<a class="btn sm" href="#/ch/${bk.last}">Davom etish →</a>` : ''}</div><div class="bar ok" style="margin-top:8px"><i style="width:${cr / b.ch.length * 100}%"></i></div></div>
    <div class="card">${b.ch.map((c, i) => `<a class="chap ${bk.read && bk.read[i] ? 'done' : ''}" href="#/ch/${i}"><div class="n">${bk.read && bk.read[i] ? '✓' : i + 1}</div><div style="flex:1">${esc(c.t)}</div><span class="small muted">${Math.max(1, Math.round(c.p.join(' ').split(/\s+/).length / 180))} daq</span></a>`).join('')}</div>`;
  }).catch(() => { app.innerHTML = `<h1>Kitob</h1><p class="muted">Kitobni yuklab bo'lmadi.</p>`; });
}
function vChapter(iStr) {
  const lv = S.level; const i = +iStr;
  need(`data/books/${lv}.js`).then(() => {
    const b = RD.book[lv]; const c = b.ch[i]; if (!c) return vBook();
    S.bk[lv] = S.bk[lv] || { read: {} }; S.bk[lv].last = i; save();
    const done = S.bk[lv].read[i];
    app.innerHTML = backLink('#/book', b.title) + `<div class="pill">${i + 1} / ${b.ch.length}</div>
    <div class="card" style="margin-top:10px"><div class="row" style="margin-bottom:10px"><button class="btn sm ghost" id="ps">▶ Tinglash</button><button class="btn sm ghost" id="px2">■</button></div>
    <div class="reader" id="rd"><h2 style="margin-top:0">${tokenize(c.t)}</h2>${c.p.map(p => `<p>${tokenize(p)}</p>`).join('')}</div></div>
    <button class="btn big ${done ? 'ghost' : 'ok'}" id="rdone">${done ? "✓ O'qilgan" : "✓ O'qib bo'ldim"}</button>
    <div class="row" style="justify-content:space-between;margin-top:12px">${i > 0 ? `<a class="btn sm ghost" href="#/ch/${i - 1}">← Oldingi</a>` : '<span></span>'}${i + 1 < b.ch.length ? `<a class="btn sm ghost" href="#/ch/${i + 1}">Keyingi →</a>` : ''}</div>`;
    bindReader($('#rd'), lv);
    const lines = c.p.flatMap(sentences);
    $('#ps').onclick = () => playSeq(lines, false); $('#px2').onclick = stopAll;
    $('#rdone').onclick = () => { S.bk[lv].read[i] = ymd(); markActive(); save(); toast('Bob o\'qildi ✓'); if (i + 1 < b.ch.length) go('#/ch/' + (i + 1)); else vBook(); };
    const pos = S.bk[lv]['pos' + i]; if (pos) setTimeout(() => window.scrollTo(0, pos), 50);
    let st; window.onscroll = () => { clearTimeout(st); st = setTimeout(() => { if (location.hash === '#/ch/' + i) { S.bk[lv]['pos' + i] = window.scrollY; store.set('state', S); } }, 400); };
  });
}

/* ================= SPEAKING ================= */
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
function dictate(ta, btn) {
  if (!SR) return; const r = new SR(); r.lang = 'ru-RU'; r.interimResults = false; r.maxAlternatives = 1;
  btn.classList.add('rec'); btn.textContent = '● Gapiring...';
  r.onresult = e => { const t = e.results[0][0].transcript; ta.value = (ta.value ? ta.value.trim() + ' ' : '') + t; ta.dispatchEvent(new Event('input')); };
  r.onerror = () => toast("Mikrofon ishlamadi — klaviaturadagi 🎤 dan foydalaning");
  r.onend = () => { btn.classList.remove('rec'); btn.textContent = '🎤 Gapirib yozish'; };
  try { r.start(); } catch (e) { r.onend(); }
}
function vSp(nStr) {
  const lv = S.level; const n = +nStr; const d = dayOf(lv, n); if (!d || !d.p || n > curDay(lv)) return go('#/');
  const key = `${lv}:${n}`; const saved = S.spa[key] = S.spa[key] || {};
  const qs = [['r', `«${d.s.t}» matnini o'z so'zlaringiz bilan 5–6 gapda qayta aytib bering.`, 'Пересказ текста']].concat(d.p.map((x, i) => [String(i), x[1], x[0]]));
  app.innerHTML = backLink('#/lesson/' + n, n + '-dars') + `<h1>Gapirish · ${n}-dars</h1>
  <div class="card small"><b>Qanday bajariladi:</b><ol style="margin:6px 0 0;padding-left:18px"><li><a href="#/text/${n}/s">Qisqa matnni</a> ovoz chiqarib o'qing.</li><li>Har bir topshiriqqa <b>avval baland ovozda</b> javob bering — yozmasdan, 30–60 soniya.</li><li>Keyin javobni yana bir bor aytib, uni matnga aylantiring: ${SR ? '«🎤 Gapirib yozish» tugmasi yoki ' : ''}telefon klaviaturasidagi 🎤 (klaviatura tili — <b>ruscha</b>).</li><li>«Tekshirishga yuborish» — matn nusxalanadi, uni Claude'ga joylang: talaffuz emas, gap tuzilishi va xatolar tekshiriladi.</li></ol></div>
  <div class="card">${qs.map(([k, uz, ru]) => `<div class="mc"><div class="qt">${k === 'r' ? '📖' : +k + 1 + '.'} ${k === 'r' ? esc(uz) : `${playBtn(ru)} <span class="ruq">${esc(ru)}</span>`}</div>${k === 'r' ? '' : `<div class="small muted">${esc(uz)}</div>`}<textarea class="ta" data-k="${k}" rows="${k === 'r' ? 5 : 3}" placeholder="Avval ovoz chiqarib ayting, keyin shu yerga yozing yoki gapirib kiriting..." spellcheck="false">${esc(saved[k] || '')}</textarea>${SR ? `<button class="btn sm ghost" data-mic="${k}" style="margin-top:6px">🎤 Gapirib yozish</button>` : ''}</div>`).join('')}</div>
  <button class="btn sm ghost" id="kbb">⌨ Ruscha klaviatura</button>
  <button class="btn big acc" id="send" style="margin-top:10px">📋 Tekshirishga yuborish (nusxa olish)</button><textarea class="prompt hidden" id="out" readonly></textarea>
  <button class="btn big ${S.sp[key] ? 'ghost' : 'ok'}" id="spd" style="margin-top:10px">${S.sp[key] ? '✓ Bajarilgan' : '✓ Ovoz chiqarib gapirdim'}</button>`;
  $$('#app .ruq').forEach(el => { el.innerHTML = tokenize(el.textContent); }); bindReader($('#app'), lv);
  $$('textarea.ta').forEach(ta => { ta.onfocus = () => kbTarget = ta; ta.oninput = () => { saved[ta.dataset.k] = ta.value; save(); }; });
  $$('[data-mic]').forEach(b => b.onclick = () => dictate($(`textarea[data-k="${b.dataset.mic}"]`), b));
  $('#kbb').onclick = () => { kbTarget = kbTarget || $('textarea.ta'); kbShow(); };
  $('#send').onclick = () => {
    const body = qs.map(([k, uz, ru]) => `${k === 'r' ? 'Qayta hikoya («' + d.s.t + '»)' : (+k + 1) + '. Savol: ' + ru}\n   Mening javobim: ${(saved[k] || '').trim() || '(yozmadim)'}`).join('\n\n');
    const txt = `Men rus tilini o'rganyapman (${lv}), ${n}-dars («${d.t}»), GAPIRISH mashqi. Javoblarimni og'zaki aytdim, keyin yozib oldim. Har bir javob uchun: xatolarni (padej, fe'l, so'z tartibi) o'zbekcha qisqa tushuntir va to'g'ri, tabiiy variantini yoz; ruschada qanday qilib boyroq aytish mumkinligini 1 ta misol bilan ko'rsat. Oxirida 10 ballik baho ber.\n\n${body}`;
    const out = $('#out'); out.value = txt; markActive(); save();
    (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(() => toast("Nusxa olindi — Claude'ga joylang")).catch(() => { out.classList.remove('hidden'); out.select(); try { document.execCommand('copy'); toast('Nusxa olindi'); } catch (e) { toast('Matnni belgilab nusxa oling'); } });
  };
  $('#spd').onclick = () => { if (!S.sp[key]) { S.sp[key] = ymd(); markActive(); save(); toast('🗣 Gapirish bajarildi!'); checkDayDone(lv, n); } go('#/lesson/' + n); };
}

/* ================= TRANSLATION ================= */
let kbTarget = null, kbUp = false;
const KB = ['й ц у к е н г ш щ з х ъ', 'ф ы в а п р о л д ж э ё', 'я ч с м и т ь б ю . , ?'];
function kbHide() { const k = $('#kb'); if (k) k.remove(); }
function kbShow() {
  if ($('#kb')) { kbHide(); return; }
  const k = document.createElement('div'); k.id = 'kb'; k.className = 'kb';
  const draw = () => { k.innerHTML = KB.map(r => `<div class="kr">${r.split(' ').map(c => `<button data-c="${c}">${kbUp ? c.toUpperCase() : c}</button>`).join('')}</div>`).join('') + `<div class="kr"><button data-k="up" class="w2">${kbUp ? 'АБВ' : 'абв'} ⇧</button><button data-k="sp" class="w5">пробел</button><button data-k="bs" class="w2">⌫</button><button data-k="x" class="w2">✕</button></div>`; };
  draw(); document.body.appendChild(k);
  k.addEventListener('mousedown', e => e.preventDefault());
  k.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; if (b.dataset.k === 'x') return kbHide();
    if (b.dataset.k === 'up') { kbUp = !kbUp; return draw(); }
    const ta = kbTarget; if (!ta) return toast('Avval javob maydonini bosing');
    const st = ta.selectionStart ?? ta.value.length, en = ta.selectionEnd ?? st; let v = ta.value, pos = st;
    if (b.dataset.k === 'bs') { if (st === en && st > 0) { v = v.slice(0, st - 1) + v.slice(en); pos = st - 1; } else v = v.slice(0, st) + v.slice(en); }
    else { const ch = b.dataset.k === 'sp' ? ' ' : (kbUp ? b.dataset.c.toUpperCase() : b.dataset.c); v = v.slice(0, st) + ch + v.slice(en); pos = st + 1; if (kbUp && b.dataset.c) { kbUp = false; draw(); } }
    ta.value = v; ta.setSelectionRange(pos, pos); ta.dispatchEvent(new Event('input'));
  });
}
function vTr(nStr) {
  const lv = S.level; const n = +nStr; const d = dayOf(lv, n); if (!d) return vHome();
  const key = `${lv}:${n}`; const saved = S.tr[key] = S.tr[key] || {}; const items = d.tr;
  app.innerHTML = backLink('#/lesson/' + n, n + '-dars') + `<h1>Tarjima · ${n}-dars</h1><p class="sub">${d.r ? 'Oxirgi 6 ta darsning so\'zlari va grammatikasi aralash.' : 'Shu darsning so\'zlari va grammatikasi asosida.'} O'zingiz yozing, keyin «Tekshirishga yuborish» — matn nusxalanadi, uni Claude bilan suhbatga joylang.</p>
  <button class="btn sm ghost" id="kbb">⌨ Ruscha klaviatura</button>
  <div class="card" style="margin-top:10px">${items.map((t, i) => `<div class="mc"><div class="qt">${i + 1}. ${esc(t[0])}</div><textarea class="ta" data-i="${i}" rows="2" placeholder="Ruscha yozing..." spellcheck="false">${esc(saved[i] || '')}</textarea><button class="btn sm ghost" data-show="${i}" style="margin-top:6px">Namuna</button><div class="ans hidden" id="an${i}">${playBtn(t[1])}<b>${esc(t[1])}</b></div></div>`).join('')}</div>
  <button class="btn big acc" id="send">📋 Tekshirishga yuborish (nusxa olish)</button><div id="cnt" class="small muted" style="text-align:center;margin-top:6px"></div><textarea class="prompt hidden" id="out" readonly></textarea>`;
  const cnt = () => { $('#cnt').textContent = `${items.filter((_, i) => (saved[i] || '').trim()).length} / ${items.length} ta gap yozildi`; }; cnt();
  $$('textarea.ta').forEach(ta => { ta.onfocus = () => kbTarget = ta; ta.oninput = () => { saved[ta.dataset.i] = ta.value; save(); cnt(); }; });
  $$('[data-show]').forEach(b => b.onclick = () => { $('#an' + b.dataset.show).classList.remove('hidden'); b.remove(); });
  $('#kbb').onclick = () => { kbTarget = kbTarget || $('textarea.ta'); kbShow(); };
  $('#send').onclick = () => {
    const filled = items.filter((_, i) => (saved[i] || '').trim()).length; if (filled < items.length) { if (!confirm(`${items.length - filled} ta gap bo'sh. Baribir yuborasizmi?`)) return; }
    const lines = items.map((t, i) => `${i + 1}. O'zbekcha: ${t[0]}\n   Mening tarjimam: ${(saved[i] || '').trim() || '(yozmadim)'}\n   Mo'ljal javob: ${t[1]}`).join('\n\n');
    const txt = `Men rus tilini o'rganyapman (${lv}). ${n}-dars («${d.t}») tarjimalarimni tekshir.\nHar bir gap uchun: ✅ yoki ❌, xatoni o'zbek tilida qisqa tushuntir va to'g'ri variantini yoz. Mo'ljal javobdan farq qilsa-yu, lekin to'g'ri bo'lsa — to'g'ri deb hisobla. Oxirida 10 ballik baho va nimani takrorlashim kerakligini ayt.\n\n${lines}`;
    const out = $('#out'); out.value = txt; S.trs[key] = ymd(); markActive(); save(); checkDayDone(lv, n);
    (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(() => toast("Nusxa olindi — Claude'ga joylang")).catch(() => { out.classList.remove('hidden'); out.select(); try { document.execCommand('copy'); toast('Nusxa olindi'); } catch (e) { toast("Matnni belgilab nusxa oling"); } });
  };
}

/* ================= ESHIT VA AYT (avval ayt, keyin eshit) ================= */
const EAI = [1, 3, 7];
const copyText = (txt, out) => (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(() => toast("Nusxa olindi — Claude'ga joylang")).catch(() => { out.classList.remove('hidden'); out.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (e) {} toast(ok ? "Nusxa olindi — Claude'ga joylang" : 'Matnni belgilab nusxa oling'); });
const dlgOf = (lv, n) => RD.dl && RD.dl[lv] && RD.dl[lv][n];
function eaItem(ref) { const [lv, n, i] = ref.split(':'); const d = dayOf(lv, +n); const t = d && d.tr[+i]; return t ? { uz: t[0], ru: t[1], ref, k: fnv(auNorm(t[1])) } : null; }
function eaDue() { const t = ymd(); return Object.keys(S.ea).filter(k => S.ea[k][1] <= t).map(k => eaItem(S.ea[k][2])).filter(Boolean); }
function moreTasks(lv, n, d) {
  const key = `${lv}:${n}`; const due = eaDue().length; const dl = dlgOf(lv, n); const tick = o => o[key] ? '✓' : '';
  return `<div class="sect">Gapirishni tezlashtirish <span>ixtiyoriy, darsni yakunlashga ta'sir qilmaydi</span></div>
  ${due ? `<a class="task" href="#/ea/due"><div class="ic">⏰</div><div class="tt"><b>Aytolmagan gaplaringiz</b><span>Bugun takrorlash vaqti keldi</span></div><div class="st">${due} ta</div></a>` : ''}
  <a class="task ${S.eas[key] ? 'done' : ''}" href="#/ea/${n}"><div class="ic">🎧</div><div class="tt"><b>Eshit va ayt</b><span>10 ta gap: avval o'zingiz ayting, keyin eshiting</span></div><div class="st">${tick(S.eas)}</div></a>
  ${dl ? `<a class="task ${S.dls[key] ? 'done' : ''}" href="#/dl/${n}"><div class="ic">🎭</div><div class="tt"><b>Dialog</b><span>${esc(dl.t)}</span></div><div class="st">${tick(S.dls)}</div></a>` : ''}
  <a class="task ${S.shs[key] ? 'done' : ''}" href="#/sh/${n}"><div class="ic">💬</div><div class="tt"><b>Suhbat</b><span>Claude bilan shu mavzuda ruscha gaplashish</span></div><div class="st">${tick(S.shs)}</div></a>`;
}
function eaFail(it) { S.ea[it.k] = [0, addDays(ymd(), EAI[0]), it.ref]; save(); }
function eaPass(it) {
  const r = S.ea[it.k]; if (!r || r[1] > ymd()) return; const b = r[0] + 1;
  if (b >= EAI.length) delete S.ea[it.k]; else S.ea[it.k] = [b, addDays(ymd(), EAI[b]), r[2]]; save();
}
function unlockAudio(t) { const h = fnv(auNorm(t)); if (!auHas(h)) return; try { player.onended = player.onerror = null; player.muted = true; player.src = 'audio/' + h.slice(0, 2) + '/' + h + '.mp3'; const p = player.play(); const f = () => { player.pause(); player.muted = false; }; p && p.then ? p.then(f, () => { player.muted = false; }) : f(); } catch (e) { player.muted = false; } }
function vEa(nStr) {
  const lv = S.level; const due = nStr === 'due'; const n = +nStr; const d = due ? null : dayOf(lv, n);
  if (!due && (!d || n > curDay(lv))) return go('#/');
  const items = due ? eaDue().slice(0, 15) : d.tr.map((_, i) => eaItem(`${lv}:${n}:${i}`));
  const home = due ? '#/' : '#/lesson/' + n;
  app.innerHTML = backLink(home, due ? 'Dars' : n + '-dars') + `<h1>${due ? 'Aytolmagan gaplaringiz' : 'Eshit va ayt · ' + n + '-dars'}</h1><div id="ea"></div>`;
  const box = $('#ea');
  if (!items.length) { box.innerHTML = `<div class="card celebrate"><div class="em">✅</div><b>Bugun takrorlanadigan gap yo'q</b></div>`; return; }
  dictFor(lv).then(x => { curDict = x; }).catch(() => {});
  box.addEventListener('click', e => { const w = e.target.closest('.w'); if (w) showWord(w); });
  box.innerHTML = `<div class="card"><ol style="margin:0;padding-left:18px"><li>O'zbekcha gap chiqadi. Chiziq tugaguncha uni <b>ruscha, ovoz chiqarib</b> ayting.</li><li>Keyin to'g'ri javobni eshitasiz va uni qaytarasiz.</li><li>«Aytdim» yoki «Aytolmadim»ni bosasiz.</li></ol><p class="small muted" style="margin:10px 0 0">Aytolmagan gapingiz shu mashq oxirida, ertaga, 3 kundan va bir haftadan keyin yana chiqadi.</p></div><button class="btn big" id="go">Boshlash (${items.length} ta gap)</button>`;
  const q = items.map(x => Object.assign({ tries: 0 }, x)); const total = items.length; let ok1 = 0, seen = 0, tm = null;
  const alive = () => box.isConnected;
  $('#go').onclick = () => { unlockAudio(q[0].ru); ask(); };
  function ask() {
    if (!alive()) return; if (!q.length) return fin(); const it = q[0]; const ms = Math.min(8000, Math.max(5000, 3200 + it.ru.length * 80));
    box.innerHTML = `<div class="spread small muted" style="margin-bottom:8px"><span>${it.tries ? '🔁 Yana bir urinish' : `${seen + 1} / ${total}`}</span><span>🗣 Ruscha ayting</span></div><div class="flash"><div class="uzq">${esc(it.uz)}</div><div class="eabar"><i style="animation-duration:${ms}ms"></i></div></div><button class="btn big ghost" id="sh" style="margin-top:12px">Aytib bo'ldim, eshitaman</button>`;
    $('#sh').onclick = () => { clearTimeout(tm); reveal(); }; clearTimeout(tm); tm = setTimeout(reveal, ms);
  }
  function reveal() {
    if (!alive() || !$('#sh')) return; const it = q[0]; stopAll();
    box.innerHTML = `<div class="spread small muted" style="margin-bottom:8px"><span>${it.tries ? '🔁 Yana bir urinish' : `${seen + 1} / ${total}`}</span><span>Eshiting va qaytaring</span></div><div class="flash"><div class="small muted">${esc(it.uz)}</div><div class="rua">${tokenize(it.ru)}</div><div class="row" style="justify-content:center">${playBtn(it.ru)}${playBtn(it.ru, true)}</div></div><div class="two"><button class="btn no" id="no">✗ Aytolmadim</button><button class="btn ok" id="ys">✓ Aytdim</button></div>`;
    say(it.ru);
    $('#ys').onclick = () => { q.shift(); if (!it.tries) { ok1++; seen++; eaPass(it); } ask(); };
    $('#no').onclick = () => { q.shift(); if (!it.tries) { seen++; eaFail(it); } it.tries++; if (it.tries < 4) q.push(it); ask(); };
  }
  function fin() {
    if (!due) S.eas[`${lv}:${n}`] = ymd(); markActive();
    box.innerHTML = `<div class="card celebrate"><div class="em">${ok1 === total ? '🏆' : '💪'}</div><h2>${total} tadan ${ok1} tasini birinchi urinishda aytdingiz</h2><p class="muted">${ok1 === total ? "Zo'r! Bu gaplar tilingizga o'tiribdi." : `Qolgan ${total - ok1} ta gap ertaga yana chiqadi.`}</p></div><div class="two"><button class="btn ghost" id="ag">↻ Qaytadan</button><a class="btn" href="${home}">Davom etish</a></div>`;
    $('#ag').onclick = () => vEa(nStr);
  }
}

/* ================= DIALOG ================= */
function vDl(nStr) {
  const lv = S.level; const n = +nStr; const d = dlgOf(lv, n); if (!d || n > curDay(lv)) return go('#/');
  const key = `${lv}:${n}`; const side = i => i % 2; const nm = i => side(i) ? d.b : d.a;
  const ava = i => `<div class="who ${side(i) ? 'b' : ''}">${esc(nm(i)[0])}</div>`;
  const sayL = (i, slow) => say(d.x[i][0], { low: !side(i), slow });
  app.innerHTML = backLink('#/lesson/' + n, n + '-dars') + `<h1>${esc(d.t)}</h1><div id="dlg"></div>`; const box = $('#dlg');
  dictFor(lv).then(x => { curDict = x; }).catch(() => {});
  box.addEventListener('click', e => { const w = e.target.closest('.w'); if (w) showWord(w); });
  const line = (i, cls = '') => `<div class="ln ${cls}" data-l="${i}">${ava(i)}<div class="tx"><div class="r">${tokenize(d.x[i][0])}</div><div class="u">${esc(d.x[i][1])}</div></div><button class="play" data-pl="${i}">▶</button></div>`;
  const bindPl = () => $$('[data-pl]', box).forEach(b => b.onclick = () => { stopAll(); setTimeout(() => sayL(+b.dataset.pl), 60); });
  async function all(slow) {
    stopAll(); const id = seqId; await sleep(80);
    for (let i = 0; i < d.x.length; i++) { if (id !== seqId) break; $$('.ln', box).forEach(x => x.classList.toggle('on', +x.dataset.l === i)); await sayL(i, slow); if (id !== seqId) break; await sleep(350); }
    if (id === seqId) $$('.ln', box).forEach(x => x.classList.remove('on'));
  }
  function listen() {
    box.innerHTML = `<p class="sub"><b>1-qadam.</b> Avval matnga qaramay eshiting, keyin matnni ochib yana eshiting. So'zga bossangiz, tarjimasi chiqadi.</p><div class="row" style="margin-bottom:10px"><button class="btn sm" id="pa">▶ Eshitish</button><button class="btn sm ghost" id="ps">Sekin</button><button class="btn sm ghost" id="tr">Matnni ochish</button><button class="btn sm ghost" id="tu">Tarjima</button></div><div class="card dl hidru hiduz" id="dll">${d.x.map((_, i) => line(i)).join('')}</div><p class="sub"><b>2-qadam.</b> Endi rolni o'zingiz ayting. Kim bo'lasiz?</p><div class="two"><button class="btn" id="rb">${esc(d.b)}</button><button class="btn ghost" id="ra">${esc(d.a)}</button></div>`;
    const L = $('#dll'); bindPl();
    $('#pa').onclick = () => all(false); $('#ps').onclick = () => all(true);
    $('#tr').onclick = e => { e.target.textContent = L.classList.toggle('hidru') ? 'Matnni ochish' : 'Matnni yashirish'; };
    $('#tu').onclick = () => L.classList.toggle('hiduz');
    $('#rb').onclick = () => role(1); $('#ra').onclick = () => role(0);
  }
  function role(me) {
    stopAll(); window.scrollTo(0, 0);
    box.innerHTML = `<p class="sub">Siz — <b>${esc(me ? d.b : d.a)}</b>. Navbatingiz kelganda o'zbekcha gapni ruscha ayting.</p><div class="card dl" id="rl"></div><div id="act"></div>`;
    const rl = $('#rl'), act = $('#act'); let i = 0;
    const next = async () => {
      if (!rl.isConnected) return; if (i >= d.x.length) return fin(me); const c = i; act.innerHTML = '';
      if (side(c) !== me) { rl.insertAdjacentHTML('beforeend', line(c)); bindPl(); rl.lastElementChild.scrollIntoView({ block: 'center', behavior: 'smooth' }); await sayL(c); if (!rl.isConnected) return; i++; return next(); }
      rl.insertAdjacentHTML('beforeend', `<div class="ln me">${ava(c)}<div class="tx"><div class="small muted">Ruscha ayting:</div><b>${esc(d.x[c][1])}</b></div></div>`);
      rl.lastElementChild.scrollIntoView({ block: 'center', behavior: 'smooth' });
      act.innerHTML = `<button class="btn big" id="ck">Aytdim, javobni eshitaman</button>`;
      $('#ck').onclick = async () => { act.innerHTML = ''; rl.lastElementChild.outerHTML = line(c, 'me'); bindPl(); await sayL(c); if (!rl.isConnected) return; act.innerHTML = `<button class="btn big ok" id="nx">Davom etish →</button>`; $('#nx').onclick = () => { i++; next(); }; };
    };
    next();
  }
  function fin(me) {
    S.dls[key] = ymd(); markActive();
    $('#act').innerHTML = `<div class="card celebrate"><div class="em">🎭</div><b>Dialog tugadi!</b></div><div class="two"><button class="btn ghost" id="sw">Rolni almashtirish</button><a class="btn" href="#/lesson/${n}">Darsga qaytish</a></div>`;
    $('#sw').onclick = () => role(1 - me); $('#act').scrollIntoView({ block: 'end', behavior: 'smooth' });
  }
  listen();
}

/* ================= SUHBAT (Claude bilan) ================= */
function vSh(nStr) {
  const L = LV(); const lv = S.level; const n = +nStr; const d = dayOf(lv, n); if (!d || n > curDay(lv)) return go('#/');
  const key = `${lv}:${n}`; const dl = dlgOf(lv, n); const tp = L.topics[d.g[0]];
  const ws = (d.r ? pick(d.w, 20) : d.w).map(id => L.words[id].ru).join(', ');
  const txt = `Sen mening ruscha suhbatdoshimsan. Darajam ${lv}, ona tilim o'zbekcha.
Mavzu: «${d.t}». ${d.goal}
Grammatika: ${tp.t}.
${dl ? `Vaziyat: «${dl.t}». Sen — ${dl.a}, men — ${dl.b}.\n` : ''}Shu so'zlarni ko'proq ishlat: ${ws}.

Qoidalar:
1. Men bilan ruscha gaplash. Har safar 1–2 ta qisqa, ${lv} darajasiga mos gap yoz va bitta savol ber. Keyin javobimni kut.
2. Javobimda xato bo'lsa, avval uni tuzat: «To'g'risi: …» va o'zbekcha bir jumlada sababini yoz. Keyin suhbatni davom ettir. Xato bo'lmasa, tuzatma.
3. Men «?» yozsam, oxirgi gapingni o'zbekchaga tarjima qil va javob berishga yordam beradigan 2–3 ta so'z ber.
4. 8 ta savoldan keyin suhbatni tugat: eng ko'p takrorlangan 3 ta xatoimni va ularga bittadan to'g'ri misolni o'zbekcha yoz.

Hozir birinchi savolingdan boshla.`;
  app.innerHTML = backLink('#/lesson/' + n, n + '-dars') + `<h1>Suhbat · ${n}-dars</h1><div class="card"><ol style="margin:0;padding-left:18px"><li>Topshiriqni nusxalang va Claude'da <b>yangi suhbatga</b> joylang.</li><li>Claude ruscha savol beradi. Javobni avval ovoz chiqarib ayting, keyin klaviaturadagi 🎤 bilan ruscha yozdiring.</li><li>Tushunmasangiz, «?» yuboring: tarjima va yordamchi so'zlar keladi.</li></ol></div>
  <button class="btn big acc" id="cp">📋 Topshiriqni nusxalash</button>
  <a class="btn big ghost" style="margin-top:10px" target="_blank" rel="noopener" href="https://claude.ai/new">Claude'ni ochish</a>
  <details class="card small" style="margin-top:12px"><summary>Topshiriq matnini ko'rish</summary><pre style="white-space:pre-wrap;font:inherit">${esc(txt)}</pre></details><textarea class="prompt hidden" id="out" readonly></textarea>
  <button class="btn big ${S.shs[key] ? 'ghost' : 'ok'}" id="dn">${S.shs[key] ? '✓ Bajarilgan' : '✓ Suhbatlashdim'}</button>`;
  $('#out').value = txt; $('#cp').onclick = () => copyText(txt, $('#out'));
  $('#dn').onclick = () => { S.shs[key] = S.shs[key] || ymd(); markActive(); go('#/lesson/' + n); };
}

/* ================= LEVELS & EXAM ================= */
function vLevels() {
  app.innerHTML = backLink('#/', 'Dars') + `<h1>Darajalar</h1><p class="sub">Keyingi darajaga o'tish uchun: barcha so'zlar o'zlashtirilgan, barcha matn testlari ≥4/5, barcha grammatika testlari ≥80%, kitob oxirigacha o'qilgan — so'ng daraja imtihoni (≥80%).</p>` +
    RD.levels.map(l => { const un = S.unlocked.includes(l.id); const g = gate(l.id); const passed = S.ex[l.id] >= 80;
      return `<div class="lvl ${un ? '' : 'lock'}"><div class="lvbadge">${l.id}</div><div style="flex:1"><b>${esc(l.name)}</b> ${passed ? '<span class="pill ok">✓ topshirildi</span>' : un ? '<span class="pill">joriy</span>' : '<span class="pill gray">🔒</span>'}<div class="small muted">${esc(l.desc)}</div><div class="small">📕 ${esc(l.book.uz)}</div><div class="small muted">~${l.words} so'z · ${l.ready ? (RD.lv && RD.lv[l.id] ? (RD.lv[l.id].total || RD.lv[l.id].days.length) : l.days) + ' dars' + (RD.lv && RD.lv[l.id] && RD.lv[l.id].total > RD.lv[l.id].days.length ? ` (${RD.lv[l.id].days.length} tasi tayyor)` : '') : 'kontent tayyorlanmoqda'}</div></div>${un && S.level !== l.id ? `<button class="btn sm" data-lv="${l.id}">Ochish</button>` : ''}</div>${un && g ? `<div class="card gate">${gateHtml(g)}</div>` : ''}`; }).join('');
  $$('[data-lv]').forEach(b => b.onclick = () => { S.level = b.dataset.lv; save(); go('#/'); });
}
function vExam() {
  const lv = S.level; const L = LV(); const g = gate(lv);
  if (!g || !g.all) { app.innerHTML = backLink('#/', 'Dars') + `<div class="card"><h2 style="margin-top:0">🔒 Imtihon hali yopiq</h2>${gateHtml(g || { W: 1, wm: 0, T: 1, tp: 0, G: 1, gp: 0, C: 1, cr: 0 })}</div>`; return; }
  const vq = pick(L.words.filter(w => w.uz), 10).map(w => ({ q: `«${w.uz}» ruschada:`, o: [w.ru, ...pick(L.words.filter(x => x.ru !== w.ru).map(x => x.ru), 3)], a: 0 }));
  const gq = pick(L.topics.flatMap(t => t.parts.flatMap(p => p.ex)), 10);
  const tq = pick(L.days.filter(d => !d.r).flatMap(d => [...d.s.q, ...d.l.q]), 10);
  const qs = shuffle([...vq, ...gq, ...tq]);
  app.innerHTML = backLink('#/', 'Dars') + `<h1>${lv} daraja imtihoni</h1><p class="sub">30 ta savol: lug'at, grammatika, matnlar. O'tish uchun kamida 80% (24 ta).</p><div class="card" id="exq"></div>`;
  mcBlock($('#exq'), qs, (r, n) => {
    const pct = Math.round(r / n * 100); S.ex[lv] = Math.max(S.ex[lv] || 0, pct);
    if (pct >= 80) { const nx = LV_ORDER[LV_ORDER.indexOf(lv) + 1]; if (nx && !S.unlocked.includes(nx)) S.unlocked.push(nx); save();
      app.insertAdjacentHTML('afterbegin', `<div class="card celebrate"><div class="em">🏆</div><h2>Tabriklayman! ${lv} darajasi topshirildi (${pct}%)</h2>${nx ? `<p>${nx} darajasi ochildi.</p><button class="btn big" onclick="(function(){})()" id="gonx">${nx} ga o'tish →</button>` : '<p>Siz barcha darajalarni tugatdingiz!</p>'}</div>`);
      const b = $('#gonx'); if (b) b.onclick = () => { S.level = nx; save(); go('#/'); }; window.scrollTo(0, 0);
    } else save();
  }, 24);
}

/* ================= SETTINGS ================= */
function vSettings() {
  loadVoices();
  app.innerHTML = backLink('#/', 'Dars') + `<h1>Sozlamalar</h1>
  <div class="card"><h3 style="margin-top:0">Ismingiz</h3><input class="txt" id="nm" value="${esc(S.name)}"></div>
  <div class="card"><h3 style="margin-top:0">Ovoz</h3><div class="small">Tezlik: <b id="rv">${S.rate}</b></div><input type="range" min="0.5" max="1.2" step="0.05" value="${S.rate}" id="rt" style="width:100%">
  <select id="vc" style="margin-top:8px">${voices.length ? voices.map(v => `<option ${v.name === (getVoice() || {}).name ? 'selected' : ''}>${esc(v.name)}</option>`).join('') : '<option>Rus ovozi topilmadi</option>'}</select>
  <button class="btn sm ghost" style="margin-top:8px" id="tv">▶ Sinab ko'rish</button><div class="note">Darslardagi so'z va matnlar uchun tayyor audio bor — u Telegram ichida ham ishlaydi. Kitob boblari va boshqa gaplar qurilmaning o'z ovozi bilan o'qiladi${voices.length ? '' : " (bu qurilmada rus ovozi topilmadi)"}.</div></div>
  ${TG && TG.initDataUnsafe && TG.initDataUnsafe.user && TG.initDataUnsafe.user.id ? `<div class="card"><h3 style="margin-top:0">Kunlik eslatma</h3><p class="small muted" style="margin:0">Telegram ID raqamingiz (eslatmani ulash uchun kerak):</p><b id="tgid" style="font-size:20px;user-select:all">${esc(TG.initDataUnsafe.user.id)}</b></div>` : ''}
  <div class="card"><h3 style="margin-top:0">Progress</h3><p class="small muted">${cloudOK ? 'Telegram ichida progress avtomatik bulutda saqlanadi.' : "Progress shu brauzerda saqlanadi. Boshqa qurilmaga o'tish uchun yuklab oling."}</p><div class="row"><button class="btn sm" id="exb">⬇ Yuklab olish</button><label class="btn sm ghost">⬆ Yuklash<input type="file" id="imf" accept=".json" hidden></label></div></div>
  <div class="card"><h3 style="margin-top:0">Manbalar</h3><p class="small muted">Lug'at: OpenRussian.org (CC BY-SA 4.0). So'z chastotasi: FrequencyWords (H. Dave). Kitoblar: jamoat mulki (Vikiteka, RusLit, RussianNovels to'plamlari). Matnlar va testlar: ushbu dastur uchun yozilgan.</p></div>
  <div class="card"><button class="btn sm" style="background:var(--bad)" id="rs">Barcha progressni o'chirish</button></div>`;
  $('#nm').onchange = e => { S.name = e.target.value.trim(); save(); };
  $('#rt').oninput = e => { S.rate = +e.target.value; $('#rv').textContent = S.rate; save(); };
  $('#vc').onchange = e => { S.voice = e.target.value; save(); };
  $('#tv').onclick = () => say('Здравствуйте! Меня зовут Анна. Я живу в Москве.');
  $('#exb').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(S)], { type: 'application/json' })); a.download = `ruscha-progress-${ymd()}.json`; a.click(); };
  $('#imf').onchange = e => { const f = e.target.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => { try { const o = JSON.parse(r.result); if (!o.w) throw 0; Object.assign(S, o); save(); toast('Progress yuklandi'); go('#/'); } catch (x) { toast("Fayl noto'g'ri"); } }; r.readAsText(f); };
  $('#rs').onclick = () => { if (confirm("Hamma progress o'chadi. Ishonchingiz komilmi?")) { localStorage.removeItem('rb2_state'); location.hash = '#/'; location.reload(); } };
}

/* ================= start ================= */
route();
if (cloudOK) cloudLoad(o => { if (o && (o.ts || 0) > (S.ts || 0)) { Object.assign(S, o); store.set('state', S); route(); toast('Progress bulutdan yuklandi'); } else if ((S.ts || 0) > ((o && o.ts) || 0)) cloudSave(); });
})();
