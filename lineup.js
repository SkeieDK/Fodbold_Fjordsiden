// --- playerData.js ---
// Handles player data, swap logic, and utility functions

// FORMATIONS ligger i formations.js og læses via window.FORMATIONS

// Pre-defined lineup (edit once, then reuse)
const lineup = Array.from({length: 11}, (_, i) => ({
  firstName: '',
  surName: '',
  nickname: '',
  image: '',
  number: i+1,
  x: 0,
  y: 0
}));

let bench = [
  { name: "Bench 1", number: 12 },
  { name: "Bench 2", number: 13 },
  { name: "Bench 3", number: 14 },
  { name: "Bench 4", number: 15 }
];
let reserves = [
  { name: "Reserve 1", number: 16 },
  { name: "Reserve 2", number: 17 }
];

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
    jerseyDiv.innerHTML = `<img src="${image}" alt="jersey" class="jersey-img"><span class="jersey-num">${number}</span>`;
    jerseyDiv.style.backgroundColor = 'transparent';
  } else if (jerseyImageDataUrl) {
    jerseyDiv.innerHTML = `<img src="${jerseyImageDataUrl}" alt="jersey" class="jersey-img"><span class="jersey-num">${number}</span>`;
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
  let formationKey = document.querySelector('input[name="formation"]:checked')?.value || '442';
  const lines = getFormationLines(formationKey);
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
        <div class="name">${player.nickname ? player.nickname : (`${player.firstName} ${player.surName}`.trim() || `Player ${playerIdx+1}`)}</div>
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
            firstName: bench[+fromBenchIdx].firstName,
            surName: bench[+fromBenchIdx].surName,
            nickname: bench[+fromBenchIdx].nickname || '',
            image: bench[+fromBenchIdx].image || '',
            number: player.number,
            x: player.x,
            y: player.y
          };
          bench[+fromBenchIdx] = { name: `Bench ${+fromBenchIdx+1}`, number: bench[+fromBenchIdx].number };
          loadPlayers();
          return;
        }
        const fromReserveIdx = e.dataTransfer.getData('reserveIdx');
        if (fromReserveIdx !== '' && fromReserveIdx !== null && !isNaN(+fromReserveIdx)) {
          lineup[playerIdx] = {
            firstName: reserves[+fromReserveIdx].firstName,
            surName: reserves[+fromReserveIdx].surName,
            nickname: reserves[+fromReserveIdx].nickname || '',
            image: reserves[+fromReserveIdx].image || '',
            number: player.number,
            x: player.x,
            y: player.y
          };
          reserves[+fromReserveIdx] = { name: `Reserve ${+fromReserveIdx+1}`, number: reserves[+fromReserveIdx].number };
          loadPlayers();
          return;
        }
        const fromRosterIdx = e.dataTransfer.getData('rosterIdx');
        if (fromRosterIdx !== '' && fromRosterIdx !== null && !isNaN(+fromRosterIdx)) {
          const rosterPlayer = window.playerNameDatabase[+fromRosterIdx];
          lineup[playerIdx] = {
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
  const title = document.createElement('div');
  title.textContent = 'Spillertrup';
  title.style.fontWeight = 'bold';
  title.style.margin = '8px 0 8px 0';
  title.style.color = '#fff';
  rosterPanel.appendChild(title);
  // Grid container
  let grid = document.createElement('div');
  grid.style.display = 'grid';
  grid.style.gridTemplateColumns = 'repeat(5, 1fr)';
  grid.style.gap = '8px';
  grid.style.width = '100%';
  grid.style.justifyItems = 'center';
  // Only show players not currently on field, bench, or reserves
  const used = [...lineup, ...bench, ...reserves].map(p => (p.firstName||'')+ ' ' + (p.surName||''));
  (window.playerNameDatabase || []).forEach((p, i) => {
    const fullName = (p.firstName + ' ' + p.surName).trim();
    if (used.includes(fullName)) return;
    const div = document.createElement('div');
    div.className = 'player roster-player';
    div.style.position = 'static';
    div.style.marginBottom = '0px';
    div.setAttribute('draggable', 'true');
    div.style.cursor = 'pointer';
    div.style.background = '#23272f';
    div.style.borderRadius = '8px';
    div.style.padding = '2px 0';
    div.style.width = '95px';
    div.style.maxWidth = '95px';
    div.style.boxShadow = '0 1px 4px #0002';
    div.innerHTML = `
      <div class="jersey"></div>
      <div class="name">${fullName}</div>
    `;
    renderJersey(div.querySelector('.jersey'), '', p.image);
    div.addEventListener('dragstart', function(e) {
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('rosterIdx', i);
      if (div.querySelector('.jersey')) {
        e.dataTransfer.setDragImage(div.querySelector('.jersey'), 20, 20);
      }
    });
    // Allow dropping bench/reserve/field players back to roster
    div.addEventListener('dragover', function(e) { e.preventDefault(); });
    div.addEventListener('drop', function(e) {
      e.preventDefault();
      // Remove from field
      const fromIdx = e.dataTransfer.getData('playerIdx');
      if (fromIdx !== '' && fromIdx !== null && !isNaN(+fromIdx)) {
        lineup[fromIdx] = { firstName: '', surName: '', nickname: '', image: '', number: lineup[fromIdx].number, x: 0, y: 0 };
        loadPlayers();
        return;
      }
      // Remove from bench
      const fromBenchIdx = e.dataTransfer.getData('benchIdx');
      if (fromBenchIdx !== '' && fromBenchIdx !== null && !isNaN(+fromBenchIdx)) {
        bench[fromBenchIdx] = { name: `Bench ${+fromBenchIdx+1}`, number: bench[fromBenchIdx].number };
        loadPlayers();
        return;
      }
      // Remove from reserves
      const fromReserveIdx = e.dataTransfer.getData('reserveIdx');
      if (fromReserveIdx !== '' && fromReserveIdx !== null && !isNaN(+fromReserveIdx)) {
        reserves[fromReserveIdx] = { name: `Reserve ${+fromReserveIdx+1}`, number: reserves[fromReserveIdx].number };
        loadPlayers();
        return;
      }
    });
    grid.appendChild(div);
  });
  rosterPanel.appendChild(grid);
}

function getPlayerDimensions() {
  return { width: 60, height: 80 };
}

function getFormationLines(formationKey) {
  switch (formationKey) {
    case '442':
      return [[0], [1,2,3,4], [5,6,7,8], [9,10]];
    case '433':
      return [[0], [1,2,3,4], [5,6,7], [8,9,10]];
    case '433-2':
      return [[0], [1,2,3,4], [5,6], [7,8,9], [10]];
    case '352':
      return [[0], [1,2,3], [4,5,6,7,8], [9,10]];
    case '343':
      return [[0], [1,2,3], [4,5,6,7], [8,9,10]];
    case '451':
      return [[0], [1,2,3,4], [5,6,7,8,9], [10]];
    default:
      return [[0], [1,2,3,4], [5,6,7,8], [9,10]];
  }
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

  select.onchange = function() {
    const selectedIdx = select.value;
    if (selectedIdx !== "") {
      const dbPlayer = names[selectedIdx];
      const navn = (dbPlayer.firstName + ' ' + dbPlayer.surName).trim();
      nameDiv.textContent = navn;
    } else {
      nameDiv.textContent = player.nickname || ((player.firstName || '') + ' ' + (player.surName || '')).trim() || player.name || '';
    }
  };

  const imageInput = editor.querySelector('.edit-player-image');
  const imagePreview = editor.querySelector('.player-image-preview');
  if (player.image) {
    imagePreview.innerHTML = `<img src="${player.image}" alt="img" style="width:40px;height:40px;object-fit:cover;">`;
  }
  imageInput.onchange = function(e) {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function(evt) {
      imagePreview.innerHTML = `<img src="${evt.target.result}" alt="img" style="width:40px;height:40px;object-fit:cover;">`;
      player.image = evt.target.result;
    };
    reader.readAsDataURL(file);
  };

  editor.querySelector('.save-player-inline').onclick = function(e) {
    e.stopPropagation();
    const selectedIdx = select.value;
    if (selectedIdx !== "") {
      const dbPlayer = names[selectedIdx];
      player.firstName = dbPlayer.firstName;
      player.surName = dbPlayer.surName;
    }
    player.nickname = editor.querySelector('.edit-player-nickname').value;
    player.number = editor.querySelector('.edit-player-number').value;
    const navn = player.nickname || ((player.firstName || '') + ' ' + (player.surName || '')).trim() || player.name || '';
    nameDiv.textContent = navn;
    renderJersey(jerseyDiv, player.number, player.image);
    overlay.remove();
    loadPlayers();
  };

  editor.querySelector('.cancel-player-inline').onclick = function(e) {
    e.stopPropagation();
    overlay.remove();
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
  const formation = document.querySelector('input[name="formation"]:checked').value;
  const data = {
    lineup: JSON.parse(JSON.stringify(lineup)),
    fieldStyle,
    jerseyColor: globalJerseyColor,
    formation,
    jerseyImage: jerseyImageDataUrl,
    sponsorLogos
  };
  localStorage.setItem('savedLineup', JSON.stringify(data));
  alert('Lineup saved!');
}

function loadLineup() {
  const data = JSON.parse(localStorage.getItem('savedLineup'));
  if (!data) {
    alert('No saved lineup found.');
    return;
  }
  for (let i = 0; i < lineup.length; i++) {
    if (data.lineup[i]) {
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
  document.querySelectorAll('input[name="formation"]').forEach(radio => {
    radio.checked = (radio.value === data.formation);
  });
  localStorage.setItem('selectedFormation', data.formation);
  loadPlayers();
  alert('Lineup loaded!');
}

function saveRoster() {
  const name = document.getElementById('roster-name').value.trim();
  if (!name) return alert('Please enter a team name.');
  const names = lineup.map(p => p.nickname || `${p.firstName} ${p.surName}`.trim());
  let rosters = JSON.parse(localStorage.getItem('rosters') || '{}');
  rosters[name] = names;
  localStorage.setItem('rosters', JSON.stringify(rosters));
  updateRosterSelect();
  alert('Team saved!');
}

function loadRoster(name) {
  let rosters = JSON.parse(localStorage.getItem('rosters') || '{}');
  if (!rosters[name]) return;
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
  let rosters = JSON.parse(localStorage.getItem('rosters') || '{}');
  delete rosters[name];
  localStorage.setItem('rosters', JSON.stringify(rosters));
  updateRosterSelect();
  alert('Team deleted!');
}

function updateRosterSelect() {
  const select = document.getElementById('roster-select');
  let rosters = JSON.parse(localStorage.getItem('rosters') || '{}');
  select.innerHTML = '<option value="">Load Team...</option>' + Object.keys(rosters).map(n => `<option value="${n}">${n}</option>`).join('');
}

document.getElementById('save-roster-btn').onclick = saveRoster;
document.getElementById('delete-roster-btn').onclick = deleteRoster;
document.getElementById('roster-select').onchange = function() {
  if (this.value) loadRoster(this.value);
};

document.getElementById('export-rosters-btn').onclick = function() {
  const rosters = localStorage.getItem('rosters') || '{}';
  const blob = new Blob([rosters], {type: 'application/json'});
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
      if (typeof imported === 'object' && imported !== null) {
        let rosters = JSON.parse(localStorage.getItem('rosters') || '{}');
        rosters = {...rosters, ...imported};
        localStorage.setItem('rosters', JSON.stringify(rosters));
        updateRosterSelect();
        alert('Teams imported!');
      } else {
        alert('Invalid file format.');
      }
    } catch {
      alert('Failed to import teams.');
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
      const reader = new FileReader();
      reader.onload = function(evt) {
        sponsorLogos.push(evt.target.result);
        const img = document.createElement('img');
        img.src = evt.target.result;
        img.className = 'sponsor-logo-multi';
        logoPreview.appendChild(img);
        loadPlayers();
      };
      reader.readAsDataURL(file);
    });
  });
}

