// --- eksport.js ---
// Tegner opstillingen som et færdigt billede til Messenger og sociale medier.
//
// Billedet tegnes på et canvas i stedet for at fotografere skærmen. Det giver
// fuld opløsning i stedet for skærmens 600 px, kampinfo påtrykt, og ingen
// kontrolknapper med i billedet. Ingen eksterne biblioteker — appen skal også
// virke uden internet.
//
// Filen kender ikke appens tilstand. Den får alt den skal bruge som ét objekt,
// så tegningen kan testes for sig.

const EKSPORT = {
  bredde: 1080,
  hoejde: 1350,
  headerHoejde: 220,
  footerHoejde: 180,
  spillerBredde: 96,
  troejeTop: 4,
  troejeRadius: 36,
  navnAfstand: 8,
  navnHoejde: 34,
  navnMaksBredde: 168
};

// Kortets tegnede højde. Layoutet SKAL regne med præcis denne værdi — ellers
// pakker de tætte formationer kæderne tættere end kortene fylder, og
// navneskiltene lander oven i trøjerne nedenunder.
EKSPORT.kortHoejde = EKSPORT.troejeTop + EKSPORT.troejeRadius * 2
  + EKSPORT.navnAfstand + EKSPORT.navnHoejde;
EKSPORT.spillerHoejde = EKSPORT.kortHoejde;
EKSPORT.baneHoejde = EKSPORT.hoejde - EKSPORT.headerHoejde - EKSPORT.footerHoejde;

const BANEFARVER = {
  classic: ['#4CAF50', '#43A047'],
  'modern-diagonal': ['#66BB6A', '#388E3C'],
  'realistic-vertical': ['#3C9D42', '#338539'],
  checkerboard: ['#4CAF50', '#388E3C'],
  radial: ['#81C784', '#388E3C'],
  flat: ['#2E7D32', '#2E7D32'],
  'realistic-image': ['#3C9D42', '#338539']
};

// --- Hjælpere ---

function erDataUrl(src) {
  return typeof src === 'string' && src.indexOf('data:') === 0;
}

// Resolver til billedet, eller til null hvis det ikke kan hentes.
function indlaesBillede(src) {
  return new Promise(resolve => {
    if (!src) return resolve(null);
    const img = new Image();
    let svaret = false;
    const svar = v => { if (!svaret) { svaret = true; resolve(v); } };
    img.onload = () => svar(img);
    img.onerror = () => svar(null);
    img.src = src;
  });
}

function formaterTid(t) {
  return t ? String(t).replace(':', '.') : '';
}

function formaterDato(iso) {
  if (!iso) return '';
  const d = new Date(iso + 'T00:00:00');
  if (isNaN(d.getTime())) return '';
  const s = d.toLocaleDateString('da-DK', { weekday: 'long', day: 'numeric', month: 'long' });
  return s.charAt(0).toUpperCase() + s.slice(1);
}

// Bygger de fire tekstlinjer i toppen ud fra det der faktisk er udfyldt.
function headerLinjer(kampinfo) {
  const info = kampinfo || {};
  const hold = (info.holdnavn || 'Fjordsiden').trim();
  const modstander = (info.modstander || '').trim();
  const ude = info.udehjemme !== 'hjemme';

  const titel = modstander
    ? (ude ? hold + ' – ' + modstander : hold + ' – ' + modstander)
    : hold;

  const anden = [];
  if (modstander) anden.push(ude ? 'Udekamp' : 'Hjemmekamp');
  const dato = formaterDato(info.dato);
  if (dato) anden.push(dato);

  const tredje = [];
  if (info.tid) tredje.push('Kampstart ' + formaterTid(info.tid));
  if (info.moedetid) tredje.push('Mødetid ' + formaterTid(info.moedetid));

  const fjerde = (info.sted || '').trim();

  return {
    over: 'HOLDOPSTILLING',
    titel: titel,
    anden: anden.join(' · '),
    tredje: tredje.join(' · '),
    fjerde: fjerde
  };
}

