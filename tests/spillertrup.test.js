// Spillertrup-panelet: hvem er på holdet, hvem er ikke til rådighed.
const { section, check, boot, kort, kortFor } = require('./harness');

const summary = d => d.querySelector('.roster-summary').textContent;

module.exports = async function () {
  section('Spillertrup: start');
  {
    const { d } = boot();
    check('22 spillerkort tegnes', kort(d).length === 22, String(kort(d).length));
    check('ingen er markeret som på hold', d.querySelectorAll('.roster-player.is-used').length === 0);
    check('ingen er markeret ikke til rådighed', d.querySelectorAll('.roster-player.is-unavailable').length === 0);
    check('alle kan trækkes', kort(d).every(c => c.getAttribute('draggable') === 'true'));
    check('tæller viser 22 ledige', summary(d) === '22 ledige · 0 på hold · 0 ikke til rådighed', summary(d));
  }

  section('Spillertrup: spiller på banen bliver grå og låst');
  {
    const { w, d } = boot();
    w.eval(`lineup[0] = { id:'kamilla', firstName:'Kamilla', surName:'', nickname:'Kam', image:'', number:1, x:0, y:0 }; loadPlayers();`);
    const k = kortFor(d, 'Kam');
    check('Kam findes stadig i Spillertrup', !!k);
    check('Kam er markeret som på hold', k.classList.contains('is-used'));
    check('Kam kan IKKE trækkes ind igen', k.getAttribute('draggable') === 'false');
    check('Kam har grønt flueben', !!k.querySelector('.used-badge'));
    check('tæller: 21 ledige, 1 på hold', summary(d) === '21 ledige · 1 på hold · 0 ikke til rådighed', summary(d));
    check('ingen andre er låst', d.querySelectorAll('.roster-player.is-used').length === 1);
  }

  section('Spillertrup: samme for bænk og reserver');
  {
    const { w, d } = boot();
    w.eval(`bench[0] = { id:'lea', firstName:'Lea', surName:'', nickname:'Lea', image:'', number:12 };
            reserves[0] = { id:'ida', firstName:'Ida', surName:'', nickname:'Ida', image:'', number:16 };
            loadPlayers();`);
    check('Lea på bænken er låst', kortFor(d, 'Lea').classList.contains('is-used'));
    check('Ida som reserve er låst', kortFor(d, 'Ida').classList.contains('is-used'));
    check('tæller: 20 ledige, 2 på hold', summary(d) === '20 ledige · 2 på hold · 0 ikke til rådighed', summary(d));
  }

  section('Spillertrup: markering af afbud');
  {
    const { w, d } = boot();
    kortFor(d, 'Lea').querySelector('.avail-toggle').click();
    const k = kortFor(d, 'Lea');
    check('Lea er markeret ikke til rådighed', k.classList.contains('is-unavailable'));
    check('Lea kan ikke trækkes', k.getAttribute('draggable') === 'false');
    check('knappen viser aktiv tilstand', k.querySelector('.avail-toggle').getAttribute('aria-pressed') === 'true');
    check('tæller: 21 ledige, 1 ude', summary(d) === '21 ledige · 0 på hold · 1 ikke til rådighed', summary(d));
    check('gemt i browseren', w.localStorage.getItem('unavailablePlayers') === '["lea"]', w.localStorage.getItem('unavailablePlayers'));
  }

  section('Spillertrup: afbud slås fra igen');
  {
    const { w, d } = boot();
    kortFor(d, 'Lea').querySelector('.avail-toggle').click();
    kortFor(d, 'Lea').querySelector('.avail-toggle').click();
    const k = kortFor(d, 'Lea');
    check('Lea er tilgængelig igen', !k.classList.contains('is-unavailable'));
    check('Lea kan trækkes igen', k.getAttribute('draggable') === 'true');
    check('fjernet fra browserens lager', w.localStorage.getItem('unavailablePlayers') === '[]', w.localStorage.getItem('unavailablePlayers'));
  }

  section('Spillertrup: afbud på en der står på holdet');
  {
    const { w, d } = boot();
    w.eval(`lineup[3] = { id:'karla', firstName:'Karla', surName:'', nickname:'Karla', image:'', number:4, x:0, y:0 }; loadPlayers();`);
    check('Karla er på holdet først', kortFor(d, 'Karla').classList.contains('is-used'));
    kortFor(d, 'Karla').querySelector('.avail-toggle').click();
    check('Karla er nu ikke til rådighed', kortFor(d, 'Karla').classList.contains('is-unavailable'));
    check('Karla er ikke længere på hold', !kortFor(d, 'Karla').classList.contains('is-used'));
    check('pladsen på banen er tømt', w.eval('lineup[3].id') === '' && w.eval('lineup[3].firstName') === '');
    check('trøjenummeret bevares', w.eval('lineup[3].number') === 4, String(w.eval('lineup[3].number')));
    check('tæller: 21 ledige, 0 på hold, 1 ude', summary(d) === '21 ledige · 0 på hold · 1 ikke til rådighed', summary(d));
  }

  section('Spillertrup: status overlever en genindlæsning');
  {
    const { d } = boot({ storage: { unavailablePlayers: '["lea","luka"]' } });
    check('Lea er stadig markeret', kortFor(d, 'Lea').classList.contains('is-unavailable'));
    check('Luka er stadig markeret', kortFor(d, 'Luka').classList.contains('is-unavailable'));
    check('tæller: 20 ledige, 2 ude', summary(d) === '20 ledige · 0 på hold · 2 ikke til rådighed', summary(d));
  }

  section('Spillertrup: ødelagt data i lageret');
  {
    for (const skrald of ['{ikke json', '"en streng"', 'null', '42']) {
      let ok = false, fejl = '';
      try {
        const { d } = boot({ storage: { unavailablePlayers: skrald } });
        ok = kort(d).length === 22 && d.querySelectorAll('.roster-player.is-unavailable').length === 0;
      } catch (e) { fejl = e.message; }
      check(`appen starter med lager = ${skrald}`, ok, fejl);
    }
  }
};
