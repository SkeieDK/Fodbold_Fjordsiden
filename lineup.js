// --- playerData.js ---
// Handles player data, swap logic, and utility functions

// Formationerne ligger i formations.js og læses via window.formationLines()

// Pre-defined lineup (edit once, then reuse)
const lineup = Array.from({length: 11}, (_, i) => ({
  id: '',
  firstName: '',
  surName: '',
  nickname: '',
  image: '',
  number: i+1,
  x: 0,
  y: 0
}));

// Seriefodbold: tre udskiftere på bænken.
const ANTAL_BAENK = 3;
const ANTAL_RESERVER = 2;

function tomBaenkeplads(i, number) {
  return { name: `Bænk ${i + 1}`, number: number != null ? number : 12 + i };
}

function tomReserveplads(i, number) {
  return { name: `Reserve ${i + 1}`, number: number != null ? number : 12 + ANTAL_BAENK + i };
}

let bench = Array.from({ length: ANTAL_BAENK }, (_, i) => tomBaenkeplads(i));
let reserves = Array.from({ length: ANTAL_RESERVER }, (_, i) => tomReserveplads(i));

// --- Browserens lager ---
// Alt går gennem de her to, så en fyldt kvote eller ødelagte data hverken
// vælter appen eller fejler i stilhed.

function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    const vaerdi = JSON.parse(raw);
    return vaerdi === null || vaerdi === undefined ? fallback : vaerdi;
  } catch {
    return fallback;
  }
}

// Returnerer false hvis der ikke kunne gemmes - så kalderen kan lade være
// med at melde "gemt!" til en træner der intet fik gemt.
function writeJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    alert('Kunne ikke gemme — browserens lager er fyldt op.\n\n'
      + 'Det skyldes oftest store spillerbilleder. Prøv at fjerne nogle billeder, '
      + 'eller eksportér holdene til en fil i stedet.');
    return false;
  }
}

// Til rene tekstværdier, hvor JSON kun ville komplicere formatet.
function readText(key, fallback) {
  try {
    const v = localStorage.getItem(key);
    return v === null ? fallback : v;
  } catch {
    return fallback;
  }
}

function writeText(key, value) {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

// Kun et objekt duer som holdliste; alt andet behandles som tomt.
function readRosters() {
  const v = readJSON('rosters', {});
  return (v && typeof v === 'object' && !Array.isArray(v)) ? v : {};
}

// --- Billeder ---
// Uploads skaleres ned inden de gemmes. Et telefonfoto fylder ~4 MB som
// base64 og æder hele lagerkvoten på én gang.

const MAKS_SPILLERBILLEDE = 300;
const MAKS_TROEJEBILLEDE = 200;
const MAKS_LOGO = 400;

function beregnSkalering(bredde, hoejde, maks) {
  const stoerst = Math.max(bredde || 0, hoejde || 0);
  if (!stoerst || stoerst <= maks) return 1;
  return maks / stoerst;
}

// Falder tilbage til originalen hvis browseren ikke kan tegne på et canvas.
function laesBilledeSkaleret(file, maks, callback) {
  const reader = new FileReader();
  reader.onerror = function() { callback(null); };
  reader.onload = function(evt) {
    const original = evt.target.result;
    const img = new Image();
    let svaret = false;
    const svar = data => { if (!svaret) { svaret = true; callback(data); } };
    img.onerror = function() { svar(original); };
    img.onload = function() {
      try {
        const skala = beregnSkalering(img.width, img.height, maks);
        if (skala === 1) return svar(original);
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * skala);
        canvas.height = Math.round(img.height * skala);
        const ctx = canvas.getContext('2d');
        if (!ctx) return svar(original);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        svar(canvas.toDataURL('image/jpeg', 0.85));
      } catch {
        svar(original);
      }
    };
    img.src = original;
  };
  reader.readAsDataURL(file);
}

// --- Spillerstatus ---
// Hver spiller identificeres på sit id fra playerNames.js, ikke på navnet.
// Navnesammenligning gik i stykker da efternavnene blev tomme ("Kam " != "Kam").

const UNAVAILABLE_KEY = 'unavailablePlayers';

// Tom streng betyder "ingen spiller" — f.eks. en ledig bænkeplads.
function playerKey(p) {
  if (!p) return '';
  if (p.id) return p.id;
  return ((p.firstName || '') + ' ' + (p.surName || '')).trim().toLowerCase();
}

function readUnavailable() {
  const raw = readJSON(UNAVAILABLE_KEY, []);
  return new Set(Array.isArray(raw) ? raw : []);
}

let unavailablePlayers = readUnavailable();

function saveUnavailable() {
  writeJSON(UNAVAILABLE_KEY, [...unavailablePlayers]);
}

function isUnavailable(p) {
  const key = playerKey(p);
  return key !== '' && unavailablePlayers.has(key);
}

// Hvem står allerede på banen, bænken eller som reserve?
function getUsedPlayerKeys() {
  const keys = new Set();
  [...lineup, ...bench, ...reserves].forEach(p => {
    const key = playerKey(p);
    if (key !== '') keys.add(key);
  });
  return keys;
}

function emptyFieldSlot(p) {
  return { id: '', firstName: '', surName: '', nickname: '', image: '', number: p.number, x: p.x || 0, y: p.y || 0 };
}

