// Fælles opsætning for testene.
//
// Appen har ingen byggeproces, så testene starter den som en browser ville:
// formation.html indlæses i en jsdom-DOM, og de tre scripts køres i rækkefølge.

const fs = require('fs');
const path = require('path');
const { JSDOM, VirtualConsole } = require('jsdom');

const ROOT = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');

const state = { pass: 0, fail: 0 };

function section(titel) {
  console.log('\n' + titel);
}

function check(navn, ok, ekstra) {
  if (ok) {
    state.pass++;
    console.log('  OK   ' + navn);
  } else {
    state.fail++;
    console.log('  FEJL ' + navn + (ekstra ? '  -> ' + ekstra : ''));
  }
}

// Starter en frisk udgave af appen.
//   opts.storage  seeder browserens lager FØR scripts kører
//   w.__alerts    opsamler alt hvad appen har vist brugeren
//   w.__confirm   styrer hvad confirm() svarer
function boot(opts = {}) {
  const html = read('formation.html').replace(/<script[^>]*><\/script>/g, '');
  // jsdom har intet canvas og larmer med "Not implemented" hver gang eksporten
  // rører det. De beskeder dæmpes, men console.log/warn/error går stadig igennem,
  // og script-fejl opsamles på w.__fejl, så de kan vises når en test fejler.
  const virtualConsole = new VirtualConsole();
  virtualConsole.forwardTo(console, { jsdomErrors: 'none' });
  const dom = new JSDOM(html, {
    runScripts: 'dangerously',
    url: 'http://localhost/',
    pretendToBeVisual: true,
    virtualConsole
  });
  const w = dom.window;
  w.__alerts = [];
  w.__fejl = [];
  w.__confirm = true;
  w.addEventListener('error', e => {
    const besked = String((e && e.message) || e);
    if (!/Not implemented/.test(besked)) w.__fejl.push(besked);
  });
  w.alert = besked => { w.__alerts.push(String(besked)); };
  w.confirm = () => w.__confirm;

  Object.entries(opts.storage || {}).forEach(([n, v]) => w.localStorage.setItem(n, v));

  for (const fil of ['playerNames.js', 'formations.js', 'eksport.js', 'lineup.js']) {
    const s = w.document.createElement('script');
    s.textContent = read(fil);
    w.document.body.appendChild(s);
  }
  w.eval('window.onload && window.onload()');
  return { dom, w, d: w.document };
}

// Får browserens lager til at fejle, som når kvoten er fyldt op.
// localStorage er en proxy i jsdom, så metoden kan ikke bare overskrives —
// hele objektet skal skiftes ud på window.
function fyldLageret(w) {
  const aegte = w.localStorage;
  const fyldt = {
    getItem: n => aegte.getItem(n),
    removeItem: n => aegte.removeItem(n),
    key: i => aegte.key(i),
    clear: () => aegte.clear(),
    get length() { return aegte.length; },
    setItem() {
      const fejl = new Error('QuotaExceededError');
      fejl.name = 'QuotaExceededError';
      throw fejl;
    }
  };
  Object.defineProperty(w, 'localStorage', { configurable: true, get: () => fyldt });
}

const vent = ms => new Promise(r => setTimeout(r, ms));

// Venter på at noget asynkront er sket, i stedet for at gætte en pause.
async function ventTil(betingelse, maks = 2000) {
  const slut = Date.now() + maks;
  while (Date.now() < slut) {
    if (betingelse()) return true;
    await vent(10);
  }
  return false;
}

// Spillerkortene i Spillertrup-panelet.
const kort = d => [...d.querySelectorAll('.roster-player')];
const kortFor = (d, navn) => kort(d).find(c => c.querySelector('.name').textContent === navn);

// Markspiller med trøjenummer nr sidder på plads nr-1.
const markspiller = (d, nr) =>
  [...d.querySelectorAll('.field .player')].find(p => p.dataset.playerIdx === String(nr - 1));

module.exports = { ROOT, read, state, section, check, boot, fyldLageret, vent, ventTil, kort, kortFor, markspiller };
