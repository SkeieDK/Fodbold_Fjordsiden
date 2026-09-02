// Tests for de bekræftede fejl der er rettet.
// Hver blok svarer til én fejl fundet i gennemgangen af projektet.
const { section, check, boot, fyldLageret, vent, ventTil, markspiller } = require('./harness');

// Kalder onchange-handleren direkte; jsdom tillader ikke at sætte input.files.
// Filen læses asynkront, så vi venter på svaret frem for at gætte en pause.
async function importer(d, indhold, forventBesked = true) {
  const w = d.defaultView;
  const foer = w.__alerts.length;
  const file = new w.File([indhold], 'hold.json', { type: 'application/json' });
  d.getElementById('import-rosters-input').onchange({ target: { files: [file] } });
  if (forventBesked) await ventTil(() => w.__alerts.length > foer);
  else await vent(200);
}

module.exports = async function () {
  section('Editor: kælenavnet følger den valgte spiller');
  {
    const { w, d } = boot();
    w.eval(`lineup[0] = { id:'kamilla', firstName:'Kamilla', surName:'', nickname:'Kam', image:'', number:1, x:0, y:0 }; loadPlayers();`);
    check('banen viser Kam til at begynde med', markspiller(d, 1).querySelector('.name').textContent === 'Kam');

    w.eval('createPlayerEditor(document.querySelector(".field .player"), 0);');
    const editor = d.querySelector('.player-editor');
    const select = editor.querySelector('.edit-player-name');
    select.value = String(w.eval("playerNameDatabase.findIndex(p => p.id === 'lea')"));
    select.dispatchEvent(new w.Event('change'));

    check('kælenavnsfeltet er skiftet til Lea', editor.querySelector('.edit-player-nickname').value === 'Lea',
      editor.querySelector('.edit-player-nickname').value);

    editor.querySelector('.save-player-inline').click();
    check('banen viser nu Lea', markspiller(d, 1).querySelector('.name').textContent === 'Lea',
      markspiller(d, 1).querySelector('.name').textContent);
    check('spilleren har fået Leas id', w.eval('lineup[0].id') === 'lea', w.eval('lineup[0].id'));
    check('Kams kælenavn er ikke blevet hængende', w.eval('lineup[0].nickname') === 'Lea', w.eval('lineup[0].nickname'));
  }

  section('Editor: billedet følger med, og Fortryd ændrer intet');
  {
    const { w, d } = boot();
    w.eval(`playerNameDatabase.find(p => p.id === 'lea').image = 'data:image/png;base64,LEA';
            lineup[0] = { id:'kamilla', firstName:'Kamilla', surName:'', nickname:'Kam', image:'data:image/png;base64,KAM', number:1, x:0, y:0 };
            loadPlayers();`);

    w.eval('createPlayerEditor(document.querySelector(".field .player"), 0);');
    let editor = d.querySelector('.player-editor');
    let select = editor.querySelector('.edit-player-name');
    select.value = String(w.eval("playerNameDatabase.findIndex(p => p.id === 'lea')"));
    select.dispatchEvent(new w.Event('change'));
    editor.querySelector('.save-player-inline').click();
    check('billedet er skiftet til Leas', w.eval('lineup[0].image') === 'data:image/png;base64,LEA', w.eval('lineup[0].image'));

    // Nu det samme, men afbrudt med Fortryd.
    w.eval(`lineup[1] = { id:'kamilla', firstName:'Kamilla', surName:'', nickname:'Kam', image:'data:image/png;base64,KAM', number:2, x:0, y:0 };
            loadPlayers();`);
    w.eval('createPlayerEditor(document.querySelectorAll(".field .player")[1], 1);');
    editor = d.querySelector('.player-editor');
    select = editor.querySelector('.edit-player-name');
    select.value = String(w.eval("playerNameDatabase.findIndex(p => p.id === 'ida')"));
    select.dispatchEvent(new w.Event('change'));
    editor.querySelector('.cancel-player-inline').click();
    check('Fortryd lader spilleren stå uændret', w.eval('lineup[1].id') === 'kamilla', w.eval('lineup[1].id'));
    check('Fortryd lader billedet stå uændret', w.eval('lineup[1].image') === 'data:image/png;base64,KAM');
    check('Fortryd efterlader ikke et forkert navn på banen',
      markspiller(d, 2).querySelector('.name').textContent === 'Kam',
      markspiller(d, 2).querySelector('.name').textContent);
  }

  section('Billeder skaleres ned inden de gemmes');
  {
    const { w } = boot();
    check('4000x3000 skaleres til maks 300', Math.abs(w.eval('beregnSkalering(4000, 3000, 300)') - 0.075) < 1e-9,
      String(w.eval('beregnSkalering(4000, 3000, 300)')));
    check('1000 højt billede skaleres', Math.abs(w.eval('beregnSkalering(500, 1000, 300)') - 0.3) < 1e-9);
    check('små billeder røres ikke', w.eval('beregnSkalering(120, 90, 300)') === 1);
    check('præcis maksimum røres ikke', w.eval('beregnSkalering(300, 300, 300)') === 1);
    check('ugyldige mål giver 1', w.eval('beregnSkalering(0, 0, 300)') === 1);
    check('grænserne er sat', w.eval('MAKS_SPILLERBILLEDE') === 300 && w.eval('MAKS_TROEJEBILLEDE') === 200 && w.eval('MAKS_LOGO') === 400);
  }

  section('Fyldt lager fejler ikke i stilhed');
  {
    const { w } = boot();
    fyldLageret(w);
    w.eval('saveLineup();');
    const beskeder = w.__alerts.join(' | ');
    check('brugeren får besked om at lageret er fyldt', /fyldt op/.test(beskeder), beskeder);
    check('appen påstår IKKE at have gemt', !beskeder.includes('Opstillingen er gemt'), beskeder);
  }

  section('Ødelagte data i lageret vælter ikke appen');
  {
    let fejl = '';
    let d = null;
    try {
      d = boot({ storage: { rosters: '{ikke json', savedLineup: '{ikke json' } }).d;
    } catch (e) { fejl = e.message; }
    check('appen starter med ødelagt holdliste', !!d, fejl);
    if (d) {
      check('holdlisten er tom i stedet for at kaste', d.getElementById('roster-select').options.length === 1,
        String(d.getElementById('roster-select').options.length));
      const w = d.defaultView;
      w.eval('loadLineup();');
      check('Hent opstilling giver en pæn besked', w.__alerts.some(a => /ingen gemt opstilling/i.test(a)), w.__alerts.join(' | '));
    }
  }

  section('Import af hold valideres');
  {
    const { w, d } = boot();
    await importer(d, '{"Testhold":["Kam","Lea"]}');
    check('gyldig fil importeres', w.__alerts.some(a => a === '1 hold importeret.'), w.__alerts.join(' | '));
    check('holdet ligger i lageret', /Testhold/.test(w.localStorage.getItem('rosters') || ''), w.localStorage.getItem('rosters'));
    check('holdet kan vælges', [...d.getElementById('roster-select').options].some(o => o.value === 'Testhold'));
  }
  {
    const { w, d } = boot();
    await importer(d, '{"Noget":"ikke en liste"}');
    check('fil uden gyldige hold afvises', w.__alerts.some(a => /ingen hold/i.test(a)), w.__alerts.join(' | '));
    check('intet blev gemt', w.localStorage.getItem('rosters') === null, w.localStorage.getItem('rosters'));
  }
  {
    const { w, d } = boot();
    await importer(d, 'det her er ikke json');
    check('ulæselig fil giver fejlbesked', w.__alerts.some(a => /kunne ikke importere/i.test(a)), w.__alerts.join(' | '));
  }
  {
    const { w, d } = boot({ storage: { rosters: '{"Testhold":["Gammel"]}' } });
    w.__confirm = false;
    await importer(d, '{"Testhold":["Ny"]}', false);
    check('overskrivning kræver bekræftelse', /Gammel/.test(w.localStorage.getItem('rosters')), w.localStorage.getItem('rosters'));
  }
  {
    const { w, d } = boot({ storage: { rosters: '{"Testhold":["Gammel"]}' } });
    w.__confirm = true;
    await importer(d, '{"Testhold":["Ny"]}');
    check('bekræftet overskrivning går igennem', /Ny/.test(w.localStorage.getItem('rosters')), w.localStorage.getItem('rosters'));
  }
};
