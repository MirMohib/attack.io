(function (global) {
  const StateIO = global.StateIO;

  const viewHome = document.getElementById('view-home');
  const viewShop = document.getElementById('view-shop');
  const viewGame = document.getElementById('view-game');

  const homeLevelLabel = document.getElementById('home-level-label');
  const captureTrack = document.getElementById('capture-track');
  const homeCoins = document.getElementById('home-coins');
  const previewCanvas = document.getElementById('preview-canvas');
  const btnOpenShop = document.getElementById('btn-open-shop');
  const btnTapPlay = document.getElementById('btn-tap-play');

  const statStartUnits = document.getElementById('stat-start-units');
  const statProduceSpeed = document.getElementById('stat-produce-speed');
  const statOfflineRate = document.getElementById('stat-offline-rate');
  const lvlStart = document.getElementById('lvl-start');
  const lvlRegen = document.getElementById('lvl-regen');
  const lvlOffline = document.getElementById('lvl-offline');
  const costStart = document.getElementById('cost-start');
  const costRegen = document.getElementById('cost-regen');
  const costOffline = document.getElementById('cost-offline');
  const cardUpgStart = document.getElementById('card-upg-start');
  const cardUpgRegen = document.getElementById('card-upg-regen');
  const cardUpgOffline = document.getElementById('card-upg-offline');

  const btnShopBack = document.getElementById('btn-shop-back');
  const shopCoins = document.getElementById('shop-coins');
  const shopPreviewCanvas = document.getElementById('shop-preview-canvas');
  const shopTabs = document.querySelector('.shop-tabs');
  const shopGrid = document.getElementById('shop-grid');

  const canvas = document.getElementById('game-canvas');
  const powerBar = document.getElementById('power-bar');
  const btnBackHome = document.getElementById('btn-back-home');
  const btnRestart = document.getElementById('btn-restart');
  const btnSound = document.getElementById('btn-sound');
  const iconSoundOn = document.getElementById('icon-sound-on');
  const iconSoundOff = document.getElementById('icon-sound-off');
  const btnTheatre = document.getElementById('btn-theatre');
  const btnFullscreen = document.getElementById('btn-fullscreen');
  const playableShell = document.getElementById('playable-shell');
  const ytHighScore = document.getElementById('yt-high-score');

  const resultDialog = document.getElementById('result-dialog');
  const resultBadge = document.getElementById('result-badge');
  const resultTitle = document.getElementById('result-title');
  const resultSubtitle = document.getElementById('result-subtitle');
  const btnResultHome = document.getElementById('btn-result-home');
  const btnResultNext = document.getElementById('btn-result-next');

  const btnOpenMod = document.getElementById('btn-open-mod');
  const modDialog = document.getElementById('mod-dialog');
  const modAdd1k = document.getElementById('mod-add-1k');
  const modAdd10k = document.getElementById('mod-add-10k');
  const modUnlockAll = document.getElementById('mod-unlock-all');
  const modBoostUpg = document.getElementById('mod-boost-upg');
  const modNextLvl = document.getElementById('mod-next-lvl');
  const modResetSave = document.getElementById('mod-reset-save');

  // Persistent Player State
  let level = Number(localStorage.getItem('stateio_level') || 1);
  let coins = Number(localStorage.getItem('stateio_coins') || 120);
  const upgrades = {
    startUnits: Number(localStorage.getItem('stateio_upg_start') || 0),
    regenSpeed: Number(localStorage.getItem('stateio_upg_regen') || 0),
    offline: Number(localStorage.getItem('stateio_upg_offline') || 0),
  };

  const defaultCustom = {
    building: 'clover',
    fighter: 'dot',
    color: 'blue',
    unlocked: ['building:clover', 'building:circle', 'fighter:dot', 'color:blue'],
  };
  let custom;
  try {
    custom = JSON.parse(localStorage.getItem('stateio_custom') || 'null') || defaultCustom;
  } catch {
    custom = defaultCustom;
  }

  // Grant offline earnings on startup
  const lastVisit = Number(localStorage.getItem('stateio_last_visit') || Date.now());
  const elapsedHrs = Math.min(8, Math.max(0, (Date.now() - lastVisit) / 3600000));
  const offlineRate = 120 + upgrades.offline * 80;
  const offlineEarned = Math.floor(elapsedHrs * offlineRate);
  if (offlineEarned > 0) {
    coins += offlineEarned;
    localStorage.setItem('stateio_coins', String(coins));
  }
  localStorage.setItem('stateio_last_visit', String(Date.now()));

  const SHOP_CATALOG = {
    building: [
      { id: 'circle', label: 'Circle', glyph: '●', cost: 0 },
      { id: 'clover', label: 'Clover', glyph: '✿', cost: 0 },
      { id: 'hex', label: 'Hexagon', glyph: '⬢', cost: 150 },
      { id: 'square', label: 'Square', glyph: '■', cost: 250 },
      { id: 'gear', label: 'Gear', glyph: '⚙', cost: 350 },
      { id: 'diamond', label: 'Diamond', glyph: '◆', cost: 500 },
    ],
    fighter: [
      { id: 'dot', label: 'Orb', glyph: '●', cost: 0 },
      { id: 'chevron', label: 'Arrow', glyph: '➤', cost: 200 },
      { id: 'diamond', label: 'Spark', glyph: '◆', cost: 400 },
    ],
    color: [
      { id: 'blue', label: 'Cobalt', color: '#60a5fa', cost: 0 },
      { id: 'teal', label: 'Teal', color: '#2dd4bf', cost: 150 },
      { id: 'indigo', label: 'Indigo', color: '#818cf8', cost: 250 },
      { id: 'sky', label: 'Sky', color: '#38bdf8', cost: 300 },
      { id: 'rose', label: 'Rose', color: '#fb7185', cost: 400 },
      { id: 'emerald', label: 'Emerald', color: '#34d399', cost: 500 },
    ],
  };

  let activeView = 'home';
  let activeShopTab = 'building';

  const engine = new StateIO.GameEngine(level, upgrades);
  const renderer = new StateIO.GameRenderer(canvas);
  const previewRenderer = new StateIO.GameRenderer(previewCanvas);
  renderer.setCustom(custom);
  previewRenderer.setCustom(custom);

  const interaction = {
    active: false,
    selectedIds: [],
    hoverId: null,
    lastEnteredId: null,
    pointerPos: null,
  };

  function upgradeCost(lvl) {
    return 50 + lvl * 45;
  }

  function saveState() {
    localStorage.setItem('stateio_level', String(level));
    localStorage.setItem('stateio_coins', String(coins));
    localStorage.setItem('stateio_upg_start', String(upgrades.startUnits));
    localStorage.setItem('stateio_upg_regen', String(upgrades.regenSpeed));
    localStorage.setItem('stateio_upg_offline', String(upgrades.offline));
    localStorage.setItem('stateio_custom', JSON.stringify(custom));
    localStorage.setItem('stateio_last_visit', String(Date.now()));
  }

  function refreshHomeUI() {
    homeLevelLabel.textContent = `LEVEL ${level}`;
    ytHighScore.textContent = String(level);
    homeCoins.textContent = String(coins);
    shopCoins.textContent = String(coins);

    const progress = ((level - 1) % 4) + 1;
    const segs = captureTrack.querySelectorAll('.cap-seg');
    segs.forEach((seg, idx) => {
      seg.classList.toggle('filled', idx < progress);
    });

    // Upgrade card stats
    statStartUnits.textContent = String(58 + upgrades.startUnits * 5);
    statProduceSpeed.textContent = (1.85 * (1 + upgrades.regenSpeed * 0.12)).toFixed(2);
    statOfflineRate.textContent = String(120 + upgrades.offline * 80);

    lvlStart.textContent = `LVL ${upgrades.startUnits + 1}`;
    lvlRegen.textContent = `LVL ${upgrades.regenSpeed + 1}`;
    lvlOffline.textContent = `LVL ${upgrades.offline + 1}`;

    const c1 = upgradeCost(upgrades.startUnits);
    const c2 = upgradeCost(upgrades.regenSpeed);
    const c3 = upgradeCost(upgrades.offline);

    costStart.textContent = String(c1);
    costRegen.textContent = String(c2);
    costOffline.textContent = String(c3);

    cardUpgStart.disabled = coins < c1;
    cardUpgRegen.disabled = coins < c2;
    cardUpgOffline.disabled = coins < c3;

    if (activeView === 'home') {
      engine.reset(level, upgrades);
      previewRenderer.setCustom(custom);
      previewRenderer.resize();
      previewRenderer.render(engine, null);
    }
  }

  function renderShop() {
    shopCoins.textContent = String(coins);
    renderer.renderShopPreview(shopPreviewCanvas, custom);
    shopGrid.innerHTML = '';

    const items = SHOP_CATALOG[activeShopTab] || [];
    for (const item of items) {
      const key = `${activeShopTab}:${item.id}`;
      const unlocked = item.cost === 0 || custom.unlocked.includes(key);
      const equipped = custom[activeShopTab] === item.id;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `shop-item${equipped ? ' equipped' : ''}`;
      if (item.color) {
        btn.style.background = item.color;
      }

      if (item.glyph) {
        const g = document.createElement('span');
        g.className = 'shop-item-glyph';
        g.textContent = item.glyph;
        g.style.color = (StateIO.PLAYER_COLORS[custom.color] || StateIO.PLAYER_COLORS.blue).fill;
        btn.appendChild(g);
      }

      if (equipped) {
        const chk = document.createElement('span');
        chk.className = 'shop-item-check';
        chk.textContent = '✓';
        btn.appendChild(chk);
      } else if (!unlocked) {
        const price = document.createElement('span');
        price.className = 'shop-item-price';
        price.innerHTML = `<span class="coin-sm" aria-hidden="true"></span> ${item.cost}`;
        btn.appendChild(price);
      }

      btn.addEventListener('click', () => {
        if (unlocked) {
          custom[activeShopTab] = item.id;
        } else if (coins >= item.cost) {
          coins -= item.cost;
          custom.unlocked.push(key);
          custom[activeShopTab] = item.id;
          StateIO.audio.playCapture(true);
        } else {
          return;
        }
        saveState();
        renderer.setCustom(custom);
        previewRenderer.setCustom(custom);
        renderShop();
      });

      shopGrid.appendChild(btn);
    }
  }

  function showWindow(name) {
    activeView = name;
    viewHome.hidden = name !== 'home';
    viewShop.hidden = name !== 'shop';
    viewGame.hidden = name !== 'game';

    if (name === 'home') {
      refreshHomeUI();
    } else if (name === 'shop') {
      renderShop();
    } else if (name === 'game') {
      renderer.resize();
    }
  }

  function updateHud() {
    const { total, counts } = engine.getPowerBreakdown();
    const order = ['player', 'red', 'green', 'purple', 'neutral'];
    powerBar.innerHTML = '';
    for (const key of order) {
      const count = counts[key] || 0;
      if (count <= 0) continue;
      const seg = document.createElement('div');
      seg.className = 'power-segment';
      seg.style.width = `${(count / total) * 100}%`;
      seg.style.backgroundColor = renderer.getFactionColors(key).fill;
      powerBar.appendChild(seg);
    }
  }

  function startBattle() {
    interaction.active = false;
    interaction.selectedIds = [];
    interaction.hoverId = null;
    interaction.lastEnteredId = null;
    interaction.pointerPos = null;
    canvas.classList.remove('dragging');
    engine.reset(level, upgrades);
    updateHud();
    showWindow('game');
  }

  engine.onResult = (outcome) => {
    if (outcome === 'victory') {
      const isChest = level % 4 === 0;
      const reward = 120 + level * 20 + (isChest ? 250 : 0);
      level += 1;
      coins += reward;
      saveState();
      resultBadge.textContent = isChest ? '🎁' : '★';
      resultBadge.classList.remove('defeat');
      resultTitle.textContent = isChest ? 'Chest Unlocked!' : 'Victory!';
      resultSubtitle.textContent = isChest
        ? `Level Chest bonus! +${reward} coins`
        : `Level cleared! +${reward} coins`;
      btnResultNext.textContent = 'Next Level';
    } else {
      coins += 25;
      saveState();
      resultBadge.textContent = '✕';
      resultBadge.classList.add('defeat');
      resultTitle.textContent = 'Defeat';
      resultSubtitle.textContent = 'Your forces were eliminated. +25 coins';
      btnResultNext.textContent = 'Retry';
    }
    if (!resultDialog.open) {
      resultDialog.showModal();
    }
  };

  // Home Events
  btnTapPlay.addEventListener('click', startBattle);
  btnOpenShop.addEventListener('click', () => showWindow('shop'));

  cardUpgStart.addEventListener('click', () => {
    const c = upgradeCost(upgrades.startUnits);
    if (coins < c) return;
    coins -= c;
    upgrades.startUnits += 1;
    saveState();
    refreshHomeUI();
  });

  cardUpgRegen.addEventListener('click', () => {
    const c = upgradeCost(upgrades.regenSpeed);
    if (coins < c) return;
    coins -= c;
    upgrades.regenSpeed += 1;
    saveState();
    refreshHomeUI();
  });

  cardUpgOffline.addEventListener('click', () => {
    const c = upgradeCost(upgrades.offline);
    if (coins < c) return;
    coins -= c;
    upgrades.offline += 1;
    saveState();
    refreshHomeUI();
  });

  // Shop Events
  btnShopBack.addEventListener('click', () => showWindow('home'));
  shopTabs.addEventListener('click', (e) => {
    const tab = e.target.closest('.shop-tab');
    if (!tab) return;
    activeShopTab = tab.dataset.tab;
    for (const el of shopTabs.querySelectorAll('.shop-tab')) {
      const isAct = el === tab;
      el.classList.toggle('active', isAct);
      el.setAttribute('aria-selected', String(isAct));
    }
    renderShop();
  });

  // Battle Pointer Controls
  canvas.addEventListener('pointerdown', (e) => {
    if (activeView !== 'game' || engine.status !== 'playing') return;
    canvas.setPointerCapture(e.pointerId);
    const [mx, my] = renderer.screenToMap(e.clientX, e.clientY);
    const region = engine.getRegionAt(mx, my);
    if (!region || region.owner !== 'player') return;

    interaction.active = true;
    interaction.selectedIds = [region.id];
    interaction.hoverId = region.id;
    interaction.lastEnteredId = region.id;
    interaction.pointerPos = [mx, my];
    canvas.classList.add('dragging');
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!interaction.active) return;
    const [mx, my] = renderer.screenToMap(e.clientX, e.clientY);
    interaction.pointerPos = [mx, my];
    const region = engine.getRegionAt(mx, my);
    const enteredId = region ? region.id : null;
    interaction.hoverId = enteredId;

    if (enteredId !== interaction.lastEnteredId) {
      interaction.lastEnteredId = enteredId;
      if (region && region.owner === 'player') {
        const idx = interaction.selectedIds.indexOf(region.id);
        if (idx === -1) {
          interaction.selectedIds.push(region.id);
        } else if (idx < interaction.selectedIds.length - 1) {
          // Backtracked to an earlier region: ungroup later regions
          interaction.selectedIds.length = idx + 1;
        } else if (interaction.selectedIds.length > 1) {
          // Re-entered the last-added region from outside: ungroup it
          interaction.selectedIds.pop();
        }
      }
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
    interaction.lastEnteredId = null;
    interaction.pointerPos = null;
    canvas.classList.remove('dragging');
  }

  canvas.addEventListener('pointerup', finishDrag);
  canvas.addEventListener('pointercancel', finishDrag);

  // Battle HUD Controls
  btnBackHome.addEventListener('click', () => {
    finishDrag();
    showWindow('home');
  });
  btnRestart.addEventListener('click', startBattle);

  btnSound.addEventListener('click', () => {
    StateIO.audio.enabled = !StateIO.audio.enabled;
    const on = StateIO.audio.enabled;
    btnSound.setAttribute('aria-pressed', String(on));
    iconSoundOn.classList.toggle('hidden', !on);
    iconSoundOff.classList.toggle('hidden', on);
  });

  btnTheatre.addEventListener('click', () => {
    const isTheatre = playableShell.classList.toggle('theatre');
    btnTheatre.setAttribute('aria-pressed', String(isTheatre));
    if (activeView === 'game') renderer.resize();
    else if (activeView === 'home') refreshHomeUI();
    else if (activeView === 'shop') renderShop();
  });

  btnFullscreen.addEventListener('click', () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  });

  // Result Dialog
  btnResultNext.addEventListener('click', () => {
    resultDialog.close('next');
    startBattle();
  });

  btnResultHome.addEventListener('click', () => {
    resultDialog.close('home');
    showWindow('home');
  });

  resultDialog.addEventListener('close', () => {
    resultDialog.returnValue = '';
  });

  // Mod Menu
  btnOpenMod.addEventListener('click', () => modDialog.showModal());

  modAdd1k.addEventListener('click', () => {
    coins += 1000;
    saveState();
    refreshHomeUI();
  });

  modAdd10k.addEventListener('click', () => {
    coins += 10000;
    saveState();
    refreshHomeUI();
  });

  modUnlockAll.addEventListener('click', () => {
    for (const [cat, items] of Object.entries(SHOP_CATALOG)) {
      for (const item of items) {
        const key = `${cat}:${item.id}`;
        if (!custom.unlocked.includes(key)) custom.unlocked.push(key);
      }
    }
    saveState();
    refreshHomeUI();
  });

  modBoostUpg.addEventListener('click', () => {
    upgrades.startUnits += 5;
    upgrades.regenSpeed += 5;
    upgrades.offline += 5;
    saveState();
    refreshHomeUI();
  });

  modNextLvl.addEventListener('click', () => {
    level += 1;
    saveState();
    refreshHomeUI();
  });

  modResetSave.addEventListener('click', () => {
    localStorage.clear();
    level = 1;
    coins = 120;
    upgrades.startUnits = 0;
    upgrades.regenSpeed = 0;
    upgrades.offline = 0;
    custom = {
      building: 'clover',
      fighter: 'dot',
      color: 'blue',
      unlocked: ['building:clover', 'building:circle', 'fighter:dot', 'color:blue'],
    };
    renderer.setCustom(custom);
    previewRenderer.setCustom(custom);
    saveState();
    refreshHomeUI();
    modDialog.close();
  });

  modDialog.addEventListener('close', () => {
    modDialog.returnValue = '';
  });

  // Main Loop
  let lastTime = performance.now();
  let hudAccum = 0;

  function frame(now) {
    const dt = (now - lastTime) / 1000;
    lastTime = now;

    if (activeView === 'game' && !resultDialog.open) {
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
    else if (activeView === 'home') refreshHomeUI();
    else if (activeView === 'shop') renderShop();
  });

  showWindow('home');
  requestAnimationFrame(frame);
})(window);
