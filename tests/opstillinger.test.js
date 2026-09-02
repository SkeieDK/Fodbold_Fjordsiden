// Navngivne opstillinger: én per kamp, med hele holdkortet.
const { section, check, boot, fyldLageret, markspiller } = require('./harness');

// Sætter et komplet holdkort op: 11 på banen, 3 på bænken, 2 reserver.
function saetHoldOp(w) {
  w.eval(`
    lineup[0] = { id:'kamilla', firstName:'Kamilla', surName:'', nickname:'Kam', image:'', number:1, x:0, y:0 };
    lineup[1] = { id:'karla', firstName:'Karla', surName:'', nickname:'Karla', image:'', number:2, x:0, y:0 };
    bench[0] = { id:'lea', firstName:'Lea', surName:'', nickname:'Lea', image:'', number:12 };
    bench[1] = { id:'ida', firstName:'Ida', surName:'', nickname:'Ida', image:'', number:13 };
    bench[2] = { id:'fiona', firstName:'Fiona', surName:'', nickname:'Fiona', image:'', number:14 };
    reserves[0] = { id:'emma', firstName:'Emma', surName:'', nickname:'Emma', image:'', number:15 };
    reserves[1] = { id:'luka', firstName:'Luka', surName:'', nickname:'Luka', image:'', number:16 };
    loadPlayers();
  `);
}

function gem(w, d, navn) {
  d.getElementById('lineup-name').value = navn;
  d.getElementById('save-lineup-btn').click();
}

function hent(w, d, navn) {
  const select = d.getElementById('lineup-select');
  select.value = navn;
  select.dispatchEvent(new w.Event('change'));
}

// Tømmer alt, så vi kan se om hentningen rent faktisk henter noget.
function ryd(w) {
  w.eval(`
    for (let i = 0; i < lineup.length; i++) lineup[i] = emptyFieldSlot(lineup[i]);
    bench = bench.map((p, i) => tomBaenkeplads(i, p.number));
    reserves = reserves.map((p, i) => tomReserveplads(i, p.number));
    loadPlayers();
  `);
}