// Bruges når en spiller markeres "ikke til rådighed" mens hun står på holdet.
function removePlayerFromTeam(key) {
  if (key === '') return;
  lineup.forEach((p, i) => {
    if (playerKey(p) === key) lineup[i] = emptyFieldSlot(p);
  });
  bench.forEach((p, i) => {
    if (playerKey(p) === key) bench[i] = tomBaenkeplads(i, p.number);
  });
  reserves.forEach((p, i) => {
    if (playerKey(p) === key) reserves[i] = tomReserveplads(i, p.number);
  });
}

function toggleAvailability(rosterPlayer) {
  const key = playerKey(rosterPlayer);
  if (key === '') return;
  if (unavailablePlayers.has(key)) {
    unavailablePlayers.delete(key);
  } else {
    unavailablePlayers.add(key);
    // Ikke til rådighed betyder ikke på holdet.
    removePlayerFromTeam(key);
  }
  saveUnavailable();
  loadPlayers();
}

function swapPlayers(idx1, idx2) {
  const tmp = lineup[idx1];
  lineup[idx1] = lineup[idx2];
  lineup[idx2] = tmp;
  loadPlayers();
}

function swapFieldWithBench(fieldIdx, benchIdx) {
  const tmp = lineup[fieldIdx];
  lineup[fieldIdx] = bench[benchIdx];
  bench[benchIdx] = tmp;
  loadPlayers();
}

function swapFieldWithReserve(fieldIdx, reserveIdx) {
  const tmp = lineup[fieldIdx];
  lineup[fieldIdx] = reserves[reserveIdx];
  reserves[reserveIdx] = tmp;
  loadPlayers();
}

function swapBenchPlayers(idx1, idx2) {
  const tmp = bench[idx1];
  bench[idx1] = bench[idx2];
  bench[idx2] = tmp;
  loadPlayers();
}

function swapReservePlayers(idx1, idx2) {
  const tmp = reserves[idx1];
  reserves[idx1] = reserves[idx2];
  reserves[idx2] = tmp;
  loadPlayers();
}

function getAllUsedPlayerNames(excludeType = null, excludeIdx = null) {
  let all = [];
  for (let i = 0; i < lineup.length; ++i) {
    if (!(excludeType === 'field' && excludeIdx === i)) {
      const p = lineup[i];
      if (p.firstName || p.surName || p.nickname) all.push(((p.firstName||'') + ' ' + (p.surName||'')).trim());
    }
  }
  for (let i = 0; i < bench.length; ++i) {
    if (!(excludeType === 'bench' && excludeIdx === i)) {
      const p = bench[i];
      if (p.firstName || p.surName || p.nickname) all.push(((p.firstName||'') + ' ' + (p.surName||'')).trim());
    }
  }
  for (let i = 0; i < reserves.length; ++i) {
    if (!(excludeType === 'reserve' && excludeIdx === i)) {
      const p = reserves[i];
      if (p.firstName || p.surName || p.nickname) all.push(((p.firstName||'') + ' ' + (p.surName||'')).trim());
    }
  }
  return all;
}

// --- render.js ---
// Handles rendering of field, bench, reserves, and jerseys

function renderJersey(jerseyDiv, number, image) {
  if (image) {
    jerseyDiv.innerHTML = `<img src="${image}" alt="trøje" class="jersey-img"><span class="jersey-num">${number}</span>`;
    jerseyDiv.style.backgroundColor = 'transparent';
  } else if (jerseyImageDataUrl) {
    jerseyDiv.innerHTML = `<img src="${jerseyImageDataUrl}" alt="trøje" class="jersey-img"><span class="jersey-num">${number}</span>`;
    jerseyDiv.style.backgroundColor = 'transparent';
  } else {
    jerseyDiv.innerHTML = number;
    jerseyDiv.style.backgroundColor = globalJerseyColor;
  }
}

