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

  function makeRegion(id, name, polygon, owner, troops, centerOverride) {
    return {
      id,
      name,
      polygon,
      center: centerOverride || polygonCentroid(polygon),
      owner,
      troops,
      maxTroops: 120,
      capturePulse: 0,
    };
  }

  function buildEuropeMap() {
    const backdrop = [
      // Iberia + France + Benelux muted left landmass
      [[70, 420], [160, 410], [220, 440], [210, 530], [115, 555], [65, 495]],
      [[175, 290], [295, 255], [340, 325], [320, 420], [225, 435], [165, 390]],
      // UK & Ireland
      [[145, 115], [205, 100], [225, 215], [155, 230]],
      [[95, 150], [135, 145], [132, 200], [92, 195]],
      // Scandinavia
      [[420, 40], [540, 25], [585, 110], [490, 145], [415, 115]],
      // Eastern muted landmass
      [[660, 150], [840, 140], [910, 320], [820, 480], [685, 455], [645, 310]],
    ];

    const regions = [
      makeRegion('benelux', 'Benelux', [[330, 175], [395, 165], [405, 235], [345, 255], [315, 220]], 'purple', 24),
      makeRegion('hanover', 'Hanover', [[395, 120], [495, 115], [500, 195], [405, 195]], 'neutral', 35),
      makeRegion('prussia', 'Prussia', [[495, 105], [635, 85], [645, 155], [500, 175]], 'purple', 42),
      makeRegion('rhineland', 'Rhineland', [[345, 255], [420, 235], [435, 325], [355, 330]], 'neutral', 30),
      makeRegion('saxony', 'Saxony', [[420, 195], [525, 185], [535, 265], [435, 275]], 'neutral', 40),
      makeRegion('poland_w', 'Pomerania', [[525, 175], [645, 155], [655, 240], [535, 255]], 'neutral', 45),
      makeRegion('poland_e', 'Mazovia', [[635, 125], [735, 140], [720, 285], [655, 265], [645, 160]], 'red', 52),
      makeRegion('bavaria', 'Bavaria', [[355, 330], [465, 320], [475, 395], [365, 395]], 'neutral', 35),
      makeRegion('bohemia', 'Bohemia', [[465, 270], [565, 255], [575, 330], [475, 335]], 'neutral', 45),
      makeRegion('galicia', 'Galicia', [[565, 250], [670, 265], [665, 345], [575, 330]], 'neutral', 40),
      makeRegion('switz', 'Alps', [[345, 395], [435, 395], [440, 455], [355, 455]], 'neutral', 30),
      makeRegion('austria', 'Austria', [[435, 360], [555, 345], [565, 415], [440, 420]], 'neutral', 45),
      makeRegion('hungary', 'Hungary', [[555, 345], [670, 345], [660, 435], [565, 425]], 'neutral', 40),
      makeRegion('piedmont', 'Piedmont', [[365, 455], [465, 440], [475, 515], [385, 510]], 'neutral', 30),
      makeRegion('adriatic', 'Dalmatia', [[515, 425], [610, 425], [625, 520], [535, 505]], 'player', 58),
      makeRegion('rome', 'Latium', [[420, 510], [495, 510], [525, 595], [450, 600]], 'neutral', 35),
      makeRegion('sardinia', 'Sardinia', [[350, 530], [395, 530], [395, 610], [350, 610]], 'green', 38),
      makeRegion('naples', 'Naples', [[475, 595], [555, 595], [545, 675], [465, 665]], 'neutral', 35),
    ];

    return { id: 'europe', name: 'Europe', width: 1000, height: 720, backdrop, regions };
  }

  function buildUSAMap() {
    const backdrop = [
      // Canada top silhouette
      [[90, 45], [890, 45], [910, 145], [710, 155], [520, 135], [115, 135]],
      // Mexico bottom silhouette
      [[200, 535], [375, 550], [450, 665], [275, 665]],
    ];

    const regions = [
      makeRegion('nw', 'Cascadia', [[110, 140], [245, 140], [235, 255], [100, 245]], 'player', 48),
      makeRegion('ca', 'California', [[95, 245], [210, 255], [215, 435], [125, 445], [85, 345]], 'neutral', 35),
      makeRegion('rockies', 'Rockies', [[245, 140], [385, 140], [380, 285], [235, 285]], 'neutral', 40),
      makeRegion('sw', 'Southwest', [[210, 285], [360, 285], [365, 470], [215, 455]], 'neutral', 35),
      makeRegion('dakota', 'Northern Plains', [[385, 140], [535, 140], [535, 265], [380, 265]], 'purple', 45),
      makeRegion('central', 'Heartland', [[380, 265], [545, 265], [545, 395], [365, 395]], 'neutral', 42),
      makeRegion('texas', 'Texas', [[365, 395], [530, 395], [515, 575], [405, 575], [365, 470]], 'green', 46),
      makeRegion('lakes', 'Great Lakes', [[535, 150], [685, 165], [670, 285], [535, 275]], 'neutral', 40),
      makeRegion('midwest', 'Ohio Valley', [[545, 275], [685, 285], [675, 405], [545, 395]], 'neutral', 38),
      makeRegion('delta', 'Delta', [[530, 395], [655, 405], [655, 535], [520, 535]], 'neutral', 32),
      makeRegion('appalachia', 'Appalachia', [[675, 285], [790, 285], [775, 415], [665, 405]], 'neutral', 36),
      makeRegion('southeast', 'Southeast', [[655, 405], [790, 415], [775, 525], [655, 525]], 'neutral', 40),
      makeRegion('florida', 'Florida', [[720, 525], [795, 525], [820, 645], [755, 645]], 'red', 44),
      makeRegion('midatl', 'Mid-Atlantic', [[685, 195], [815, 195], [815, 295], [675, 285]], 'neutral', 35),
      makeRegion('ny', 'New York', [[735, 130], [845, 130], [835, 215], [730, 210]], 'red', 48),
      makeRegion('ne', 'New England', [[845, 110], [925, 105], [910, 225], [835, 215]], 'neutral', 30),
    ];

    return { id: 'usa', name: 'USA', width: 1000, height: 700, backdrop, regions };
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

  function buildRandomMap() {
    const W = 1000;
    const H = 700;
    const cols = 5;
    const rows = 4;
    const padX = 110;
    const padY = 95;
    const cellW = (W - padX * 2) / cols;
    const cellH = (H - padY * 2) / rows;

    const sites = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        // Skip two corners for an organic continent shape (18 regions)
        if ((r === 0 && c === 0) || (r === rows - 1 && c === cols - 1)) continue;
        const sx = padX + (c + 0.25 + Math.random() * 0.5) * cellW;
        const sy = padY + (r + 0.25 + Math.random() * 0.5) * cellH;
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

    // Pick 4 well-separated starting positions for factions
    const sortedByX = cells
      .map((cell, idx) => ({ idx, x: cell.site[0], y: cell.site[1] }))
      .sort((a, b) => a.x - b.x);

    const playerIdx = sortedByX[1].idx;
    const redIdx = sortedByX[sortedByX.length - 2].idx;
    const sortedByY = cells
      .map((cell, idx) => ({ idx, x: cell.site[0], y: cell.site[1] }))
      .filter((item) => item.idx !== playerIdx && item.idx !== redIdx)
      .sort((a, b) => a.y - b.y);

    const greenIdx = sortedByY[0].idx;
    const purpleIdx = sortedByY[sortedByY.length - 1].idx;

    const regions = cells.map((cell, idx) => {
      let owner = 'neutral';
      let troops = 25 + Math.floor(Math.random() * 25);
      if (idx === playerIdx) {
        owner = 'player';
        troops = 50;
      } else if (idx === redIdx) {
        owner = 'red';
        troops = 50;
      } else if (idx === greenIdx) {
        owner = 'green';
        troops = 45;
      } else if (idx === purpleIdx) {
        owner = 'purple';
        troops = 45;
      }
      return makeRegion(`rand_${idx}`, `State ${idx + 1}`, cell.poly, owner, troops);
    });

    return { id: 'random', name: 'Random World', width: W, height: H, backdrop: [], regions };
  }

  StateIO.getMap = function (mapId) {
    if (mapId === 'usa') return buildUSAMap();
    if (mapId === 'random') return buildRandomMap();
    return buildEuropeMap();
  };
})(window);
