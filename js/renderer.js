(function (global) {
  const StateIO = (global.StateIO = global.StateIO || {});

  class GameRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.scale = 1;
      this.offsetX = 0;
      this.offsetY = 0;
      this.dpr = 1;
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
      const pad = 28;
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
      ctx.fillStyle = '#d6d9de';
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

      // 1. Muted backdrop continents
      if (map.backdrop && map.backdrop.length) {
        ctx.fillStyle = '#c7cbd2';
        ctx.strokeStyle = '#d1d5db';
        ctx.lineWidth = 2;
        for (const poly of map.backdrop) {
          this.tracePolygon(ctx, poly);
          ctx.fill();
          ctx.stroke();
        }
      }

      // 2. Soft drop shadow under active landmass
      ctx.save();
      ctx.shadowColor = 'rgba(15, 23, 42, 0.16)';
      ctx.shadowBlur = 16;
      ctx.shadowOffsetY = 6;
      for (const r of engine.regions) {
        this.tracePolygon(ctx, r.polygon);
        ctx.fillStyle = '#9ca3af';
        ctx.fill();
      }
      ctx.restore();

      // 3. Territory fills and crisp white borders
      for (const r of engine.regions) {
        const faction = StateIO.FACTIONS[r.owner] || StateIO.FACTIONS.neutral;
        const isSelected = interaction.selectedIds.includes(r.id);
        const isHoverTarget = interaction.hoverId === r.id && interaction.selectedIds.length > 0;

        this.tracePolygon(ctx, r.polygon);
        ctx.fillStyle = isSelected ? faction.fillLight : faction.fill;
        ctx.fill();

        if (r.capturePulse > 0) {
          ctx.fillStyle = `rgba(255, 255, 255, ${r.capturePulse * 0.45})`;
          ctx.fill();
        }

        ctx.lineJoin = 'round';
        ctx.lineWidth = isHoverTarget ? 4.5 : 2.8;
        ctx.strokeStyle = isHoverTarget ? '#ffffff' : 'rgba(255, 255, 255, 0.85)';
        ctx.stroke();
      }

      // 4. Drag-to-attack aiming lines
      if (interaction.selectedIds.length > 0 && interaction.pointerPos) {
        const targetRegion = interaction.hoverId
          ? engine.regionById.get(interaction.hoverId)
          : null;
        const endX = targetRegion ? targetRegion.center[0] : interaction.pointerPos[0];
        const endY = targetRegion ? targetRegion.center[1] : interaction.pointerPos[1];

        for (const srcId of interaction.selectedIds) {
          const src = engine.regionById.get(srcId);
          if (!src || src.id === interaction.hoverId) continue;
          this.drawAimArrow(ctx, src.center[0], src.center[1], endX, endY);
        }
      }

      // 5. Marching unit streams
      for (const u of engine.units) {
        const faction = StateIO.FACTIONS[u.owner] || StateIO.FACTIONS.neutral;
        ctx.beginPath();
        ctx.arc(u.x, u.y, 4.1, 0, Math.PI * 2);
        ctx.fillStyle = faction.fill;
        ctx.fill();
        ctx.lineWidth = 1.4;
        ctx.strokeStyle = faction.badge;
        ctx.stroke();
      }

      // 6. Territory hub circles (emblem + troop count)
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

    drawAimArrow(ctx, x1, y1, x2, y2) {
      const dx = x2 - x1;
      const dy = y2 - y1;
      const len = Math.hypot(dx, dy);
      if (len < 12) return;

      ctx.save();
      ctx.strokeStyle = '#1d4ed8';
      ctx.lineWidth = 4;
      ctx.setLineDash([10, 8]);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      // Arrowhead
      const angle = Math.atan2(dy, dx);
      ctx.setLineDash([]);
      ctx.fillStyle = '#1d4ed8';
      ctx.beginPath();
      ctx.moveTo(x2, y2);
      ctx.lineTo(x2 - 14 * Math.cos(angle - 0.45), y2 - 14 * Math.sin(angle - 0.45));
      ctx.lineTo(x2 - 14 * Math.cos(angle + 0.45), y2 - 14 * Math.sin(angle + 0.45));
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    drawHub(ctx, region, interaction) {
      const [cx, cy] = region.center;
      const faction = StateIO.FACTIONS[region.owner] || StateIO.FACTIONS.neutral;
      const isSelected = interaction.selectedIds.includes(region.id);
      const isHoverTarget = interaction.hoverId === region.id && interaction.selectedIds.length > 0;
      const radius = isSelected || isHoverTarget ? 19 : 16;

      // Selection halo
      if (isSelected || isHoverTarget) {
        ctx.beginPath();
        ctx.arc(cx, cy, radius + 6, 0, Math.PI * 2);
        ctx.strokeStyle = isSelected ? '#1d4ed8' : '#ffffff';
        ctx.lineWidth = 3;
        ctx.stroke();
      }

      // Hub circle
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fillStyle = faction.badge;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.stroke();

      // Faction emblem inside hub (accessibility: shape + color)
      this.drawEmblem(ctx, cx, cy, faction.emblem);

      // Troop count badge below hub (matches State.io style)
      ctx.font = '800 14px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.strokeText(String(region.troops), cx, cy + radius + 3);
      ctx.fillStyle = '#111827';
      ctx.fillText(String(region.troops), cx, cy + radius + 3);
    }

    drawEmblem(ctx, cx, cy, emblem) {
      if (emblem === 'none') return;
      ctx.save();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
      ctx.translate(cx, cy);

      if (emblem === 'shield') {
        ctx.beginPath();
        ctx.moveTo(0, -8);
        ctx.lineTo(7, -5);
        ctx.lineTo(6, 2);
        ctx.quadraticCurveTo(0, 9, 0, 9);
        ctx.quadraticCurveTo(0, 9, -6, 2);
        ctx.lineTo(-7, -5);
        ctx.closePath();
        ctx.fill();
      } else if (emblem === 'crown') {
        ctx.beginPath();
        ctx.moveTo(-7, 5);
        ctx.lineTo(-8, -4);
        ctx.lineTo(-3, 0);
        ctx.lineTo(0, -6);
        ctx.lineTo(3, 0);
        ctx.lineTo(8, -4);
        ctx.lineTo(7, 5);
        ctx.closePath();
        ctx.fill();
      } else if (emblem === 'clover') {
        const r = 4.2;
        [
          [0, -4.5],
          [-4.5, 2.5],
          [4.5, 2.5],
        ].forEach(([ox, oy]) => {
          ctx.beginPath();
          ctx.arc(ox, oy, r, 0, Math.PI * 2);
          ctx.fill();
        });
      } else if (emblem === 'bolt') {
        ctx.beginPath();
        ctx.moveTo(2, -8);
        ctx.lineTo(-5, 1);
        ctx.lineTo(0, 1);
        ctx.lineTo(-2, 8);
        ctx.lineTo(5, -1);
        ctx.lineTo(0, -1);
        ctx.closePath();
        ctx.fill();
      }

      ctx.restore();
    }
  }

  StateIO.GameRenderer = GameRenderer;
})(window);