function loadPlayers() {
  const field = document.querySelector('.field');
  field.innerHTML = '';
  removeOldSponsorLogo();
  if (sponsorLogos.length > 0) {
    sponsorLogos.forEach((src, i) => {
      const img = document.createElement('img');
      img.src = src;
      img.className = 'sponsor-logo-multi';
      img.style.left = `${20 + i * 80}px`;
      img.style.top = '18px';
      img.style.position = 'absolute';
      img.style.height = '60px';
      img.style.zIndex = 2;
      field.appendChild(img);
    });
  }
  const width = field.offsetWidth || 600;
  const height = field.offsetHeight || 600;
  const { width: pW, height: pH } = getPlayerDimensions();
  const minVGap = pH * 0.6;
  const padY = pH * 0.4;
  const keeperYOffset = pH * 0.4;
  const usableH = height - padY * 2 - keeperYOffset;
  let formationKey = document.getElementById('formation-select')?.value || window.STANDARD_FORMATION || '442';
  const lines = getFormationLines(formationKey);
  const finjuster = getFormationFinjuster(formationKey);
  const totalLines = lines.length;
  const lineYs = [];
  for (let i = 0; i < totalLines; ++i) {
    let y;
    if (i === 0) y = 0.98;
    else if (i === totalLines - 1) y = 0.08;
    else y = 0.98 - (i * (0.90 / (totalLines - 1)));
    if (i === 0) lineYs.push(padY + y * usableH - keeperYOffset);
    else lineYs.push(padY + y * usableH);
  }
  lines.forEach((line, lineIdx) => {
    const n = line.length;
    const gap = pW * 1.2;
    const lineWidth = (n - 1) * gap + n * pW;
    const startX = (width - lineWidth) / 2 + pW / 2;
    line.forEach((playerIdx, i) => {
      let px = startX + i * (pW + gap) - pW / 2;
      let py = lineYs[lineIdx];
      const ryk = finjuster[playerIdx];
      if (ryk) {
        px += (ryk.dx || 0) / 100 * width;
        py += (ryk.dy || 0) / 100 * height;
      }
      const player = lineup[playerIdx];
      player.x = px;
      player.y = py;
      const playerDiv = document.createElement('div');
      playerDiv.className = 'player';
      playerDiv.style.left = `${px}px`;
      playerDiv.style.top = `${py}px`;
      playerDiv.setAttribute('draggable', 'true');
      playerDiv.style.cursor = 'pointer';
      playerDiv.dataset.playerIdx = playerIdx;
      playerDiv.innerHTML = `
        <div class="jersey"></div>
        <div class="name">${player.nickname || `${player.firstName || ''} ${player.surName || ''}`.trim() || `Spiller ${playerIdx+1}`}</div>
      `;
      renderJersey(playerDiv.querySelector('.jersey'), player.number, player.image);
      playerDiv.ondragstart = function(e) {
        e.dataTransfer.setData('playerIdx', playerIdx);
        if (playerDiv.querySelector('.jersey')) {
          e.dataTransfer.setDragImage(playerDiv.querySelector('.jersey'), 20, 20);
        }
      };
      playerDiv.ondragover = function(e) { e.preventDefault(); };
      playerDiv.ondrop = function(e) {
        e.preventDefault();
        const fromIdx = e.dataTransfer.getData('playerIdx');
        if (fromIdx !== '' && fromIdx !== null && !isNaN(+fromIdx)) {
          swapPlayers(+fromIdx, playerIdx);
          return;
        }
        const fromBenchIdx = e.dataTransfer.getData('benchIdx');
        if (fromBenchIdx !== '' && fromBenchIdx !== null && !isNaN(+fromBenchIdx)) {
          lineup[playerIdx] = {
            id: bench[+fromBenchIdx].id || '',
            firstName: bench[+fromBenchIdx].firstName,
            surName: bench[+fromBenchIdx].surName,
            nickname: bench[+fromBenchIdx].nickname || '',
            image: bench[+fromBenchIdx].image || '',
            number: player.number,
            x: player.x,
            y: player.y
          };
          bench[+fromBenchIdx] = tomBaenkeplads(+fromBenchIdx, bench[+fromBenchIdx].number);
          loadPlayers();
          return;
        }
        const fromReserveIdx = e.dataTransfer.getData('reserveIdx');
        if (fromReserveIdx !== '' && fromReserveIdx !== null && !isNaN(+fromReserveIdx)) {
          lineup[playerIdx] = {
            id: reserves[+fromReserveIdx].id || '',
            firstName: reserves[+fromReserveIdx].firstName,
            surName: reserves[+fromReserveIdx].surName,
            nickname: reserves[+fromReserveIdx].nickname || '',
            image: reserves[+fromReserveIdx].image || '',
            number: player.number,
            x: player.x,
            y: player.y
          };
          reserves[+fromReserveIdx] = tomReserveplads(+fromReserveIdx, reserves[+fromReserveIdx].number);
          loadPlayers();
          return;
        }
        const fromRosterIdx = e.dataTransfer.getData('rosterIdx');
        if (fromRosterIdx !== '' && fromRosterIdx !== null && !isNaN(+fromRosterIdx)) {
          const rosterPlayer = window.playerNameDatabase[+fromRosterIdx];
          lineup[playerIdx] = {
            id: playerKey(rosterPlayer),
            firstName: rosterPlayer.firstName,
            surName: rosterPlayer.surName,
            nickname: rosterPlayer.nickname || '',
            image: rosterPlayer.image || '',
            number: player.number,
            x: player.x,
            y: player.y
          };
          loadPlayers();
          return;
        }
      };
      playerDiv.onclick = null;
      playerDiv.ondblclick = function(e) {
        e.stopPropagation();
        createPlayerEditor(playerDiv, playerIdx);
      };
      field.appendChild(playerDiv);
    });
  });
  renderBenchAndReserves();
  renderRosterPanel();
}