function filnavnFor(kampinfo) {
  const info = kampinfo || {};
  const dele = [(info.holdnavn || 'opstilling'), info.modstander, info.dato].filter(Boolean);
  const navn = dele.join('-')
    .toLowerCase()
    .replace(/[æ]/g, 'ae').replace(/[ø]/g, 'oe').replace(/[å]/g, 'aa')
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return (navn || 'opstilling') + '.png';
}

// --- Tegning ---

function rundtRektangel(ctx, x, y, b, h, r) {
  const radius = Math.min(r, b / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + b, y, x + b, y + h, radius);
  ctx.arcTo(x + b, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + b, y, radius);
  ctx.closePath();
}

function tegnBanebund(ctx, stil, x, y, b, h, banefoto) {
  const farver = BANEFARVER[stil] || BANEFARVER.classic;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, b, h);
  ctx.clip();

  if (stil === 'realistic-image' && banefoto) {
    ctx.drawImage(banefoto, x, y, b, h);
    ctx.restore();
    return;
  }

  ctx.fillStyle = farver[0];
  ctx.fillRect(x, y, b, h);
  ctx.fillStyle = farver[1];

  if (stil === 'flat') {
    ctx.fillStyle = farver[0];
    ctx.fillRect(x, y, b, h);
  } else if (stil === 'radial') {
    const g = ctx.createRadialGradient(x + b / 2, y + h / 2, 0, x + b / 2, y + h / 2, Math.max(b, h) / 1.4);
    g.addColorStop(0, farver[0]);
    g.addColorStop(1, farver[1]);
    ctx.fillStyle = g;
    ctx.fillRect(x, y, b, h);
  } else if (stil === 'realistic-vertical') {
    const baand = b / 12;
    for (let i = 0; i < 12; i += 2) ctx.fillRect(x + i * baand, y, baand, h);
  } else if (stil === 'modern-diagonal') {
    const baand = 54;
    ctx.translate(x, y);
    ctx.rotate(-Math.PI / 4);
    for (let i = -h; i < b + h; i += baand * 2) ctx.fillRect(i, -h, baand, h * 3);
  } else if (stil === 'checkerboard') {
    const rude = b / 12;
    for (let r = 0; r * rude < h; r++) {
      for (let c = 0; c < 12; c++) {
        if ((r + c) % 2 === 0) ctx.fillRect(x + c * rude, y + r * rude, rude, rude);
      }
    }
  } else {
    const baand = h / 14;
    for (let i = 0; i < 14; i += 2) ctx.fillRect(x, y + i * baand, b, baand);
  }
  ctx.restore();
}

// Banens kridtstreger. De gør billedet til en fodboldbane frem for en grøn flade.
function tegnBanestreger(ctx, x, y, b, h) {
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 4;
  const m = 26;
  ctx.strokeRect(x + m, y + m, b - m * 2, h - m * 2);

  // Midterlinje og midtercirkel
  ctx.beginPath();
  ctx.moveTo(x + m, y + h / 2);
  ctx.lineTo(x + b - m, y + h / 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + b / 2, y + h / 2, h * 0.11, 0, Math.PI * 2);
  ctx.stroke();

  // Straffesparksfelter og målfelter i begge ender
  const feltB = b * 0.52;
  const feltH = h * 0.15;
  const maalB = b * 0.26;
  const maalH = h * 0.06;
  [[y + m, 1], [y + h - m, -1]].forEach(([kant, retning]) => {
    ctx.strokeRect(x + (b - feltB) / 2, retning === 1 ? kant : kant - feltH, feltB, feltH);
    ctx.strokeRect(x + (b - maalB) / 2, retning === 1 ? kant : kant - maalH, maalB, maalH);
  });
  ctx.restore();
}

function tegnTekst(ctx, tekst, x, y, font, farve, justering) {
  if (!tekst) return;
  ctx.save();
  ctx.font = font;
  ctx.fillStyle = farve;
  ctx.textAlign = justering || 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(tekst, x, y);
  ctx.restore();
}

