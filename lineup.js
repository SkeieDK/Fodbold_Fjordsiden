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
  opdaterStandardLogo();
  opdaterLogoKnap();
  // Logoerne ligger i nederste venstre hjørne, hvor der aldrig står spillere,
  // og bag dem — så de hverken dækker et navn eller står i vejen for et træk.
  (visSponsorlogo() ? sponsorLogos : []).forEach((src, i) => {
    const img = document.createElement('img');
    img.src = src;
    img.className = 'felt-logo';
    img.style.left = `${14 + i * 92}px`;
    field.appendChild(img);
  });
  const width = field.offsetWidth || 600;
  const height = field.offsetHeight || 600;
  const { width: pW, height: pH } = getPlayerDimensions();
  // Positionerne regnes ud i formations.js, så banen og billedeksporten
  // altid viser præcis den samme opstilling.
  getSpillerPositioner(aktuelFormation(), width, height, pW, pH).forEach(pos => {
      const playerIdx = pos.playerIdx;
      const px = pos.x;
      const py = pos.y;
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
function getSpillerPositioner(formationKey, bredde, hoejde, pW, pH) {
  if (typeof window.beregnSpillerPositioner === 'function') {
    return window.beregnSpillerPositioner(formationKey, bredde, hoejde, pW, pH);
  }
  return [];
}

// Logoerne kan slås helt fra, så opstillingen kan laves uden noget logo.
function visSponsorlogo() {
  const el = document.getElementById('vis-sponsorlogo');
  return el ? el.checked : true;
}

function visKlublogo() {
  const el = document.getElementById('vis-klublogo');
  return el ? el.checked : true;
}

// Standardlogoet fra HTML bliver stående, indtil der uploades egne logoer.
// Før blev det fjernet fra DOM ved hver optegning og kom derfor aldrig frem.
function opdaterStandardLogo() {
  const logo = document.querySelector('.field-container .sponsor-logo');
  if (logo) logo.classList.toggle('skjult', sponsorLogos.length > 0 || !visSponsorlogo());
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
// Gemte opstillinger. Hver opstilling er et helt holdkort — bane, bænk,
// reserver, formation og udseende — gemt under et navn, så der kan være
// én per kamp i stedet for én i alt.

const OPSTILLINGER_KEY = 'opstillinger';

function readOpstillinger() {
  const v = readJSON(OPSTILLINGER_KEY, {});
  return (v && typeof v === 'object' && !Array.isArray(v)) ? v : {};
}

function removeKey(key) {
  try {
    localStorage.removeItem(key);
  } catch {
    // Uden betydning; nøglen bliver bare liggende.
  }
}

// Navne kommer fra brugeren og skal ikke kunne brække dropdownen.
function tekst(v) {
  return String(v).replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function aktuelFieldStyle() {
  return document.querySelector('input[name="field-style"]:checked')?.value || 'classic';
}

function aktuelFormation() {
  return document.getElementById('formation-select')?.value || window.STANDARD_FORMATION || '442';
}

// --- Kampinfo ---
// Hører til den enkelte kamp og gemmes derfor sammen med opstillingen.
// Bruges også som overskrift på det billede der deles.

const KAMPINFO_FELTER = {
  holdnavn: 'kamp-holdnavn',
  udehjemme: 'kamp-udehjemme',
  modstander: 'kamp-modstander',
  dato: 'kamp-dato',
  tid: 'kamp-tid',
  moedetid: 'kamp-moedetid',
  sted: 'kamp-sted'
};

const KAMPINFO_STANDARD = { holdnavn: 'Fjordsiden', udehjemme: 'ude' };

function laesKampinfo() {
  const ud = {};
  Object.keys(KAMPINFO_FELTER).forEach(felt => {
    const el = document.getElementById(KAMPINFO_FELTER[felt]);
    ud[felt] = el ? el.value : '';
  });
  return ud;
}

function saetKampinfo(info) {
  const kilde = info && typeof info === 'object' ? info : {};
  Object.keys(KAMPINFO_FELTER).forEach(felt => {
    const el = document.getElementById(KAMPINFO_FELTER[felt]);
    if (el) el.value = kilde[felt] != null && kilde[felt] !== ''
      ? kilde[felt]
      : (KAMPINFO_STANDARD[felt] || '');
  });
}

// Alt hvad der skal til for at gendanne holdkortet præcis som det stod.
function opstillingFraAppen(navn) {
  return {
    navn,
    gemt: new Date().toISOString(),
    kampinfo: laesKampinfo(),
    formation: aktuelFormation(),
    fieldStyle: aktuelFieldStyle(),
    jerseyColor: globalJerseyColor,
    jerseyImage: jerseyImageDataUrl,
    sponsorLogos: sponsorLogos.slice(),
    visSponsorlogo: visSponsorlogo(),
    visKlublogo: visKlublogo(),
    lineup: JSON.parse(JSON.stringify(lineup)),
    bench: JSON.parse(JSON.stringify(bench)),
    reserves: JSON.parse(JSON.stringify(reserves))
  };
}

function erOpstilling(o) {
  return !!o && typeof o === 'object' && Array.isArray(o.lineup);
}

// En opstilling kan være gemt med et andet antal bænkepladser end appen
// bruger nu, f.eks. fra dengang der var fire. Klip eller fyld op.
function normaliserPladser(gemte, antal, tomPlads) {
  const ud = [];
  for (let i = 0; i < antal; i++) {
    const p = Array.isArray(gemte) ? gemte[i] : null;
    ud.push(p && typeof p === 'object' ? p : tomPlads(i));
  }
  return ud;
}

function anvendOpstilling(data) {
  for (let i = 0; i < lineup.length; i++) {
    const kilde = data.lineup[i];
    if (kilde && typeof kilde === 'object') {
      lineup[i].id = kilde.id || '';
      lineup[i].firstName = kilde.firstName || '';
      lineup[i].surName = kilde.surName || '';
      lineup[i].nickname = kilde.nickname || '';
      lineup[i].image = kilde.image || '';
      lineup[i].number = kilde.number != null ? kilde.number : i + 1;
    } else {
      lineup[i] = emptyFieldSlot(lineup[i]);
    }
  }
  bench = normaliserPladser(data.bench, ANTAL_BAENK, tomBaenkeplads);
  reserves = normaliserPladser(data.reserves, ANTAL_RESERVER, tomReserveplads);
  saetKampinfo(data.kampinfo);

  jerseyImageDataUrl = data.jerseyImage || null;
  if (removeJerseyBtn) removeJerseyBtn.style.display = jerseyImageDataUrl ? '' : 'none';
  globalJerseyColor = data.jerseyColor || '#0084ff';
  if (jerseyColorPicker) jerseyColorPicker.value = globalJerseyColor;

  sponsorLogos = Array.isArray(data.sponsorLogos) ? data.sponsorLogos : [];
  if (logoPreview) {
    logoPreview.innerHTML = '';
    sponsorLogos.forEach(src => {
      const img = document.createElement('img');
      img.src = src;
      img.className = 'sponsor-logo-multi';
      logoPreview.appendChild(img);
    });
  }
  opdaterLogoKnap();
  // Gamle opstillinger uden felterne skal stadig vise logoerne.
  const sponsorTjek = document.getElementById('vis-sponsorlogo');
  if (sponsorTjek) sponsorTjek.checked = data.visSponsorlogo !== false;
  const klubTjek = document.getElementById('vis-klublogo');
  if (klubTjek) klubTjek.checked = data.visKlublogo !== false;

  const stil = data.fieldStyle || 'classic';
  document.querySelectorAll('input[name="field-style"]').forEach(radio => {
    radio.checked = (radio.value === stil);
  });
  saetBanestil(stil);

  vaelgFormation(data.formation);
  writeText('selectedFormation', aktuelFormation());
  loadPlayers();
}

// "Gemt 2. september" til bekræftelsen, så man kan se hvad man overskriver.
function gemtHvornaar(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  return d.toLocaleDateString('da-DK', { day: 'numeric', month: 'long' });
}

// Knappen skifter til "Overskriv" når navnet allerede findes, så det er
// tydeligt hvad der sker, inden man trykker.
function opdaterGemKnap() {
  const knap = document.getElementById('save-lineup-btn');
  const felt = document.getElementById('lineup-name');
  if (!knap || !felt) return;
  const navn = felt.value.trim();
  const findes = navn !== '' && (navn in readOpstillinger());
  knap.textContent = findes ? 'Overskriv' : 'Gem';
  knap.classList.toggle('overskriv', findes);
  knap.title = findes
    ? 'Erstatter den gemte opstilling "' + navn + '"'
    : 'Gemmer opstillingen under det navn der står i feltet';
}

function gemOpstilling() {
  const navn = document.getElementById('lineup-name').value.trim();
  if (!navn) {
    alert('Giv opstillingen et navn først, fx "Freja ude".');
    return;
  }
  const alle = readOpstillinger();
  if (navn in alle) {
    const naar = gemtHvornaar(alle[navn].gemt);
    if (!confirm('Der findes allerede en opstilling der hedder "' + navn + '"'
      + (naar ? ', gemt ' + naar : '') + '.\n\nSkal den erstattes af den du har nu?')) {
      return;
    }
  }
  alle[navn] = opstillingFraAppen(navn);
  if (!writeJSON(OPSTILLINGER_KEY, alle)) return;
  opdaterOpstillingsListe(navn);
  alert('Opstillingen "' + navn + '" er gemt.');
}

function hentOpstilling(navn) {
  const alle = readOpstillinger();
  if (!erOpstilling(alle[navn])) {
    alert('Den opstilling kunne ikke læses.');
    opdaterOpstillingsListe();
    return;
  }
  anvendOpstilling(alle[navn]);
  document.getElementById('lineup-name').value = navn;
  opdaterOpstillingsListe(navn);
}

function sletOpstilling() {
  const navn = document.getElementById('lineup-select').value;
  if (!navn) {
    alert('Vælg først den opstilling der skal slettes.');
    return;
  }
  if (!confirm('Slet opstillingen "' + navn + '"?')) return;
  const alle = readOpstillinger();
  delete alle[navn];
  if (!writeJSON(OPSTILLINGER_KEY, alle)) return;
  opdaterOpstillingsListe();
  alert('"' + navn + '" er slettet.');
}

// Nyeste øverst, så den seneste kamp ligger først.
function opstillingsNavne() {
  const alle = readOpstillinger();
  return Object.keys(alle)
    .sort((a, b) => String(alle[b].gemt || '').localeCompare(String(alle[a].gemt || '')));
}

function opdaterOpstillingsListe(valgt) {
  const select = document.getElementById('lineup-select');
  if (!select) return;
  const navne = opstillingsNavne();
  select.innerHTML = '<option value="">Hent opstilling...</option>'
    + navne.map(n => '<option value="' + tekst(n) + '">' + tekst(n) + '</option>').join('');
  select.value = valgt && navne.includes(valgt) ? valgt : '';
  opdaterGemKnap();
}

// Tidligere gemte appen én enkelt opstilling uden navn. Tag den med over.
function migrerGammelOpstilling() {
  const gammel = readJSON('savedLineup', null);
  if (!erOpstilling(gammel)) return;
  const alle = readOpstillinger();
  const navn = 'Tidligere opstilling';
  if (navn in alle) return;
  alle[navn] = Object.assign({}, gammel, { navn: navn, gemt: gammel.gemt || '' });
  if (writeJSON(OPSTILLINGER_KEY, alle)) removeKey('savedLineup');
}

// --- Billedeksport ---

// Kun spillere der faktisk er sat på; tomme pladser skal ikke med i billedet.
function eksportNavn(p) {
  if (playerKey(p) === '') return '';
  return p.nickname || `${p.firstName || ''} ${p.surName || ''}`.trim();
}

function eksportData() {
  return {
    formation: aktuelFormation(),
    banestil: aktuelFieldStyle(),
    troejefarve: globalJerseyColor,
    kampinfo: laesKampinfo(),
    spillere: lineup.map(p => ({
      nummer: p.number,
      navn: p.nickname || `${p.firstName || ''} ${p.surName || ''}`.trim(),
      billede: p.image || jerseyImageDataUrl || ''
    })),
    baenk: bench.map(eksportNavn).filter(Boolean),
    reserver: reserves.map(eksportNavn).filter(Boolean),
    klublogo: visKlublogo() ? 'billeder/FKF-LOGO.png' : '',
    banefoto: 'billeder/half-field.png',
    sponsorlogoer: !visSponsorlogo()
      ? []
      : (sponsorLogos.length ? sponsorLogos : ['billeder/sponsor.png'])
  };
}

function eksporterBillede() {
  if (typeof window.tegnOpstillingsbillede !== 'function') {
    alert('Billedeksporten kunne ikke indlæses.');
    return Promise.resolve(null);
  }
  const data = eksportData();
  return window.tegnOpstillingsbillede(data).then(resultat => {
    if (!resultat || !resultat.url) {
      alert('Billedet kunne ikke laves i denne browser.');
      return null;
    }
    const a = document.createElement('a');
    a.href = resultat.url;
    a.download = window.eksportFilnavn ? window.eksportFilnavn(data.kampinfo) : 'opstilling.png';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => document.body.removeChild(a), 0);
    if (resultat.manglerLogoer) {
      alert('Billedet er hentet, men uden de logoer der ligger som filer på disken.\n\n'
        + 'Browseren spærrer for at bruge dem, når siden åbnes direkte som en fil. '
        + 'De kommer med, hvis du i stedet uploader dem under "Logoer", eller '
        + 'åbner siden gennem en lokal webserver.');
    }
    return resultat.url;
  }).catch(() => {
    alert('Billedet kunne ikke laves.');
    return null;
  });
}

document.getElementById('export-image-btn').onclick = function() { eksporterBillede(); };

document.getElementById('save-lineup-btn').onclick = gemOpstilling;
document.getElementById('delete-lineup-btn').onclick = sletOpstilling;
document.getElementById('lineup-select').onchange = function() {
  if (this.value) hentOpstilling(this.value);
};
document.getElementById('lineup-name').onkeydown = function(e) {
  if (e.key === 'Enter') gemOpstilling();
};
document.getElementById('lineup-name').addEventListener('input', opdaterGemKnap);

document.getElementById('export-lineups-btn').onclick = function() {
  const alle = readOpstillinger();
  if (Object.keys(alle).length === 0) {
    alert('Der er ingen gemte opstillinger at eksportere.');
    return;
  }
  const blob = new Blob([JSON.stringify(alle, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'opstillinger.json';
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, 0);
};

document.getElementById('import-lineups-btn').onclick = function() {
  document.getElementById('import-lineups-input').click();
};

document.getElementById('import-lineups-input').onchange = function(e) {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function(evt) {
    try {
      const indlaest = JSON.parse(evt.target.result);
      const gyldige = {};
      if (indlaest && typeof indlaest === 'object' && !Array.isArray(indlaest)) {
        Object.keys(indlaest).forEach(navn => {
          if (erOpstilling(indlaest[navn])) gyldige[navn] = indlaest[navn];
        });
      }
      const antal = Object.keys(gyldige).length;
      if (antal === 0) {
        alert('Filen indeholder ingen opstillinger appen kan læse.');
        return;
      }
      const alle = readOpstillinger();
      const overskrives = Object.keys(gyldige).filter(navn => navn in alle);
      if (overskrives.length && !confirm(
        'Følgende opstillinger findes i forvejen og bliver overskrevet:\n\n'
        + overskrives.join(', ') + '\n\nFortsæt?')) {
        return;
      }
      if (!writeJSON(OPSTILLINGER_KEY, Object.assign({}, alle, gyldige))) return;
      opdaterOpstillingsListe();
      alert(antal + (antal === 1 ? ' opstilling importeret.' : ' opstillinger importeret.'));
    } catch {
      alert('Kunne ikke læse filen.');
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
const removeLogosBtn = document.getElementById('remove-logos-btn');

// Fjern-knappen vises kun når der er noget at fjerne.
function opdaterLogoKnap() {
  if (removeLogosBtn) removeLogosBtn.style.display = sponsorLogos.length > 0 ? '' : 'none';
}

function fjernLogoer() {
  sponsorLogos = [];
  if (logoPreview) logoPreview.innerHTML = '';
  if (logoUpload) logoUpload.value = '';
  opdaterLogoKnap();
  loadPlayers();
}

if (removeLogosBtn) removeLogosBtn.onclick = fjernLogoer;

['vis-sponsorlogo', 'vis-klublogo'].forEach(id => {
  const el = document.getElementById(id);
  if (el) el.addEventListener('change', () => loadPlayers());
});

if (logoUpload) {
  logoUpload.addEventListener('change', function(e) {
    sponsorLogos = [];
    logoPreview.innerHTML = '';
    opdaterLogoKnap();
    Array.from(e.target.files).forEach(file => {
      laesBilledeSkaleret(file, MAKS_LOGO, function(data) {
        if (!data) return;
        sponsorLogos.push(data);
        opdaterLogoKnap();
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

const BANESTILE = ['classic', 'modern-diagonal', 'realistic-vertical', 'checkerboard', 'radial', 'flat', 'realistic-image'];

function saetBanestil(stil) {
  const fieldContainer = document.querySelector('.field-container');
  if (!fieldContainer) return;
  fieldContainer.classList.remove(...BANESTILE);
  fieldContainer.classList.add(BANESTILE.includes(stil) ? stil : 'classic');
}

function setupFieldStyleRadios() {
  document.querySelectorAll('input[name="field-style"]').forEach(radio => {
    radio.addEventListener('change', function() {
      saetBanestil(this.value);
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
  migrerGammelOpstilling();
  opdaterOpstillingsListe();
  loadPlayers();
};
