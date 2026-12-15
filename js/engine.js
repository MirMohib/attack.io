(function (global) {
  const StateIO = (global.StateIO = global.StateIO || {});

  class GameEngine {
    constructor(mapId = 'europe', level = 1, upgrades = { startUnits: 0, regenSpeed: 0 }) {
      this.mapId = mapId;
      this.level = level;
      this.upgrades = upgrades;
      this.speedMultiplier = 1;
      this.deployRatio = 1.0;
      this.onResult = null;
      this.reset(mapId, level, upgrades);
    }

    getLevelConfig() {
      const lvl = Math.max(1, this.level || 1);
      return {
        aiInterval: Math.max(1.35, 3.0 - (lvl - 1) * 0.14),
        growthRate: 1.85,
        aiGrowthRate: 1.2 + Math.min(0.85, (lvl - 1) * 0.075),
        passChance: Math.max(0.05, 0.32 - (lvl - 1) * 0.025),
        aiStartBonus: Math.min(36, (lvl - 1) * 3),
      };
    }

    reset(mapId = this.mapId, level = this.level, upgrades = this.upgrades) {
      this.mapId = mapId;
      this.level = level || 1;
      this.upgrades = upgrades || { startUnits: 0, regenSpeed: 0 };
      this.map = StateIO.getMap(mapId);
      this.regions = this.map.regions;
      this.regionById = new Map(this.regions.map((r) => [r.id, r]));
      this.streams = [];
      this.units = [];
      this.particles = [];
      this.growthAccum = 0;
      this.aiAccum = 0;
      this.status = 'playing'; // 'playing' | 'victory' | 'defeat'
      this.onHudUpdate = null;

      const cfg = this.getLevelConfig();
      for (const r of this.regions) {
        r._growth = 0;
        r._armorBuffer = 0;
        r.combatPauseTimer = 0;
        r.justDispatchedTimer = 0;
        if (r.owner === 'player') {
          r.troops += (this.upgrades.startUnits || 0) * 5;
        } else if (r.owner !== 'neutral') {
          r.troops += cfg.aiStartBonus;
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

    computeWaypoints(fromCenter, toCenter) {
      const obstacles = this.map.obstacles || [];
      const x1 = fromCenter[0];
      const y1 = fromCenter[1];
      const x2 = toCenter[0];
      const y2 = toCenter[1];
      const dx = x2 - x1;
      const dy = y2 - y1;
      const lenSq = dx * dx + dy * dy;
      if (lenSq < 1) return [toCenter];

      for (const obs of obstacles) {
        const t = Math.max(0, Math.min(1, ((obs.x - x1) * dx + (obs.y - y1) * dy) / lenSq));
        const px = x1 + t * dx;
        const py = y1 + t * dy;
        const dist = Math.hypot(obs.x - px, obs.y - py);
        const safeR = obs.r + 14;
        if (dist < safeR && t > 0.05 && t < 0.95) {
          const len = Math.sqrt(lenSq);
          const nx = -dy / len;
          const ny = dx / len;
          const side = (px - obs.x) * nx + (py - obs.y) * ny >= 0 ? 1 : -1;
          const wp = [obs.x + nx * side * (safeR + 10), obs.y + ny * side * (safeR + 10)];
          return [wp, toCenter];
        }
      }
      return [toCenter];
    }

    dispatchTroops(fromId, toId, ratioOverride) {
      if (this.status !== 'playing') return false;
      if (fromId === toId) return false;
      const from = this.regionById.get(fromId);
      const to = this.regionById.get(toId);
      if (!from || !to) return false;
      if (from.owner === 'neutral' || from.troops < 2) return false;

      const ratio = ratioOverride ?? (from.owner === 'player' ? this.deployRatio : 0.5);
      const sendCount = ratio >= 1
        ? Math.max(1, from.troops - 1)
        : Math.max(1, Math.floor(from.troops * ratio));

      const waypoints = this.computeWaypoints(from.center, to.center);
      const firstTarget = waypoints[0];
      const dx = firstTarget[0] - from.center[0];
      const dy = firstTarget[1] - from.center[1];
      const dist = Math.hypot(dx, dy) || 1;
      const nx = dx / dist;
      const ny = dy / dist;

      // Gradual stream: troops are deducted as each batch leaves the region
      this.streams.push({
        owner: from.owner,
        fromId: from.id,
        fromCenter: from.center,
        toId: to.id,
        waypoints,
        nx,
        ny,
        perpX: -ny,
        perpY: nx,
        remaining: sendCount,
        emitTimer: 0,
      });
      from.justDispatchedTimer = 2.2;

      if (from.owner === 'player') {
        StateIO.audio.playLaunch();
      }
      return true;
    }

    update(rawDt) {
      if (this.status !== 'playing') return;
      const dt = Math.min(rawDt, 0.05) * this.speedMultiplier;
      const cfg = this.getLevelConfig();

      // 1. Passive troop generation for non-neutral regions (pauses during combat/dispatch)
      const playerRegenMult = 1 + (this.upgrades.regenSpeed || 0) * 0.12;
      for (const r of this.regions) {
        if (r.capturePulse > 0) {
          r.capturePulse = Math.max(0, r.capturePulse - dt * 2.2);
        }
        if (r.justDispatchedTimer > 0) {
          r.justDispatchedTimer = Math.max(0, r.justDispatchedTimer - dt);
        }
        if (r.combatPauseTimer > 0) {
          r.combatPauseTimer = Math.max(0, r.combatPauseTimer - dt);
          continue;
        }
        if (r.owner === 'neutral') continue;
        if (r.troops < r.maxTroops) {
          const archMult = r.archetype === 'factory' ? 1.65 : 1;
          const baseRate = r.owner === 'player' ? cfg.growthRate * playerRegenMult : cfg.aiGrowthRate;
          const rate = baseRate * archMult;
          r._growth += dt * rate;
          if (r._growth >= 1) {
            const add = Math.floor(r._growth);
            r._growth -= add;
            r.troops = Math.min(r.maxTroops, r.troops + add);
          }
        }
      }

      // 2. Emit marching soldier dots from active streams (gradual drain)
      for (let i = this.streams.length - 1; i >= 0; i--) {
        const s = this.streams[i];
        const srcRegion = this.regionById.get(s.fromId);
        if (!srcRegion || srcRegion.owner !== s.owner) {
          this.streams.splice(i, 1);
          continue;
        }
        s.emitTimer -= dt;
        while (s.remaining > 0 && s.emitTimer <= 0) {
          const available = Math.max(0, srcRegion.troops - 1);
          if (available <= 0) {
            s.remaining = 0;
            break;
          }
          const batch = Math.min(3, s.remaining, available);
          srcRegion.troops -= batch;
          for (let b = 0; b < batch; b++) {
            const laneOffset = (b - (batch - 1) / 2) * 8;
            const sx = s.fromCenter[0] + s.perpX * laneOffset;
            const sy = s.fromCenter[1] + s.perpY * laneOffset;
            const wp0 = s.waypoints[0];
            const d0 = Math.hypot(wp0[0] - sx, wp0[1] - sy) || 1;
            this.units.push({
              owner: s.owner,
              toId: s.toId,
              x: sx,
              y: sy,
              nx: (wp0[0] - sx) / d0,
              ny: (wp0[1] - sy) / d0,
              waypoints: s.waypoints,
              wpIndex: 0,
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

      // 3. Move marching units and advance waypoints
      for (let i = this.units.length - 1; i >= 0; i--) {
        const u = this.units[i];
        const step = u.speed * dt;
        const targetPt = u.waypoints[u.wpIndex];
        const dx = targetPt[0] - u.x;
        const dy = targetPt[1] - u.y;
        const dist = Math.hypot(dx, dy);

        if (dist <= Math.max(14, step)) {
          if (u.wpIndex < u.waypoints.length - 1) {
            u.wpIndex += 1;
            const nextPt = u.waypoints[u.wpIndex];
            const nd = Math.hypot(nextPt[0] - u.x, nextPt[1] - u.y) || 1;
            u.nx = (nextPt[0] - u.x) / nd;
            u.ny = (nextPt[1] - u.y) / nd;
          } else {
            this.resolveArrival(u);
            this.units.splice(i, 1);
          }
        } else {
          u.nx = dx / dist;
          u.ny = dy / dist;
          u.x += u.nx * step;
          u.y += u.ny * step;
        }
      }

      // 3b. Mid-air 1-to-1 path interception between opposing units
      for (let i = this.units.length - 1; i >= 0; i--) {
        const u1 = this.units[i];
        if (!u1 || u1._dead) continue;
        for (let j = i - 1; j >= 0; j--) {
          const u2 = this.units[j];
          if (!u2 || u2._dead || u1.owner === u2.owner) continue;
          const dx = u1.x - u2.x;
          const dy = u1.y - u2.y;
          if (dx * dx + dy * dy <= 100) {
            u1._dead = true;
            u2._dead = true;
            this.spawnParticles((u1.x + u2.x) * 0.5, (u1.y + u2.y) * 0.5, '#ffffff', 3);
            break;
          }
        }
      }
      if (this.units.some((u) => u._dead)) {
        this.units = this.units.filter((u) => !u._dead);
      }

      // 3c. Update particles
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
        if (p.life <= 0) this.particles.splice(i, 1);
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

    spawnParticles(x, y, color, count = 10) {
      if (this.particles.length > 120) return;
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 35 + Math.random() * 65;
        this.particles.push({
          x,
          y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          life: 0.35 + Math.random() * 0.2,
          maxLife: 0.55,
          color,
          size: 2.5 + Math.random() * 2,
        });
      }
    }

    resolveArrival(unit) {
      const target = this.regionById.get(unit.toId);
      if (!target) return;

      if (target.owner === unit.owner) {
        target.troops += unit.amount;
      } else {
        target.combatPauseTimer = 0.65;
        let dmg = unit.amount;
        if (target.archetype === 'fort') {
          target._armorBuffer += unit.amount * 0.67;
          dmg = Math.floor(target._armorBuffer);
          target._armorBuffer -= dmg;
        }
        target.troops -= dmg;
        if (target.troops < 0) {
          const prevOwner = target.owner;
          target.owner = unit.owner;
          target.troops = Math.abs(target.troops);
          target.capturePulse = 1;
          target._growth = 0;
          target._armorBuffer = 0;
          const col = (StateIO.FACTIONS[unit.owner] || StateIO.FACTIONS.player).fill;
          this.spawnParticles(target.center[0], target.center[1], col, 14);
          if (unit.owner === 'player' || prevOwner === 'player') {
            StateIO.audio.playCapture(unit.owner === 'player');
            if (unit.owner === 'player' && global.navigator?.vibrate) {
              global.navigator.vibrate(20);
            }
          }
        }
      }
    }

    runAI(cfg) {
      // Human-like faction personalities:
      // red = Aggressive Rusher, green = Defensive Builder, purple = Opportunist Tactician
      const personalities = {
        red: { minTroops: 14, ratio: 0.65, neutralBias: 14, enemyBias: 18, archBias: 6, reinforceUrgency: 8 },
        green: { minTroops: 26, ratio: 0.5, neutralBias: 20, enemyBias: 10, archBias: 22, reinforceUrgency: 24 },
        purple: { minTroops: 18, ratio: 0.55, neutralBias: 18, enemyBias: 16, archBias: 14, reinforceUrgency: 14 },
      };

      for (const [faction, p] of Object.entries(personalities)) {
        if (Math.random() < cfg.passChance) continue;

        const owned = this.regions.filter((r) => r.owner === faction && r.troops >= p.minTroops);
        if (owned.length === 0) continue;

        owned.sort((a, b) => b.troops - a.troops);
        const attacker = owned.length > 1 && Math.random() < 0.35 ? owned[1] : owned[0];
        const sendable = Math.floor(attacker.troops * p.ratio);

        const scored = [];
        for (const candidate of this.regions) {
          if (candidate.id === attacker.id) continue;
          const dist = Math.hypot(
            candidate.center[0] - attacker.center[0],
            candidate.center[1] - attacker.center[1]
          );

          if (candidate.owner !== faction) {
            if (candidate.justDispatchedTimer > 0) continue;
            if (dist > 360 && owned.length < 4) continue;

            const effectiveDef = candidate.archetype === 'fort'
              ? candidate.troops * 1.4
              : candidate.troops;
            const margin = sendable - effectiveDef;
            if (margin < -2) continue;

            const typeBonus = candidate.owner === 'neutral' ? p.neutralBias : p.enemyBias;
            const archBonus = candidate.archetype !== 'standard' ? p.archBias : 0;
            // Opportunist prefers targets already weakened in combat
            const combatBonus = faction === 'purple' && candidate.combatPauseTimer > 0 ? 14 : 0;
            const score = margin * 1.5 + typeBonus + archBonus + combatBonus - dist * 0.15 + Math.random() * 8;
            scored.push({ target: candidate, score });
          } else if (candidate.troops < 20 && attacker.troops > 38) {
            const urgency = candidate.combatPauseTimer > 0 ? p.reinforceUrgency : 6;
            const score = urgency + (attacker.troops - candidate.troops) * 0.35 - dist * 0.1;
            scored.push({ target: candidate, score });
          }
        }

        if (scored.length === 0) continue;
        scored.sort((a, b) => b.score - a.score);
        const pick = scored.length > 1 && Math.random() < 0.25 ? scored[1] : scored[0];
        if (pick.score > -5) {
          this.dispatchTroops(attacker.id, pick.target.id, p.ratio);
          // Opportunist coordinates a 2nd nearby base when attacking a strong enemy
          if (
            faction === 'purple' &&
            owned.length >= 2 &&
            pick.target.owner !== faction &&
            pick.target.troops > 28 &&
            owned[1].id !== attacker.id &&
            owned[1].troops >= 22
          ) {
            this.dispatchTroops(owned[1].id, pick.target.id, 0.5);
          }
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
