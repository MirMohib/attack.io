(function (global) {
  const StateIO = (global.StateIO = global.StateIO || {});

  const DIFFICULTY = {
    easy: { aiInterval: 2.3, growthRate: 1.5, passChance: 0.3 },
    normal: { aiInterval: 1.35, growthRate: 1.85, passChance: 0.1 },
    hard: { aiInterval: 0.8, growthRate: 2.1, passChance: 0.0 },
  };

  class GameEngine {
    constructor(mapId = 'europe', difficulty = 'normal', upgrades = { startUnits: 0, regenSpeed: 0 }) {
      this.mapId = mapId;
      this.difficulty = difficulty;
      this.upgrades = upgrades;
      this.speedMultiplier = 1;
      this.reset(mapId, difficulty, upgrades);
    }

    reset(mapId = this.mapId, difficulty = this.difficulty, upgrades = this.upgrades) {
      this.mapId = mapId;
      this.difficulty = difficulty;
      this.upgrades = upgrades || { startUnits: 0, regenSpeed: 0 };
      this.map = StateIO.getMap(mapId);
      this.regions = this.map.regions;
      this.regionById = new Map(this.regions.map((r) => [r.id, r]));
      this.streams = [];
      this.units = [];
      this.growthAccum = 0;
      this.aiAccum = 0;
      this.status = 'playing'; // 'playing' | 'victory' | 'defeat'
      this.onResult = null;
      this.onHudUpdate = null;

      // Apply Starting Units upgrade to player's base region(s)
      for (const r of this.regions) {
        r._growth = 0;
        r.combatPauseTimer = 0;
        if (r.owner === 'player') {
          r.troops += (this.upgrades.startUnits || 0) * 5;
        }
      }
    }

    getRegionAt(x, y) {
      // Check hub circles first for forgiving hit-testing, then polygon point-in-poly
      for (let i = this.regions.length - 1; i >= 0; i--) {
        const r = this.regions[i];
        const dx = x - r.center[0];
        const dy = y - r.center[1];
        if (dx * dx + dy * dy <= 28 * 28) return r;
      }
      for (let i = this.regions.length - 1; i >= 0; i--) {
        const r = this.regions[i];
        if (pointInPolygon(x, y, r.polygon)) return r;
      }
      return null;
    }

    dispatchTroops(fromId, toId) {
      if (this.status !== 'playing') return false;
      if (fromId === toId) return false;
      const from = this.regionById.get(fromId);
      const to = this.regionById.get(toId);
      if (!from || !to) return false;
      if (from.owner === 'neutral' || from.troops < 2) return false;

      const sendCount = Math.max(1, Math.floor(from.troops * 0.5));
      from.troops -= sendCount;

      const dx = to.center[0] - from.center[0];
      const dy = to.center[1] - from.center[1];
      const dist = Math.hypot(dx, dy) || 1;
      const nx = dx / dist;
      const ny = dy / dist;
      const perpX = -ny;
      const perpY = nx;

      this.streams.push({
        owner: from.owner,
        fromId: from.id,
        fromCenter: from.center,
        toId: to.id,
        toCenter: to.center,
        nx,
        ny,
        perpX,
        perpY,
        dist,
        remaining: sendCount,
        emitTimer: 0,
        laneIndex: 0,
      });
      from.combatPauseTimer = 0.65;

      if (from.owner === 'player') {
        StateIO.audio.playLaunch();
      }
      return true;
    }

    update(rawDt) {
      if (this.status !== 'playing') return;
      const dt = Math.min(rawDt, 0.05) * this.speedMultiplier;
      const cfg = DIFFICULTY[this.difficulty] || DIFFICULTY.normal;

      // 1. Passive troop generation for non-neutral regions (pauses during combat/dispatch)
      const playerRegenMult = 1 + (this.upgrades.regenSpeed || 0) * 0.12;
      for (const r of this.regions) {
        if (r.capturePulse > 0) {
          r.capturePulse = Math.max(0, r.capturePulse - dt * 2.2);
        }
        if (r.combatPauseTimer > 0) {
          r.combatPauseTimer = Math.max(0, r.combatPauseTimer - dt);
          continue;
        }
        if (r.owner === 'neutral') continue;
        if (r.troops < r.maxTroops) {
          const rate = r.owner === 'player' ? cfg.growthRate * playerRegenMult : cfg.growthRate;
          r._growth += dt * rate;
          if (r._growth >= 1) {
            const add = Math.floor(r._growth);
            r._growth -= add;
            r.troops = Math.min(r.maxTroops, r.troops + add);
          }
        }
      }

      // 2. Emit marching soldier dots from active streams
      for (let i = this.streams.length - 1; i >= 0; i--) {
        const s = this.streams[i];
        const srcRegion = this.regionById.get(s.fromId);
        if (srcRegion) srcRegion.combatPauseTimer = Math.max(srcRegion.combatPauseTimer, 0.35);
        s.emitTimer -= dt;
        while (s.remaining > 0 && s.emitTimer <= 0) {
          // Emit a small row of up to 3 soldiers at once
          const batch = Math.min(3, s.remaining);
          for (let b = 0; b < batch; b++) {
            const laneOffset = (b - (batch - 1) / 2) * 8;
            this.units.push({
              owner: s.owner,
              toId: s.toId,
              x: s.fromCenter[0] + s.perpX * laneOffset,
              y: s.fromCenter[1] + s.perpY * laneOffset,
              nx: s.nx,
              ny: s.ny,
              targetX: s.toCenter[0],
              targetY: s.toCenter[1],
              remainingDist: s.dist,
              speed: 175,
              amount: 1,
            });
          }
          s.remaining -= batch;
          s.emitTimer += 0.065;
        }
        if (s.remaining <= 0) {
          this.streams.splice(i, 1);
        }
      }

      // 3. Move marching units and resolve arrivals
      for (let i = this.units.length - 1; i >= 0; i--) {
        const u = this.units[i];
        const step = u.speed * dt;
        u.x += u.nx * step;
        u.y += u.ny * step;
        u.remainingDist -= step;

        if (u.remainingDist <= 14) {
          this.resolveArrival(u);
          this.units.splice(i, 1);
        }
      }

      // 4. AI decision tick
      this.aiAccum += dt;
      if (this.aiAccum >= cfg.aiInterval) {
        this.aiAccum = 0;
        this.runAI(cfg);
      }

      // 5. Check win/loss
      this.checkOutcome();
    }

    resolveArrival(unit) {
      const target = this.regionById.get(unit.toId);
      if (!target) return;

      if (target.owner === unit.owner) {
        target.troops += unit.amount;
      } else {
        target.combatPauseTimer = 0.65;
        target.troops -= unit.amount;
        if (target.troops < 0) {
          const prevOwner = target.owner;
          target.owner = unit.owner;
          target.troops = Math.abs(target.troops);
          target.capturePulse = 1;
          target._growth = 0;
          if (unit.owner === 'player' || prevOwner === 'player') {
            StateIO.audio.playCapture(unit.owner === 'player');
          }
        }
      }
    }

    runAI(cfg) {
      const factions = ['red', 'green', 'purple'];
      for (const faction of factions) {
        if (Math.random() < cfg.passChance) continue;

        const owned = this.regions.filter((r) => r.owner === faction && r.troops >= 12);
        if (owned.length === 0) continue;

        // Sort owned by troops descending
        owned.sort((a, b) => b.troops - a.troops);
        const attacker = owned[0];
        const sendable = Math.floor(attacker.troops * 0.5);

        let bestTarget = null;
        let bestScore = -Infinity;

        for (const candidate of this.regions) {
          if (candidate.id === attacker.id) continue;
          const dist = Math.hypot(
            candidate.center[0] - attacker.center[0],
            candidate.center[1] - attacker.center[1]
          );

          if (candidate.owner !== faction) {
            // Attack evaluation: prefer close, weak targets we can capture
            const margin = sendable - candidate.troops;
            if (margin < -4 && this.difficulty !== 'hard') continue;
            if (margin < -8) continue;
            const ownerBonus = candidate.owner === 'neutral' ? 15 : 22;
            const score = margin * 2.2 + ownerBonus - dist * 0.08;
            if (score > bestScore) {
              bestScore = score;
              bestTarget = candidate;
            }
          } else if (candidate.troops < 14 && attacker.troops > 45) {
            // Reinforce weak friendly frontline
            const score = (attacker.troops - candidate.troops) * 0.4 - dist * 0.05;
            if (score > bestScore) {
              bestScore = score;
              bestTarget = candidate;
            }
          }
        }

        if (bestTarget && bestScore > -10) {
          this.dispatchTroops(attacker.id, bestTarget.id);
        }
      }
    }

    checkOutcome() {
      let playerRegions = 0;
      let enemyRegions = 0;
      for (const r of this.regions) {
        if (r.owner === 'player') playerRegions++;
        else if (r.owner !== 'neutral') enemyRegions++;
      }

      const enemyUnits =
        this.units.some((u) => u.owner !== 'player' && u.owner !== 'neutral') ||
        this.streams.some((s) => s.owner !== 'player' && s.owner !== 'neutral');

      // NamuWiki rule: Victory when all rival enemy nations are completely eliminated
      if (playerRegions > 0 && enemyRegions === 0 && !enemyUnits) {
        this.status = 'victory';
        StateIO.audio.playVictory();
        if (this.onResult) this.onResult('victory');
        return;
      }

      const playerUnits =
        this.units.some((u) => u.owner === 'player') ||
        this.streams.some((s) => s.owner === 'player');

      if (playerRegions === 0 && !playerUnits) {
        this.status = 'defeat';
        StateIO.audio.playDefeat();
        if (this.onResult) this.onResult('defeat');
      }
    }

    getPowerBreakdown() {
      const counts = { player: 0, red: 0, green: 0, purple: 0, neutral: 0 };
      for (const r of this.regions) {
        counts[r.owner] = (counts[r.owner] || 0) + 1;
      }
      return {
        total: this.regions.length,
        counts,
      };
    }
  }

  function pointInPolygon(x, y, poly) {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const xi = poly[i][0];
      const yi = poly[i][1];
      const xj = poly[j][0];
      const yj = poly[j][1];
      const intersect =
        yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-9) + xi;
      if (intersect) inside = !inside;
    }
    return inside;
  }

  StateIO.GameEngine = GameEngine;
})(window);