function renderBenchAndReserves() {
  const panel = document.getElementById('bench-reserve-panel');
  if (!panel) return;
  panel.innerHTML = '';
  const benchLabel = document.createElement('div');
  benchLabel.textContent = 'Bænk';
  benchLabel.style.fontWeight = 'bold';
  benchLabel.style.margin = '8px 0 4px 0';
  panel.appendChild(benchLabel);
  bench.forEach((p, i) => {
    const div = document.createElement('div');
    div.className = 'player bench-player';
    div.style.position = 'static';
    div.style.marginBottom = '10px';
    div.dataset.benchIdx = i;
    div.setAttribute('draggable', 'true');
    div.style.cursor = 'pointer';
    let navn = p.nickname || ((p.firstName || '') + ' ' + (p.surName || '')).trim() || p.name || '';
    div.innerHTML = `
      <div class="jersey"></div>
      <div class="name">${navn}</div>
    `;
    renderJersey(div.querySelector('.jersey'), p.number, p.image);
    div.onclick = null;
    div.ondblclick = function(e) {
      e.stopPropagation();
      createPlayerEditor(div, i, 'bench');
    };
    div.addEventListener('dragstart', function(e) {
      e.stopPropagation();
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('benchIdx', i);
      if (div.querySelector('.jersey')) {
        e.dataTransfer.setDragImage(div.querySelector('.jersey'), 20, 20);
      }
    });
    div.addEventListener('dragover', function(e) { e.preventDefault(); });
    div.addEventListener('drop', function(e) {
      e.preventDefault();
      const fromIdx = e.dataTransfer.getData('playerIdx');
      if (fromIdx !== '' && fromIdx !== null && !isNaN(+fromIdx)) {
        swapFieldWithBench(Number(fromIdx), i);
        return;
      }
      const fromBenchIdx = e.dataTransfer.getData('benchIdx');
      if (fromBenchIdx !== '' && fromBenchIdx !== null && !isNaN(+fromBenchIdx) && +fromBenchIdx !== i) {
        swapBenchPlayers(Number(fromBenchIdx), i);
        return;
      }
      const fromReserveIdx = e.dataTransfer.getData('reserveIdx');
      if (fromReserveIdx !== '' && fromReserveIdx !== null && !isNaN(+fromReserveIdx)) {
        const tmp = bench[i];
        bench[i] = reserves[Number(fromReserveIdx)];
        reserves[Number(fromReserveIdx)] = tmp;
        loadPlayers();
        return;
      }
      const fromRosterIdx = e.dataTransfer.getData('rosterIdx');
      if (fromRosterIdx !== '' && fromRosterIdx !== null && !isNaN(+fromRosterIdx)) {
        const rosterPlayer = window.playerNameDatabase[fromRosterIdx];
        bench[i] = {
          id: playerKey(rosterPlayer),
          firstName: rosterPlayer.firstName,
          surName: rosterPlayer.surName,
          nickname: rosterPlayer.nickname || '',
          image: rosterPlayer.image || '',
          number: p.number
        };
        loadPlayers();
        return;
      }
    });
    panel.appendChild(div);
  });
  const reservesLabel = document.createElement('div');
  reservesLabel.textContent = 'Reserver';
  reservesLabel.style.fontWeight = 'bold';
  reservesLabel.style.margin = '12px 0 4px 0';
  panel.appendChild(reservesLabel);
  reserves.forEach((p, i) => {
    const div = document.createElement('div');
    div.className = 'player bench-player reserve';
    div.style.position = 'static';
    div.style.marginBottom = '10px';
    div.dataset.reserveIdx = i;
    div.setAttribute('draggable', 'true');
    div.style.cursor = 'pointer';
    let navn = p.nickname || ((p.firstName || '') + ' ' + (p.surName || '')).trim() || p.name || '';
    div.innerHTML = `
      <div class="jersey"></div>
      <div class="name">${navn}</div>
    `;
    renderJersey(div.querySelector('.jersey'), p.number, p.image);
    div.onclick = null;
    div.ondblclick = function(e) {
      e.stopPropagation();
      createPlayerEditor(div, i, 'reserve');
    };
    div.addEventListener('dragstart', function(e) {
      e.stopPropagation();
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('reserveIdx', i);
      if (div.querySelector('.jersey')) {
        e.dataTransfer.setDragImage(div.querySelector('.jersey'), 20, 20);
      }
    });
    div.addEventListener('dragover', function(e) { e.preventDefault(); });
    div.addEventListener('drop', function(e) {
      e.preventDefault();
      const fromIdx = e.dataTransfer.getData('playerIdx');
      if (fromIdx !== '' && fromIdx !== null && !isNaN(+fromIdx)) {
        swapFieldWithReserve(Number(fromIdx), i);
        return;
      }
      const fromReserveIdx = e.dataTransfer.getData('reserveIdx');
      if (fromReserveIdx !== '' && fromReserveIdx !== null && !isNaN(+fromReserveIdx) && +fromReserveIdx !== i) {
        swapReservePlayers(Number(fromReserveIdx), i);
        return;
      }
      const fromBenchIdx = e.dataTransfer.getData('benchIdx');
      if (fromBenchIdx !== '' && fromBenchIdx !== null && !isNaN(+fromBenchIdx)) {
        const tmp = reserves[i];
        reserves[i] = bench[Number(fromBenchIdx)];
        bench[Number(fromBenchIdx)] = tmp;
        loadPlayers();
        return;
      }
      const fromRosterIdx = e.dataTransfer.getData('rosterIdx');
      if (fromRosterIdx !== '' && fromRosterIdx !== null && !isNaN(+fromRosterIdx)) {
        const rosterPlayer = window.playerNameDatabase[fromRosterIdx];
        reserves[i] = {
          id: playerKey(rosterPlayer),
          firstName: rosterPlayer.firstName,
          surName: rosterPlayer.surName,
          nickname: rosterPlayer.nickname || '',
          image: rosterPlayer.image || '',
          number: p.number
        };
        loadPlayers();
        return;
      }
    });
    panel.appendChild(div);
  });
}