const jerseyUpload = document.getElementById('jersey-upload');
const removeJerseyBtn = document.getElementById('remove-jersey-img');
if (jerseyUpload) {
  jerseyUpload.addEventListener('change', function(e) {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function(evt) {
      jerseyImageDataUrl = evt.target.result;
      removeJerseyBtn.style.display = '';
      loadPlayers();
    };
    reader.readAsDataURL(file);
  });
}
if (removeJerseyBtn) {
  removeJerseyBtn.onclick = function() {
    jerseyImageDataUrl = null;
    removeJerseyBtn.style.display = 'none';
    loadPlayers();
  };
}

function applyFormation(formationKey) {
  // Use window.FORMATIONS for formation data
  const positions = window.FORMATIONS[formationKey];
  if (!positions) return;
  const field = document.querySelector('.field');
  const width = field.offsetWidth || 600;
  const height = field.offsetHeight || 600;
  for (let i = 0; i < lineup.length; i++) {
    if (positions[i]) {
      lineup[i].x = (positions[i].x / 100) * width;
      lineup[i].y = (positions[i].y / 100) * height;
    }
  }
  loadPlayers();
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

function setupFormationRadios() {
  document.querySelectorAll('input[name="formation"]').forEach(radio => {
    radio.addEventListener('change', function() {
      applyFormation(this.value);
      localStorage.setItem('selectedFormation', this.value);
    });
  });
}

// --- main.js ---
// Main entry point, window.onload, and initialization

window.onload = () => {
  loadPlayers();
  setupFieldStyleRadios();
  setupFormationRadios();
  document.getElementById('save-lineup-btn').onclick = saveLineup;
  document.getElementById('load-lineup-btn').onclick = loadLineup;
  const savedFormation = localStorage.getItem('selectedFormation') || '442';
  document.querySelectorAll('input[name="formation"]').forEach(radio => {
    radio.checked = (radio.value === savedFormation);
  });
  applyFormation(savedFormation);
  updateRosterSelect();
};
