(function () {
  'use strict';
  const q = s => document.querySelector(s);
  const print = q('#print');
  const actions = q('.actions');

  /* اللجنة والقاعة أسفل البيانات، والأزرار أسفل الباركود */
  q('.idc-body').after(q('#facts'));
  q('.idc-bc').after(actions);

  /* أسماء اللغات بدلاً من الرموز */
  const LANGS = { e: 'الإنجليزية', fr: 'الفرنسية', g: 'الألمانية' };
  const chips = q('#cChips');
  new MutationObserver(() => {
    chips.querySelectorAll('.row').forEach(row => {
      const b = row.querySelector('b');
      if (!b || !row.textContent.startsWith('اللغة')) return;
      const name = LANGS[b.textContent.trim().toLowerCase()];
      if (name) b.textContent = name;
    });
  }).observe(chips, { childList: true });

  print.textContent = 'طباعة البطاقة';
  q('#again').textContent = 'الصفحة الرئيسية';

  /* زر الحفظ: يفتح نافذة الطباعة ومنها "حفظ بتنسيق PDF" */
  const pdf = document.createElement('button');
  pdf.type = 'button';
  pdf.className = 'btn';
  pdf.textContent = 'حفظ البطاقة PDF';
  print.after(pdf);

  /* ===== إنشاء ملف PDF وتنزيله مباشرة ===== */
  const txt = (s, el) => ((el || document).querySelector(s) || {}).textContent || '';
  const all = s => Array.from(document.querySelectorAll(s));

  function drawCard() {
    const nReg = all('#crBody li').length;
    const W = 1240, H = 1754 + (nReg ? nReg * 42 + 90 : 0), M = 80, R = W - M;
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d');
    g.direction = 'rtl';
    const box = (x, y, w, h, fill) => { g.fillStyle = fill; g.fillRect(x, y, w, h); };
    const write = (t, x, y, size, color, align, weight, max) => {
      g.font = (weight || 700) + ' ' + size + 'px Cairo, Tahoma, sans-serif';
      g.fillStyle = color || '#071b4e';
      g.textAlign = align || 'right';
      g.fillText(t, x, y, max || (W - 2 * M));
    };

    box(0, 0, W, H, '#fff');
    box(M, 50, W - 2 * M, 14, '#1343b0');
    write('المعهد العالي للسياحة والفنادق بالغردقة', W / 2, 135, 46, '#071b4e', 'center', 900);
    write('إدارة شئون الطلاب — لجان الامتحانات', W / 2, 185, 28, '#53617e', 'center');
    write(txt('#cTitle'), W / 2, 240, 30, '#1343b0', 'center', 800);

    /* الشعار يُضاف عند نشر الصفحة على الإنترنت فقط */
    const logo = q('.idc-head img');
    if (location.protocol !== 'file:' && logo.complete && logo.naturalWidth) {
      const h = 100, w = Math.min(190, h * logo.naturalWidth / logo.naturalHeight);
      g.drawImage(logo, R - w, 80, w, h);
    }

    box(M, 280, W - 2 * M, 190, '#eef4ff');
    write(txt('#cName'), R - 30, 355, 46, '#071b4e', 'right', 900, 1000);
    box(R - 420, 380, 390, 70, '#f4b400');
    write('رقم الجلوس', R - 55, 428, 28, '#071b4e', 'right', 800);
    write(txt('#cSeat'), R - 310, 433, 50, '#071b4e', 'center', 900);

    let y = 530;
    const cells = all('#cChips .row').map(r => [r.firstChild.textContent.replace('/', '').trim(), txt('b', r)])
      .concat(all('#facts .fact').map(f => [txt('small', f), txt('b', f)]));
    cells.forEach(([k, v], i) => {
      const right = R - (i % 2) * ((W - 2 * M) / 2);
      write(k + ':', right - 10, y, 25, '#53617e', 'right');
      write(v, right - 210, y, 30, '#071b4e', 'right', 900, 330);
      if (i % 2 || i === cells.length - 1) { box(M, y + 22, W - 2 * M, 2, '#d7e0f0'); y += 70; }
    });

    /* الباركود */
    const bars = q('#bars'), vb = (bars.getAttribute('viewBox') || '0 0 1 62').split(' ');
    const k = 560 / +vb[2], x0 = (W - 560) / 2;
    bars.querySelectorAll('rect').forEach(r => box(x0 + r.getAttribute('x') * k, y, r.getAttribute('width') * k, 90, '#000'));
    write(txt('.bc-code'), W / 2, y + 125, 26, '#071b4e', 'center', 900);
    y += 200;

    const section = (title, lines) => {
      write(title, R, y, 32, '#1343b0', 'right', 900);
      y += 52;
      lines.forEach(line => {
        let row = '';
        line.split(' ').forEach(word => {
          g.font = '700 25px Cairo, Tahoma, sans-serif';
          if (row && g.measureText(row + ' ' + word).width > W - 2 * M - 20) {
            write(row, R - 10, y, 25, '#131d36'); y += 42; row = word;
          } else row = row ? row + ' ' + word : word;
        });
        write(row, R - 10, y, 25, '#131d36'); y += 42;
      });
      y += 30;
    };
    const back = all('#blBody li').map(li => txt('span', li) + ': ' + txt('b', li));
    section('مواد التخلف', back.length ? back : [txt('#blBody .nobl')]);
    const reg = all('#crBody li').map(li => txt('span', li) + ' — ' + txt('b', li));
    if (reg.length) section('المقررات المسجلة', reg);
    if (txt('#nBody')) section('ملاحظات شئون الطلاب', [txt('#nBody')]);
    section('تعليمات دخول لجان الامتحانات', all('.rules li').map(li => '• ' + li.textContent));

    write('ختم المعهد الرسمي', M, H - 90, 26, '#071b4e', 'left', 800);
    write(txt('#cAt'), R, H - 90, 22, '#53617e');
    return c;
  }

  /* ملف PDF من صفحة A4 واحدة تحوي صورة البطاقة */
  function makePdf(canvas) {
    const jpg = atob(canvas.toDataURL('image/jpeg', 0.92).split(',')[1]);
    const ph = Math.round(595 * canvas.height / canvas.width);
    const draw = 'q 595 0 0 ' + ph + ' 0 0 cm /I Do Q';
    const objs = [
      '<</Type/Catalog/Pages 2 0 R>>',
      '<</Type/Pages/Kids[3 0 R]/Count 1>>',
      '<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 ' + ph + ']/Resources<</XObject<</I 4 0 R>>>>/Contents 5 0 R>>',
      '<</Type/XObject/Subtype/Image/Width ' + canvas.width + '/Height ' + canvas.height +
        '/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ' + jpg.length + '>>\nstream\n' + jpg + '\nendstream',
      '<</Length ' + draw.length + '>>\nstream\n' + draw + '\nendstream'
    ];
    let out = '%PDF-1.4\n';
    const pos = [];
    objs.forEach((o, i) => { pos.push(out.length); out += (i + 1) + ' 0 obj\n' + o + '\nendobj\n'; });
    const xref = out.length;
    out += 'xref\n0 6\n0000000000 65535 f \n' +
      pos.map(p => String(p).padStart(10, '0') + ' 00000 n \n').join('') +
      'trailer\n<</Size 6/Root 1 0 R>>\nstartxref\n' + xref + '\n%%EOF';
    return new Blob([Uint8Array.from(out, ch => ch.charCodeAt(0))], { type: 'application/pdf' });
  }

  pdf.addEventListener('click', async () => {
    pdf.disabled = true;
    try {
      await document.fonts.ready;
      const url = URL.createObjectURL(makePdf(drawCard()));
      const a = document.createElement('a');
      a.href = url;
      a.download = 'seat-' + txt('#cSeat') + '.pdf';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    } catch (e) {
      console.error(e);
      window.print();
    }
    pdf.disabled = false;
  });
})();