// --- ROSTER PANEL ---
// Render the full roster (playerNameDatabase) as a draggable grid on the left
function renderRosterPanel() {
  let rosterPanel = document.getElementById('roster-panel');
  if (!rosterPanel) {
    rosterPanel = document.createElement('div');
    rosterPanel.id = 'roster-panel';
    rosterPanel.style.width = '530px';
    rosterPanel.style.minWidth = '320px';
    rosterPanel.style.display = 'flex';
    rosterPanel.style.flexDirection = 'column';
    rosterPanel.style.alignItems = 'center';
    rosterPanel.style.background = '#23272f';
    rosterPanel.style.borderRadius = '10px';
    rosterPanel.style.marginRight = '8px';
    rosterPanel.style.padding = '10px 0 10px 0';
    rosterPanel.style.maxHeight = '600px';
    rosterPanel.style.overflowY = 'auto';
    const flexRow = document.querySelector('div[style*="display: flex"]');
    if (flexRow) flexRow.insertBefore(rosterPanel, flexRow.firstChild);
  } else {
    rosterPanel.innerHTML = '';
  }
  const usedKeys = getUsedPlayerKeys();
  const roster = window.playerNameDatabase || [];
  let antalLedige = 0, antalPaaHold = 0, antalUde = 0;
  roster.forEach(p => {
    if (usedKeys.has(playerKey(p))) antalPaaHold++;
    else if (isUnavailable(p)) antalUde++;
    else antalLedige++;
  });

  const title = document.createElement('div');
  title.className = 'roster-title';
  title.textContent = 'Spillertrup';
  rosterPanel.appendChild(title);

  const summary = document.createElement('div');
  summary.className = 'roster-summary';
  summary.textContent = `${antalLedige} ledige · ${antalPaaHold} på hold · ${antalUde} ikke til rådighed`;
  rosterPanel.appendChild(summary);

  // Slip en spiller hvor som helst i panelet for at tage hende af holdet igen.
  rosterPanel.ondragover = function(e) { e.preventDefault(); };
  rosterPanel.ondrop = function(e) {
    e.preventDefault();
    const fromIdx = e.dataTransfer.getData('playerIdx');
    if (fromIdx !== '' && fromIdx !== null && !isNaN(+fromIdx)) {
      lineup[+fromIdx] = emptyFieldSlot(lineup[+fromIdx]);
      loadPlayers();
      return;
    }
    const fromBenchIdx = e.dataTransfer.getData('benchIdx');
    if (fromBenchIdx !== '' && fromBenchIdx !== null && !isNaN(+fromBenchIdx)) {
      bench[+fromBenchIdx] = tomBaenkeplads(+fromBenchIdx, bench[+fromBenchIdx].number);
      loadPlayers();
      return;
    }
    const fromReserveIdx = e.dataTransfer.getData('reserveIdx');
    if (fromReserveIdx !== '' && fromReserveIdx !== null && !isNaN(+fromReserveIdx)) {
      reserves[+fromReserveIdx] = tomReserveplads(+fromReserveIdx, reserves[+fromReserveIdx].number);
      loadPlayers();
      return;
    }
  };

  // Hele truppen vises altid. Status styrer udseende og om hun kan trækkes.
  const grid = document.createElement('div');
  grid.className = 'roster-grid';
  roster.forEach((p, i) => {
    const key = playerKey(p);
    const fullName = ((p.firstName || '') + ' ' + (p.surName || '')).trim();
    const visningsnavn = p.nickname || fullName;
    const paaHold = usedKeys.has(key);
    const ude = isUnavailable(p);
    const laast = paaHold || ude;

    const div = document.createElement('div');
    div.className = 'player roster-player'
      + (paaHold ? ' is-used' : '')
      + (ude ? ' is-unavailable' : '');
    div.dataset.rosterIdx = i;
    div.setAttribute('draggable', laast ? 'false' : 'true');
    div.title = paaHold
      ? `${fullName} er allerede på holdet`
      : ude
        ? `${fullName} er ikke til rådighed`
        : `Træk ${fullName} ud på banen, bænken eller reserver`;
    div.innerHTML = `
      <div class="jersey"></div>
      <div class="name">${visningsnavn}</div>
      ${paaHold ? '<div class="used-badge" title="På holdet">✓</div>' : ''}
      <button type="button" class="avail-toggle" draggable="false"
              aria-pressed="${ude ? 'true' : 'false'}"
              title="${ude ? 'Gør tilgængelig igen' : 'Marker som ikke til rådighed'}">✕</button>
    `;
    renderJersey(div.querySelector('.jersey'), '', p.image);

    div.querySelector('.avail-toggle').addEventListener('click', function(e) {
      e.stopPropagation();
      toggleAvailability(p);
    });

    if (!laast) {
      div.addEventListener('dragstart', function(e) {
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('rosterIdx', i);
        if (div.querySelector('.jersey')) {
          e.dataTransfer.setDragImage(div.querySelector('.jersey'), 20, 20);
        }
      });
    }
    grid.appendChild(div);
  });
  rosterPanel.appendChild(grid);
}

function getPlayerDimensions() {
  return { width: 60, height: 80 };
}

// Formationerne er defineret i formations.js.
function getFormationLines(formationKey) {
  if (typeof window.formationLines === 'function') return window.formationLines(formationKey);
  return [[0], [1,2,3,4], [5,6,7,8], [9,10]];
}

// Valgfri ryk pr. spiller, til formationer hvor en kæde ikke står på række.
function getFormationFinjuster(formationKey) {
  if (typeof window.formationFinjuster === 'function') return window.formationFinjuster(formationKey);
  return {};
}

function removeOldSponsorLogo() {
  const oldLogo = document.querySelector('.field-container .sponsor-logo');
  if (oldLogo) oldLogo.remove();
}

// --- dragDrop.js ---
// Handles drag-and-drop logic for field, bench, and reserves

