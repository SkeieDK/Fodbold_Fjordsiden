// Billedeksport: kampinfo, overskrifter, filnavn og placering på banen.
//
// Selve tegningen kan ikke køres her — jsdom har intet canvas. Derfor testes
// alt det der beregnes før tegningen, plus at appen fejler pænt uden canvas.
const { section, check, boot, ventTil } = require('./harness');

function udfyldKamp(d, felter) {
  Object.entries(felter).forEach(([id, v]) => { d.getElementById(id).value = v; });
}

const FREJA = {
  'kamp-holdnavn': 'Fjordsiden',
  'kamp-udehjemme': 'ude',
  'kamp-modstander': 'Freja',
  'kamp-dato': '2026-09-03',
  'kamp-tid': '18:30',
  'kamp-moedetid': '17:30',
  'kamp-sted': 'Vestre Fjordvej 15'
};

module.exports = async function () {
  section('Eksport: overskrifter');
  {
    const { w, d } = boot();
    udfyldKamp(d, FREJA);
    const l = w.eval('eksportHeaderLinjer(laesKampinfo())');
    check('titel viser begge hold', l.titel === 'Fjordsiden – Freja', l.titel);
    check('ude/hjemme og dato på anden linje', l.anden === 'Udekamp · Torsdag 3. september', l.anden);
    check('tider på tredje linje', l.tredje === 'Kampstart 18.30 · Mødetid 17.30', l.tredje);
    check('sted på fjerde linje', l.fjerde === 'Vestre Fjordvej 15', l.fjerde);
    check('overskrift er sat', l.over === 'HOLDOPSTILLING', l.over);
  }

  section('Eksport: hjemmekamp');
  {
    const { w, d } = boot();
    udfyldKamp(d, Object.assign({}, FREJA, { 'kamp-udehjemme': 'hjemme' }));
    const l = w.eval('eksportHeaderLinjer(laesKampinfo())');
    check('står som hjemmekamp', /^Hjemmekamp/.test(l.anden), l.anden);
  }

  section('Eksport: tomme felter udelades');
  {
    const { w, d } = boot();
    udfyldKamp(d, { 'kamp-holdnavn': 'Fjordsiden', 'kamp-modstander': '', 'kamp-dato': '', 'kamp-tid': '', 'kamp-moedetid': '', 'kamp-sted': '' });
    const l = w.eval('eksportHeaderLinjer(laesKampinfo())');
    check('kun holdnavnet i titlen', l.titel === 'Fjordsiden', l.titel);
    check('ingen tom kamplinje', l.anden === '', JSON.stringify(l.anden));
    check('ingen tom tidslinje', l.tredje === '', JSON.stringify(l.tredje));
    check('ingen separatorer uden indhold', !/·/.test(l.anden + l.tredje));
  }
  {
    const { w, d } = boot();
    udfyldKamp(d, Object.assign({}, FREJA, { 'kamp-moedetid': '' }));
    const l = w.eval('eksportHeaderLinjer(laesKampinfo())');
    check('kun kampstart når mødetid mangler', l.tredje === 'Kampstart 18.30', l.tredje);
  }

  section('Eksport: dato og tid på dansk');
  {
    const { w } = boot();
    check('dato skrives ud på dansk', w.eval("eksportFormaterDato('2026-09-03')") === 'Torsdag 3. september',
      w.eval("eksportFormaterDato('2026-09-03')"));
    check('tom dato giver tom tekst', w.eval("eksportFormaterDato('')") === '');
    check('ugyldig dato giver tom tekst', w.eval("eksportFormaterDato('noget vrøvl')") === '',
      w.eval("eksportFormaterDato('noget vrøvl')"));
    check('tid skrives med punktum', w.eval("eksportFormaterTid('18:30')") === '18.30');
  }

  section('Eksport: filnavn');
  {
    const { w } = boot();
    const navn = w.eval("eksportFilnavn({ holdnavn:'Fjordsiden', modstander:'Freja', dato:'2026-09-03' })");
    check('filnavn bygges af kampen', navn === 'fjordsiden-freja-2026-09-03.png', navn);
    const dansk = w.eval("eksportFilnavn({ holdnavn:'Blåvand Æ Ø', modstander:'Å IF', dato:'' })");
    check('æøå bliver til ae/oe/aa', dansk === 'blaavand-ae-oe-aa-if.png', dansk);
    check('tomt input giver et brugbart navn', w.eval('eksportFilnavn({})') === 'opstilling.png',
      w.eval('eksportFilnavn({})'));
  }

  section('Eksport: data samlet fra appen');
  {
    const { w, d } = boot();
    udfyldKamp(d, FREJA);
    w.eval(`
      lineup[0] = { id:'kamilla', firstName:'Kamilla', surName:'', nickname:'Kam', image:'', number:1, x:0, y:0 };
      bench[0] = { id:'lea', firstName:'Lea', surName:'', nickname:'Lea', image:'', number:12 };
      reserves[0] = { id:'emma', firstName:'Emma', surName:'', nickname:'Emma', image:'', number:15 };
      loadPlayers();
    `);
    const data = w.eval('eksportData()');
    check('11 spillere med', data.spillere.length === 11, String(data.spillere.length));
    check('kaldenavnet bruges', data.spillere[0].navn === 'Kam', data.spillere[0].navn);
    check('kun besatte bænkepladser med', JSON.stringify(data.baenk) === '["Lea"]', JSON.stringify(data.baenk));
    check('kun besatte reserver med', JSON.stringify(data.reserver) === '["Emma"]', JSON.stringify(data.reserver));
    check('kampinfo følger med', data.kampinfo.modstander === 'Freja');
    check('formationen følger med', data.formation === '442', data.formation);
    check('banestilen følger med', data.banestil === 'classic', data.banestil);
  }

  section('Eksport: ingen spillerkort overlapper eller falder af banen');
  {
    const { w } = boot();
    const E = w.eval('JSON.parse(JSON.stringify(EKSPORT))');
    check('billedet er 1080x1350', E.bredde === 1080 && E.hoejde === 1350, JSON.stringify([E.bredde, E.hoejde]));
    check('layoutet regner med kortets tegnede højde', E.spillerHoejde === E.kortHoejde,
      E.spillerHoejde + ' mod ' + E.kortHoejde);
    check('banehøjden passer med header og footer',
      E.baneHoejde === E.hoejde - E.headerHoejde - E.footerHoejde, String(E.baneHoejde));

    // Samme geometri som tegnSpiller bruger: trøjen øverst, navneskiltet under.
    const rektangler = (x, y, jerseyR, navnHalv, kortH) => {
      const cx = x + E.spillerBredde / 2;
      const troejeBund = y + E.troejeTop + jerseyR * 2;
      return [
        { x1: cx - jerseyR, x2: cx + jerseyR, y1: y + E.troejeTop, y2: troejeBund },
        { x1: cx - navnHalv, x2: cx + navnHalv, y1: troejeBund + E.navnAfstand, y2: y + kortH }
      ];
    };
    const overlapper = (a, b, r, n, h) =>
      rektangler(a.x, a.y, r, n, h).some(r1 =>
        rektangler(b.x, b.y, r, n, h).some(r2 =>
          r1.x1 < r2.x2 && r2.x1 < r1.x2 && r1.y1 < r2.y2 && r2.y1 < r1.y2));

    // Både det store billede og banen på skærmen skal holde.
    const opsaetninger = [
      { navn: 'billedet', b: E.bredde, h: E.baneHoejde, pW: E.spillerBredde, pH: E.spillerHoejde,
        r: E.troejeRadius, navnHalv: E.navnMaksBredde / 2, kortH: E.kortHoejde },
      { navn: 'skærmen', b: 600, h: 600, pW: 60, pH: 80, r: 24, navnHalv: 45, kortH: 80 }
    ];
    const noegler = w.eval('window.FORMATIONER.map(f => f.key)');

    opsaetninger.forEach(o => {
      const daarlige = [];
      noegler.forEach(key => {
        const pos = w.eval(`beregnSpillerPositioner('${key}', ${o.b}, ${o.h}, ${o.pW}, ${o.pH})`);
        if (pos.length !== 11) { daarlige.push(key + ': ' + pos.length + ' spillere'); return; }
        const udenfor = pos.filter(p =>
          p.y < -0.5 || p.y + o.kortH > o.h + 0.5 || p.x < -0.5 || p.x + o.pW > o.b + 0.5);
        if (udenfor.length) daarlige.push(key + ' udenfor: ' + udenfor.map(p => p.playerIdx + 1).join(','));
        for (let i = 0; i < pos.length; i++) {
          for (let j = i + 1; j < pos.length; j++) {
            if (overlapper(pos[i], pos[j], o.r, o.navnHalv, o.kortH)) {
              daarlige.push(key + ' overlap: ' + (pos[i].playerIdx + 1) + '/' + (pos[j].playerIdx + 1));
            }
          }
        }
      });
      check(`alle ${noegler.length} formationer står rent på ${o.navn}`, daarlige.length === 0,
        daarlige.slice(0, 6).join(' | '));
    });
  }

  section('Eksport: kampinfo gemmes med opstillingen');
  {
    const { w, d } = boot();
    udfyldKamp(d, FREJA);
    d.getElementById('lineup-name').value = 'Freja ude';
    d.getElementById('save-lineup-btn').click();

    udfyldKamp(d, { 'kamp-modstander': 'Nogen andre', 'kamp-dato': '2026-10-01', 'kamp-tid': '', 'kamp-moedetid': '', 'kamp-sted': '' });
    const select = d.getElementById('lineup-select');
    select.value = 'Freja ude';
    select.dispatchEvent(new w.Event('change'));

    check('modstanderen er tilbage', d.getElementById('kamp-modstander').value === 'Freja',
      d.getElementById('kamp-modstander').value);
    check('datoen er tilbage', d.getElementById('kamp-dato').value === '2026-09-03');
    check('kampstart er tilbage', d.getElementById('kamp-tid').value === '18:30');
    check('mødetid er tilbage', d.getElementById('kamp-moedetid').value === '17:30');
    check('stedet er tilbage', d.getElementById('kamp-sted').value === 'Vestre Fjordvej 15');
  }

  section('Eksport: standardværdier når intet er gemt');
  {
    const { w, d } = boot();
    w.eval('saetKampinfo(null);');
    check('holdnavn falder tilbage til Fjordsiden', d.getElementById('kamp-holdnavn').value === 'Fjordsiden');
    check('udekamp er standard', d.getElementById('kamp-udehjemme').value === 'ude');
    check('modstander er tom', d.getElementById('kamp-modstander').value === '');
  }

  section('Eksport: fejler pænt uden canvas');
  {
    // jsdom kan ikke tegne, så her rammer vi netop den sti en gammel browser ville ramme.
    const { w, d } = boot();
    d.getElementById('export-image-btn').click();
    const fik = await ventTil(() => w.__alerts.length > 0, 3000);
    check('brugeren får besked i stedet for en stille fejl', fik, w.__alerts.join(' | '));
    check('beskeden forklarer hvad der gik galt',
      w.__alerts.some(a => /kunne ikke laves/i.test(a)), w.__alerts.join(' | '));
  }
};
