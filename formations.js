// --- formations.js ---
// Alle valgbare formationer, ét sted.
//
// lines beskriver holdet bagfra og frem: første tal er målmanden, derefter
// én kæde ad gangen. Summen skal være 11 — ellers springes formationen over.
//
// Vil du tilføje en formation, skriver du bare en linje mere herunder.
// Dropdownen og optegningen på banen følger automatisk med.
//
// finjuster er valgfri og bruges når spillere i samme kæde ikke skal stå på
// række. Nøglen er spillerens plads talt fra målmanden (0), og der angives et
// ryk i procent af banen: dy > 0 trækker tilbage mod eget mål, dy < 0 frem mod
// modstanderens. dx > 0 rykker til højre.

const FORMATIONER = [
  { key: '442',     label: '4-4-2',           lines: [1, 4, 4, 2] },
  { key: '442-d',   label: '4-4-2 (diamant)', lines: [1, 4, 1, 2, 1, 2] },
  { key: '4411',    label: '4-4-1-1',         lines: [1, 4, 4, 1, 1] },
  { key: '433',     label: '4-3-3',           lines: [1, 4, 3, 3] },
  {
    key: '433-6810', label: '4-3-3 (6-8-10)', lines: [1, 4, 3, 3],
    // Midtbanen står i dybden i stedet for på række: 6'eren bagest, 7'eren i
    // midten og trukket til venstre, 8'eren forrest. Afstanden mellem dem er
    // mindre end et helt led, så de læses som én trio.
    // Fremme ligger 10'eren forrest, med kanterne 9 og 11 trukket tilbage og
    // ud i samme bredde som backerne.
    // De tre midtbanespillere står som venstre/midt/højre i kæden, så de skal
    // trækkes ind mod midten før de kan stables i dybden. Den lille vandrette
    // forskydning holder navneskiltene fri af hinanden.
    finjuster: {
      5:  { dy: 11,  dx: 24 },   // 6'eren, bagest
      6:  { dy: 0,   dx: -14 },  // 7'eren, i midten
      7:  { dy: -11, dx: -22 },  // 8'eren, forrest af de tre
      8:  { dy: 9,   dx: -11 },  // 9'eren, venstre kant
      9:  { dy: 0 },             // 10'eren, forrest
      10: { dy: 9,   dx: 11 }    // 11'eren, højre kant
    }
  },
  { key: '4123',    label: '4-1-2-3',         lines: [1, 4, 1, 2, 3] },
  { key: '4231',    label: '4-2-3-1',         lines: [1, 4, 2, 3, 1] },
  { key: '4141',    label: '4-1-4-1',         lines: [1, 4, 1, 4, 1] },
  { key: '451',     label: '4-5-1',           lines: [1, 4, 5, 1] },
  { key: '4321',    label: '4-3-2-1',         lines: [1, 4, 3, 2, 1] },
  { key: '352',     label: '3-5-2',           lines: [1, 3, 5, 2] },
  { key: '343',     label: '3-4-3',           lines: [1, 3, 4, 3] },
  { key: '3412',    label: '3-4-1-2',         lines: [1, 3, 4, 1, 2] },
  { key: '532',     label: '5-3-2',           lines: [1, 5, 3, 2] },
  { key: '541',     label: '5-4-1',           lines: [1, 5, 4, 1] },
  { key: '523',     label: '5-2-3',           lines: [1, 5, 2, 3] }
];

const STANDARD_FORMATION = '442';

// Kun formationer der faktisk rummer 11 spillere kommer med.
const GYLDIGE_FORMATIONER = FORMATIONER.filter(f => f.lines.reduce((a, b) => a + b, 0) === 11);

function findFormation(key) {
  return GYLDIGE_FORMATIONER.find(f => f.key === key)
    || GYLDIGE_FORMATIONER.find(f => f.key === STANDARD_FORMATION)
    || GYLDIGE_FORMATIONER[0];
}

// Oversætter en formation til spillerindeks pr. kæde:
// '442' -> [[0], [1,2,3,4], [5,6,7,8], [9,10]]
function formationLines(key) {
  const formation = findFormation(key);
  const lines = [];
  let idx = 0;
  formation.lines.forEach(antal => {
    const kaede = [];
    for (let i = 0; i < antal; i++) kaede.push(idx++);
    lines.push(kaede);
  });
  return lines;
}

// De valgfri ryk pr. spiller. Tom hvis formationen ikke bruger dem.
function formationFinjuster(key) {
  return findFormation(key).finjuster || {};
}

// Regner ud hvor de elleve skal stå på en bane af en given størrelse.
// Bruges både til banen på skærmen og til billedeksporten, så de to altid
// viser det samme. x/y er spillerkortets øverste venstre hjørne.
function beregnSpillerPositioner(key, bredde, hoejde, spillerBredde, spillerHoejde) {
  const pW = spillerBredde;
  const pH = spillerHoejde;
  const lines = formationLines(key);
  const finjuster = formationFinjuster(key);
  const totalLines = lines.length;

  // Kæderne fordeles jævnt mellem øverste og nederste kant. Der regnes med at
  // spillerkortet er pH højt, så både målmanden nederst og angrebet øverst er
  // helt inde på banen, og to kæder aldrig kan lande oven i hinanden.
  const margin = pH * 0.12;
  const spaend = Math.max(0, hoejde - pH - margin * 2);
  const lineYs = [];
  for (let i = 0; i < totalLines; ++i) {
    const andel = totalLines > 1 ? i / (totalLines - 1) : 0;
    lineYs.push(margin + spaend * (1 - andel));
  }

  const ud = [];
  lines.forEach((line, lineIdx) => {
    const n = line.length;
    const gap = pW * 1.2;
    const lineWidth = (n - 1) * gap + n * pW;
    const startX = (bredde - lineWidth) / 2 + pW / 2;
    line.forEach((playerIdx, i) => {
      let x = startX + i * (pW + gap) - pW / 2;
      let y = lineYs[lineIdx];
      const ryk = finjuster[playerIdx];
      if (ryk) {
        x += (ryk.dx || 0) / 100 * bredde;
        y += (ryk.dy || 0) / 100 * hoejde;
      }
      ud.push({ playerIdx, x, y });
    });
  });
  return ud;
}

if (typeof window !== 'undefined') {
  window.FORMATIONER = GYLDIGE_FORMATIONER;
  window.STANDARD_FORMATION = STANDARD_FORMATION;
  window.formationLines = formationLines;
  window.formationFinjuster = formationFinjuster;
  window.beregnSpillerPositioner = beregnSpillerPositioner;
}