function makeDraggable(elmnt) {
  let posX = 0, posY = 0, mouseX = 0, mouseY = 0;
  elmnt.onmousedown = dragMouseDown;

  function dragMouseDown(e) {
    e.preventDefault();
    mouseX = e.clientX;
    mouseY = e.clientY;
    document.onmouseup = closeDragElement;
    document.onmousemove = elementDrag;
  }

  function elementDrag(e) {
    e.preventDefault();
    posX = mouseX - e.clientX;
    posY = mouseY - e.clientY;
    mouseX = e.clientX;
    mouseY = e.clientY;
    elmnt.style.top = (elmnt.offsetTop - posY) + "px";
    elmnt.style.left = (elmnt.offsetLeft - posX) + "px";
  }

  function closeDragElement() {
    document.onmouseup = null;
    document.onmousemove = null;
  }
}

// --- playerEditor.js ---
// Handles player editor popup and editing logic

function createPlayerEditor(playerDiv, idx, type) {
  const oldEditor = document.querySelector('.player-editor');
  if (oldEditor) oldEditor.remove();

  let player, allPlayers;
  if (type === 'bench') {
    player = bench[idx];
    allPlayers = [...lineup, ...bench, ...reserves];
  } else if (type === 'reserve') {
    player = reserves[idx];
    allPlayers = [...lineup, ...bench, ...reserves];
  } else {
    player = lineup[idx];
    allPlayers = [...lineup, ...bench, ...reserves];
  }
  const jerseyDiv = playerDiv.querySelector('.jersey');
  const nameDiv = playerDiv.querySelector('.name');

  const names = (typeof window.playerNameDatabase !== 'undefined') ? window.playerNameDatabase : [];
  const used = getAllUsedPlayerNames(type === 'bench' ? 'bench' : type === 'reserve' ? 'reserve' : 'field', idx);

  let overlay = document.createElement('div');
  overlay.style.position = 'fixed';
  overlay.style.left = 0;
  overlay.style.top = 0;
  overlay.style.width = '100vw';
  overlay.style.height = '100vh';
  overlay.style.zIndex = 9999;
  overlay.style.background = 'rgba(0,0,0,0.15)';
  overlay.onclick = function(e) {
    if (e.target === overlay) overlay.remove();
  };

  const editor = document.createElement('div');
  editor.className = 'player-editor';
  editor.style.position = 'fixed';
  editor.style.left = '50%';
  editor.style.top = '50%';
  editor.style.transform = 'translate(-50%, -50%)';
  editor.style.zIndex = 10001;
  editor.innerHTML = `
    <select class="edit-player-name" style="width:180px;margin-bottom:2px;">
      <option value="">Vælg spiller...</option>
      ${names.map((n, i) => {
        const navn = (n.firstName + ' ' + n.surName).trim();
        const isUsed = used.includes(navn);
        return `<option value="${i}"${isUsed ? ' disabled style=\'color:#aaa;\'' : ''}>${navn}${isUsed ? ' (valgt)' : ''}</option>`;
      }).join('')}
    </select>
    <input type="text" class="edit-player-nickname" value="${player.nickname || ''}" placeholder="Kælenavn" style="width:90px;margin-bottom:2px;">
    <input type="file" class="edit-player-image" accept="image/*" style="margin-bottom:2px;">
    <input type="number" class="edit-player-number" value="${player.number || ''}" min="1" max="99" style="width:40px;margin-bottom:2px;">
    <button class="save-player-inline" style="margin-left:4px;">✔</button>
    <button class="cancel-player-inline">✖</button>
    <div class="player-image-preview" style="margin-top:2px;"></div>
  `;
  overlay.appendChild(editor);
  document.body.appendChild(overlay);

  const select = editor.querySelector('.edit-player-name');
  const currentIndex = names.findIndex(n => n.firstName === player.firstName && n.surName === player.surName);
  if (currentIndex >= 0) select.value = currentIndex;

  const nickInput = editor.querySelector('.edit-player-nickname');
  const imageInput = editor.querySelector('.edit-player-image');
  const imagePreview = editor.querySelector('.player-image-preview');

  // Billedet lægges først på spilleren når der trykkes gem, så Fortryd virker.
  let valgtBillede = player.image || '';

  function visBillede(src) {
    imagePreview.innerHTML = src
      ? `<img src="${src}" alt="spillerbillede" style="width:40px;height:40px;object-fit:cover;">`
      : '';
  }
  visBillede(valgtBillede);

  // Vælges en anden spiller, skal kælenavn og billede følge med. Ellers bliver
  // den forriges kælenavn stående og havner på trøjen under det nye navn.
  select.onchange = function() {
    const selectedIdx = select.value;
    if (selectedIdx !== "") {
      const dbPlayer = names[selectedIdx];
      nickInput.value = dbPlayer.nickname || '';
      valgtBillede = dbPlayer.image || '';
      visBillede(valgtBillede);
      nameDiv.textContent = nickInput.value
        || `${dbPlayer.firstName || ''} ${dbPlayer.surName || ''}`.trim();
    } else {
      nameDiv.textContent = player.nickname || ((player.firstName || '') + ' ' + (player.surName || '')).trim() || player.name || '';
    }
  };

  imageInput.onchange = function(e) {
    const file = e.target.files[0];
    if (!file) return;
    laesBilledeSkaleret(file, MAKS_SPILLERBILLEDE, function(data) {
      if (!data) return;
      valgtBillede = data;
      visBillede(valgtBillede);
    });
  };

  editor.querySelector('.save-player-inline').onclick = function(e) {
    e.stopPropagation();
    const selectedIdx = select.value;
    if (selectedIdx !== "") {
      const dbPlayer = names[selectedIdx];
      player.id = playerKey(dbPlayer);
      player.firstName = dbPlayer.firstName;
      player.surName = dbPlayer.surName;
    }
    player.nickname = nickInput.value;
    player.number = editor.querySelector('.edit-player-number').value;
    player.image = valgtBillede;
    const navn = player.nickname || ((player.firstName || '') + ' ' + (player.surName || '')).trim() || player.name || '';
    nameDiv.textContent = navn;
    renderJersey(jerseyDiv, player.number, player.image);
    overlay.remove();
    loadPlayers();
  };

  editor.querySelector('.cancel-player-inline').onclick = function(e) {
    e.stopPropagation();
    overlay.remove();
    // Tegn forfra, så et navn valgt i dropdownen ikke bliver stående på banen.
    loadPlayers();
  };

  select.onkeydown = function(e) {
    if (e.key === 'Enter') editor.querySelector('.save-player-inline').click();
  };
  editor.querySelector('.edit-player-nickname').onkeydown = function(e) {
    if (e.key === 'Enter') editor.querySelector('.save-player-inline').click();
  };
  editor.querySelector('.edit-player-number').onkeydown = function(e) {
    if (e.key === 'Enter') editor.querySelector('.save-player-inline').click();
  };
}

