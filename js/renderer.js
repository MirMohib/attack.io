(function (global) {
  const StateIO = (global.StateIO = global.StateIO || {});

  StateIO.PLAYER_COLORS = {
    blue: { fill: '#60a5fa', fillLight: '#93c5fd', badge: '#1d4ed8', arrow: 'rgba(59, 130, 246, 0.72)' },
    teal: { fill: '#2dd4bf', fillLight: '#5eead4', badge: '#0f766e', arrow: 'rgba(20, 184, 166, 0.72)' },
    indigo: { fill: '#818cf8', fillLight: '#a5b4fc', badge: '#3730a3', arrow: 'rgba(99, 102, 241, 0.72)' },
    sky: { fill: '#38bdf8', fillLight: '#7dd3fc', badge: '#0369a1', arrow: 'rgba(14, 165, 233, 0.72)' },
    rose: { fill: '#fb7185', fillLight: '#fda4af', badge: '#be123c', arrow: 'rgba(244, 63, 94, 0.72)' },
    emerald: { fill: '#34d399', fillLight: '#6ee7b7', badge: '#047857', arrow: 'rgba(16, 185, 129, 0.72)' },
  };

  class GameRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.scale = 1;
      this.offsetX = 0;
      this.offsetY = 0;
      this.dpr = 1;
      this.custom = { building: 'clover', fighter: 'dot', color: 'blue' };
    }

    setCustom(custom) {
      this.custom = custom || this.custom;
    }

    resize() {
      const rect = this.canvas.getBoundingClientRect();
      this.dpr = Math.min(global.devicePixelRatio || 1, 2);
      this.canvas.width = Math.max(1, Math.floor(rect.width * this.dpr));
      this.canvas.height = Math.max(1, Math.floor(rect.height * this.dpr));
    }

    computeTransform(map) {
      const w = this.canvas.width / this.dpr;
      const h = this.canvas.height / this.dpr;
      const pad = w < 520 ? 10 : 28;
      const sx = (w - pad * 2) / map.width;
      const sy = (h - pad * 2) / map.height;
      this.scale = Math.min(sx, sy);
      this.offsetX = (w - map.width * this.scale) * 0.5;
      this.offsetY = (h - map.height * this.scale) * 0.5;
    }

    screenToMap(clientX, clientY) {
      const rect = this.canvas.getBoundingClientRect();
      const x = clientX - rect.left;
      const y = clientY - rect.top;
      return [
        (x - this.offsetX) / this.scale,
        (y - this.offsetY) / this.scale,
      ];
    }

    getFactionColors(ownerId) {
      if (ownerId === 'player') {
        return StateIO.PLAYER_COLORS[this.custom.color] || StateIO.PLAYER_COLORS.blue;
      }
      return StateIO.FACTIONS[ownerId] || StateIO.FACTIONS.neutral;
    }

    render(engine, interaction) {
      const ctx = this.ctx;
      const map = engine.map;
      this.computeTransform(map);

      const cw = this.canvas.width;
      const ch = this.canvas.height;
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, cw, ch);

      // Ocean background
      ctx.fillStyle = '#cbced3';
      ctx.fillRect(0, 0, cw, ch);

      // Map space transform
      ctx.setTransform(
        this.dpr * this.scale,
        0,
        0,
        this.dpr * this.scale,
        this.dpr * this.offsetX,
        this.dpr * this.offsetY
      );

      // 1. Muted backdrop continents (Western conquered tint + Eastern neutral tint)
      if (map.backdrop && map.backdrop.length) {
        map.backdrop.forEach((poly, idx) => {
          const isWest = idx < map.backdrop.length - 1;
          this.tracePolygon(ctx, poly);
          ctx.fillStyle = isWest ? '#b8c8d8' : '#c0c4cc';
          ctx.fill();
          ctx.strokeStyle = '#cbced3';
          ctx.lineWidth = 2;
          ctx.stroke();
        });
      }

      // 2. Soft shadow under active landmass
      ctx.save();
      ctx.shadowColor = 'rgba(15, 23, 42, 0.14)';
      ctx.shadowBlur = 14;
      ctx.shadowOffsetY = 5;
      for (const r of engine.regions) {
        this.tracePolygon(ctx, r.polygon);
        ctx.fillStyle = '#9ca3af';
        ctx.fill();
      }
      ctx.restore();

      // 3. Territory fills and crisp white borders
      for (const r of engine.regions) {
        const faction = this.getFactionColors(r.owner);
        const isSelected = interaction && interaction.selectedIds.includes(r.id);

        this.tracePolygon(ctx, r.polygon);
        ctx.fillStyle = isSelected ? faction.fillLight : faction.fill;
        ctx.fill();

        if (r.capturePulse > 0) {
          ctx.fillStyle = `rgba(255, 255, 255, ${r.capturePulse * 0.45})`;
          ctx.fill();
        }

        ctx.lineJoin = 'round';
        ctx.lineWidth = 2.4;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.stroke();
      }

      // 4. Drag-to-attack group chain + aiming arrow + target pulse ring
      if (interaction && interaction.selectedIds.length > 0 && interaction.pointerPos) {
        const pCol = this.getFactionColors('player').arrow || 'rgba(59, 130, 246, 0.72)';

        // Draw group chain linking multiple selected friendly territories
        if (interaction.selectedIds.length > 1) {
          ctx.save();
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
          ctx.lineWidth = 4;
          ctx.setLineDash([7, 6]);
          ctx.lineCap = 'round';
          ctx.beginPath();
          interaction.selectedIds.forEach((id, idx) => {
            const reg = engine.regionById.get(id);
            if (!reg) return;
            if (idx === 0) ctx.moveTo(reg.center[0], reg.center[1]);
            else ctx.lineTo(reg.center[0], reg.center[1]);
          });
          ctx.stroke();
          ctx.restore();
        }

        const targetRegion = interaction.hoverId
          ? engine.regionById.get(interaction.hoverId)
          : null;
        const endX = targetRegion ? targetRegion.center[0] : interaction.pointerPos[0];
        const endY = targetRegion ? targetRegion.center[1] : interaction.pointerPos[1];

        if (targetRegion && !interaction.selectedIds.includes(targetRegion.id)) {
          ctx.beginPath();
          ctx.arc(targetRegion.center[0], targetRegion.center[1], 29, 0, Math.PI * 2);
          ctx.fillStyle = targetRegion.owner === 'player'
            ? 'rgba(59, 130, 246, 0.25)'
            : 'rgba(239, 68, 68, 0.28)';
          ctx.fill();
        }

        for (const srcId of interaction.selectedIds) {
          const src = engine.regionById.get(srcId);
          if (!src || src.id === interaction.hoverId) continue;
          const pts = targetRegion
            ? [src.center, ...engine.computeWaypoints(src.center, targetRegion.center)]
            : [src.center, [endX, endY]];
          this.drawAimPath(ctx, pts, pCol);
        }
      }

      // 4b. Impassable obstacles (mountains)
      for (const obs of map.obstacles || []) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(obs.x, obs.y, obs.r, 0, Math.PI * 2);
        ctx.fillStyle = '#94a3b8';
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();

        // Mountain peak glyph
        ctx.fillStyle = '#475569';
        ctx.beginPath();
        ctx.moveTo(obs.x - 10, obs.y + 7);
        ctx.lineTo(obs.x - 2, obs.y - 8);
        ctx.lineTo(obs.x + 3, obs.y + 1);
        ctx.lineTo(obs.x + 7, obs.y - 5);
        ctx.lineTo(obs.x + 12, obs.y + 7);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // 5. Marching unit streams (with custom fighter shape for player)
      for (const u of engine.units) {
        const faction = this.getFactionColors(u.owner);
        if (u.owner === 'player' && this.custom.fighter === 'chevron') {
          this.drawChevronUnit(ctx, u.x, u.y, Math.atan2(u.ny, u.nx), faction.badge);
        } else if (u.owner === 'player' && this.custom.fighter === 'diamond') {
          this.drawDiamondUnit(ctx, u.x, u.y, faction.fill, faction.badge);
        } else {
          ctx.beginPath();
          ctx.arc(u.x, u.y, 4.1, 0, Math.PI * 2);
          ctx.fillStyle = faction.fill;
          ctx.fill();
          ctx.lineWidth = 1.4;
          ctx.strokeStyle = faction.badge;
          ctx.stroke();
        }
      }

      // 5b. Particles (capture & clash bursts)
      for (const p of engine.particles || []) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.fill();
        ctx.restore();
      }

      // 6. Territory hub circles (building shape + troop count)
      for (const r of engine.regions) {
        this.drawHub(ctx, r, interaction);
      }

      ctx.restore();
    }

    tracePolygon(ctx, poly) {
      ctx.beginPath();
      ctx.moveTo(poly[0][0], poly[0][1]);
      for (let i = 1; i < poly.length; i++) {
        ctx.lineTo(poly[i][0], poly[i][1]);
      }
      ctx.closePath();
    }

    drawAimPath(ctx, pts, color) {
      if (pts.length < 2) return;
      const last = pts[pts.length - 1];
      const prev = pts[pts.length - 2];
      const dx = last[0] - prev[0];
      const dy = last[1] - prev[1];
      if (Math.hypot(dx, dy) < 12 && pts.length === 2) return;

      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) {
        ctx.lineTo(pts[i][0], pts[i][1]);
      }
      ctx.stroke();

      const angle = Math.atan2(dy, dx);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(last[0], last[1]);
      ctx.lineTo(last[0] - 16 * Math.cos(angle - 0.5), last[1] - 16 * Math.sin(angle - 0.5));
      ctx.lineTo(last[0] - 16 * Math.cos(angle + 0.5), last[1] - 16 * Math.sin(angle + 0.5));
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    drawChevronUnit(ctx, x, y, angle, color) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.beginPath();
      ctx.moveTo(5, 0);
      ctx.lineTo(-4, -4.5);
      ctx.lineTo(-2, 0);
      ctx.lineTo(-4, 4.5);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
      ctx.restore();
    }

    drawDiamondUnit(ctx, x, y, fill, stroke) {
      ctx.save();
      ctx.translate(x, y);
      ctx.beginPath();
      ctx.moveTo(0, -5);
      ctx.lineTo(5, 0);
      ctx.lineTo(0, 5);
      ctx.lineTo(-5, 0);
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = stroke;
      ctx.stroke();
      ctx.restore();
    }

    drawHub(ctx, region, interaction) {
      const [cx, cy] = region.center;
      const faction = this.getFactionColors(region.owner);
      const isSelected = interaction && interaction.selectedIds.includes(region.id);
      const radius = isSelected ? 17 : 14.5;

      if (isSelected) {
        ctx.beginPath();
        ctx.arc(cx, cy, radius + 6, 0, Math.PI * 2);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.8;
        ctx.stroke();
      }

      // Territory archetype ring (factory = gold ring, fort = armor ring)
      if (region.archetype === 'factory') {
        ctx.beginPath();
        ctx.arc(cx, cy, radius + 4, 0, Math.PI * 2);
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      } else if (region.archetype === 'fort') {
        ctx.beginPath();
        ctx.arc(cx, cy, radius + 4, 0, Math.PI * 2);
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 3;
        ctx.stroke();
      }

      // Draw hub shape
      if (region.owner === 'player') {
        this.drawBuildingShape(ctx, cx, cy, radius, this.custom.building, faction.badge);
      } else {
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.fillStyle = faction.badge;
        ctx.fill();
        if (region.owner !== 'neutral') {
          this.drawEmblem(ctx, cx, cy, (StateIO.FACTIONS[region.owner] || {}).emblem);
        }
      }

      // Crisp troop count below hub
      ctx.font = '800 13.5px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
      ctx.strokeText(String(region.troops), cx, cy + radius + 3);
      ctx.fillStyle = '#111827';
      ctx.fillText(String(region.troops), cx, cy + radius + 3);
    }

    drawBuildingShape(ctx, cx, cy, r, shape, color) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.fillStyle = color;

      if (shape === 'square') {
        ctx.fillRect(-r * 0.85, -r * 0.85, r * 1.7, r * 1.7);
      } else if (shape === 'diamond') {
        ctx.beginPath();
        ctx.moveTo(0, -r * 1.1);
        ctx.lineTo(r * 1.1, 0);
        ctx.lineTo(0, r * 1.1);
        ctx.lineTo(-r * 1.1, 0);
        ctx.closePath();
        ctx.fill();
      } else if (shape === 'hex') {
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = (Math.PI / 3) * i - Math.PI / 6;
          const px = Math.cos(a) * r;
          const py = Math.sin(a) * r;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
      } else if (shape === 'clover') {
        for (let i = 0; i < 5; i++) {
          const a = (Math.PI * 2 * i) / 5 - Math.PI / 2;
          ctx.beginPath();
          ctx.arc(Math.cos(a) * r * 0.48, Math.sin(a) * r * 0.48, r * 0.56, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (shape === 'gear') {
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.92, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.36, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }

    drawEmblem(ctx, cx, cy, emblem) {
      if (!emblem || emblem === 'none') return;
      ctx.save();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
      ctx.translate(cx, cy);

      if (emblem === 'crown') {
        ctx.beginPath();
        ctx.moveTo(-6.5, 4.5);
        ctx.lineTo(-7.5, -3.5);
        ctx.lineTo(-2.5, 0);
        ctx.lineTo(0, -5.5);
        ctx.lineTo(2.5, 0);
        ctx.lineTo(7.5, -3.5);
        ctx.lineTo(6.5, 4.5);
        ctx.closePath();
        ctx.fill();
      } else if (emblem === 'clover') {
        const r = 3.8;
        [[0, -4], [-4, 2.2], [4, 2.2]].forEach(([ox, oy]) => {
          ctx.beginPath();
          ctx.arc(ox, oy, r, 0, Math.PI * 2);
          ctx.fill();
        });
      } else if (emblem === 'bolt') {
        ctx.beginPath();
        ctx.moveTo(2, -7);
        ctx.lineTo(-4.5, 1);
        ctx.lineTo(0, 1);
        ctx.lineTo(-2, 7);
        ctx.lineTo(4.5, -1);
        ctx.lineTo(0, -1);
        ctx.closePath();
        ctx.fill();
      }

      ctx.restore();
    }

    renderShopPreview(previewCanvas, custom) {
      const rect = previewCanvas.getBoundingClientRect();
      const dpr = Math.min(global.devicePixelRatio || 1, 2);
      previewCanvas.width = Math.max(1, Math.floor(rect.width * dpr));
      previewCanvas.height = Math.max(1, Math.floor(rect.height * dpr));

      const ctx = previewCanvas.getContext('2d');
      const w = rect.width;
      const h = rect.height;
      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, w, h);

      const pCol = StateIO.PLAYER_COLORS[custom.color] || StateIO.PLAYER_COLORS.blue;
      const cx1 = w * 0.34;
      const cx2 = w * 0.66;
      const cy = h * 0.52;

      // Left state silhouette
      ctx.fillStyle = pCol.fillLight;
      ctx.beginPath();
      ctx.moveTo(cx1 - 48, cy - 35);
      ctx.lineTo(cx1 + 15, cy - 48);
      ctx.lineTo(cx1 + 52, cy + 5);
      ctx.lineTo(cx1 + 10, cy + 52);
      ctx.lineTo(cx1 - 44, cy + 28);
      ctx.closePath();
      ctx.fill();

      // Right state silhouette
      ctx.fillStyle = pCol.fill;
      ctx.beginPath();
      ctx.moveTo(cx2 - 35, cy - 52);
      ctx.lineTo(cx2 + 32, cy - 42);
      ctx.lineTo(cx2 + 45, cy + 25);
      ctx.lineTo(cx2 - 12, cy + 56);
      ctx.lineTo(cx2 - 44, cy + 12);
      ctx.closePath();
      ctx.fill();

      // Building icons
      this.drawBuildingShape(ctx, cx1, cy, 18, custom.building, pCol.badge);
      this.drawBuildingShape(ctx, cx2, cy, 18, custom.building, pCol.badge);

      // Fighter units marching between them
      for (let i = 0; i < 3; i++) {
        const fx = cx1 + (cx2 - cx1) * (0.34 + i * 0.16);
        if (custom.fighter === 'chevron') {
          this.drawChevronUnit(ctx, fx, cy, 0, pCol.badge);
        } else if (custom.fighter === 'diamond') {
          this.drawDiamondUnit(ctx, fx, cy, pCol.fill, pCol.badge);
        } else {
          ctx.beginPath();
          ctx.arc(fx, cy, 5, 0, Math.PI * 2);
          ctx.fillStyle = pCol.badge;
          ctx.fill();
        }
      }

      ctx.restore();
    }
  }

  StateIO.GameRenderer = GameRenderer;
})(window);