module.exports = async function () {
  section('Opstillinger: gem og hent hele holdkortet');
  {
    const { w, d } = boot();
    saetHoldOp(w);
    d.getElementById('formation-select').value = '4231';
    d.getElementById('formation-select').dispatchEvent(new w.Event('change'));
    gem(w, d, 'Freja ude');
    check('bekræftelse på at der er gemt', w.__alerts.some(a => /"Freja ude" er gemt/.test(a)), w.__alerts.join(' | '));
    check('opstillingen kan vælges i listen', [...d.getElementById('lineup-select').options].some(o => o.value === 'Freja ude'));

    ryd(w);
    check('banen er tom efter rydning', w.eval('lineup[0].id') === '');
    check('bænken er tom efter rydning', w.eval('bench[0].id || ""') === '');

    hent(w, d, 'Freja ude');
    check('markspiller 1 er tilbage', w.eval('lineup[0].id') === 'kamilla', w.eval('lineup[0].id'));
    check('markspiller 2 er tilbage', w.eval('lineup[1].nickname') === 'Karla');
    // Det var her den gamle udgave tabte en tredjedel af holdkortet.
    check('bænken er tilbage', w.eval('JSON.stringify(bench.map(b => b.id || ""))') === '["lea","ida","fiona"]',
      w.eval('JSON.stringify(bench.map(b => b.id || ""))'));
    check('reserverne er tilbage', w.eval('JSON.stringify(reserves.map(r => r.id || ""))') === '["emma","luka"]',
      w.eval('JSON.stringify(reserves.map(r => r.id || ""))'));
    check('formationen er tilbage', d.getElementById('formation-select').value === '4231');
    check('navnet står i feltet', d.getElementById('lineup-name').value === 'Freja ude');
    check('Spillertrup viser 7 på hold', /7 på hold/.test(d.querySelector('.roster-summary').textContent),
      d.querySelector('.roster-summary').textContent);
  }

  section('Opstillinger: flere ved siden af hinanden');
  {
    const { w, d } = boot();
    saetHoldOp(w);
    gem(w, d, 'Freja ude');
    w.eval(`lineup[0] = { id:'dorina', firstName:'Dorina', surName:'', nickname:'Dorina', image:'', number:1, x:0, y:0 }; loadPlayers();`);
    gem(w, d, 'Hjemme mod Aalborg');

    check('begge ligger i listen', [...d.getElementById('lineup-select').options].map(o => o.value).filter(Boolean).length === 2,
      [...d.getElementById('lineup-select').options].map(o => o.value).join(','));

    hent(w, d, 'Freja ude');
    check('den første er uændret', w.eval('lineup[0].id') === 'kamilla', w.eval('lineup[0].id'));
    hent(w, d, 'Hjemme mod Aalborg');
    check('den anden er uændret', w.eval('lineup[0].id') === 'dorina', w.eval('lineup[0].id'));
    check('den ene overskrev ikke den anden', w.eval('Object.keys(readOpstillinger()).length') === 2);
  }

  section('Opstillinger: samme navn kræver bekræftelse');
  {
    const { w, d } = boot();
    saetHoldOp(w);
    gem(w, d, 'Freja ude');
    w.eval(`lineup[0] = { id:'dorina', firstName:'Dorina', surName:'', nickname:'Dorina', image:'', number:1, x:0, y:0 };`);
    w.__confirm = false;
    gem(w, d, 'Freja ude');
    hent(w, d, 'Freja ude');
    check('afvist overskrivning bevarer den gamle', w.eval('lineup[0].id') === 'kamilla', w.eval('lineup[0].id'));

    w.eval(`lineup[0] = { id:'dorina', firstName:'Dorina', surName:'', nickname:'Dorina', image:'', number:1, x:0, y:0 };`);
    w.__confirm = true;
    gem(w, d, 'Freja ude');
    ryd(w);
    hent(w, d, 'Freja ude');
    check('bekræftet overskrivning gemmer det nye', w.eval('lineup[0].id') === 'dorina', w.eval('lineup[0].id'));
    check('der er stadig kun én med det navn', w.eval('Object.keys(readOpstillinger()).length') === 1);
  }

  section('Opstillinger: knappen viser at der overskrives');
  {
    const { w, d } = boot();
    const knap = d.getElementById('save-lineup-btn');
    const felt = d.getElementById('lineup-name');
    const skriv = v => { felt.value = v; felt.dispatchEvent(new w.Event('input')); };

    check('knappen hedder Gem fra start', knap.textContent === 'Gem', knap.textContent);
    saetHoldOp(w);
    gem(w, d, 'Freja ude');
    check('knappen skifter til Overskriv efter gemning', knap.textContent === 'Overskriv', knap.textContent);
    check('knappen er markeret', knap.classList.contains('overskriv'));

    skriv('Hjemme mod Aalborg');
    check('nyt navn giver Gem igen', knap.textContent === 'Gem', knap.textContent);
    skriv('Freja ude');
    check('kendt navn giver Overskriv', knap.textContent === 'Overskriv', knap.textContent);
    skriv('  Freja ude  ');
    check('mellemrum omkring navnet tæller ikke med', knap.textContent === 'Overskriv', knap.textContent);
    skriv('');
    check('tomt felt giver Gem', knap.textContent === 'Gem' && !knap.classList.contains('overskriv'));

    skriv('Freja ude');
    d.getElementById('lineup-select').value = 'Freja ude';
    w.__confirm = true;
    d.getElementById('delete-lineup-btn').click();
    check('knappen falder tilbage til Gem når opstillingen slettes',
      knap.textContent === 'Gem', knap.textContent);
  }

  section('Opstillinger: bekræftelsen fortæller hvad der erstattes');
  {
    const gammel = {
      'Freja ude': {
        navn: 'Freja ude', gemt: '2026-09-02T19:00:00.000Z', formation: '442', fieldStyle: 'classic',
        lineup: Array.from({ length: 11 }, (_, i) => ({ id: '', firstName: '', surName: '', nickname: '', image: '', number: i + 1 })),
        bench: [], reserves: []
      }
    };
    const { w, d } = boot({ storage: { opstillinger: JSON.stringify(gammel) } });
    let spurgt = '';
    w.confirm = besked => { spurgt = besked; return true; };
    saetHoldOp(w);
    gem(w, d, 'Freja ude');
    check('der spørges inden der overskrives', spurgt !== '', spurgt);
    check('navnet nævnes', /Freja ude/.test(spurgt), spurgt);
    check('datoen for den gamle nævnes', /2\. september/.test(spurgt), spurgt);
    check('den nye er gemt', w.eval("readOpstillinger()['Freja ude'].lineup[0].id") === 'kamilla',
      w.eval("readOpstillinger()['Freja ude'].lineup[0].id"));
  }

  section('Opstillinger: navn er påkrævet');
  {
    const { w, d } = boot();
    gem(w, d, '   ');
    check('tomt navn afvises', w.__alerts.some(a => /navn først/i.test(a)), w.__alerts.join(' | '));
    check('intet blev gemt', w.localStorage.getItem('opstillinger') === null);
  }

  section('Opstillinger: slet');
  {
    const { w, d } = boot();
    saetHoldOp(w);
    gem(w, d, 'Freja ude');
    d.getElementById('lineup-select').value = 'Freja ude';
    w.__confirm = false;
    d.getElementById('delete-lineup-btn').click();
    check('sletning kan fortrydes', w.eval('Object.keys(readOpstillinger()).length') === 1);

    w.__confirm = true;
    d.getElementById('delete-lineup-btn').click();
    check('bekræftet sletning fjerner den', w.eval('Object.keys(readOpstillinger()).length') === 0);
    check('listen er tom igen', d.getElementById('lineup-select').options.length === 1);

    d.getElementById('lineup-select').value = '';
    d.getElementById('delete-lineup-btn').click();
    check('slet uden valg giver besked', w.__alerts.some(a => /vælg først/i.test(a)), w.__alerts.join(' | '));
  }

  section('Opstillinger: udseende følger med');
  {
    const { w, d } = boot();
    d.querySelector('input[name="field-style"][value="flat"]').checked = true;
    w.eval("globalJerseyColor = '#ff0000';");
    saetHoldOp(w);
    gem(w, d, 'Rød trøje');

    d.querySelector('input[name="field-style"][value="flat"]').checked = false;
    d.querySelector('input[name="field-style"][value="classic"]').checked = true;
    w.eval("globalJerseyColor = '#0084ff'; loadPlayers();");

    hent(w, d, 'Rød trøje');
    check('banestilen er tilbage', d.querySelector('.field-container').classList.contains('flat'),
      d.querySelector('.field-container').className);
    check('trøjefarven er tilbage', w.eval('globalJerseyColor') === '#ff0000', w.eval('globalJerseyColor'));
  }

  section('Opstillinger: gemt med fire på bænken tilpasses');
  {
    // Fra dengang bænken havde fire pladser. Den fjerde skal droppes uden at kaste.
    const gammel = {
      'Gammel kamp': {
        navn: 'Gammel kamp',
        gemt: '2025-05-01T10:00:00.000Z',
        formation: '442',
        fieldStyle: 'classic',
        lineup: Array.from({ length: 11 }, (_, i) => ({ id: '', firstName: '', surName: '', nickname: '', image: '', number: i + 1 })),
        bench: [
          { id: 'lea', firstName: 'Lea', surName: '', nickname: 'Lea', image: '', number: 12 },
          { id: 'ida', firstName: 'Ida', surName: '', nickname: 'Ida', image: '', number: 13 },
          { id: 'fiona', firstName: 'Fiona', surName: '', nickname: 'Fiona', image: '', number: 14 },
          { id: 'emma', firstName: 'Emma', surName: '', nickname: 'Emma', image: '', number: 15 }
        ],
        reserves: []
      }
    };
    const { w, d } = boot({ storage: { opstillinger: JSON.stringify(gammel) } });
    hent(w, d, 'Gammel kamp');
    check('bænken er klippet til 3', w.eval('bench.length') === 3, String(w.eval('bench.length')));
    check('de tre første er bevaret', w.eval('JSON.stringify(bench.map(b => b.id || ""))') === '["lea","ida","fiona"]',
      w.eval('JSON.stringify(bench.map(b => b.id || ""))'));
    check('manglende reserver fyldes op med tomme pladser', w.eval('reserves.length') === 2);
    check('de tomme reserver har danske navne', w.eval('reserves[0].name') === 'Reserve 1', w.eval('reserves[0].name'));
  }

  section('Opstillinger: den gamle enkeltopstilling flyttes med over');
  {
    const gammel = {
      lineup: Array.from({ length: 11 }, (_, i) => ({
        id: i === 0 ? 'kamilla' : '', firstName: i === 0 ? 'Kamilla' : '', surName: '',
        nickname: i === 0 ? 'Kam' : '', image: '', number: i + 1
      })),
      fieldStyle: 'classic', formation: '442', jerseyColor: '#0084ff', jerseyImage: null, sponsorLogos: []
    };
    const { w, d } = boot({ storage: { savedLineup: JSON.stringify(gammel) } });
    check('den dukker op som "Tidligere opstilling"',
      [...d.getElementById('lineup-select').options].some(o => o.value === 'Tidligere opstilling'),
      [...d.getElementById('lineup-select').options].map(o => o.value).join(','));
    check('den gamle nøgle er ryddet op', w.localStorage.getItem('savedLineup') === null);
    hent(w, d, 'Tidligere opstilling');
    check('indholdet er intakt', w.eval('lineup[0].id') === 'kamilla', w.eval('lineup[0].id'));
  }

  section('Opstillinger: fyldt lager melder fejl i stedet for at tie');
  {
    const { w, d } = boot();
    saetHoldOp(w);
    fyldLageret(w);
    gem(w, d, 'Freja ude');
    check('brugeren får besked', w.__alerts.some(a => /fyldt op/.test(a)), w.__alerts.join(' | '));
    check('appen påstår ikke at have gemt', !w.__alerts.some(a => /er gemt/.test(a)), w.__alerts.join(' | '));
  }

  section('Sponsorlogoet bliver stående');
  {
    const { w, d } = boot();
    const logo = d.querySelector('.field-container .sponsor-logo');
    check('logoet findes stadig efter optegning', !!logo);
    check('det er ikke skjult', logo && !logo.classList.contains('skjult'));
    w.eval("sponsorLogos = ['data:image/png;base64,AAA']; loadPlayers();");
    check('det skjules når der uploades egne logoer', logo.classList.contains('skjult'));
    w.eval('sponsorLogos = []; loadPlayers();');
    check('og kommer frem igen når de fjernes', !logo.classList.contains('skjult'));
  }

  section('Logoer spærrer ikke for spillerne og kan fjernes');
  {
    const { w, d } = boot();
    check('fjern-knappen er skjult uden logoer',
      d.getElementById('remove-logos-btn').style.display === 'none');

    w.eval("sponsorLogos = ['data:image/png;base64,AAA', 'data:image/png;base64,BBB']; loadPlayers();");
    const feltLogoer = [...d.querySelectorAll('.field .felt-logo')];
    check('begge logoer tegnes på banen', feltLogoer.length === 2, String(feltLogoer.length));
    check('fjern-knappen er dukket op', d.getElementById('remove-logos-btn').style.display !== 'none');

    // Placeringen styres af CSS i nederste hjørne; kun x-forskydningen sættes i JS.
    check('logoerne placeres ikke oppe i angrebslinjen',
      feltLogoer.every(l => l.style.top === '' && l.style.zIndex === ''),
      feltLogoer.map(l => 'top=' + l.style.top + ' z=' + l.style.zIndex).join(' | '));
    check('de forskydes vandret ved siden af hinanden',
      feltLogoer[0].style.left === '14px' && feltLogoer[1].style.left === '106px',
      feltLogoer.map(l => l.style.left).join(', '));

    d.getElementById('remove-logos-btn').click();
    check('klik fjerner logoerne', w.eval('sponsorLogos.length') === 0);
    check('de er væk fra banen', d.querySelectorAll('.field .felt-logo').length === 0);
    check('standardlogoet kommer frem igen',
      !d.querySelector('.field-container .sponsor-logo').classList.contains('skjult'));
    check('fjern-knappen skjules igen', d.getElementById('remove-logos-btn').style.display === 'none');
    check('forhåndsvisningen er ryddet', d.getElementById('logo-preview').innerHTML === '');
  }

  section('Opstillingen kan laves helt uden logo');
  {
    const { w, d } = boot();
    const sponsorTjek = d.getElementById('vis-sponsorlogo');
    const klubTjek = d.getElementById('vis-klublogo');
    check('begge logoer er slået til fra start', sponsorTjek.checked && klubTjek.checked);

    // Slå sponsor fra mens der ligger egne logoer.
    w.eval("sponsorLogos = ['data:image/png;base64,AAA']; loadPlayers();");
    check('egne logoer tegnes når sponsor er slået til', d.querySelectorAll('.field .felt-logo').length === 1);
    sponsorTjek.checked = false;
    sponsorTjek.dispatchEvent(new w.Event('change'));
    check('egne logoer forsvinder fra banen', d.querySelectorAll('.field .felt-logo').length === 0);
    check('standardlogoet dukker ikke op i stedet',
      d.querySelector('.field-container .sponsor-logo').classList.contains('skjult'));
    check('de uploadede logoer er ikke slettet', w.eval('sponsorLogos.length') === 1);

    let data = w.eval('eksportData()');
    check('billedet får ingen sponsorlogoer', JSON.stringify(data.sponsorlogoer) === '[]',
      JSON.stringify(data.sponsorlogoer));
    check('klublogoet er der stadig', data.klublogo === 'billeder/FKF-LOGO.png', data.klublogo);

    klubTjek.checked = false;
    klubTjek.dispatchEvent(new w.Event('change'));
    data = w.eval('eksportData()');
    check('billedet får heller ikke klublogo', data.klublogo === '', data.klublogo);

    // Uden logoer overhovedet må overskriften stadig kunne bygges.
    const linjer = w.eval('eksportHeaderLinjer(laesKampinfo())');
    check('overskriften virker uden logo', typeof linjer.titel === 'string' && linjer.titel.length > 0, linjer.titel);

    // Slå sponsor til igen uden egne logoer -> standardlogoet skal frem.
    w.eval('sponsorLogos = [];');
    sponsorTjek.checked = true;
    sponsorTjek.dispatchEvent(new w.Event('change'));
    check('standardlogoet kommer frem igen',
      !d.querySelector('.field-container .sponsor-logo').classList.contains('skjult'));
    check('og kommer med i billedet',
      JSON.stringify(w.eval('eksportData()').sponsorlogoer) === '["billeder/sponsor.png"]',
      JSON.stringify(w.eval('eksportData()').sponsorlogoer));
  }

  section('Logovalget gemmes med opstillingen');
  {
    const { w, d } = boot();
    saetHoldOp(w);
    d.getElementById('vis-sponsorlogo').checked = false;
    d.getElementById('vis-klublogo').checked = false;
    gem(w, d, 'Uden logoer');

    d.getElementById('vis-sponsorlogo').checked = true;
    d.getElementById('vis-klublogo').checked = true;
    hent(w, d, 'Uden logoer');
    check('sponsor er stadig slået fra', d.getElementById('vis-sponsorlogo').checked === false);
    check('klublogo er stadig slået fra', d.getElementById('vis-klublogo').checked === false);
  }
  {
    // En opstilling gemt før valget fandtes skal stadig vise logoerne.
    const gammel = {
      'Gammel kamp': {
        navn: 'Gammel kamp', gemt: '2025-05-01T10:00:00.000Z', formation: '442', fieldStyle: 'classic',
        lineup: Array.from({ length: 11 }, (_, i) => ({ id: '', firstName: '', surName: '', nickname: '', image: '', number: i + 1 })),
        bench: [], reserves: []
      }
    };
    const { w, d } = boot({ storage: { opstillinger: JSON.stringify(gammel) } });
    hent(w, d, 'Gammel kamp');
    check('gammel opstilling viser stadig sponsor', d.getElementById('vis-sponsorlogo').checked === true);
    check('gammel opstilling viser stadig klublogo', d.getElementById('vis-klublogo').checked === true);
  }

  section('Banestil kan skiftes væk fra baggrundsfoto');
  {
    const { w, d } = boot();
    const container = d.querySelector('.field-container');
    const vaelg = v => {
      const r = d.querySelector(`input[name="field-style"][value="${v}"]`);
      r.checked = true;
      r.dispatchEvent(new w.Event('change'));
    };
    vaelg('realistic-image');
    check('baggrundsfoto slås til', container.classList.contains('realistic-image'), container.className);
    vaelg('flat');
    check('og kan slås fra igen', !container.classList.contains('realistic-image'), container.className);
    check('den nye stil er sat', container.classList.contains('flat'));
  }
};