// Skrumper skriften indtil navnet kan være i skiltet, frem for at flyde ud.
function navneFont(ctx, navn) {
  let str = 24;
  while (str > 16) {
    ctx.font = 'bold ' + str + 'px "Segoe UI", Arial, sans-serif';
    if (ctx.measureText(navn).width <= EKSPORT.navnMaksBredde - 28) break;
    str -= 1;
  }
  return 'bold ' + str + 'px "Segoe UI", Arial, sans-serif';
}

function tegnSpiller(ctx, spiller, x, y, troejefarve, billede) {
  const cx = x + EKSPORT.spillerBredde / 2;
  const cy = y + EKSPORT.troejeTop + EKSPORT.troejeRadius;
  const r = EKSPORT.troejeRadius;

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.closePath();
  if (billede) {
    ctx.save();
    ctx.clip();
    ctx.drawImage(billede, cx - r, cy - r, r * 2, r * 2);
    ctx.restore();
  } else {
    ctx.fillStyle = troejefarve || '#0084ff';
    ctx.fill();
  }
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();
  ctx.restore();

  if (!billede && spiller.nummer !== '' && spiller.nummer != null) {
    tegnTekst(ctx, String(spiller.nummer), cx, cy + 2, 'bold 34px "Segoe UI", Arial, sans-serif', '#ffffff');
  }

  const navn = spiller.navn || '';
  if (!navn) return;
  ctx.save();
  const font = navneFont(ctx, navn);
  const bredde = Math.min(EKSPORT.navnMaksBredde, ctx.measureText(navn).width + 28);
  const hoejde = EKSPORT.navnHoejde;
  const bx = cx - bredde / 2;
  const by = cy + r + EKSPORT.navnAfstand;
  ctx.fillStyle = 'rgba(20,24,30,0.82)';
  rundtRektangel(ctx, bx, by, bredde, hoejde, 12);
  ctx.fill();
  ctx.restore();
  tegnTekst(ctx, navn, cx, by + hoejde / 2, font, '#ffffff');
}

function tegnHeader(ctx, data, klublogo) {
  const b = EKSPORT.bredde;
  const h = EKSPORT.headerHoejde;
  ctx.fillStyle = '#14181e';
  ctx.fillRect(0, 0, b, h);

  const linjer = headerLinjer(data.kampinfo);
  let venstre = 48;
  if (klublogo) {
    const stoerrelse = 120;
    const forhold = klublogo.width && klublogo.height ? klublogo.width / klublogo.height : 1;
    const lb = forhold >= 1 ? stoerrelse : stoerrelse * forhold;
    const lh = forhold >= 1 ? stoerrelse / forhold : stoerrelse;
    ctx.drawImage(klublogo, venstre, (h - lh) / 2, lb, lh);
    venstre += lb + 32;
  }

  tegnTekst(ctx, linjer.over, venstre, 44, 'bold 22px "Segoe UI", Arial, sans-serif', '#7f8b9c', 'left');
  tegnTekst(ctx, linjer.titel, venstre, 90, 'bold 48px "Segoe UI", Arial, sans-serif', '#ffffff', 'left');
  tegnTekst(ctx, linjer.anden, venstre, 138, '28px "Segoe UI", Arial, sans-serif', '#d8dee8', 'left');
  tegnTekst(ctx, linjer.tredje, venstre, 173, '26px "Segoe UI", Arial, sans-serif', '#9fb0c6', 'left');
  tegnTekst(ctx, linjer.fjerde, venstre, 203, '24px "Segoe UI", Arial, sans-serif', '#7f8b9c', 'left');
}

