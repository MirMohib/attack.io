(function (global) {
  const StateIO = global.StateIO;

  const viewHome = document.getElementById('view-home');
  const viewMaps = document.getElementById('view-maps');
  const viewUpgrades = document.getElementById('view-upgrades');
  const viewGame = document.getElementById('view-game');

  const statWins = document.getElementById('stat-wins');
  const statCoins = document.getElementById('stat-coins');
  const homeDiffChoices = document.getElementById('home-diff-choices');
  const btnQuickPlay = document.getElementById('btn-quick-play');
  const btnOpenMaps = document.getElementById('btn-open-maps');
  const btnOpenUpgrades = document.getElementById('btn-open-upgrades');

  const btnMapsBack = document.getElementById('btn-maps-back');
  const mapGrid = document.getElementById('map-grid');

  const btnUpgradesBack = document.getElementById('btn-upgrades-back');
  const upgradesCoins = document.getElementById('upgrades-coins');
  const upgStartDesc = document.getElementById('upg-start-desc');
  const upgRegenDesc = document.getElementById('upg-regen-desc');
  const btnUpgStart = document.getElementById('btn-upg-start');
  const btnUpgRegen = document.getElementById('btn-upg-regen');

  const canvas = document.getElementById('game-canvas');
  const powerBar = document.getElementById('power-bar');
  const statusText = document.getElementById('status-text');
  const mapBadge = document.getElementById('map-badge');

  const btnBackHome = document.getElementById('btn-back-home');
  const btnSpeed = document.getElementById('btn-speed');
  const btnRestart = document.getElementById('btn-restart');
  const btnHelp = document.getElementById('btn-help');
  const btnSound = document.getElementById('btn-sound');
  const iconSoundOn = document.getElementById('icon-sound-on');
  const iconSoundOff = document.getElementById('icon-sound-off');
  const btnFullscreen = document.getElementById('btn-fullscreen');

  const resultDialog = document.getElementById('result-dialog');
  const helpDialog = document.getElementById('help-dialog');
  const resultBadge = document.getElementById('result-badge');
  const resultTitle = document.getElementById('result-title');
  const resultSubtitle = document.getElementById('result-subtitle');
  const btnResultMaps = document.getElementById('btn-result-maps');
  const btnResultReplay = document.getElementById('btn-result-replay');

  let selectedMap = 'europe';
  let selectedDiff = 'normal';
  let activeView = 'home';
  let wins = Number(localStorage.getItem('stateio_wins') || 0);
  let coins = Number(localStorage.getItem('stateio_coins') || 0);
  const upgrades = {
    startUnits: Number(localStorage.getItem('stateio_upg_start') || 0),
    regenSpeed: Number(localStorage.getItem('stateio_upg_regen') || 0),
  };

  const engine = new StateIO.GameEngine(selectedMap, selectedDiff, upgrades);
  const renderer = new StateIO.GameRenderer(canvas);

  const interaction = {
    active: false,
    selectedIds: [],
    hoverId: null,
    pointerPos: null,
  };

  function capitalize(s) {
    return s.charAt(0).toUpperCase() + s.slice(1);
  }

  function upgradeCost(level) {
    return 50 + level * 40;
  }

  function refreshHomeStats() {
    statWins.textContent = String(wins);
    statCoins.textContent = String(coins);
    upgradesCoins.textContent = `${coins} Coins`;

    const startCost = upgradeCost(upgrades.startUnits);
    upgStartDesc.textContent = `Lv ${upgrades.startUnits} (+${upgrades.startUnits * 5} base troops)`;
    btnUpgStart.textContent = `${startCost}`;
    btnUpgStart.disabled = coins < startCost;

    const regenCost = upgradeCost(upgrades.regenSpeed);
    upgRegenDesc.textContent = `Lv ${upgrades.regenSpeed} (+${upgrades.regenSpeed * 12}% growth)`;
    btnUpgRegen.textContent = `${regenCost}`;
    btnUpgRegen.disabled = coins < regenCost;
  }

  function showWindow(name) {
    activeView = name;
    viewHome.hidden = name !== 'home';
    viewMaps.hidden = name !== 'maps';
    viewUpgrades.hidden = name !== 'upgrades';
    viewGame.hidden = name !== 'game';

    if (name === 'game') {
      renderer.resize();
    }
  }

  function updateMapBadge() {
    mapBadge.textContent = `${engine.map.name} • ${capitalize(engine.difficulty)}`;
  }

  function updateHud() {
    const { total, counts } = engine.getPowerBreakdown();
    statusText.textContent = `${counts.player} / ${total}`;

    const order = ['player', 'red', 'green', 'purple', 'neutral'];
    powerBar.innerHTML = '';
    for (const key of order) {
      const count = counts[key] || 0;
      if (count <= 0) continue;
      const seg = document.createElement('div');
      seg.className = 'power-segment';
      seg.style.width = `${(count / total) * 100}%`;
      seg.style.backgroundColor = StateIO.FACTIONS[key].fill;
      powerBar.appendChild(seg);
    }
  }

  function startBattle(mapId = selectedMap, diff = selectedDiff) {
    selectedMap = mapId;
    selectedDiff = diff;
    interaction.active = false;
    interaction.selectedIds = [];
    interaction.hoverId = null;
    interaction.pointerPos = null;
    canvas.classList.remove('dragging');
    engine.reset(mapId, diff, upgrades);
    updateMapBadge();
    updateHud();
    showWindow('game');
  }

  engine.onResult = (outcome) => {
    const rewardByDiff = { easy: 100, normal: 150, hard: 220 };
    if (outcome === 'victory') {
      const reward = rewardByDiff[engine.difficulty] || 150;
      wins += 1;
      coins += reward;
      localStorage.setItem('stateio_wins', String(wins));
      localStorage.setItem('stateio_coins', String(coins));
      refreshHomeStats();
      resultBadge.textContent = '★';
      resultBadge.classList.remove('defeat');
      resultTitle.textContent = 'Victory!';
      resultSubtitle.textContent = `All rival nations eliminated! +${reward} coins.`;
    } else {
      coins += 25;
      localStorage.setItem('stateio_coins', String(coins));
      refreshHomeStats();
      resultBadge.textContent = '✕';
      resultBadge.classList.add('defeat');
      resultTitle.textContent = 'Defeat';
      resultSubtitle.textContent = 'Your forces were eliminated. +25 coins.';
    }
    if (!resultDialog.open) {
      resultDialog.showModal();
    }
  };

  // Home Window Events
  homeDiffChoices.addEventListener('click', (e) => {
    const btn = e.target.closest('.pill-choice');
    if (!btn) return;
    selectedDiff = btn.dataset.diff;
    for (const el of homeDiffChoices.querySelectorAll('.pill-choice')) {
      el.classList.toggle('active', el === btn);
    }
    refreshHomeStats();
  });

  btnQuickPlay.addEventListener('click', () => startBattle(selectedMap, selectedDiff));
  btnOpenMaps.addEventListener('click', () => showWindow('maps'));
  btnOpenUpgrades.addEventListener('click', () => {
    refreshHomeStats();
    showWindow('upgrades');
  });

  // Upgrades Window Events
  btnUpgradesBack.addEventListener('click', () => showWindow('home'));
  btnUpgStart.addEventListener('click', () => {
    const cost = upgradeCost(upgrades.startUnits);
    if (coins < cost) return;
    coins -= cost;
    upgrades.startUnits += 1;
    localStorage.setItem('stateio_coins', String(coins));
    localStorage.setItem('stateio_upg_start', String(upgrades.startUnits));
    refreshHomeStats();
  });
  btnUpgRegen.addEventListener('click', () => {
    const cost = upgradeCost(upgrades.regenSpeed);
    if (coins < cost) return;
    coins -= cost;
    upgrades.regenSpeed += 1;
    localStorage.setItem('stateio_coins', String(coins));
    localStorage.setItem('stateio_upg_regen', String(upgrades.regenSpeed));
    refreshHomeStats();
  });

  // Maps Window Events
  btnMapsBack.addEventListener('click', () => showWindow('home'));

  mapGrid.addEventListener('click', (e) => {
    const card = e.target.closest('.map-card');
    if (!card) return;
    selectedMap = card.dataset.map;
    for (const el of mapGrid.querySelectorAll('.map-card')) {
      el.classList.toggle('active', el === card);
    }
    startBattle(selectedMap, selectedDiff);
  });

  // Battle Window Pointer Controls
  canvas.addEventListener('pointerdown', (e) => {
    if (activeView !== 'game' || engine.status !== 'playing') return;
    canvas.setPointerCapture(e.pointerId);
    const [mx, my] = renderer.screenToMap(e.clientX, e.clientY);
    const region = engine.getRegionAt(mx, my);
    if (!region || region.owner !== 'player') return;

    interaction.active = true;
    interaction.selectedIds = [region.id];
    interaction.hoverId = region.id;
    interaction.pointerPos = [mx, my];
    canvas.classList.add('dragging');
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!interaction.active) return;
    const [mx, my] = renderer.screenToMap(e.clientX, e.clientY);
    interaction.pointerPos = [mx, my];
    const region = engine.getRegionAt(mx, my);
    interaction.hoverId = region ? region.id : null;

    if (region && region.owner === 'player' && !interaction.selectedIds.includes(region.id)) {
      interaction.selectedIds.push(region.id);
    }
  });

  function finishDrag() {
    if (!interaction.active) return;
    const targetId = interaction.hoverId;
    if (targetId) {
      for (const srcId of interaction.selectedIds) {
        if (srcId !== targetId) {
          engine.dispatchTroops(srcId, targetId);
        }
      }
    }
    interaction.active = false;
    interaction.selectedIds = [];
    interaction.hoverId = null;
    interaction.pointerPos = null;
    canvas.classList.remove('dragging');
  }

  canvas.addEventListener('pointerup', finishDrag);
  canvas.addEventListener('pointercancel', finishDrag);

  // Battle HUD Controls
  btnBackHome.addEventListener('click', () => showWindow('home'));
  btnRestart.addEventListener('click', () => startBattle(selectedMap, selectedDiff));
  btnHelp.addEventListener('click', () => helpDialog.showModal());

  btnSpeed.addEventListener('click', () => {
    engine.speedMultiplier = engine.speedMultiplier === 1 ? 2 : 1;
    const isFast = engine.speedMultiplier === 2;
    btnSpeed.textContent = `${engine.speedMultiplier}x`;
    btnSpeed.setAttribute('aria-pressed', String(isFast));
  });

  btnSound.addEventListener('click', () => {
    StateIO.audio.enabled = !StateIO.audio.enabled;
    const on = StateIO.audio.enabled;
    btnSound.setAttribute('aria-pressed', String(on));
    iconSoundOn.classList.toggle('hidden', !on);
    iconSoundOff.classList.toggle('hidden', on);
  });

  btnFullscreen.addEventListener('click', () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  });

  // Result Dialog Controls
  btnResultReplay.addEventListener('click', () => {
    resultDialog.close('replay');
    startBattle(selectedMap, selectedDiff);
  });

  btnResultMaps.addEventListener('click', () => {
    resultDialog.close('maps');
    showWindow('maps');
  });

  for (const dlg of [resultDialog, helpDialog]) {
    dlg.addEventListener('close', () => {
      dlg.returnValue = '';
    });
  }

  if (!('closedBy' in HTMLDialogElement.prototype)) {
    const outside = (e, dialog) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    for (const dialog of document.querySelectorAll('dialog[closedby="any"]')) {
      let pressedOutside = false;
      dialog.addEventListener('pointerdown', (e) => {
        pressedOutside = outside(e, dialog);
      });
      dialog.addEventListener('pointerup', (e) => {
        if (pressedOutside && outside(e, dialog)) dialog.close();
      });
    }
  }

  // Main Loop
  let lastTime = performance.now();
  let hudAccum = 0;

  function frame(now) {
    const dt = (now - lastTime) / 1000;
    lastTime = now;

    if (activeView === 'game' && !helpDialog.open && !resultDialog.open) {
      engine.update(dt);
      renderer.render(engine, interaction);

      hudAccum += dt;
      if (hudAccum >= 0.15) {
        hudAccum = 0;
        updateHud();
      }
    }

    requestAnimationFrame(frame);
  }

  global.addEventListener('resize', () => {
    if (activeView === 'game') renderer.resize();
  });

  refreshHomeStats();
  showWindow('home');
  requestAnimationFrame(frame);
})(window);
