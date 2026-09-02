// Formationsvalg, opstilling på banen og den særlige 4-3-3 (6-8-10).
const { section, check, boot, markspiller } = require('./harness');

// Grupperer markspillerne efter lodret placering -> antal pr. kæde, bagfra og frem.
function kaeder(d) {
  const raekker = new Map();
  [...d.querySelectorAll('.field .player')].forEach(p => {
    raekker.set(p.style.top, (raekker.get(p.style.top) || 0) + 1);
  });
  return [...raekker.entries()]
    .sort((a, b) => parseFloat(b[0]) - parseFloat(a[0]))
    .map(e => e[1]);
}

// Overlapper to spillerkort? Trøjen er 48x48, navneskiltet 90x28 lige under.
function rektangler(x, y) {
  return [
    { x1: x - 24, x2: x + 24, y1: y, y2: y + 48 },
    { x1: x - 45, x2: x + 45, y1: y + 50, y2: y + 78 }
  ];
}
function overlapper(a, b) {
  return rektangler(a.x, a.y).some(r1 =>
    rektangler(b.x, b.y).some(r2 =>
      r1.x1 < r2.x2 && r2.x1 < r1.x2 && r1.y1 < r2.y2 && r2.y1 < r1.y2));
}

module.exports = async function () {
  section('Formationer: dropdown');
  {
    const { d } = boot();
    const select = d.getElementById('formation-select');
    check('dropdownen findes', !!select);
    check('ingen radioknapper til formation tilbage', d.querySelectorAll('input[name="formation"]').length === 0);
    check('mindst 15 formationer', select.options.length >= 15, String(select.options.length));
    const labels = [...select.options].map(o => o.textContent);
    check('4-2-3-1 er med', labels.includes('4-2-3-1'), labels.join(', '));
    check('5-3-2 er med', labels.includes('5-3-2'));
    check('4-4-2 (diamant) er med', labels.includes('4-4-2 (diamant)'));
    check('starter på 4-4-2', select.value === '442', select.value);
  }

  section('Formationer: kæderne tegnes rigtigt');
  {
    const { w, d } = boot();
    const select = d.getElementById('formation-select');
    const saet = key => { select.value = key; select.dispatchEvent(new w.Event('change')); };
    check('4-4-2 giver 1-4-4-2', JSON.stringify(kaeder(d)) === '[1,4,4,2]', JSON.stringify(kaeder(d)));
    saet('4231');
    check('4-2-3-1 giver 1-4-2-3-1', JSON.stringify(kaeder(d)) === '[1,4,2,3,1]', JSON.stringify(kaeder(d)));
    saet('532');
    check('5-3-2 giver 1-5-3-2', JSON.stringify(kaeder(d)) === '[1,5,3,2]', JSON.stringify(kaeder(d)));
    saet('442-d');
    check('4-4-2 diamant giver 1-4-1-2-1-2', JSON.stringify(kaeder(d)) === '[1,4,1,2,1,2]', JSON.stringify(kaeder(d)));
  }

  section('Formationer: alle tegner 11 spillere');
  {
    const { w, d } = boot();
    const select = d.getElementById('formation-select');
    const fejl = [];
    w.eval('window.FORMATIONER').forEach(f => {
      select.value = f.key;
      select.dispatchEvent(new w.Event('change'));
      const antal = d.querySelectorAll('.field .player').length;
      if (antal !== 11 || kaeder(d).reduce((a, b) => a + b, 0) !== 11) fejl.push(`${f.label}: ${antal}`);
    });
    check('alle formationer har 11 spillere', fejl.length === 0, fejl.join('; '));
  }

  section('Formationer: 4-3-3 (6-8-10)');
  {
    const { w, d } = boot();
    const select = d.getElementById('formation-select');
    const saet = key => { select.value = key; select.dispatchEvent(new w.Event('change')); };
    const top = nr => parseFloat(markspiller(d, nr).style.top);
    const midte = nr => parseFloat(markspiller(d, nr).style.left) + 30;
    const alle = () => [...d.querySelectorAll('.field .player')]
      .map(p => ({ n: +p.dataset.playerIdx + 1, x: parseFloat(p.style.left) + 30, y: parseFloat(p.style.top) }));

    check('formationen kan vælges', [...select.options].some(o => o.textContent === '4-3-3 (6-8-10)'),
      [...select.options].map(o => o.textContent).join(', '));

    saet('433');
    const ledHoejde = Math.abs(top(2) - top(6));
    check('almindelig 4-3-3 har midtbanen på række', new Set([top(6), top(7), top(8)]).size === 1);
    check('almindelig 4-3-3 har angrebet på række', new Set([top(9), top(10), top(11)]).size === 1);

    saet('433-6810');
    check('11 spillere på banen', d.querySelectorAll('.field .player').length === 11);
    // Større top = længere tilbage på banen (målmanden står nederst).
    check('6\'eren ligger bagest af de tre', top(6) > top(7) && top(7) > top(8), `6=${top(6)} 7=${top(7)} 8=${top(8)}`);
    const spring = [top(6) - top(7), top(7) - top(8)];
    check('midtbanen står i dybden, ikke på række', spring.every(s => s > 40), JSON.stringify(spring));
    check('men tættere end et helt led', spring.every(s => s < ledHoejde), `${JSON.stringify(spring)} mod ${ledHoejde}`);
    check('de tre er trukket ind mod midten', [6, 7, 8].every(nr => Math.abs(midte(nr) - 300) < 100),
      [6, 7, 8].map(nr => nr + ':' + midte(nr)).join(' '));
    check('kanterne ligger længere tilbage end angriberen', top(9) > top(10) && top(11) > top(10),
      `9=${top(9)} 10=${top(10)} 11=${top(11)}`);
    check('kanterne står lige dybt', top(9) === top(11));
    check('kanterne er bredere end angriberen', midte(9) < midte(10) - 100 && midte(11) > midte(10) + 100,
      `9=${midte(9)} 10=${midte(10)} 11=${midte(11)}`);
    check('backkæden er urørt', new Set([top(2), top(3), top(4), top(5)]).size === 1);
    check('målmanden er urørt', Math.abs(midte(1) - 300) < 1);

    const k = alle();
    const kollisioner = [];
    for (let i = 0; i < k.length; i++)
      for (let j = i + 1; j < k.length; j++)
        if (overlapper(k[i], k[j])) kollisioner.push(`${k[i].n}/${k[j].n}`);
    check('ingen trøjer eller navneskilte overlapper', kollisioner.length === 0, kollisioner.join(', '));

    saet('433');
    check('skift tilbage til 4-3-3 fjerner rykket igen', new Set([top(6), top(7), top(8)]).size === 1);
  }

  section('Formationer: valget huskes');
  {
    const { w, d } = boot();
    const select = d.getElementById('formation-select');
    select.value = '343';
    select.dispatchEvent(new w.Event('change'));
    check('gemt i browseren', w.localStorage.getItem('selectedFormation') === '343', w.localStorage.getItem('selectedFormation'));

    const igen = boot({ storage: { selectedFormation: '343' } });
    check('valgt igen ved genindlæsning', igen.d.getElementById('formation-select').value === '343');
    check('og tegnet som 3-4-3', JSON.stringify(kaeder(igen.d)) === '[1,3,4,3]', JSON.stringify(kaeder(igen.d)));

    const ukendt = boot({ storage: { selectedFormation: 'findes-ikke' } });
    check('ukendt formation falder tilbage til 4-4-2', JSON.stringify(kaeder(ukendt.d)) === '[1,4,4,2]', JSON.stringify(kaeder(ukendt.d)));
  }
};