function tegnFooter(ctx, data, sponsor) {
  const b = EKSPORT.bredde;
  const y = EKSPORT.hoejde - EKSPORT.footerHoejde;
  ctx.fillStyle = '#14181e';
  ctx.fillRect(0, y, b, EKSPORT.footerHoejde);

  const baenk = (data.baenk || []).filter(Boolean);
  const reserver = (data.reserver || []).filter(Boolean);

  tegnTekst(ctx, 'BÆNK', 48, y + 34, 'bold 20px "Segoe UI", Arial, sans-serif', '#7f8b9c', 'left');
  tegnTekst(ctx, baenk.length ? baenk.join('  ·  ') : '—', 48, y + 68,
    'bold 28px "Segoe UI", Arial, sans-serif', '#ffffff', 'left');

  if (reserver.length) {
    tegnTekst(ctx, 'RESERVER', 48, y + 110, 'bold 20px "Segoe UI", Arial, sans-serif', '#7f8b9c', 'left');
    tegnTekst(ctx, reserver.join('  ·  '), 48, y + 144,
      'bold 28px "Segoe UI", Arial, sans-serif', '#ffffff', 'left');
  }

  if (sponsor) {
    const forhold = sponsor.width && sponsor.height ? sponsor.width / sponsor.height : 1;
    const lh = 96;
    const lb = lh * forhold;
    ctx.drawImage(sponsor, b - lb - 48, y + (EKSPORT.footerHoejde - lh) / 2, lb, lh);
  }
}

// Bygger hele billedet. medStiBilleder=false springer billeder fra disken over,
// hvilket er nødvendigt når browseren spærrer canvas for lokale filer.
async function bygBillede(data, medStiBilleder) {
  const canvas = document.createElement('canvas');
  canvas.width = EKSPORT.bredde;
  canvas.height = EKSPORT.hoejde;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const maaHentes = src => !!src && (erDataUrl(src) || medStiBilleder);
  const [klublogo, sponsor, banefoto] = await Promise.all([
    indlaesBillede(maaHentes(data.klublogo) ? data.klublogo : null),
    indlaesBillede(maaHentes((data.sponsorlogoer || [])[0]) ? data.sponsorlogoer[0] : null),
    indlaesBillede(data.banestil === 'realistic-image' && maaHentes(data.banefoto) ? data.banefoto : null)
  ]);
  const spillerbilleder = await Promise.all(
    (data.spillere || []).map(s => indlaesBillede(maaHentes(s.billede) ? s.billede : null))
  );

  ctx.fillStyle = '#0f1319';
  ctx.fillRect(0, 0, EKSPORT.bredde, EKSPORT.hoejde);

  const baneY = EKSPORT.headerHoejde;
  const baneH = EKSPORT.baneHoejde;
  tegnBanebund(ctx, data.banestil, 0, baneY, EKSPORT.bredde, baneH, banefoto);
  tegnBanestreger(ctx, 0, baneY, EKSPORT.bredde, baneH);

  const positioner = window.beregnSpillerPositioner
    ? window.beregnSpillerPositioner(data.formation, EKSPORT.bredde, baneH,
        EKSPORT.spillerBredde, EKSPORT.spillerHoejde)
    : [];
  positioner.forEach(pos => {
    const spiller = (data.spillere || [])[pos.playerIdx];
    if (!spiller) return;
    tegnSpiller(ctx, spiller, pos.x, baneY + pos.y, data.troejefarve, spillerbilleder[pos.playerIdx]);
  });

  tegnHeader(ctx, data, klublogo);
  tegnFooter(ctx, data, sponsor);

  try {
    return { url: canvas.toDataURL('image/png'), manglerLogoer: !medStiBilleder };
  } catch {
    // Canvas er "tainted" af et billede fra disken.
    return null;
  }
}

// Prøver med logoer og banefoto først; falder tilbage uden hvis browseren
// spærrer for det, hvilket den gør når siden åbnes direkte som en fil.
async function tegnOpstillingsbillede(data) {
  const med = await bygBillede(data, true);
  if (med) return med;
  return await bygBillede(data, false);
}

if (typeof window !== 'undefined') {
  window.EKSPORT = EKSPORT;
  window.tegnOpstillingsbillede = tegnOpstillingsbillede;
  window.eksportHeaderLinjer = headerLinjer;
  window.eksportFilnavn = filnavnFor;
  window.eksportFormaterDato = formaterDato;
  window.eksportFormaterTid = formaterTid;
}
