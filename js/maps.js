(function (global) {
  const StateIO = (global.StateIO = global.StateIO || {});

  StateIO.FACTIONS = {
    neutral: {
      id: 'neutral',
      name: 'Neutral',
      fill: '#8e939b',
      fillLight: '#a6abb3',
      badge: '#ffffff',
      text: '#1f2937',
      emblem: 'none',
    },
    player: {
      id: 'player',
      name: 'Blue',
      fill: '#60a5fa',
      fillLight: '#93c5fd',
      badge: '#1d4ed8',
      text: '#111827',
      emblem: 'shield',
    },
    red: {
      id: 'red',
      name: 'Red',
      fill: '#f1634c',
      fillLight: '#fca5a5',
      badge: '#7f1d1d',
      text: '#111827',
      emblem: 'crown',
    },
    green: {
      id: 'green',
      name: 'Green',
      fill: '#4ade80',
      fillLight: '#86efac',
      badge: '#15803d',
      text: '#111827',
      emblem: 'clover',
    },
    purple: {
      id: 'purple',
      name: 'Purple',
      fill: '#a855f7',
      fillLight: '#d8b4fe',
      badge: '#581c87',
      text: '#111827',
      emblem: 'bolt',
    },
  };

  function polygonCentroid(pts) {
    let x = 0;
    let y = 0;
    for (let i = 0; i < pts.length; i++) {
      x += pts[i][0];
      y += pts[i][1];
    }
    return [x / pts.length, y / pts.length];
  }

  function makeRegion(id, name, polygon, owner, troops, archetype = 'standard', centerOverride) {
    return {
      id,
      name,
      polygon,
      center: centerOverride || polygonCentroid(polygon),
      owner,
      troops,
      maxTroops: archetype === 'fort' ? 140 : 120,
      archetype, // 'standard' | 'factory' | 'fort'
      capturePulse: 0,
    };
  }

  function buildEuropeMap() {
    const backdrop = [
      // Iberia + France muted left landmass
      [[75, 430], [165, 415], [225, 445], [215, 535], [115, 560], [65, 500]],
      [[185, 290], [315, 250], [348, 325], [328, 425], [225, 445], [170, 390]],
      // UK & Ireland
      [[145, 115], [205, 100], [225, 215], [155, 230]],
      [[95, 150], [135, 145], [132, 200], [92, 195]],
      // Scandinavia
      [[420, 35], [545, 22], [585, 105], [495, 138], [415, 110]],
      // Eastern muted landmass
      [[665, 145], [845, 135], [915, 315], [825, 480], [680, 445], [645, 305]],
    ];

    // Interlocking shared-vertex polygons for a cohesive Europe map
    const regions = [
      makeRegion('benelux', 'Benelux', [[318, 222], [352, 175], [405, 168], [410, 235], [348, 256]], 'neutral', 18),
      makeRegion('hanover', 'Hanover', [[405, 168], [418, 122], [500, 118], [502, 195], [410, 235]], 'neutral', 22),
      makeRegion('prussia', 'Prussia', [[500, 118], [568, 98], [638, 92], [645, 162], [532, 182], [502, 195]], 'purple', 35),
      makeRegion('rhineland', 'Rhineland', [[348, 256], [410, 235], [435, 272], [435, 325], [358, 332]], 'neutral', 20),
      makeRegion('saxony', 'Saxony', [[410, 235], [502, 195], [532, 182], [535, 265], [468, 272], [435, 272]], 'neutral', 25, 'factory'),
      makeRegion('poland_w', 'Pomerania', [[532, 182], [645, 162], [652, 248], [568, 255], [535, 265]], 'neutral', 24),
      makeRegion('poland_e', 'Mazovia', [[638, 92], [728, 138], [718, 282], [652, 248], [645, 162]], 'red', 36),
      makeRegion('bavaria', 'Bavaria', [[358, 332], [435, 325], [472, 335], [468, 368], [435, 395], [362, 395]], 'neutral', 22),
      makeRegion('bohemia', 'Bohemia', [[435, 272], [468, 272], [535, 265], [568, 255], [572, 335], [472, 335], [435, 325]], 'neutral', 28, 'fort'),
      makeRegion('galicia', 'Galicia', [[568, 255], [652, 248], [672, 275], [665, 345], [572, 335]], 'neutral', 24),
      makeRegion('switz', 'Alps', [[345, 395], [362, 395], [435, 395], [438, 448], [365, 455]], 'neutral', 18),
      makeRegion('austria', 'Austria', [[435, 395], [468, 368], [472, 335], [572, 335], [558, 418], [468, 438], [438, 448]], 'neutral', 22),
      makeRegion('hungary', 'Hungary', [[572, 335], [665, 345], [660, 435], [558, 418]], 'neutral', 20, 'factory'),
      makeRegion('piedmont', 'Piedmont', [[365, 455], [438, 448], [468, 438], [478, 512], [418, 512], [382, 495]], 'neutral', 18),
      makeRegion('adriatic', 'Dalmatia', [[468, 438], [558, 418], [612, 428], [625, 522], [532, 505], [478, 512]], 'player', 58),
      makeRegion('rome', 'Latium', [[418, 512], [478, 512], [525, 592], [475, 595], [448, 588]], 'neutral', 20),
      makeRegion('sardinia', 'Sardinia', [[348, 530], [392, 530], [392, 608], [348, 608]], 'green', 34),
      makeRegion('naples', 'Naples', [[475, 595], [525, 592], [560, 620], [545, 675], [468, 665]], 'neutral', 22),
    ];

    const obstacles = [
      { x: 405, y: 422, r: 22, label: 'Alps' },
    ];

    return { id: 'europe', name: 'Europe', width: 1000, height: 720, backdrop, regions, obstacles };
  }

  function buildUSAMap() {
    const backdrop = [
      // Canada top silhouette
      [[90, 45], [890, 45], [910, 145], [710, 155], [520, 135], [115, 135]],
      // Mexico bottom silhouette
      [[200, 535], [375, 550], [450, 665], [275, 665]],
    ];

    const regions = [
      makeRegion('nw', 'Cascadia', [[110, 140], [245, 140], [235, 255], [100, 245]], 'player', 54),
      makeRegion('ca', 'California', [[95, 245], [210, 255], [215, 435], [125, 445], [85, 345]], 'neutral', 20),
      makeRegion('rockies', 'Rockies', [[245, 140], [385, 140], [380, 285], [235, 285]], 'neutral', 22),
      makeRegion('sw', 'Southwest', [[210, 285], [360, 285], [365, 470], [215, 455]], 'neutral', 20),
      makeRegion('dakota', 'Northern Plains', [[385, 140], [535, 140], [535, 265], [380, 265]], 'purple', 36),
      makeRegion('central', 'Heartland', [[380, 265], [545, 265], [545, 395], [365, 395]], 'neutral', 24, 'factory'),
      makeRegion('texas', 'Texas', [[365, 395], [530, 395], [515, 575], [405, 575], [365, 470]], 'green', 36),
      makeRegion('lakes', 'Great Lakes', [[535, 150], [685, 165], [670, 285], [535, 275]], 'neutral', 22),
      makeRegion('midwest', 'Ohio Valley', [[545, 275], [685, 285], [675, 405], [545, 395]], 'neutral', 24, 'fort'),
      makeRegion('delta', 'Delta', [[530, 395], [655, 405], [655, 535], [520, 535]], 'neutral', 20),
      makeRegion('appalachia', 'Appalachia', [[675, 285], [790, 285], [775, 415], [665, 405]], 'neutral', 22),
      makeRegion('southeast', 'Southeast', [[655, 405], [790, 415], [775, 525], [655, 525]], 'neutral', 22),
      makeRegion('florida', 'Florida', [[720, 525], [795, 525], [820, 645], [755, 645]], 'neutral', 20),
      makeRegion('midatl', 'Mid-Atlantic', [[685, 195], [815, 195], [815, 295], [675, 285]], 'neutral', 20),
      makeRegion('ny', 'New York', [[735, 130], [845, 130], [835, 215], [730, 210]], 'red', 38),
      makeRegion('ne', 'New England', [[845, 110], [925, 105], [910, 225], [835, 215]], 'neutral', 18),
    ];

    const obstacles = [
      { x: 375, y: 280, r: 24, label: 'Rockies' },
    ];

    return { id: 'usa', name: 'USA', width: 1000, height: 700, backdrop, regions, obstacles };
  }

  // Half-plane polygon clipper for clean Voronoi cell generation
  function clipPolygon(poly, a, b, c) {
    // Keep points where a*x + b*y <= c
    const out = [];
    for (let i = 0; i < poly.length; i++) {
      const p1 = poly[i];
      const p2 = poly[(i + 1) % poly.length];
      const d1 = a * p1[0] + b * p1[1] - c;
      const d2 = a * p2[0] + b * p2[1] - c;
      const in1 = d1 <= 0;
      const in2 = d2 <= 0;
      if (in1 && in2) {
        out.push(p2);
      } else if (in1 && !in2) {
        const t = d1 / (d1 - d2);
        out.push([p1[0] + t * (p2[0] - p1[0]), p1[1] + t * (p2[1] - p1[1])]);
      } else if (!in1 && in2) {
        const t = d1 / (d1 - d2);
        out.push([p1[0] + t * (p2[0] - p1[0]), p1[1] + t * (p2[1] - p1[1])]);
        out.push(p2);
      }
    }
    return out;
  }

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function assignFactions(regions, rng, playerTroops, aiTroops) {
    // Pick 4 spatially separated regions using seeded rng
    for (const r of regions) {
      if (r.owner !== 'neutral') {
        r.owner = 'neutral';
        r.troops = 18 + Math.floor(rng() * 10);
      }
    }
    const ordered = regions.slice().sort((a, b) => a.center[0] + a.center[1] - (b.center[0] + b.center[1]));
    const n = ordered.length;
    const candidates = [
      ordered[Math.floor(rng() * Math.min(3, n))],
      ordered[n - 1 - Math.floor(rng() * Math.min(3, n))],
      ordered[Math.floor(n * 0.33 + (rng() - 0.5) * 2)],
      ordered[Math.floor(n * 0.66 + (rng() - 0.5) * 2)],
    ];
    // Deduplicate
    const chosen = [];
    for (const c of candidates) {
      if (c && !chosen.includes(c)) chosen.push(c);
    }
    for (const r of regions) {
      if (chosen.length >= 4) break;
      if (!chosen.includes(r)) chosen.push(r);
    }
    // Rotate which faction gets which corner based on rng
    const roles = ['player', 'red', 'green', 'purple'];
    for (let i = roles.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [roles[i], roles[j]] = [roles[j], roles[i]];
    }
    chosen.slice(0, 4).forEach((reg, idx) => {
      reg.owner = roles[idx];
      reg.troops = roles[idx] === 'player' ? playerTroops : aiTroops;
    });
  }

  function buildRandomMap(level = 3, rng = Math.random) {
    const isLarge = level % 3 === 0 || level >= 7;
    const W = isLarge ? 1160 : 1000;
    const H = isLarge ? 780 : 700;
    const cols = isLarge ? 6 : 5;
    const rows = isLarge ? 5 : 4;
    const padX = 105;
    const padY = 90;
    const cellW = (W - padX * 2) / cols;
    const cellH = (H - padY * 2) / rows;

    const sites = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if ((r === 0 && c === 0) || (r === rows - 1 && c === cols - 1)) continue;
        const sx = padX + (c + 0.25 + rng() * 0.5) * cellW;
        const sy = padY + (r + 0.25 + rng() * 0.5) * cellH;
        sites.push([sx, sy]);
      }
    }

    const bounds = [
      [padX - 45, padY - 35],
      [W - padX + 45, padY - 35],
      [W - padX + 45, H - padY + 35],
      [padX - 45, H - padY + 35],
    ];

    const cells = sites.map((s, i) => {
      let poly = bounds.slice();
      for (let j = 0; j < sites.length; j++) {
        if (i === j) continue;
        const o = sites[j];
        const a = o[0] - s[0];
        const b = o[1] - s[1];
        const midX = (s[0] + o[0]) * 0.5;
        const midY = (s[1] + o[1]) * 0.5;
        const c = a * midX + b * midY;
        poly = clipPolygon(poly, a, b, c);
        if (poly.length < 3) break;
      }
      return { poly, site: s };
    });

    const regions = cells.map((cell, idx) => {
      const troops = 16 + Math.floor(rng() * 14);
      const archetype = idx % 7 === 3 ? 'factory' : idx % 9 === 5 ? 'fort' : 'standard';
      return makeRegion(`rand_${idx}`, `State ${idx + 1}`, cell.poly, 'neutral', troops, archetype);
    });

    assignFactions(regions, rng, 56, 36);

    const obstacles = isLarge
      ? [{ x: W * 0.5 + (rng() - 0.5) * 120, y: H * 0.5 + (rng() - 0.5) * 90, r: 24, label: 'Peak' }]
      : [];

    return {
      id: isLarge ? 'world_large' : 'random',
      name: isLarge ? 'Grand World' : 'World',
      width: W,
      height: H,
      backdrop: [],
      regions,
      obstacles,
    };
  }

  StateIO.getMapForLevel = function (level = 1) {
    const lvl = Math.max(1, level);
    const rng = mulberry32(lvl * 2654435761);
    const mod = (lvl - 1) % 4;
    if (mod === 0) {
      const map = buildEuropeMap();
      if (lvl > 1) assignFactions(map.regions, rng, 58, 36);
      return map;
    }
    if (mod === 1) {
      const map = buildUSAMap();
      if (lvl > 2) assignFactions(map.regions, rng, 54, 36);
      return map;
    }
    return buildRandomMap(lvl, rng);
  };

  StateIO.getMap = function (mapId) {
    if (mapId === 'usa') return buildUSAMap();
    if (mapId === 'random') return buildRandomMap(3, Math.random);
    return buildEuropeMap();
  };
})(window);
