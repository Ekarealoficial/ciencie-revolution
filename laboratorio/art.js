'use strict';

const PixelArt = (() => {
  const { BLOCKS, LIQUIDS, hash } = VoxelWorld;
  const SLANT = 13, RISE = 6, BLOCK_HEIGHT = 12;
  const TERRAIN = {
    [BLOCKS.grass]: ['Pasto', '#83a957', '#866246', '#644939', '#9dc46a', '#5d853f'],
    [BLOCKS.soil]: ['Tierra', '#ad805b', '#926744', '#674833', '#ca9d72', '#825a3e'],
    [BLOCKS.stone]: ['Piedra', '#9b9e95', '#727970', '#535e57', '#b8bdb1', '#747e74'],
    [BLOCKS.sand]: ['Arena', '#dec18b', '#b4956a', '#8a6c4f', '#eddca2', '#c8a873'],
    [BLOCKS.wood]: ['Madera', '#b48a59', '#90663f', '#654837', '#d9ac70', '#754f33'],
    [BLOCKS.brick]: ['Ladrillo', '#d48968', '#ab654c', '#824939', '#edb093', '#98543e'],
    [BLOCKS.obsidian]: ['Obsidiana', '#635170', '#4c3c5b', '#352c45', '#896d97', '#47394f'],
    [BLOCKS.bedrock]: ['Roca base', '#808c7e', '#5b6860', '#424f49', '#a3ac93', '#58695a'],
    [BLOCKS.leaves]: ['Hojas', '#659952', '#4a784b', '#335c42', '#83b261', '#477343'],
  };
  const FLUID = {
    [LIQUIDS.water]: ['Agua', '#52b4bf', '#398f9f', '#286e83', '#a2e3df', '#24798c'],
    [LIQUIDS.lava]: ['Lava', '#ec783d', '#c24d2d', '#8f3623', '#ffcb63', '#aa4624'],
  };

  const ICONS = {
    help: ['..#####..','.##...##.','......##.','.....##..','....##...','....##...','.........','....##...','....##...'],
    reset: ['..#####..','.##...##.','##.....##','.......##','.......##','##.....##','###...##.','#######..','###......'],
    pause: ['.##...##.','.##...##.','.##...##.','.##...##.','.##...##.','.##...##.','.##...##.','.##...##.','.##...##.'],
    play: ['.##......','.####....','.######..','.########','.########','.######..','.####....','.##......','.........'],
    plus: ['.........','...##....','...##....','.######..','.######..','...##....','...##....','.........','.........'],
    minus: ['.........','.........','.........','.######..','.######..','.........','.........','.........','.........'],
    center: ['###...###','#.......#','#...#...#','....#....','..#####..','....#....','#...#...#','#.......#','###...###'],
    close: ['.........','.##...##.','..##.##..','...###...','....#....','...###...','..##.##..','.##...##.','.........'],
    cube: ['...###...','.##...##.','##.....##','#.##.##.#','#...#...#','#...#...#','##..#..##','..#####..','....#....'],
    erase: ['.....##..','....####.','...######','..######.','.###..##.','###..##..','.##.##...','..#######','.........'],
    tools: ['##.......','.##....##','..##..###','...#####.','...####..','..###.##.','.###...##','###.....#','##.......'],
    inventory: ['####.####','#..#.#..#','#..#.#..#','####.####','.........','####.####','#..#.#..#','#..#.#..#','####.####'],
    creature: ['..##.##..','..##.##..','.........','##.....##','##.###.##','..#####..','.#######.','.#######.','..##.##..'],
    water: ['....#....','...###...','...###...','..#####..','.#######.','.##..###.','.###.###.','..#####..','...###...'],
    mouse: ['..#####..','.##.#.##.','.#..#..#.','.#..#..#.','.#######.','.#.....#.','.#.....#.','.##...##.','..#####..'],
  };

  function icon(name) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 9;
    canvas.setAttribute('aria-hidden', 'true');
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ICONS[name].forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        if (row[x] === '#') ctx.fillRect(x, y, 1, 1);
      }
    });
    const mask = document.createElement('span');
    mask.className = 'pixel-icon';
    mask.style.setProperty('--icon', 'url(' + canvas.toDataURL() + ')');
    return mask;
  }

  function polygon(ctx, points, fill, line) {
    ctx.beginPath();
    ctx.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (line) { ctx.strokeStyle = line; ctx.stroke(); }
  }

  function cubeFaces(cx, cy, depth = BLOCK_HEIGHT) {
    const north = [cx, cy - RISE], east = [cx + SLANT, cy], south = [cx, cy + RISE], west = [cx - SLANT, cy];
    const drop = ([x, y]) => [x, y + depth];
    return {
      top: [north, east, south, west],
      right: [east, south, drop(south), drop(east)],
      left: [south, west, drop(west), drop(south)],
    };
  }

  function facePoint(face, u, v) {
    return [
      Math.round(face[0][0] + (face[1][0] - face[0][0]) * u + (face[3][0] - face[0][0]) * v),
      Math.round(face[0][1] + (face[1][1] - face[0][1]) * u + (face[3][1] - face[0][1]) * v),
    ];
  }

  function shade(ctx, face, color, x, y, z, count, width) {
    ctx.fillStyle = color;
    for (let i = 0; i < count; i++) {
      const u = 0.10 + hash(x + i * 7, y, z) * 0.70;
      const v = 0.12 + hash(x, y - i * 11, z) * 0.70;
      const [px, py] = facePoint(face, u, v);
      ctx.fillRect(px, py, 1 + Math.floor(hash(x * 3, y + i, z + 7) * width), 1);
    }
  }

  function paintFace(ctx, key, face, material, x, y, z) {
    const [name, top, left, right, shine, shadow] = TERRAIN[material];
    const up = key === 'top';
    const variant = hash(x, y, z);
    let color = up ? top : key === 'left' ? left : right;
    if (up && material === BLOCKS.grass) {
      const greens = ['#77a45c', '#80aa59', '#8ab362', '#739f51', '#91b567', '#86ad5c'];
      color = greens[Math.floor(variant * greens.length)];
    }
    if (up && material === BLOCKS.leaves) {
      const greens = ['#588b54', '#649a56', '#71a45a', '#568a49', '#7ca75d'];
      color = greens[Math.floor(variant * greens.length)];
    }
    polygon(ctx, face, color, up ? '#294f3529' : '#26383055');
    ctx.save();
    ctx.clip();

    if (material === BLOCKS.brick) {
      ctx.strokeStyle = up ? '#a36048aa' : '#55372b8f';
      for (const v of [0.33, 0.67]) {
        ctx.beginPath();
        ctx.moveTo(...facePoint(face, 0, v));
        ctx.lineTo(...facePoint(face, 1, v));
        ctx.stroke();
      }
      for (const [u, v] of [[0.35, 0], [0.66, 1 / 3], [0.38, 2 / 3]]) {
        ctx.beginPath();
        ctx.moveTo(...facePoint(face, u, v));
        ctx.lineTo(...facePoint(face, u, v + 1 / 3));
        ctx.stroke();
      }
    } else if (material === BLOCKS.wood) {
      for (const u of [0.24, 0.52, 0.76]) {
        ctx.strokeStyle = key === 'right' ? '#42392583' : '#67482972';
        ctx.beginPath();
        ctx.moveTo(...facePoint(face, u, 0.12));
        ctx.lineTo(...facePoint(face, u, 0.94));
        ctx.stroke();
      }
    } else {
      shade(ctx, face, (up ? shine : '#ffffff') + (up ? '53' : '18'), x, y, z, up ? 5 : 4, 3);
      shade(ctx, face, (up ? shadow : '#1e2820') + (up ? '54' : '37'), y, x, z + 6, up ? 4 : 3, 3);
    }

    if (material === BLOCKS.grass && !up) {
      const [a, b] = face;
      ctx.strokeStyle = key === 'left' ? '#779447' : '#56773c';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(a[0], a[1] + 1);
      ctx.lineTo(b[0], b[1] + 1);
      ctx.stroke();
    }
    ctx.restore();
  }

  function paintLiquid(ctx, key, face, kind, x, y, z, phase, source) {
    const [name, top, left, right, shine, shadow] = FLUID[kind];
    const up = key === 'top';
    const watery = kind === LIQUIDS.water;
    const color = up ? top : key === 'left' ? left : right;
    polygon(ctx, face, color + (up ? 'f4' : 'ee'), up ? shadow + '38' : undefined);
    ctx.save();
    ctx.clip();
    shade(ctx, face, shine + '65', x + phase % 3, y, z, up ? 3 : 2, 4);
    if (up && (hash(x, y, z) > 0.61 || source)) {
      const [px, py] = facePoint(face, 0.39, 0.56);
      ctx.fillStyle = shine;
      ctx.globalAlpha = source ? 0.9 : 0.50;
      ctx.fillRect(px - 3 + phase % 3, py, 5, 1);
      if (source || !watery) ctx.fillRect(px, py + 2, 3, 1);
      if (source) ctx.fillRect(px + 1, py - 2, 1, 5);
    }
    ctx.restore();
  }

  function groundDetail(ctx, x, y, cellX, cellY, material) {
    const seed = hash(cellX, cellY, 112);
    if (material === BLOCKS.grass) {
      if (seed > 0.42) {
        ctx.fillStyle = seed > 0.82 ? '#446f41' : '#5a8d49';
        ctx.fillRect(x - 2, y - 1, 1, 2);
        ctx.fillRect(x, y - 3, 1, 3);
        ctx.fillRect(x + 2, y - 1, 1, 2);
      }
      if (seed > 0.91 || (seed > 0.70 && seed < 0.73)) {
        ctx.fillStyle = seed > 0.96 ? '#f9d184' : '#f4e4ad';
        ctx.fillRect(x - 4, y - 2, 2, 2);
        ctx.fillRect(x + 4, y + 2, 2, 1);
      }
    }
    if ((material === BLOCKS.sand || material === BLOCKS.stone) && seed > 0.65) {
      ctx.fillStyle = material === BLOCKS.sand ? '#a58764' : '#606e63';
      ctx.fillRect(x + 1, y, 3, 1);
      ctx.fillRect(x + 2, y - 1, 2, 1);
    }
  }

  function sheep(ctx, flap, grazing) {
    const headY = grazing ? 2 : 0;
    const step = flap ? 1 : 0;
    ctx.fillStyle = '#3f3a36';
    ctx.fillRect(-7, -5, 3, 5 - step);
    ctx.fillRect(1, -5, 3, 4 + step);
    ctx.fillStyle = '#817665';
    ctx.fillRect(-9, -7, 3, 4 + step);
    ctx.fillRect(4, -7, 3, 6 - step);
    polygon(ctx, [[-11,-12],[-7,-16],[3,-17],[9,-14],[10,-7],[5,-4],[-7,-5],[-11,-8]], '#f7e8bf', '#675d51');
    polygon(ctx, [[-10,-12],[-4,-14],[5,-12],[8,-8],[4,-4],[-7,-5],[-11,-8]], '#d6bd95');
    ctx.fillStyle = '#fff2d0';
    ctx.fillRect(-6, -15, 6, 3);
    ctx.fillRect(-10, -12, 4, 3);
    ctx.fillRect(0, -14, 4, 3);
    ctx.fillRect(-5, -10, 6, 3);
    ctx.fillStyle = '#ede0bc';
    ctx.fillRect(-1, -6, 4, 2);
    ctx.save();
    ctx.translate(0, headY);
    polygon(ctx, [[5,-15],[10,-16],[13,-13],[14,-9],[10,-7],[6,-8],[4,-12]], '#665b51', '#3d3c35');
    ctx.fillStyle = '#e6cfac';
    ctx.fillRect(10, -10, 4, 3);
    ctx.fillStyle = '#221f22';
    ctx.fillRect(10, -13, 2, 2);
    ctx.fillStyle = '#fff2cf';
    ctx.fillRect(11, -13, 1, 1);
    ctx.fillStyle = '#a78e77';
    ctx.fillRect(4, -14, 4, 2);
    ctx.fillRect(12, -15, 3, 2);
    ctx.restore();
  }

  function dragonfly(ctx, flap) {
    const span = flap ? 7 : 5;
    polygon(ctx, [[-1,-4],[-7,-span],[-11,-span+1],[-9,-span+3],[-3,-2]], '#c6f3db', '#569d9c');
    polygon(ctx, [[1,-4],[6,-span-1],[10,-span],[9,-span+2],[3,-2]], '#d9f9df', '#569d9c');
    polygon(ctx, [[-1,-3],[-8,-1],[-9,1],[-5,1],[1,-1]], '#92d8ca', '#569d9c');
    polygon(ctx, [[2,-3],[7,-1],[9,1],[5,1],[1,-1]], '#b7eed7', '#569d9c');
    polygon(ctx, [[4,-5],[1,-6],[-3,-3],[-7,1],[-6,2],[0,-1],[3,-2]], '#17544e');
    ctx.fillStyle = '#5ad8ae';
    ctx.fillRect(-3, -3, 5, 1);
    ctx.fillRect(1, -6, 4, 3);
    ctx.fillStyle = '#e2ffe4';
    ctx.fillRect(4, -6, 1, 2);
  }

  function dragon(ctx, flap) {
    const wing = flap ? 2 : -5;
    polygon(ctx, [[-4,-9],[-3,-23+wing],[6,-29+wing],[19,-27+wing],[12,-21+wing],[13,-15+wing],[5,-14+wing],[2,-8]], '#7b453f', '#4c4237');
    polygon(ctx, [[-2,-11],[5,-24+wing],[16,-26+wing],[10,-20+wing],[11,-17+wing],[5,-16+wing]], '#b86a4b');
    polygon(ctx, [[-12,-7],[-22,-6],[-29,-11],[-34,-9],[-31,-14],[-25,-13],[-19,-10],[-12,-12]], '#6d4b38', '#453b32');
    polygon(ctx, [[-15,-9],[-10,-16],[1,-17],[10,-14],[11,-9],[4,-6],[-5,-4],[-13,-5]], '#c47a4c', '#544132');
    polygon(ctx, [[-15,-8],[-6,-10],[6,-10],[9,-8],[3,-5],[-5,-4],[-13,-5]], '#9e5e3b');
    polygon(ctx, [[-9,-8],[-14,-19+wing],[-23,-24+wing],[-36,-22+wing],[-29,-18+wing],[-24,-17+wing],[-24,-12+wing],[-17,-13+wing],[-14,-9]], '#a45543', '#5b3e34');
    polygon(ctx, [[-10,-10],[-17,-19+wing],[-29,-22+wing],[-33,-22+wing],[-25,-18+wing],[-22,-17+wing],[-23,-14+wing],[-17,-15+wing]], '#df8b5c');
    polygon(ctx, [[4,-12],[9,-18],[12,-21],[18,-21],[21,-17],[27,-16],[27,-12],[23,-10],[16,-11],[11,-8]], '#d58a54', '#5d4935');
    polygon(ctx, [[13,-21],[10,-25],[14,-24],[17,-21],[20,-24],[22,-23],[20,-19]], '#f5cf90', '#65503a');
    polygon(ctx, [[14,-15],[19,-13],[27,-14],[27,-12],[23,-10],[16,-11],[11,-8]], '#e6ac68');
    ctx.fillStyle = '#3f3a31';
    ctx.fillRect(19, -17, 3, 2);
    ctx.fillRect(25, -15, 2, 1);
    ctx.fillStyle = '#ffeaa6';
    ctx.fillRect(20, -17, 1, 1);
    ctx.fillStyle = '#edb877';
    ctx.fillRect(-8, -16, 3, 2);
    ctx.fillRect(-4, -17, 3, 2);
    ctx.fillRect(1, -16, 3, 2);
    polygon(ctx, [[-6,-8],[-3,-6],[-6,-2],[-11,-2],[-11,-4],[-8,-5]], '#825137', '#5d4935');
    polygon(ctx, [[6,-8],[9,-8],[10,-4],[14,-3],[14,-1],[9,-1],[6,-4]], '#97603c', '#5d4935');
  }

  const PAINT_MOB = { sheep, dragonfly, dragon };
  function paintMob(ctx, mob, x, y) {
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.scale(mob.facing, 1);
    const flap = Math.sin(mob.kind === 'sheep' ? mob.age * 9 : mob.wing) >= 0;
    PAINT_MOB[mob.kind](ctx, flap, mob.grazeLeft > 0);
    ctx.restore();
  }

  function previewBlock(canvas, material, fluid = false) {
    const ctx = canvas.getContext('2d');
    const faces = cubeFaces(16, 13, 12);
    for (const key of ['left', 'right', 'top']) {
      if (fluid) paintLiquid(ctx, key, faces[key], material, 3, 7, 1, 1, false);
      else paintFace(ctx, key, faces[key], material, 3, 7, 1);
    }
  }

  function previewMob(canvas, kind) {
    const ctx = canvas.getContext('2d');
    ctx.translate(23, kind === 'dragonfly' ? 25 : 32);
    if (kind === 'dragon') ctx.scale(0.62, 0.75);
    if (kind === 'dragonfly') ctx.scale(1.55, 1.55);
    PAINT_MOB[kind](ctx, true, false);
  }

  return { TERRAIN, FLUID, SLANT, RISE, BLOCK_HEIGHT, icon, polygon, cubeFaces,
    paintFace, paintLiquid, groundDetail, paintMob, previewBlock, previewMob };
})();