// --- storage.js ---
// Handles saving/loading lineup and rosters

function saveLineup() {
  const fieldStyle = document.querySelector('input[name="field-style"]:checked').value;
  const formation = document.getElementById('formation-select')?.value || window.STANDARD_FORMATION || '442';
  const data = {
    lineup: JSON.parse(JSON.stringify(lineup)),
    fieldStyle,
    jerseyColor: globalJerseyColor,
    formation,
    jerseyImage: jerseyImageDataUrl,
    sponsorLogos
  };
  if (writeJSON('savedLineup', data)) alert('Opstillingen er gemt.');
}

function loadLineup() {
  const data = readJSON('savedLineup', null);
  if (!data || !Array.isArray(data.lineup)) {
    alert('Der er ingen gemt opstilling endnu.');
    return;
  }
  for (let i = 0; i < lineup.length; i++) {
    if (data.lineup[i]) {
      lineup[i].id = data.lineup[i].id || '';
      lineup[i].firstName = data.lineup[i].firstName;
      lineup[i].surName = data.lineup[i].surName;
      lineup[i].nickname = data.lineup[i].nickname;
      lineup[i].image = data.lineup[i].image;
      lineup[i].number = data.lineup[i].number;
      lineup[i].x = data.lineup[i].x;
      lineup[i].y = data.lineup[i].y;
    }
  }
  jerseyImageDataUrl = data.jerseyImage || null;
  removeJerseyBtn.style.display = jerseyImageDataUrl ? '' : 'none';
  globalJerseyColor = data.jerseyColor || '#0084ff';
  if (jerseyColorPicker) jerseyColorPicker.value = globalJerseyColor;
  sponsorLogos = data.sponsorLogos || [];
  logoPreview.innerHTML = '';
  sponsorLogos.forEach(src => {
    const img = document.createElement('img');
    img.src = src;
    img.className = 'sponsor-logo-multi';
    logoPreview.appendChild(img);
  });
  document.querySelectorAll('input[name="field-style"]').forEach(radio => {
    radio.checked = (radio.value === data.fieldStyle);
  });
  const fieldContainer = document.querySelector('.field-container');
  fieldContainer.classList.remove('classic', 'modern-diagonal', 'realistic-vertical', 'checkerboard', 'radial', 'flat');
  fieldContainer.classList.add(data.fieldStyle);
  vaelgFormation(data.formation);
  writeText('selectedFormation', data.formation);
  loadPlayers();
  alert('Opstillingen er hentet.');
}

function saveRoster() {
  const name = document.getElementById('roster-name').value.trim();
  if (!name) return alert('Skriv et holdnavn først.');
  const names = lineup.map(p => p.nickname || `${p.firstName} ${p.surName}`.trim());
  const rosters = readRosters();
  rosters[name] = names;
  if (!writeJSON('rosters', rosters)) return;
  updateRosterSelect();
  alert('Holdet er gemt.');
}

function loadRoster(name) {
  const rosters = readRosters();
  if (!Array.isArray(rosters[name])) return;
  rosters[name].forEach((n, i) => {
    if (lineup[i]) {
      const parts = n.split(' ');
      lineup[i].firstName = parts[0] || '';
      lineup[i].surName = parts.slice(1).join(' ') || '';
      lineup[i].nickname = '';
    }
  });
  loadPlayers();
}

function deleteRoster() {
  const select = document.getElementById('roster-select');
  const name = select.value;
  if (!name) return;
  const rosters = readRosters();
  delete rosters[name];
  if (!writeJSON('rosters', rosters)) return;
  updateRosterSelect();
  alert('Holdet er slettet.');
}

function updateRosterSelect() {
  const select = document.getElementById('roster-select');
  const rosters = readRosters();
  select.innerHTML = '<option value="">Hent hold...</option>' + Object.keys(rosters).map(n => `<option value="${n}">${n}</option>`).join('');
}

