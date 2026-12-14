(function (global) {
  const StateIO = global.StateIO;

  const canvas = document.getElementById('game-canvas');
  const powerBar = document.getElementById('power-bar');
  const statusText = document.getElementById('status-text');
  const mapBadge = document.getElementById('map-badge');
  const hintBanner = document.getElementById('hint-banner');

  const btnMenu = document.getElementById('btn-menu');
  const btnSpeed = document.getElementById('btn-speed');
  const btnRestart = document.getElementById('btn-restart');
  const btnHelp = document.getElementById('btn-help');
  const btnSound = document.getElementById('btn-sound');
  const iconSoundOn = document.getElementById('icon-sound-on');
  const iconSoundOff = document.getElementById('icon-sound-off');
  const btnFullscreen = document.getElementById('btn-fullscreen');

  const menuDialog = document.getElementById('menu-dialog');
  const resultDialog = document.getElementById('result-dialog');
  const helpDialog = document.getElementById('help-dialog');

  const mapChoices = document.getElementById('map-choices');
  const diffChoices = document.getElementById('diff-choices');
  const btnStartMatch = document.getElementById('btn-start-match');

  const resultBadge = document.getElementById('result-badge');
  const resultTitle = document.getElementById('result-title');
  const resultSubtitle = document.getElementById('result-subtitle');
  const btnResultMenu = document.getElementById('btn-result-menu');
  const btnResultReplay = document.getElementById('btn-result-replay');

  let selectedMap = 'europe';
  let selectedDiff = 'normal';
  let hasAttackedOnce = false;

  const engine = new StateIO.GameEngine(selectedMap, selectedDiff);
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

  function updateMapBadge() {
    mapBadge.textContent = `${engine.map.name} • ${capitalize(engine.difficulty)}`;
  }

  function updateHud() {
    const { total, counts } = engine.getPowerBreakdown();
    statusText.textContent = `States: ${counts.player} / ${total}`;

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

  function showResult(outcome) {
    if (outcome === 'victory') {
      resultBadge.textContent = '★';
      resultBadge.classList.remove('defeat');
      resultTitle.textContent = 'Victory!';
      resultSubtitle.textContent = `You conquered all ${engine.regions.length} states on ${engine.map.name}.`;
    } else {
      resultBadge.textContent = '✕';
      resultBadge.classList.add('defeat');
      resultTitle.textContent = 'Defeat';
      resultSubtitle.textContent = 'Your forces were eliminated. Try another strategy!';
    }
    if (!resultDialog.open) {
      resultDialog.showModal();
    }
  }

  engine.onResult = showResult;

  function startNewMatch(mapId = selectedMap, diff = selectedDiff) {
    interaction.active = false;
    interaction.selectedIds = [];
    interaction.hoverId = null;
    interaction.pointerPos = null;
    canvas.classList.remove('dragging');
    engine.reset(mapId, diff);
    updateMapBadge();
    updateHud();
  }

  // Pointer input (mouse + touch)
  canvas.addEventListener('pointerdown', (e) => {
    if (engine.status !== 'playing') return;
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

    // Sweeping over another owned player territory adds it to multi-attack selection
    if (region && region.owner === 'player' && !interaction.selectedIds.includes(region.id)) {
      interaction.selectedIds.push(region.id);
    }
  });

  function finishDrag() {
    if (!interaction.active) return;
    const targetId = interaction.hoverId;
    if (targetId) {
      let dispatched = false;
      for (const srcId of interaction.selectedIds) {
        if (srcId !== targetId && engine.dispatchTroops(srcId, targetId)) {
          dispatched = true;
        }
      }
      if (dispatched && !hasAttackedOnce) {
        hasAttackedOnce = true;
        hintBanner.classList.add('fade-out');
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

  // HUD Controls
  btnMenu.addEventListener('click', () => menuDialog.showModal());
  btnHelp.addEventListener('click', () => helpDialog.showModal());

  btnRestart.addEventListener('click', () => startNewMatch());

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

  // Menu dialog choices
  mapChoices.addEventListener('click', (e) => {
    const card = e.target.closest('.choice-card');
    if (!card) return;
    selectedMap = card.dataset.map;
    for (const el of mapChoices.querySelectorAll('.choice-card')) {
      el.classList.toggle('active', el === card);
    }
  });

  diffChoices.addEventListener('click', (e) => {
    const btn = e.target.closest('.seg-btn');
    if (!btn) return;
    selectedDiff = btn.dataset.diff;
    for (const el of diffChoices.querySelectorAll('.seg-btn')) {
      el.classList.toggle('active', el === btn);
    }
  });

  btnStartMatch.addEventListener('click', () => {
    menuDialog.close('start');
    startNewMatch(selectedMap, selectedDiff);
  });

  btnResultReplay.addEventListener('click', () => {
    resultDialog.close('replay');
    startNewMatch();
  });

  btnResultMenu.addEventListener('click', () => {
    resultDialog.close('menu');
    menuDialog.showModal();
  });

  // Reset dialog.returnValue on close + light-dismiss fallback for browsers lacking closedby
  for (const dlg of [menuDialog, resultDialog, helpDialog]) {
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

  // Main loop
  let lastTime = performance.now();
  let hudAccum = 0;

  function frame(now) {
    const dt = (now - lastTime) / 1000;
    lastTime = now;

    if (!menuDialog.open && !helpDialog.open) {
      engine.update(dt);
    }
    renderer.render(engine, interaction);

    hudAccum += dt;
    if (hudAccum >= 0.15) {
      hudAccum = 0;
      updateHud();
    }

    requestAnimationFrame(frame);
  }

  global.addEventListener('resize', () => renderer.resize());
  renderer.resize();
  updateMapBadge();
  updateHud();
  requestAnimationFrame(frame);
})(window);
