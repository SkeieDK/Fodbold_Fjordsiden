// Dansk brugerflade og bænkens størrelse.
const { section, check, boot } = require('./harness');

module.exports = async function () {
  section('Bænken er skåret til seriefodbold');
  {
    const { w, d } = boot();
    check('3 pladser på bænken', w.eval('bench.length') === 3, String(w.eval('bench.length')));
    check('2 reserver', w.eval('reserves.length') === 2, String(w.eval('reserves.length')));
    const navne = w.eval('JSON.stringify(bench.map(b => b.name))');
    check('bænkepladser hedder Bænk 1-3', navne === '["Bænk 1","Bænk 2","Bænk 3"]', navne);
    const numre = w.eval('JSON.stringify([...bench, ...reserves].map(b => b.number))');
    check('numre løber 12-16 uden huller', numre === '[12,13,14,15,16]', numre);
    const panel = d.getElementById('bench-reserve-panel').textContent;
    check('panelet viser Bænk og Reserver', panel.includes('Bænk') && panel.includes('Reserver'));
    check('ingen "Bench" i panelet', !panel.includes('Bench'), panel.slice(0, 60));
  }

  section('Ingen engelsk tekst i brugerfladen');
  {
    const { d } = boot();
    const tekster = [];
    d.querySelectorAll('button, label, span, option, .name, div').forEach(el => {
      if (el.children.length === 0 && el.textContent.trim()) tekster.push(el.textContent.trim());
    });
    d.querySelectorAll('[placeholder]').forEach(el => tekster.push(el.getAttribute('placeholder')));
    tekster.push(d.title);
    const forbudt = ['Save', 'Load', 'Bench', 'Delete', 'Remove', 'Jersey', 'Player', 'Team', 'Field Style', 'undefined'];
    const traf = [];
    tekster.forEach(t => forbudt.forEach(ord => {
      if (new RegExp('\\b' + ord + '\\b', 'i').test(t) && !traf.includes(t)) traf.push(`"${t}" (${ord})`);
    }));
    check('ingen engelske ord i synlig tekst', traf.length === 0, traf.join(', '));
    check('sidens titel er dansk', d.title === 'Holdopstilling – Fjordsiden', d.title);
    check('sproget er sat til dansk', d.documentElement.lang === 'da', d.documentElement.lang);
  }

  section('Tom bænkeplads på banen');
  {
    const { w, d } = boot();
    w.eval('swapFieldWithBench(0, 0);');
    const navne = [...d.querySelectorAll('.field .player .name')].map(n => n.textContent);
    check('ingen "undefined" på banen', !navne.some(n => n.includes('undefined')), JSON.stringify(navne.slice(0, 3)));
    check('viser "Spiller 1" i stedet', navne.includes('Spiller 1'), JSON.stringify(navne.slice(0, 3)));
  }
};
