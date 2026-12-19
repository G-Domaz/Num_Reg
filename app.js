(function () {
  'use strict';

  /* ================= الإعداد ================= */
  const API_URL = 'https://script.google.com/macros/s/AKfycbzpGzixWoX4iZetDyQm4h8zaWQzHDLBb3Goa81KjANBj8Qd44Fo7GOEiqEmgB1EpmVe/exec';
  const AUTO_CLEAR_SEC = 180;

  const CODE128_PATTERNS = '212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 221312 231212 112232 122132 122231 113222 123122 123221 223211 221132 221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 212123 212321 232121 111323 131123 131321 112313 132113 132311 211313 231113 231311 112133 112331 132131 113123 113321 133121 313121 211331 231131 213113 213311 213131 311123 311321 331121 312113 312311 332111 314111 221411 431111 111224 111422 121124 121421 141122 141221 112214 112412 122114 122411 142112 142211 241211 221114 413111 241112 134111 111242 121142 121241 114212 124112 124211 411212 421112 421211 212141 214121 412121 111143 111341 131141 114113 114311 411113 411311 113141 114131 311141 411131 211412 211214 211232 2331112'.split(' ');

  /* ================= أدوات ================= */
  const $ = id => document.getElementById(id);
  const el = (t, c, txt) => {
    const e = document.createElement(t);
    if (c) e.className = c;
    if (txt != null) e.textContent = txt;
    return e;
  };
  const toLatin = s => String(s)
    .replace(/[٠-٩]/g, d => d.charCodeAt(0) - 1632)
    .replace(/[۰-۹]/g, d => d.charCodeAt(0) - 1776);

  function devId() {
    let d = null;
    try { d = localStorage.getItem('hd'); } catch (e) {}
    if (!d || !/^[a-z0-9]{24,64}$/.test(d)) {
      const a = new Uint8Array(20);
      (window.crypto || window.msCrypto).getRandomValues(a);
      d = Array.from(a, b => b.toString(16).padStart(2, '0')).join('');
      try { localStorage.setItem('hd', d); } catch (e) {}
    }
    return d;
  }

  function devLabel() {
    const u = navigator.userAgent;
    const os = /Android/.test(u) ? 'Android' : /iPhone|iPad/.test(u) ? 'iOS' : /Windows/.test(u) ? 'Windows' : /Mac/.test(u) ? 'macOS' : /Linux/.test(u) ? 'Linux' : 'Other';
    const br = /Edg\//.test(u) ? 'Edge' : /OPR\//.test(u) ? 'Opera' : /Chrome\//.test(u) ? 'Chrome' : /Firefox\//.test(u) ? 'Firefox' : /Safari\//.test(u) ? 'Safari' : 'Other';
    return br + ' ' + os + ' ' + screen.width + 'x' + screen.height;
  }

  async function api(body) {
    const r = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(body),
      credentials: 'omit',
      cache: 'no-store',
      redirect: 'follow'
    });
    return r.json();
  }

  /* ================= رسائل الحالة ================= */
  const msg = $('msg');
  function iconSvg(kind) {
    const NS = 'http://www.w3.org/2000/svg';
    const s = document.createElementNS(NS, 'svg');
    s.setAttribute('width', '20');
    s.setAttribute('height', '20');
    s.setAttribute('viewBox', '0 0 24 24');
    s.setAttribute('fill', 'none');
    s.setAttribute('stroke', 'currentColor');
    s.setAttribute('stroke-width', '2.2');
    s.setAttribute('stroke-linecap', 'round');
    s.setAttribute('stroke-linejoin', 'round');
    const p = document.createElementNS(NS, 'path');
    if (kind === 'finance') p.setAttribute('d', 'M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6');
    else if (kind === 'err') p.setAttribute('d', 'M12 9v4m0 4h.01M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z');
    else if (kind === 'warn') p.setAttribute('d', 'M12 8v4m0 4h.01M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z');
    else p.setAttribute('d', 'M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z');
    s.appendChild(p);
    return s;
  }

  function say(type, title, text, opts) {
    opts = opts || {};
    msg.className = 'msg show ' + type;
    msg.textContent = '';

    const head = el('div', 'msg-head');
    const ico = el('div', 'msg-ico');
    ico.appendChild(iconSvg(type));
    const content = el('div');
    content.appendChild(el('b', 'msg-title', title));
    if (text) content.appendChild(el('div', 'msg-body', text));
    if (opts.note) content.appendChild(el('div', 'msg-note', 'ملاحظة الإدارة: ' + opts.note));

    if (opts.meta && opts.meta.length) {
      const meta = el('div', 'msg-meta');
      opts.meta.forEach(m => meta.appendChild(el('span', null, m)));
      content.appendChild(meta);
    }
    head.append(ico, content);
    msg.appendChild(head);
  }

  function clearMsg() {
    msg.className = 'msg';
    msg.textContent = '';
  }

  /* ================= الحظر المؤقت ================= */
  let lockTimer = null;
  function showLock(mins) {
    const until = Date.now() + mins * 60000;
    try { localStorage.setItem('hl', String(until)); } catch (e) {}
    tickLock(until);
  }

  function tickLock(until) {
    clearInterval(lockTimer);
    const run = () => {
      const left = until - Date.now();
      if (left <= 0) {
        clearInterval(lockTimer);
        try { localStorage.removeItem('hl'); } catch (e) {}
        $('nid').disabled = false;
        validate();
        clearMsg();
        return;
      }
      $('nid').disabled = true;
      $('go').disabled = true;
      const m = Math.floor(left / 60000);
      const s = Math.floor((left % 60000) / 1000);
      const t = m >= 60 ? Math.ceil(m / 60) + ' ساعة تقريباً' : m + ':' + String(s).padStart(2, '0') + ' دقيقة';
      say('err', 'تم إيقاف الاستعلام مؤقتاً', 'تكررت المحاولات الخاطئة من هذا الجهاز. يمكنك المحاولة بعد ' + t + ' أو مراجعة شئون الطلاب لفك الحظر.');
    };
    run();
    lockTimer = setInterval(run, 1000);
  }

  /* ================= النموذج والتحقق ================= */
  const nid = $('nid'), go = $('go'), pbar = $('pbar'), nidHint = $('nidHint');
  function validate() {
    nid.value = toLatin(nid.value).replace(/\D/g, '').slice(0, 14);
    const len = nid.value.length;
    $('n').textContent = len + ' / 14';
    pbar.style.width = ((len / 14) * 100) + '%';

    const valid = /^[23]\d{13}$/.test(nid.value);
    nid.classList.toggle('valid', valid);
    pbar.classList.toggle('done', valid);

    if (len === 14 && !valid) {
      nid.classList.add('invalid');
      pbar.classList.add('warn');
      nidHint.textContent = 'الرقم القومي المصري يبدأ بـ 2 أو 3';
      nidHint.className = 'hint-bad';
    } else {
      nid.classList.remove('invalid');
      pbar.classList.remove('warn');
      nidHint.textContent = valid ? 'الرقم مكتمل وجاهز للاستعلام' : '14 رقماً بدون مسافات';
      nidHint.className = '';
    }
    go.disabled = !valid || nid.disabled;
  }

  nid.addEventListener('input', validate);
  nid.addEventListener('paste', () => setTimeout(validate, 0));

  /* استعادة الحظر بعد تعريف عناصر النموذج */
  try {
    const u = +localStorage.getItem('hl');
    if (u > Date.now()) tickLock(u);
  } catch (e) {}

  let busy = false, lastSend = 0;
  $('f').addEventListener('submit', async ev => {
    ev.preventDefault();
    if (busy || go.disabled) return;
    if (Date.now() - lastSend < 2000) return;
    lastSend = Date.now();
    busy = true;
    go.disabled = true;
    go.classList.add('loading');
    $('goTxt').textContent = 'جارٍ التحقق من السجلات…';
    clearMsg();
    try {
      const r = await api({ action: 'lookup', nid: nid.value, dev: devId(), ua: devLabel(), hp: $('hp').value });
      handle(r);
    } catch (e) {
      say('warn', 'تعذر الاتصال بالخادم', 'تحقق من اتصال الإنترنت ثم أعد المحاولة بعد لحظات.');
    } finally {
      busy = false;
      go.classList.remove('loading');
      $('goTxt').textContent = 'عرض بطاقة رقم الجلوس';
      validate();
    }
  });

  function handle(r) {
    const nm = r.name ? 'الطالب/ ' + r.name + ' — ' : '';
    const meta = [
      r.codeId ? 'الكود: ' + r.codeId : '',
      r.level ? 'المستوى: ' + r.level : '',
      r.branch ? 'الشعبة: ' + r.branch : ''
    ].filter(Boolean);

    switch (r.code || (r.ok ? 'OK' : 'ERR')) {
      case 'OK':
        return render(r);
      case 'NOT_FOUND':
        return say('err', 'الرقم القومي غير مسجل', 'تأكد من كتابة الرقم القومي بشكل صحيح. المحاولات المتبقية قبل الإيقاف المؤقت: ' + r.remaining + '.');
      case 'LOCKED':
        return showLock(r.minutes || 30);
      case 'FINANCE':
        return say(
          'finance',
          'بطاقة الجلوس محجوبة من قِبل الإدارة المالية',
          nm + 'عذراً، لا يمكن عرض رقم الجلوس حالياً لوجود مستحقات مالية أو عدم استكمال السداد. يُرجى التوجه إلى الإدارة المالية بالمعهد لتسوية الموقف المالي وإعادة الإتاحة.',
          { meta: meta, note: r.note || '' }
        );
      case 'DENIED':
        return say('warn', 'هذا الرقم القومي غير متاح', 'يمكنك الرجوع إلى مكتب شئون الطلاب للأهمية لمعرفة السبب.');
      case 'CLOSED':
        return say('info', 'بوابة الاستعلام مغلقة حالياً', nm + 'سيتم إتاحة الاستعلام عن أرقام الجلوس فور اعتماد الكشوف من إدارة المعهد.');
      case 'TOO_FAST':
        return say('info', 'تمهّل قليلاً', 'يُرجى الانتظار ثانيتين ثم إعادة المحاولة.');
      case 'BUSY':
        return say('warn', 'الخدمة مزدحمة مؤقتاً', 'يرجى المحاولة مرة أخرى بعد بضع دقائق.');
      default:
        return say('warn', 'حدث خطأ غير متوقع', 'أعد المحاولة، وإذا استمر الخطأ يُرجى مراجعة شئون الطلاب.');
    }
  }

  /* ================= عرض البطاقة والباركود ================= */
  let autoT = null, clockT = null;

  function fact(label, val) {
    const d = el('div', 'fact');
    d.appendChild(el('small', null, label));
    d.appendChild(el('b', null, val || '—'));
    return d;
  }

  function liveTime() {
    const n = new Date();
    let h = n.getHours();
    const ap = h >= 12 ? 'PM' : 'AM';
    h = h % 12 || 12;
    return h + ':' + String(n.getMinutes()).padStart(2, '0') + ':' + String(n.getSeconds()).padStart(2, '0') + ' ' + ap;
  }

  function buildDetailList(items) {
    const ul = el('ul', 'list');
    items.forEach(([k, v]) => {
      const li = el('li');
      li.append(el('span', null, k), el('b', null, v));
      ul.appendChild(li);
    });
    return ul;
  }

  function drawBarcode(text) {
    const v = [...text].map(c => c.charCodeAt(0) - 32);
    const sum = v.reduce((s, n, i) => s + n * (i + 1), 104) % 103;
    const svg = $('bars');
    svg.textContent = '';
    let x = 10;
    [104, ...v, sum, 106].forEach(code => {
      const pat = CODE128_PATTERNS[code];
      if (!pat) return;
      [...pat].forEach((w, i) => {
        if (i % 2 === 0) {
          const r = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
          r.setAttribute('x', x);
          r.setAttribute('y', 0);
          r.setAttribute('width', w);
          r.setAttribute('height', 62);
          r.setAttribute('fill', '#000');
          svg.appendChild(r);
        }
        x += +w;
      });
    });
    svg.setAttribute('viewBox', '0 0 ' + (x + 10) + ' 62');
  }

  function render(r) {
    const d = r.data;
    $('cTitle').textContent = r.title || '';
    $('cTitleTop').textContent = r.title || '';
    $('cName').textContent = d.name;
    $('cSeat').textContent = d.seat;
    $('cCode').textContent = d.code || '—';
    $('cAt').textContent = 'تاريخ ووقت الاستخراج: ' + d.at;

    const chips = $('cChips');
    chips.textContent = '';
    [
      ['المستوى', d.level],
      ['الشعبة', d.branch],
      ['الحالة', d.status, true],
      ['الكود', d.code, true],
      ['اللغة الأولى', d.lang1],
      ['اللغة الثانية', d.lang2]
    ].forEach(([k, v, full]) => {
      if (!v) return;
      const row = el('div', 'row' + (full ? ' full' : ''), k + ' /');
      row.appendChild(el('b', null, v));
      chips.appendChild(row);
    });

    const dateBox = $('dateBox');
    dateBox.textContent = '';
    if (d.exam1) {
      const dc = el('div', 'datecard');
      dc.appendChild(el('small', null, 'موعد أول امتحان'));
      dc.appendChild(el('b', null, d.exam1));
      const ar = el('div', 'arrive');
      ar.appendChild(el('span', null, 'وقت الحضور:'));
      ar.appendChild(el('strong', null, d.arrival || 'قبل بدء الامتحان بنصف ساعة على الأقل'));
      dc.appendChild(ar);
      dateBox.appendChild(dc);
    }

    const facts = $('facts');
    facts.textContent = '';
    facts.append(fact('رقم اللجنة', d.committee), fact('القاعة', d.hall));
    if (d.building) facts.append(fact('المبنى', d.building));

    const bl = $('blBody'), sec = $('blSec');
    bl.textContent = '';
    sec.classList.remove('ok');
    const back = (d.backlog || [d.b1, d.b2]).filter(Boolean);
    const prereq = (d.prereq || [
      { label: 'متطلب تاريخ', value: d.reqHist },
      { label: 'متطلب آثار', value: d.reqArch },
      { label: 'متطلب لغة مصرية', value: d.reqEg }
    ]).filter(p => p.value);
    const names = ['الأولى', 'الثانية', 'الثالثة', 'الرابعة'];
    if (back.length) {
      bl.appendChild(buildDetailList(back.map((c, i) => ['مادة التخلف ' + (names[i] || (i + 1)), c])));
    } else {
      sec.classList.add('ok');
      bl.appendChild(el('span', 'nobl', 'منتظم — لا توجد مواد تخلف مسجلة.'));
    }
        if (prereq.length) {
      bl.appendChild(el('div', 'sub-h', 'المتطلبات السابقة'));
      bl.appendChild(buildDetailList(prereq.map(p => [p.label, p.value])));
    }

    const crSec = $('crSec'), crBody = $('crBody');
    crBody.textContent = '';
    const regs = (d.courses || []).filter(x => x && (x.n || x.c));
    crSec.style.display = regs.length ? '' : 'none';
    if (regs.length) crBody.appendChild(buildDetailList(regs.map(x => [x.c || '—', x.n || '—'])));

    const lgSel = $('lgSel'), lgOpts = d.lang2Opts || [];
    lgSel.textContent = '';
    lgSel.appendChild(new Option('اختر اللغة الثانية الجديدة', ''));
    lgOpts.forEach(o => lgSel.appendChild(new Option(o, o)));
    $('lgRow').style.display = '';
    $('lgBtn').disabled = false;
    $('lgMsg').className = 'msg';
    $('lgMsg').textContent = '';
    $('lgSec').style.display = lgOpts.length ? '' : 'none';

    $('nSec').style.display = d.notes ? '' : 'none';
    $('nBody').textContent = d.notes || '';

    const wm = $('wm');
    wm.textContent = '';
    for (let i = 0; i < 40; i++) wm.appendChild(el('span', null, 'HITH • ' + d.seat + ' • ' + d.at));

    const bcText = [d.seat, d.code].filter(Boolean).join('-').replace(/[^\x20-\x7e]/g, '');
    drawBarcode(bcText);
    let cap = document.querySelector('.bc-code');
    if (!cap) {
      cap = el('div', 'bc-code');
      $('bars').after(cap);
    }
    cap.textContent = bcText;
    document.querySelector('.bc-note').textContent = 'الباركود يحمل رقم الجلوس وكود الطالب، والوقت الحي أسفله يبين أن البطاقة معروضة الآن.';

    $('bcStatic').textContent = d.at;
    $('bcLive').textContent = liveTime();
    clearInterval(clockT);
    clockT = setInterval(() => { $('bcLive').textContent = liveTime(); }, 1000);

    $('gate').style.display = 'none';
    $('topbar').style.display = 'block';
    $('result').style.display = 'block';
    window.scrollTo(0, 0);

    let left = AUTO_CLEAR_SEC;
    clearInterval(autoT);
    const tick = () => {
      $('auto').textContent = 'للحفاظ على خصوصية بياناتك ستُغلق هذه البطاقة تلقائياً خلال ' + Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0');
      if (left-- <= 0) reset();
    };
    tick();
    autoT = setInterval(tick, 1000);
  }
  /* ================= تعديل اللغة الثانية ================= */
  function lgSay(type, text) {
    const m = $('lgMsg');
    m.className = 'msg show ' + type;
    m.textContent = text;
  }

  function setLang2Chip(val) {
    const chips = $('cChips');
    let row = Array.from(chips.querySelectorAll('.row')).find(r => r.textContent.startsWith('اللغة الثانية'));
    if (!row) {
      row = el('div', 'row', 'اللغة الثانية /');
      row.appendChild(el('b'));
      chips.appendChild(row);
    }
    row.querySelector('b').textContent = val;
  }

  $('lgBtn').addEventListener('click', async () => {
    const v = $('lgSel').value;
    if (!v) return lgSay('warn', 'اختر اللغة الثانية الجديدة أولاً.');
    if (!window.confirm('سيتم تغيير اللغة الثانية إلى «' + v + '» ولا يمكن التعديل مرة أخرى. هل أنت متأكد؟')) return;
    const b = $('lgBtn');
    b.disabled = true;
    try {
      const r = await api({ action: 'change_lang2', nid: nid.value, dev: devId(), ua: devLabel(), hp: $('hp').value, lang2: v });
      if (r.ok) {
        setLang2Chip(r.lang2);
        $('lgRow').style.display = 'none';
        return lgSay('info', 'تم تغيير اللغة الثانية إلى ' + r.lang2 + ' وحفظها في سجلات المعهد. لا يمكن تعديلها مرة أخرى، وللاستفسار راجع شئون الطلاب.');
      }
      switch (r.code) {
        case 'LANG_USED':
        case 'NOT_ALLOWED':
        case 'DENIED':
        case 'FINANCE':
        case 'CLOSED':
          $('lgRow').style.display = 'none';
          return lgSay('warn', 'لا يمكن تعديل اللغة الثانية من هنا. يمكنك الرجوع إلى شئون الطلاب.');
        case 'LOCKED':
          return lgSay('err', 'تم إيقاف المحاولات مؤقتاً من هذا الجهاز. راجع شئون الطلاب.');
        case 'TOO_FAST':
        case 'BUSY':
          b.disabled = false;
          return lgSay('info', 'يُرجى الانتظار لحظات ثم إعادة المحاولة.');
        default:
          b.disabled = false;
          return lgSay('warn', 'تعذر حفظ التعديل. أعد المحاولة، وإذا استمر الخطأ راجع شئون الطلاب.');
      }
    } catch (e) {
      b.disabled = false;
      lgSay('warn', 'تعذر الاتصال بالخادم. تحقق من الإنترنت ثم أعد المحاولة.');
    }
  });
  function reset() {
    clearInterval(autoT);
    clearInterval(clockT);
    ['cName', 'cSeat', 'cCode', 'cAt', 'nBody', 'auto', 'cTitleTop', 'bcStatic', 'bcLive'].forEach(i => {
      if ($(i)) $(i).textContent = '';
    });
    ['cChips', 'facts', 'dateBox', 'blBody', 'crBody', 'wm', 'bars'].forEach(i => {
      if ($(i)) $(i).textContent = '';
    });
    const cap = document.querySelector('.bc-code');
    if (cap) cap.textContent = '';
        $('lgSec').style.display = 'none';
    $('result').style.display = 'none';
    $('topbar').style.display = 'none';
    $('gate').style.display = '';
    nid.value = '';
    validate();
    clearMsg();
    nid.focus();
  }

  $('again').addEventListener('click', reset);
  $('print').addEventListener('click', () => window.print());
  window.addEventListener('pagehide', reset);

  /* ================= حماية الواجهة ================= */
  if (window.top !== window.self) {
    try { window.top.location = window.self.location; } catch (e) { document.body.textContent = ''; }
  }
  document.addEventListener('contextmenu', e => {
    if (e.target !== nid) e.preventDefault();
  });
  document.addEventListener('dragstart', e => e.preventDefault());
  ['copy', 'cut'].forEach(t => document.addEventListener(t, e => {
    if (e.target !== nid) e.preventDefault();
  }));

  validate();
})();