document.getElementById('save-roster-btn').onclick = saveRoster;
document.getElementById('delete-roster-btn').onclick = deleteRoster;
document.getElementById('roster-select').onchange = function() {
  if (this.value) loadRoster(this.value);
};

document.getElementById('export-rosters-btn').onclick = function() {
  const blob = new Blob([JSON.stringify(readRosters(), null, 2)], {type: 'application/json'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'teams_rosters.json';
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, 0);
};

document.getElementById('import-rosters-btn').onclick = function() {
  document.getElementById('import-rosters-input').click();
};

document.getElementById('import-rosters-input').onchange = function(e) {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function(evt) {
    try {
      const imported = JSON.parse(evt.target.result);
      const gyldige = {};
      if (imported && typeof imported === 'object' && !Array.isArray(imported)) {
        Object.keys(imported).forEach(navn => {
          if (Array.isArray(imported[navn])) gyldige[navn] = imported[navn];
        });
      }
      const antal = Object.keys(gyldige).length;
      if (antal === 0) {
        alert('Filen indeholder ingen hold appen kan læse.');
        return;
      }
      const rosters = readRosters();
      const overskrives = Object.keys(gyldige).filter(navn => navn in rosters);
      if (overskrives.length && !confirm(
        `Følgende hold findes i forvejen og bliver overskrevet:

${overskrives.join(', ')}

Fortsæt?`)) {
        return;
      }
      if (!writeJSON('rosters', { ...rosters, ...gyldige })) return;
      updateRosterSelect();
      alert(`${antal} hold importeret.`);
    } catch {
      alert('Kunne ikke importere holdene.');
    }
  };
  reader.readAsText(file);
};

// --- config.js ---
// Handles formation definitions, global jersey color, logo upload, and field/formation radio setup

let jerseyImageDataUrl = null;
let globalJerseyColor = '#0084ff';
const jerseyColorPicker = document.getElementById('jersey-color-picker');
if (jerseyColorPicker) {
  jerseyColorPicker.addEventListener('input', function() {
    globalJerseyColor = this.value;
    if (!jerseyImageDataUrl) {
      document.querySelectorAll('.jersey').forEach(j => j.style.backgroundColor = globalJerseyColor);
    }
    loadPlayers();
  });
}

let sponsorLogos = [];
const logoUpload = document.getElementById('logo-upload');
const logoPreview = document.getElementById('logo-preview');
if (logoUpload) {
  logoUpload.addEventListener('change', function(e) {
    sponsorLogos = [];
    logoPreview.innerHTML = '';
    Array.from(e.target.files).forEach(file => {
      laesBilledeSkaleret(file, MAKS_LOGO, function(data) {
        if (!data) return;
        sponsorLogos.push(data);
        const img = document.createElement('img');
        img.src = data;
        img.className = 'sponsor-logo-multi';
        logoPreview.appendChild(img);
        loadPlayers();
      });
    });
  });
}

const jerseyUpload = document.getElementById('jersey-upload');
const removeJerseyBtn = document.getElementById('remove-jersey-img');
if (jerseyUpload) {
  jerseyUpload.addEventListener('change', function(e) {
    const file = e.target.files[0];
    if (!file) return;
    laesBilledeSkaleret(file, MAKS_TROEJEBILLEDE, function(data) {
      if (!data) return;
      jerseyImageDataUrl = data;
      removeJerseyBtn.style.display = '';
      loadPlayers();
    });
  });
}
if (removeJerseyBtn) {
  removeJerseyBtn.onclick = function() {
    jerseyImageDataUrl = null;
    removeJerseyBtn.style.display = 'none';
    loadPlayers();
  };
}

function setupFieldStyleRadios() {
  document.querySelectorAll('input[name="field-style"]').forEach(radio => {
    radio.addEventListener('change', function() {
      const fieldContainer = document.querySelector('.field-container');
      fieldContainer.classList.remove('classic', 'modern-diagonal', 'realistic-vertical', 'checkerboard', 'radial', 'flat');
      fieldContainer.classList.add(this.value);
    });
  });
}

// Fylder dropdownen ud fra listen i formations.js.
function fyldFormationsListe() {
  const select = document.getElementById('formation-select');
  if (!select) return;
  select.innerHTML = (window.FORMATIONER || [])
    .map(f => `<option value="${f.key}">${f.label}</option>`)
    .join('');
}

function setupFormationSelect() {
  const select = document.getElementById('formation-select');
  if (!select) return;
  select.addEventListener('change', function() {
    writeText('selectedFormation', this.value);
    loadPlayers();
  });
}

// Sætter dropdownen til en formation, med fallback hvis nøglen ikke findes.
function vaelgFormation(key) {
  const select = document.getElementById('formation-select');
  if (!select) return;
  select.value = key;
  if (!select.value) select.value = window.STANDARD_FORMATION || '442';
}

// --- main.js ---
// Main entry point, window.onload, and initialization

window.onload = () => {
  // Dropdownen skal være fyldt før første optegning, da loadPlayers læser dens værdi.
  fyldFormationsListe();
  vaelgFormation(readText('selectedFormation', '') || window.STANDARD_FORMATION || '442');
  setupFieldStyleRadios();
  setupFormationSelect();
  document.getElementById('save-lineup-btn').onclick = saveLineup;
  document.getElementById('load-lineup-btn').onclick = loadLineup;
  loadPlayers();
  updateRosterSelect();
};
