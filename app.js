(() => {
  const R = 0.08205746;
  const R_SI = 8.314462618;
  const SPEED_MAX = 2800;
  const V_MIN = 4;
  const V_MAX = 10;
  const N_MIN = 0.3;
  const N_MAX = 0.8;
  const T_MIN = 200;
  const T_MAX = 500;
  const PHELD_MIN = 1;
  const PHELD_MAX = 2;
  const REAL_VMIN = 0.3;
  const REAL_VMAX = 0.9;
  const DEFAULT_T = 300;
  const DEFAULT_N = 0.5;
  const DEFAULT_V = 6;

  const MOLECULES = [
    { id: "H2", name: "Hydrogen", formula: "H₂", mass: 2.016, radius: 2.9, a: 0.244, b: 0.0266 },
    { id: "He", name: "Helium", formula: "He", mass: 4.003, radius: 2.8, a: 0.034, b: 0.0237 },
    { id: "CH4", name: "Methane", formula: "CH₄", mass: 16.043, radius: 3.8, a: 2.25, b: 0.0428 },
    { id: "Ne", name: "Neon", formula: "Ne", mass: 20.18, radius: 3.0, a: 0.211, b: 0.0171 },
    { id: "N2", name: "Nitrogen", formula: "N₂", mass: 28.014, radius: 3.7, a: 1.39, b: 0.0391 },
    { id: "O2", name: "Oxygen", formula: "O₂", mass: 31.998, radius: 3.6, a: 1.36, b: 0.0318 },
    { id: "Ar", name: "Argon", formula: "Ar", mass: 39.948, radius: 3.6, a: 1.34, b: 0.0322 },
    { id: "CO2", name: "Carbon dioxide", formula: "CO₂", mass: 44.009, radius: 3.5, a: 3.59, b: 0.0427 },
  ];

  const byId = (id) => MOLECULES.find((m) => m.id === id) || MOLECULES[4];

  const IDEAL_VARS = {
    P: { name: "Pressure", unit: "atm", min: 1.5, max: 3, step: 0.01, digits: 2 },
    V: { name: "Volume", unit: "L", min: V_MIN, max: V_MAX, step: 0.01, digits: 2 },
    n: { name: "Amount", unit: "mol", min: N_MIN, max: N_MAX, step: 0.01, digits: 2 },
    T: { name: "Temperature", unit: "K", min: T_MIN, max: T_MAX, step: 1, digits: 0 },
  };
  const IDEAL_ORDER = ["P", "V", "n", "T"];
  const IDEAL_FORMULA = { P: "P = nRT / V", V: "V = nRT / P", n: "n = PV / RT", T: "T = PV / nR" };
  const IDEAL_DEFAULT_X = { P: "V", V: "T", n: "V", T: "P" };

  const state = {
    ref: null,
    tab: "laws",
    mode: "boyle",
    molecule: "N2",
    moleculeB: "H2",
    mixture: false,
    T: DEFAULT_T,
    TB: 450,
    V: DEFAULT_V,
    n: DEFAULT_N,
    nB: 0.4,
    Pheld: 1,
    P: 1.53,
    solveFor: "P",
    idealX: "V",
    paused: false,
    compare: false,
    records: [],
    dragging: false,
  };

  const chambers = {
    a: { particles: [], hist: new Float64Array(24) },
    b: { particles: [], hist: new Float64Array(24) },
  };

  const EFFUSION_COUNT = 50;
  const EFFUSION_TIME = 20;
  const GAS_COLORS = ["#3ec6b0", "#e0b15a"];
  const effusion = { time: 0, done: false, lanes: [], size: "", boxes: [] };

  let layout = { left: 36, maxW: 500, box: null };

  const el = {
    molecule: document.getElementById("molecule"),
    moleculeB: document.getElementById("moleculeB"),
    mixtureToggle: document.getElementById("mixtureToggle"),
    mixtureWrap: document.getElementById("mixtureWrap"),
    mixtureControls: document.getElementById("mixtureControls"),
    massNote: document.getElementById("massNote"),
    heldNote: document.getElementById("heldNote"),
    tempWrap: document.getElementById("tempWrap"),
    tempNum: document.getElementById("tempNum"),
    tempSlider: document.getElementById("tempSlider"),
    tempC: document.getElementById("tempC"),
    tempBWrap: document.getElementById("tempBWrap"),
    tempBNum: document.getElementById("tempBNum"),
    tempBSlider: document.getElementById("tempBSlider"),
    amountWrap: document.getElementById("amountWrap"),
    amountLabel: document.getElementById("amountLabel"),
    amountNum: document.getElementById("amountNum"),
    amountSlider: document.getElementById("amountSlider"),
    amountBWrap: document.getElementById("amountBWrap"),
    amountBNum: document.getElementById("amountBNum"),
    amountBSlider: document.getElementById("amountBSlider"),
    pressureHeldWrap: document.getElementById("pressureHeldWrap"),
    pressureHeldNum: document.getElementById("pressureHeldNum"),
    pressureHeldSlider: document.getElementById("pressureHeldSlider"),
    volumeLabel: document.getElementById("volumeLabel"),
    volumeSlider: document.getElementById("volumeSlider"),
    compareWrap: document.getElementById("compareWrap"),
    compareToggle: document.getElementById("compareToggle"),
    pauseBtn: document.getElementById("pauseBtn"),
    resetBtn: document.getElementById("resetBtn"),
    clearBtn: document.getElementById("clearBtn"),
    effusionRestart: document.getElementById("effusionRestart"),
    chamber: document.getElementById("chamber"),
    chamberCaption: document.getElementById("chamberCaption"),
    readouts: document.getElementById("readouts"),
    chartMain: document.getElementById("chartMain"),
    chartBoltzmann: document.getElementById("chartBoltzmann"),
    chartMainTitle: document.getElementById("chartMainTitle"),
    boltzmannTitle: document.getElementById("boltzmannTitle"),
    boltzmannCard: document.getElementById("boltzmannCard"),
    boltzmannNote: document.getElementById("boltzmannNote"),
    lawTitle: document.getElementById("lawTitle"),
    lawStatement: document.getElementById("lawStatement"),
    lawEquation: document.getElementById("lawEquation"),
    lawProportion: document.getElementById("lawProportion"),
    graphRelation: document.getElementById("graphRelation"),
    lawHint: document.getElementById("lawHint"),
    invariantNote: document.getElementById("invariantNote"),
    lawModes: document.getElementById("lawModes"),
    legendNote: document.getElementById("legendNote"),
    speedLegend: document.getElementById("speedLegend"),
    pvnrtPanel: document.getElementById("pvnrtPanel"),
    pvnrtGrid: document.getElementById("pvnrtGrid"),
    pvnrtEquation: document.getElementById("pvnrtEquation"),
    pvnrtChange: document.getElementById("pvnrtChange"),
  };

  function clamp(v, a, b) {
    return Math.max(a, Math.min(b, v));
  }

  function gaussian() {
    let u = 0;
    let v = 0;
    while (u === 0) u = Math.random();
    while (v === 0) v = Math.random();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }

  function sampleVelocity(T, massG) {
    const sigma = Math.sqrt((R_SI * T) / (massG / 1000));
    return { vx: gaussian() * sigma, vy: gaussian() * sigma, vz: gaussian() * sigma };
  }

  function speedOf(p) {
    return Math.hypot(p.vx, p.vy, p.vz);
  }

  function vMp(T, massG) {
    return Math.sqrt((2 * R_SI * T) / (massG / 1000));
  }
  function vAvg(T, massG) {
    return Math.sqrt((8 * R_SI * T) / (Math.PI * (massG / 1000)));
  }
  function vRms(T, massG) {
    return Math.sqrt((3 * R_SI * T) / (massG / 1000));
  }

  function mb(v, T, massG) {
    const M = massG / 1000;
    const a = M / (2 * Math.PI * R_SI * T);
    return 4 * Math.PI * v * v * Math.pow(a, 1.5) * Math.exp((-M * v * v) / (2 * R_SI * T));
  }

  function volumeRange() {
    if (state.tab === "real") return { min: REAL_VMIN, max: REAL_VMAX };
    if (state.tab === "laws" && state.mode === "charles") {
      return { min: (state.n * R * T_MIN) / state.Pheld, max: (state.n * R * T_MAX) / state.Pheld };
    }
    if (state.tab === "laws" && state.mode === "avogadro") {
      return { min: (N_MIN * R * state.T) / PHELD_MAX, max: (N_MAX * R * state.T) / PHELD_MIN };
    }
    if (isIdealExplorer() && state.solveFor === "V") return idealSpan(state.idealX, "V", idealVals());
    return { min: V_MIN, max: V_MAX };
  }

  function idealSpan(xName, yName, vals) {
    const cfg = IDEAL_VARS[xName];
    const a = solveIdeal(yName, { ...vals, [xName]: cfg.min });
    const b = solveIdeal(yName, { ...vals, [xName]: cfg.max });
    return { min: Math.min(a, b), max: Math.max(a, b) };
  }

  function idealPressure(n, V, T) {
    return (n * R * T) / V;
  }

  function realPressure(n, V, T, mol) {
    const denom = Math.max(0.04, V - n * mol.b);
    return (n * R * T) / denom - mol.a * (n / V) * (n / V);
  }

  function derived() {
    const T = state.T;
    const n = state.n;
    let V = state.V;
    let P;
    if (state.tab === "laws" && (state.mode === "charles" || state.mode === "avogadro")) {
      P = state.Pheld;
      V = (n * R * T) / P;
    } else if (isIdealExplorer()) {
      P = state.P;
    } else if (state.tab === "dalton") {
      P = idealPressure(state.n + state.nB, V, T);
    } else if (state.tab === "real") {
      P = realPressure(n, V, T, byId(state.molecule));
    } else {
      P = idealPressure(n, V, T);
    }
    return { T, V, n, P };
  }

  function isIdealExplorer() {
    return state.tab === "laws" && state.mode === "explore";
  }

  function idealVals() {
    return { P: state.P, V: state.V, n: state.n, T: state.T };
  }

  function solveIdeal(name, v) {
    if (name === "P") return (v.n * R * v.T) / v.V;
    if (name === "V") return (v.n * R * v.T) / v.P;
    if (name === "n") return (v.P * v.V) / (R * v.T);
    return (v.P * v.V) / (v.n * R);
  }

  function isInverse(a, b) {
    const left = ["P", "V"];
    return left.includes(a) === left.includes(b);
  }

  function formatIdeal(name, value) {
    return value.toFixed(IDEAL_VARS[name].digits);
  }

  function setIdealVar(name, raw) {
    if (name === state.solveFor) return;
    const cfg = IDEAL_VARS[name];
    const input = Number(raw);
    if (!Number.isFinite(input)) return;
    const s = state.solveFor;
    const before = idealVals();
    const vals = { ...before, [name]: clamp(input, cfg.min, cfg.max) };
    vals[s] = solveIdeal(s, vals);
    if (state.idealX !== name) {
      state.idealX = name;
      state.records = [];
    }
    if (vals.T !== state.T) rescaleTemperature(chambers.a.particles, state.T, vals.T);
    state.P = vals.P;
    state.V = vals.V;
    state.n = vals.n;
    state.T = vals.T;
    describeIdealChange(name, before, vals);
    recordPoint();
  }

  function describeIdealChange(name, before, after) {
    const s = state.solveFor;
    const fx = after[name] / before[name];
    if (!(Math.abs(fx - 1) > 1e-6)) return;
    const fs = after[s] / before[s];
    const dir = (f) => (f > 1 ? "went up" : "went down");
    const kind = isInverse(name, s) ? "opposite ways (inverse)" : "the same way (direct)";
    state.idealMessage = `${name} ${dir(fx)} (×${fx.toFixed(2)}), so ${s} ${dir(fs)} (×${fs.toFixed(2)}). ${name} and ${s} change ${kind}.`;
  }

  function setSolveFor(name) {
    if (!IDEAL_VARS[name] || name === state.solveFor) return;
    state.solveFor = name;
    state.idealX = IDEAL_DEFAULT_X[name];
    const vals = idealVals();
    for (const k of IDEAL_ORDER) {
      if (k !== name) vals[k] = clamp(vals[k], IDEAL_VARS[k].min, IDEAL_VARS[k].max);
    }
    vals[name] = solveIdeal(name, vals);
    if (vals.T !== state.T) rescaleTemperature(chambers.a.particles, state.T, vals.T);
    Object.assign(state, vals);
    state.records = [];
    state.idealMessage = `Now calculating ${IDEAL_VARS[name].name.toLowerCase()}. Change one of the other variables.`;
    recordPoint();
  }

  function canDragVolume() {
    if (state.tab === "graham") return false;
    if (isIdealExplorer()) return state.solveFor !== "V";
    if (state.tab === "dalton" || state.tab === "real") return true;
    if (state.tab === "speeds") return true;
    return state.mode !== "charles" && state.mode !== "avogadro";
  }

  function volumeToWidth(V, maxW) {
    const range = volumeRange();
    return maxW * clamp(V / range.max, 0, 1);
  }

  function widthToVolume(w, maxW) {
    const range = volumeRange();
    return clamp((w / maxW) * range.max, range.min, range.max);
  }

  function particleCount(n) {
    return clamp(Math.round(n * 90), 10, 120);
  }

  function spawn(box, T, mol, species) {
    const vel = sampleVelocity(T, mol.mass);
    const r = mol.radius;
    return {
      x: box.x + r + 2 + Math.random() * Math.max(4, box.w - 2 * r - 4),
      y: box.y + r + 2 + Math.random() * Math.max(4, box.h - 2 * r - 4),
      vx: vel.vx,
      vy: vel.vy,
      vz: vel.vz,
      r,
      mass: mol.mass,
      species,
      trail: [],
    };
  }

  function rescaleTemperature(particles, fromT, toT) {
    if (!(fromT > 0) || !(toT > 0)) return;
    const s = Math.sqrt(toT / fromT);
    for (const p of particles) {
      p.vx *= s;
      p.vy *= s;
      p.vz *= s;
    }
  }

  function secondGas() {
    if (state.moleculeB === state.molecule) return state.molecule === "H2" ? byId("CO2") : byId("H2");
    return byId(state.moleculeB);
  }

  function fitSpecies(chamber, box, T, mol, species, want) {
    const countSpecies = () => chamber.particles.filter((p) => p.species === species).length;
    let have = countSpecies();
    while (have < want) {
      chamber.particles.push(spawn(box, T, mol, species));
      have++;
    }
    let left = have - want;
    for (let i = chamber.particles.length - 1; i >= 0 && left > 0; i--) {
      if (chamber.particles[i].species === species) {
        chamber.particles.splice(i, 1);
        left--;
      }
    }
    for (const p of chamber.particles) {
      if (p.species !== species) continue;
      if (p.mass !== mol.mass) {
        const ratio = Math.sqrt(p.mass / mol.mass);
        p.vx *= ratio;
        p.vy *= ratio;
        p.vz *= ratio;
        p.mass = mol.mass;
        p.r = mol.radius;
      }
      containInBox(p, box);
    }
  }

  function syncChamber(key, box, n, T, primary, mix, count) {
    const chamber = chambers[key];
    const target = count || particleCount(n);
    const secondary = secondGas();
    const wantB = mix ? Math.round(target * 0.5) : 0;
    const wantA = target - wantB;
    fitSpecies(chamber, box, T, primary, "A", wantA);
    fitSpecies(chamber, box, T, secondary, "B", wantB);
    chamber.particles = chamber.particles.filter((p) => p.species === "A" || p.species === "B");
  }

  function syncDalton(box) {
    const totalN = state.n + state.nB;
    const target = particleCount(totalN);
    const wantA = clamp(Math.round(target * (state.n / totalN)), 4, target - 4);
    const wantB = target - wantA;
    fitSpecies(chambers.a, box, state.T, byId(state.molecule), "A", wantA);
    fitSpecies(chambers.a, box, state.T, secondGas(), "B", wantB);
  }

  function chamberBoxes(d, width, height) {
    const padL = 28;
    const padR = 48;
    const padT = 34;
    const padB = 24;
    const compare = state.tab === "speeds" && state.compare;
    const gap = compare ? 18 : 0;
    const maxW = width - padL - padR - gap;
    const fullW = compare ? maxW / 2 : maxW;
    const h = height - padT - padB;
    const w = Math.max(48, volumeToWidth(d.V, fullW));
    layout = { left: padL, maxW: fullW, box: null };
    const a = { x: padL, y: padT, w, h, T: d.T };
    layout.box = a;
    const boxes = [a];
    if (compare) {
      boxes.push({
        x: padL + fullW + gap,
        y: padT,
        w: Math.max(48, volumeToWidth(d.V, fullW)),
        h,
        T: state.TB,
      });
    }
    return boxes;
  }

  function effusionLanes(width, height) {
    const pad = 16;
    const head = 28;
    const gap = 12;
    const totalW = Math.max(200, width - pad * 2);
    const laneH = Math.max(60, (height - pad * 2 - head * 2 - gap) / 2);
    const srcW = Math.round(totalW * 0.58);
    layout = { left: pad, maxW: srcW, box: null };
    return [0, 1].map((i) => {
      const y = pad + head + i * (laneH + head + gap);
      const src = { x: pad, y, w: srcW, h: laneH, T: state.T };
      const out = { x: pad + srcW, y, w: totalW - srcW, h: laneH, T: state.T };
      const mid = y + laneH / 2;
      const half = Math.max(14, laneH * 0.2);
      return { src, out, hole: { top: mid - half, bottom: mid + half } };
    });
  }

  function effusionRadius(mol) {
    return 2.6 + Math.cbrt(mol.mass) * 0.75;
  }

  function setupEffusion(lanes, size) {
    const mols = [byId(state.molecule), secondGas()];
    effusion.time = 0;
    effusion.done = false;
    effusion.size = size;
    effusion.boxes = lanes;
    effusion.lanes = mols.map((mol, i) => {
      const inside = [];
      const src = lanes[i].src;
      for (let k = 0; k < EFFUSION_COUNT; k++) {
        const p = spawn(src, state.T, mol, i ? "B" : "A");
        p.r = effusionRadius(mol);
        p.x = src.x + p.r + Math.random() * src.w * 0.85;
        containInBox(p, src);
        inside.push(p);
      }
      return { mol, color: GAS_COLORS[i], inside, outside: [], flash: 0 };
    });
  }

  function resizeEffusion(lanes, size) {
    const move = (list, from, to) => {
      for (const p of list) {
        p.x = to.x + ((p.x - from.x) / from.w) * to.w;
        p.y = to.y + ((p.y - from.y) / from.h) * to.h;
        containInBox(p, to);
      }
    };
    effusion.lanes.forEach((lane, i) => {
      move(lane.inside, effusion.boxes[i].src, lanes[i].src);
      move(lane.outside, effusion.boxes[i].out, lanes[i].out);
    });
    effusion.size = size;
    effusion.boxes = lanes;
  }

  function stepEffusion(lanes, dt) {
    const lightest = Math.min(...effusion.lanes.map((l) => l.mol.mass));
    const visual = 170 / vAvg(DEFAULT_T, lightest);
    effusion.time = Math.min(EFFUSION_TIME, effusion.time + dt);
    effusion.lanes.forEach((lane, i) => {
      const { src, out, hole } = lanes[i];
      const wall = src.x + src.w;
      for (let k = lane.inside.length - 1; k >= 0; k--) {
        const p = lane.inside[k];
        p.x += p.vx * visual * dt;
        p.y += p.vy * visual * dt;
        if (p.x > wall - p.r && p.vx > 0 && p.y > hole.top && p.y < hole.bottom) {
          lane.outside.push(p);
          const fresh = spawn(src, state.T, lane.mol, p.species);
          fresh.r = p.r;
          fresh.x = src.x + fresh.r + Math.random() * src.w * 0.85;
          fresh.fade = 0;
          containInBox(fresh, src);
          lane.inside[k] = fresh;
          lane.flash = 1;
          continue;
        }
        if (p.fade < 1) p.fade = Math.min(1, p.fade + dt * 2);
        containInBox(p, src);
      }
      for (const p of lane.outside) {
        p.x += p.vx * visual * 0.45 * dt;
        p.y += p.vy * visual * 0.45 * dt;
        if (p.x < out.x + p.r && p.vx > 0) {
          p.y = clamp(p.y, out.y + p.r, out.y + out.h - p.r);
          continue;
        }
        containInBox(p, out);
      }
      lane.flash = Math.max(0, lane.flash - dt * 3);
    });
    if (effusion.time >= EFFUSION_TIME) effusion.done = true;
  }

  function collide(particles) {
    for (let i = 0; i < particles.length; i++) {
      for (let j = i + 1; j < particles.length; j++) {
        const a = particles[i];
        const b = particles[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const minD = a.r + b.r;
        const dist2 = dx * dx + dy * dy;
        if (dist2 >= minD * minD || dist2 === 0) continue;
        const dist = Math.sqrt(dist2);
        const nx = dx / dist;
        const ny = dy / dist;
        const overlap = minD - dist;
        const inv = 1 / a.mass + 1 / b.mass;
        a.x -= nx * overlap * (1 / a.mass) / inv;
        a.y -= ny * overlap * (1 / a.mass) / inv;
        b.x += nx * overlap * (1 / b.mass) / inv;
        b.y += ny * overlap * (1 / b.mass) / inv;
        const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
        if (rel <= 0) continue;
        const impulse = (2 * rel) / inv;
        a.vx -= (impulse * nx) / a.mass;
        a.vy -= (impulse * ny) / a.mass;
        b.vx += (impulse * nx) / b.mass;
        b.vy += (impulse * ny) / b.mass;
      }
    }
  }

  function containInBox(p, box) {
    const left = box.x + p.r;
    const right = box.x + box.w - p.r;
    const top = box.y + p.r;
    const bottom = box.y + box.h - p.r;
    if (p.x < left) {
      p.x = left + (left - p.x);
      p.vx = Math.abs(p.vx);
    } else if (p.x > right) {
      p.x = right - (p.x - right);
      p.vx = -Math.abs(p.vx);
    }
    if (p.y < top) {
      p.y = top + (top - p.y);
      p.vy = Math.abs(p.vy);
    } else if (p.y > bottom) {
      p.y = bottom - (p.y - bottom);
      p.vy = -Math.abs(p.vy);
    }
    p.x = clamp(p.x, left, Math.max(left, right));
    p.y = clamp(p.y, top, Math.max(top, bottom));
  }

  function stepParticles(particles, box, dt) {
    const visual = 0.22;
    let maxSpeed = 1;
    for (const p of particles) maxSpeed = Math.max(maxSpeed, Math.hypot(p.vx, p.vy));
    const steps = clamp(Math.ceil((maxSpeed * visual * dt) / 3.5), 1, 10);
    const h = dt / steps;

    for (let s = 0; s < steps; s++) {
      for (const p of particles) {
        p.x += p.vx * visual * h;
        p.y += p.vy * visual * h;
      }
      collide(particles);
      for (const p of particles) containInBox(p, box);
    }

    for (const p of particles) {
      p.trail.push({ x: p.x, y: p.y });
      if (p.trail.length > 6) p.trail.shift();
    }

    if (Math.random() < 0.04 && particles.length) {
      const p = particles[(Math.random() * particles.length) | 0];
      const vel = sampleVelocity(box.T, p.mass);
      p.vx = vel.vx;
      p.vy = vel.vy;
      p.vz = vel.vz;
    }
  }

  function speedColor(speed) {
    const t = clamp(speed / SPEED_MAX, 0, 1);
    const stops = [
      [0, 56, 132, 255],
      [0.22, 40, 196, 210],
      [0.42, 72, 196, 96],
      [0.62, 232, 208, 64],
      [0.8, 240, 140, 48],
      [1, 232, 64, 72],
    ];
    let i = 0;
    while (i < stops.length - 2 && t > stops[i + 1][0]) i++;
    const a = stops[i];
    const b = stops[i + 1];
    const u = (t - a[0]) / (b[0] - a[0] || 1);
    return `rgb(${Math.round(a[1] + (b[1] - a[1]) * u)},${Math.round(a[2] + (b[2] - a[2]) * u)},${Math.round(a[3] + (b[3] - a[3]) * u)})`;
  }

  function fitCanvas(canvas) {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(rect.width * dpr));
    const h = Math.max(1, Math.round(rect.height * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w: rect.width, h: rect.height };
  }

  function drawParticles(ctx, particles, bySpecies) {
    for (const p of particles) {
      if (p.trail.length > 1) {
        ctx.beginPath();
        ctx.strokeStyle = "rgba(200, 220, 235, 0.2)";
        ctx.lineWidth = 1.2;
        ctx.moveTo(p.trail[0].x, p.trail[0].y);
        for (let i = 1; i < p.trail.length; i++) ctx.lineTo(p.trail[i].x, p.trail[i].y);
        ctx.stroke();
      }
      ctx.beginPath();
      if (bySpecies) ctx.fillStyle = p.species === "B" ? "#e0b15a" : "#3ec6b0";
      else ctx.fillStyle = speedColor(speedOf(p));
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
      if (!bySpecies && p.species === "B") {
        ctx.strokeStyle = "rgba(255,255,255,0.9)";
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }
  }

  function drawPiston(ctx, box, draggable) {
    ctx.fillStyle = draggable ? "#e7eef4" : "#b7c4ce";
    ctx.fillRect(box.x + box.w - 2, box.y - 8, 12, box.h + 16);
    ctx.fillStyle = draggable ? "#d7a24a" : "#8ea0ad";
    ctx.fillRect(box.x + box.w + 10, box.y + box.h / 2 - 16, 14, 32);
    if (draggable) {
      ctx.fillStyle = "#1d2730";
      ctx.fillRect(box.x + box.w + 14, box.y + box.h / 2 - 8, 2, 16);
      ctx.fillRect(box.x + box.w + 18, box.y + box.h / 2 - 8, 2, 16);
    }
  }

  function drawChamber(boxes, d) {
    const { ctx, w, h } = fitCanvas(el.chamber);
    ctx.fillStyle = "#12202b";
    ctx.fillRect(0, 0, w, h);

    boxes.forEach((box, index) => {
      const heat = clamp((box.T - T_MIN) / (T_MAX - T_MIN), 0, 1);
      ctx.fillStyle = `rgba(${36 + heat * 60}, ${64 - heat * 16}, ${96 - heat * 40}, 0.45)`;
      ctx.fillRect(box.x, box.y, box.w, box.h);
      ctx.strokeStyle = "#9eb0be";
      ctx.lineWidth = 2;
      ctx.strokeRect(box.x, box.y, box.w, box.h);
      drawPiston(ctx, box, index === 0 && canDragVolume());
      const particles = index === 0 ? chambers.a.particles : chambers.b.particles;
      drawParticles(ctx, particles, state.tab === "dalton");

      ctx.fillStyle = "#e7eef4";
      ctx.font = "13px Segoe UI, sans-serif";
      const formula = state.tab === "dalton"
        ? `${byId(state.molecule).formula} + ${secondGas().formula}`
        : state.mixture && index === 0
          ? `${byId(state.molecule).formula} + ${secondGas().formula}`
          : byId(state.molecule).formula;
      ctx.fillText(`${formula}   ${box.T.toFixed(0)} K   ${d.V.toFixed(2)} L`, box.x + 8, box.y - 12);
    });
  }

  function drawEffusion(lanes) {
    const { ctx, w, h } = fitCanvas(el.chamber);
    ctx.fillStyle = "#12202b";
    ctx.fillRect(0, 0, w, h);
    const lightest = Math.min(...effusion.lanes.map((l) => l.mol.mass));
    effusion.lanes.forEach((lane, i) => {
      const { src, out, hole } = lanes[i];
      const wall = src.x + src.w;
      const mol = lane.mol;

      ctx.fillStyle = lane.color;
      ctx.beginPath();
      ctx.arc(src.x + 6, src.y - 13, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#e7eef4";
      ctx.font = "600 13px Segoe UI, sans-serif";
      const title = `${mol.formula}  ${mol.name}`;
      ctx.fillText(title, src.x + 18, src.y - 9);
      const tw = ctx.measureText(title).width;
      ctx.font = "12px Segoe UI, sans-serif";
      ctx.fillStyle = "#9fb0be";
      ctx.fillText(`${mol.mass.toFixed(1)} g/mol · ${mol.mass === lightest ? "lighter" : "heavier"}`, src.x + 28 + tw, src.y - 9);

      ctx.textAlign = "right";
      ctx.fillStyle = lane.color;
      ctx.font = "600 13px Segoe UI, sans-serif";
      ctx.fillText(`${lane.outside.length} escaped`, out.x + out.w, src.y - 9);
      ctx.textAlign = "left";

      ctx.fillStyle = "rgba(40, 68, 92, 0.55)";
      ctx.fillRect(src.x, src.y, src.w, src.h);
      ctx.fillStyle = "rgba(255, 255, 255, 0.03)";
      ctx.fillRect(out.x, out.y, out.w, out.h);

      ctx.strokeStyle = "#3a4f60";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(wall, out.y);
      ctx.lineTo(out.x + out.w, out.y);
      ctx.lineTo(out.x + out.w, out.y + out.h);
      ctx.lineTo(wall, out.y + out.h);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.strokeStyle = "#9eb0be";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(wall, hole.top);
      ctx.lineTo(wall, src.y);
      ctx.lineTo(src.x, src.y);
      ctx.lineTo(src.x, src.y + src.h);
      ctx.lineTo(wall, src.y + src.h);
      ctx.lineTo(wall, hole.bottom);
      ctx.stroke();

      ctx.globalAlpha = 0.15 + lane.flash * 0.4;
      ctx.fillStyle = lane.color;
      ctx.fillRect(wall - 2, hole.top, 4, hole.bottom - hole.top);
      ctx.globalAlpha = 1;
      ctx.fillStyle = lane.flash > 0 ? lane.color : "#e7eef4";
      ctx.fillRect(wall - 3, hole.top - 4, 6, 4);
      ctx.fillRect(wall - 3, hole.bottom, 6, 4);

      ctx.fillStyle = "#9fb0be";
      ctx.font = "11px Segoe UI, sans-serif";
      ctx.fillText("hole →", wall + 8, hole.top - 6);

      ctx.fillStyle = lane.color;
      for (const p of lane.inside) {
        ctx.globalAlpha = p.fade ?? 1;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 0.7;
      for (const p of lane.outside) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    });
  }

  function niceMax(value) {
    if (!(value > 0)) return 1;
    const exp = Math.pow(10, Math.floor(Math.log10(value)));
    const n = value / exp;
    const nice = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((s) => n <= s + 1e-9);
    return nice * exp;
  }

  function fitWindow(lo, hi) {
    const raw = (hi - lo) / 4;
    const exp = Math.pow(10, Math.floor(Math.log10(raw)));
    const step = [1, 2, 2.5, 5, 10].map((s) => s * exp).find((s) => s >= raw * 0.8);
    const yMin = Math.max(0, Math.floor((lo - step * 0.25) / step) * step);
    const yMax = Math.ceil((hi + step * 0.25) / step) * step;
    return { yMin, yMax, yStep: step };
  }

  function tickDivisions(range) {
    for (const div of [5, 4, 6, 3, 8]) {
      const step = range / div;
      const m = step / Math.pow(10, Math.floor(Math.log10(step)));
      if ([1, 2, 2.5, 5, 10].some((s) => Math.abs(m - s) < 1e-6)) return div;
    }
    return 4;
  }

  function formatTick(v) {
    if (Math.abs(v) >= 100) return v.toFixed(0);
    return String(Number(v.toFixed(3)));
  }

  function drawChart(canvas, spec) {
    const { ctx, w, h } = fitCanvas(canvas);
    ctx.fillStyle = "#12202b";
    ctx.fillRect(0, 0, w, h);

    const pad = { l: 64, r: 12, t: 18, b: 34 };
    const plotW = w - pad.l - pad.r;
    const plotH = h - pad.t - pad.b;
    const xMax = spec.xMax === spec.xMin ? spec.xMin + 1 : spec.xMax;
    const yMax = spec.yMax === spec.yMin ? spec.yMin + 1 : spec.yMax;
    const X = (x) => pad.l + ((x - spec.xMin) / (xMax - spec.xMin)) * plotW;
    const Y = (y) => pad.t + (1 - (y - spec.yMin) / (yMax - spec.yMin)) * plotH;

    ctx.strokeStyle = "#2a3d4c";
    ctx.fillStyle = "#b7c6d2";
    ctx.font = "11px Segoe UI, sans-serif";
    const yDiv = spec.yStep ? Math.round((yMax - spec.yMin) / spec.yStep) : tickDivisions(yMax - spec.yMin);
    for (let i = 0; i <= yDiv; i++) {
      const y = spec.yMin + ((yMax - spec.yMin) * i) / yDiv;
      const py = Y(y);
      ctx.beginPath();
      ctx.moveTo(pad.l, py);
      ctx.lineTo(pad.l + plotW, py);
      ctx.stroke();
      ctx.fillText(formatTick(y), 18, py + 3);
    }
    const xDiv = tickDivisions(xMax - spec.xMin);
    for (let i = 0; i <= xDiv; i++) {
      const x = spec.xMin + ((xMax - spec.xMin) * i) / xDiv;
      ctx.fillText(formatTick(x), X(x) - 10, h - 16);
    }

    ctx.strokeStyle = "#8aa0b0";
    ctx.beginPath();
    ctx.moveTo(pad.l, pad.t);
    ctx.lineTo(pad.l, pad.t + plotH);
    ctx.lineTo(pad.l + plotW, pad.t + plotH);
    ctx.stroke();

    ctx.fillStyle = "#e7eef4";
    ctx.textAlign = "center";
    ctx.fillText(spec.xLabel, pad.l + plotW / 2, h - 4);
    ctx.textAlign = "left";

    if (spec.yLabel) {
      ctx.save();
      ctx.translate(12, pad.t + plotH / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.textAlign = "center";
      ctx.fillStyle = "#e7eef4";
      ctx.fillText(spec.yLabel, 0, 0);
      ctx.restore();
    }

    for (const series of spec.series) {
      if (!series.data.length) continue;
      if (series.type === "bars") {
        const bw = Math.max(2, (plotW / Math.max(series.data.length, 8)) * 0.55);
        ctx.fillStyle = series.color;
        for (const pt of series.data) {
          const y = Y(pt.y);
          const base = Y(Math.max(spec.yMin, 0));
          ctx.globalAlpha = 0.8;
          ctx.fillRect(X(pt.x) - bw / 2, Math.min(y, base), bw, Math.abs(base - y));
          ctx.globalAlpha = 1;
        }
      } else if (series.type === "points") {
        ctx.fillStyle = series.color;
        for (const pt of series.data) {
          ctx.beginPath();
          ctx.arc(X(pt.x), Y(pt.y), 3.5, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        ctx.beginPath();
        ctx.strokeStyle = series.color;
        ctx.lineWidth = series.width || 2;
        series.data.forEach((pt, i) => {
          const x = X(pt.x);
          const y = Y(clamp(pt.y, spec.yMin, yMax));
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.stroke();
      }
    }

    if (spec.marker) {
      ctx.beginPath();
      ctx.fillStyle = "#ffffff";
      ctx.arc(X(spec.marker.x), Y(clamp(spec.marker.y, spec.yMin, yMax)), 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#3ec6b0";
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    if (spec.legend) {
      let lx = pad.l + 8;
      for (const item of spec.legend) {
        ctx.fillStyle = item.color;
        ctx.fillRect(lx, pad.t + 4, 10, 3);
        ctx.fillStyle = "#e7eef4";
        ctx.fillText(item.label, lx + 14, pad.t + 8);
        lx += ctx.measureText(item.label).width + 26;
      }
    }
  }

  function sampleCurve(fn, x0, x1, n) {
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const x = x0 + ((x1 - x0) * i) / n;
      pts.push({ x, y: fn(x) });
    }
    return pts;
  }

  function measurement(d) {
    if (state.tab === "speeds") return { x: d.T, y: vAvg(d.T, byId(state.molecule).mass), tol: 8 };
    if (isIdealExplorer()) {
      const vals = idealVals();
      const xCfg = IDEAL_VARS[state.idealX];
      return { x: vals[state.idealX], y: vals[state.solveFor], tol: (xCfg.max - xCfg.min) / 60 };
    }
    if (state.mode === "boyle" || state.mode === "explore") return { x: d.V, y: d.P, tol: 0.15 };
    if (state.mode === "charles") return { x: d.T, y: d.V, tol: 8 };
    if (state.mode === "gaylussac") return { x: d.T, y: d.P, tol: 8 };
    if (state.mode === "avogadro") return { x: d.n, y: d.V, tol: 0.04 };
    return { x: d.T, y: vAvg(d.T, byId(state.molecule).mass), tol: 8 };
  }

  function recordPoint() {
    if (state.tab !== "laws" && state.tab !== "speeds") return;
    const point = measurement(derived());
    const last = state.records[state.records.length - 1];
    if (last && Math.abs(last.x - point.x) < point.tol) state.records[state.records.length - 1] = point;
    else {
      state.records.push(point);
      if (state.records.length > 30) state.records.shift();
    }
  }

  function drawBoltzmann(d, mol) {
    const { ctx, w, h } = fitCanvas(el.chartBoltzmann);
    ctx.fillStyle = "#12202b";
    ctx.fillRect(0, 0, w, h);

    const other = secondGas();
    const T = d.T;
    const curves = [];
    const ref = state.ref;
    const refMol = ref ? byId(ref.molecule) : null;
    const byAmount = state.tab === "laws" && state.mode === "avogadro";
    const gasChanged = ref && ref.molecule !== state.molecule;
    const amountChanged = byAmount && ref && Math.abs(ref.n - d.n) > 0.005;
    const race = state.tab === "graham";
    const refChanged = !race && ref && (Math.round(ref.T) !== Math.round(T) || gasChanged || amountChanged);
    const showGas = gasChanged || state.tab === "graham" || state.mixture;
    const name = (m, temp, n) => {
      if (byAmount) return showGas ? `${m.formula}, ${n.toFixed(2)} mol` : `${n.toFixed(2)} mol`;
      return showGas ? `${m.formula}, ${Math.round(temp)} K` : `${Math.round(temp)} K`;
    };
    if (refChanged) curves.push({ T: ref.T, mass: refMol.mass, scale: byAmount ? ref.n / N_MAX : 1, color: "#9fb3c2", dash: [6, 5], label: `Before: ${name(refMol, ref.T, ref.n)}` });
    if (race) curves.push({ T, mass: other.mass, color: GAS_COLORS[1], label: other.formula });
    else if (state.mixture) curves.push({ T, mass: other.mass, color: "#d7a0ff", label: `${other.formula}, ${Math.round(T)} K` });
    if (state.tab === "speeds" && state.compare) curves.push({ T: state.TB, mass: mol.mass, color: "#f08c30", label: `${Math.round(state.TB)} K` });
    const main = race
      ? { T, mass: mol.mass, scale: 1, color: GAS_COLORS[0], label: mol.formula }
      : { T, mass: mol.mass, scale: byAmount ? d.n / N_MAX : 1, color: "#ffffff", label: refChanged ? `Now: ${name(mol, T, d.n)}` : name(mol, T, d.n) };

    const all = [main, ...curves];
    const masses = all.map((c) => c.mass);
    const temps = all.map((c) => c.T);
    const xMax = vMp(race ? T : Math.max(T_MAX, ...temps), Math.min(...masses)) * (race ? 2.3 : 2.6);
    const heaviest = Math.max(...masses);
    const coldest = Math.min(T_MIN, ...temps);
    const yMax = byAmount || race
      ? Math.max(...all.map((c) => mb(vMp(c.T, c.mass), c.T, c.mass))) * 1.12
      : mb(vMp(coldest, heaviest), coldest, heaviest) * 1.12;

    const pad = { l: 30, r: 14, t: 26, b: 28 };
    const plotW = w - pad.l - pad.r;
    const plotH = h - pad.t - pad.b;
    const base = pad.t + plotH;
    const X = (v) => pad.l + (v / xMax) * plotW;
    const Y = (y) => base - (Math.min(y, yMax) / yMax) * plotH;
    const curvePts = (c) => sampleCurve((v) => mb(v, c.T, c.mass) * (c.scale ?? 1), 0, xMax, 120);
    const strokeCurve = (pts) => {
      ctx.beginPath();
      pts.forEach((pt, i) => (i ? ctx.lineTo(X(pt.x), Y(pt.y)) : ctx.moveTo(X(pt.x), Y(pt.y))));
      ctx.stroke();
    };

    const mainPts = curvePts(main);
    const grad = ctx.createLinearGradient(X(0), 0, X(xMax), 0);
    for (let i = 0; i <= 10; i++) grad.addColorStop(i / 10, speedColor((xMax * i) / 10));
    ctx.beginPath();
    ctx.moveTo(X(0), base);
    for (const pt of mainPts) ctx.lineTo(X(pt.x), Y(pt.y));
    ctx.lineTo(X(xMax), base);
    ctx.closePath();
    ctx.globalAlpha = race ? 0.22 : 0.5;
    ctx.fillStyle = race ? main.color : grad;
    ctx.fill();
    if (race) {
      const c = curves[0];
      ctx.beginPath();
      ctx.moveTo(X(0), base);
      for (const pt of curvePts(c)) ctx.lineTo(X(pt.x), Y(pt.y));
      ctx.lineTo(X(xMax), base);
      ctx.closePath();
      ctx.fillStyle = c.color;
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.lineWidth = race ? 2.6 : 2;
    for (const c of curves) {
      ctx.strokeStyle = c.color;
      ctx.setLineDash(c.dash || []);
      strokeCurve(curvePts(c));
    }
    ctx.setLineDash([]);
    ctx.strokeStyle = main.color;
    ctx.lineWidth = 2.6;
    strokeCurve(mainPts);

    if (race) {
      ctx.font = "600 13px Segoe UI, sans-serif";
      for (const c of all) {
        const v = vMp(c.T, c.mass);
        const cx = X(v);
        const cy = Y(mb(v, c.T, c.mass));
        ctx.fillStyle = c.color;
        ctx.beginPath();
        ctx.arc(cx, cy, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillText(c.label, cx + 8, Math.max(pad.t + 4, cy - 6));
      }
    } else {
      const mp = vMp(T, mol.mass);
      const px = X(mp);
      const py = Y(mb(mp, T, mol.mass) * main.scale);
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(px, py, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = "12px Segoe UI, sans-serif";
      ctx.fillText("most common speed", px + 8, Math.max(pad.t + 4, py - 6));
    }

    ctx.strokeStyle = "#8aa0b0";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(pad.l, pad.t);
    ctx.lineTo(pad.l, base);
    ctx.lineTo(pad.l + plotW, base);
    ctx.stroke();

    ctx.fillStyle = "#b7c6d2";
    ctx.font = "12px Segoe UI, sans-serif";
    ctx.fillText("slow", pad.l + 2, base + 16);
    ctx.textAlign = "right";
    ctx.fillText("fast", pad.l + plotW, base + 16);
    ctx.textAlign = "center";
    ctx.fillStyle = "#e7eef4";
    ctx.fillText("Molecular speed →", pad.l + plotW / 2, base + 18);
    ctx.save();
    ctx.translate(14, pad.t + plotH / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText("Number of molecules →", 0, 0);
    ctx.restore();

    ctx.textAlign = "right";
    let lx = pad.l + plotW;
    const ly = pad.t - 12;
    for (const c of [main, ...curves].reverse()) {
      ctx.fillStyle = "#e7eef4";
      ctx.fillText(c.label, lx, ly + 4);
      const tw = ctx.measureText(c.label).width;
      ctx.strokeStyle = c.color;
      ctx.lineWidth = 2;
      ctx.setLineDash(c.dash || []);
      ctx.beginPath();
      ctx.moveTo(lx - tw - 22, ly);
      ctx.lineTo(lx - tw - 6, ly);
      ctx.stroke();
      ctx.setLineDash([]);
      lx -= tw + 34;
    }
    ctx.textAlign = "left";

    let note = "The curve shows how many molecules move at each speed. Most are near the peak; a few are very slow or very fast.";
    if (state.tab === "graham" || state.mixture) {
      const lighter = other.mass < mol.mass ? other : mol;
      note = `${lighter.formula} is lighter, so its curve sits further right: its molecules move faster at the same temperature.`;
    } else if (gasChanged) {
      note = mol.mass < refMol.mass
        ? `${mol.formula} is lighter than ${refMol.formula}, so the curve moved right: lighter molecules move faster at the same temperature.`
        : `${mol.formula} is heavier than ${refMol.formula}, so the curve moved left: heavier molecules move slower at the same temperature.`;
    } else if (amountChanged) {
      note = d.n > ref.n
        ? "More gas: the curve got taller because there are more molecules. The peak did not move, because the temperature stayed the same, so each molecule moves just as fast."
        : "Less gas: the curve got shorter because there are fewer molecules. The peak did not move, because the temperature stayed the same, so each molecule moves just as fast.";
    } else if (byAmount) {
      note = "Change the amount of gas. The curve gets taller or shorter, but the speeds stay the same because the temperature does not change.";
    } else if (state.tab === "laws" && state.mode === "boyle") {
      note = "In Boyle’s law the temperature stays the same, so the speeds do not change and this curve stays put. Squeezing the gas raises the pressure because the particles hit the walls more often, not harder.";
    } else if (refChanged) {
      note = T > ref.T
        ? "Hotter gas: the curve moved right and spread out, so the molecules move faster on average. The area stays the same because the number of molecules did not change."
        : "Colder gas: the curve moved left and got taller, so the molecules move slower on average. The area stays the same because the number of molecules did not change.";
    }
    el.boltzmannNote.textContent = note;
  }

  function updateLawCharts(d) {
    const mol = byId(state.molecule);
    const records = state.records;
    if (state.tab === "speeds") {
      el.chartMainTitle.textContent = "Average speed vs. temperature";
      drawChart(el.chartMain, {
        xMin: T_MIN, xMax: T_MAX, yMin: 0, yMax: niceMax(vAvg(T_MAX, mol.mass)),
        xLabel: "Temperature (K)", yLabel: "Average speed (m/s)",
        series: [
          { type: "line", color: "#3ec6b0", data: sampleCurve((T) => vAvg(T, mol.mass), T_MIN, T_MAX, 40) },
          { type: "points", color: "#e0b15a", data: records.map((r) => ({ x: r.x, y: r.y })) },
        ],
        marker: { x: d.T, y: vAvg(d.T, mol.mass) },
      });
      drawBoltzmann(d, mol);
      return;
    }

    if (isIdealExplorer()) {
      const xName = state.idealX;
      const yName = state.solveFor;
      const xCfg = IDEAL_VARS[xName];
      const yCfg = IDEAL_VARS[yName];
      const vals = idealVals();
      const inverse = isInverse(xName, yName);
      const x0 = inverse ? xCfg.min : 0;
      const curve = sampleCurve((x) => solveIdeal(yName, { ...vals, [xName]: x }), x0, xCfg.max, 80);
      const span = idealSpan(xName, yName, vals);
      el.chartMainTitle.textContent = `${yCfg.name} vs. ${xCfg.name.toLowerCase()}`;
      el.graphRelation.textContent = inverse
        ? `${xName} up → ${yName} down. Double ${xName} and ${yName} is cut in half.`
        : `${xName} up → ${yName} up. Double ${xName} and ${yName} doubles.`;
      drawChart(el.chartMain, {
        xMin: x0, xMax: xCfg.max, ...(inverse ? fitWindow(span.min, span.max) : { yMin: 0, yMax: niceMax(span.max) }),
        xLabel: `${xCfg.name} (${xCfg.unit})`, yLabel: `${yCfg.name} (${yCfg.unit})`,
        series: [
          { type: "line", color: "#3ec6b0", data: curve },
          { type: "points", color: "#e0b15a", data: records.map((r) => ({ x: r.x, y: r.y })) },
        ],
        marker: { x: vals[xName], y: vals[yName] },
      });
    } else if (state.mode === "boyle") {
      el.chartMainTitle.textContent = "Pressure vs. volume";
      const curve = sampleCurve((V) => (d.n * R * d.T) / V, V_MIN, V_MAX, 70);
      drawChart(el.chartMain, {
        xMin: V_MIN, xMax: V_MAX, ...fitWindow((d.n * R * d.T) / V_MAX, (d.n * R * d.T) / V_MIN),
        xLabel: "Volume (L)", yLabel: "Pressure (atm)",
        series: [
          { type: "line", color: "#3ec6b0", data: curve },
          { type: "points", color: "#e0b15a", data: records.map((r) => ({ x: r.x, y: r.y })) },
        ],
        marker: { x: d.V, y: d.P },
      });
    } else if (state.mode === "charles") {
      el.chartMainTitle.textContent = "Volume vs. temperature";
      drawChart(el.chartMain, {
        xMin: 0, xMax: T_MAX, yMin: 0, yMax: niceMax((d.n * R * T_MAX) / d.P),
        xLabel: "Temperature (K)", yLabel: "Volume (L)",
        series: [
          { type: "line", color: "#3ec6b0", data: sampleCurve((T) => (d.n * R * T) / d.P, 0, T_MAX, 50) },
          { type: "points", color: "#e0b15a", data: records.map((r) => ({ x: r.x, y: r.y })) },
        ],
        marker: { x: d.T, y: d.V },
      });
    } else if (state.mode === "gaylussac") {
      el.chartMainTitle.textContent = "Pressure vs. temperature";
      drawChart(el.chartMain, {
        xMin: 0, xMax: T_MAX, yMin: 0, yMax: niceMax((d.n * R * T_MAX) / d.V),
        xLabel: "Temperature (K)", yLabel: "Pressure (atm)",
        series: [
          { type: "line", color: "#3ec6b0", data: sampleCurve((T) => (d.n * R * T) / d.V, 0, T_MAX, 50) },
          { type: "points", color: "#e0b15a", data: records.map((r) => ({ x: r.x, y: r.y })) },
        ],
        marker: { x: d.T, y: d.P },
      });
    } else if (state.mode === "avogadro") {
      el.chartMainTitle.textContent = "Volume vs. amount of gas";
      drawChart(el.chartMain, {
        xMin: 0, xMax: N_MAX, yMin: 0, yMax: niceMax((N_MAX * R * d.T) / d.P),
        xLabel: "Amount (mol)", yLabel: "Volume (L)",
        series: [
          { type: "line", color: "#3ec6b0", data: sampleCurve((n) => (n * R * d.T) / d.P, 0, N_MAX, 40) },
          { type: "points", color: "#e0b15a", data: records.map((r) => ({ x: r.x, y: r.y })) },
        ],
        marker: { x: d.n, y: d.V },
      });
    }
    drawBoltzmann(d, mol);
  }

  function updateDaltonCharts(d) {
    const { ctx, w, h } = fitCanvas(el.chartMain);
    ctx.fillStyle = "#12202b";
    ctx.fillRect(0, 0, w, h);
    const a = byId(state.molecule);
    const b = secondGas();
    const pA = (state.n / (state.n + state.nB)) * d.P;
    const pB = d.P - pA;
    el.chartMainTitle.textContent = "Partial pressures add up to the total";

    const pad = { l: 56, r: 24, t: 20, b: 34 };
    const plotH = h - pad.t - pad.b;
    const base = pad.t + plotH;
    const yMax = niceMax(Math.max(1, d.P) * 1.15);
    const Y = (p) => base - (p / yMax) * plotH;
    const slot = (w - pad.l - pad.r) / 3;
    const bw = Math.min(110, slot * 0.5);

    ctx.strokeStyle = "#2a3d4c";
    ctx.fillStyle = "#b7c6d2";
    ctx.font = "11px Segoe UI, sans-serif";
    for (let i = 0; i <= 4; i++) {
      const p = (yMax * i) / 4;
      ctx.beginPath();
      ctx.moveTo(pad.l, Y(p));
      ctx.lineTo(w - pad.r, Y(p));
      ctx.stroke();
      ctx.fillText(formatTick(p), 22, Y(p) + 4);
    }
    ctx.save();
    ctx.translate(12, pad.t + plotH / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.textAlign = "center";
    ctx.fillStyle = "#e7eef4";
    ctx.fillText("Pressure (atm)", 0, 0);
    ctx.restore();

    const bar = (i, segments, label) => {
      const x = pad.l + slot * i + (slot - bw) / 2;
      let top = 0;
      for (const [p, color] of segments) {
        ctx.fillStyle = color;
        ctx.fillRect(x, Y(top + p), bw, Y(top) - Y(top + p));
        top += p;
      }
      ctx.fillStyle = "#e7eef4";
      ctx.font = "13px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`${top.toFixed(2)} atm`, x + bw / 2, Y(top) - 6);
      ctx.fillText(label, x + bw / 2, base + 20);
      ctx.textAlign = "left";
    };
    bar(0, [[pA, "#3ec6b0"]], a.formula);
    bar(1, [[pB, "#e0b15a"]], b.formula);
    bar(2, [[pA, "#3ec6b0"], [pB, "#e0b15a"]], "Total");

    const share = Math.round((state.n / (state.n + state.nB)) * 100);
    el.graphRelation.textContent = `${a.formula} is ${share}% of the gas particles, so it makes ${share}% of the pressure.`;
  }

  function effusionRatioText() {
    const a = byId(state.molecule);
    const b = secondGas();
    const [light, heavy] = a.mass < b.mass ? [a, b] : [b, a];
    const ratio = Math.sqrt(heavy.mass / light.mass);
    if (ratio < 1.15) return `${light.formula} and ${heavy.formula} have similar masses, so they escape at about the same speed.`;
    return `${light.formula} is lighter, so its particles move about ${ratio.toFixed(1)} times as fast as ${heavy.formula} particles and escape faster.`;
  }

  function updateGrahamCharts(d) {
    const { ctx, w, h } = fitCanvas(el.chartMain);
    ctx.fillStyle = "#12202b";
    ctx.fillRect(0, 0, w, h);
    el.chartMainTitle.textContent = "Escape race";

    const left = 70;
    const right = w - 100;
    const barW = Math.max(40, right - left);
    const scale = Math.max(40, ...effusion.lanes.map((l) => l.outside.length));
    effusion.lanes.forEach((lane, i) => {
      const y = 22 + i * 46;
      const n = lane.outside.length;
      ctx.fillStyle = "#e7eef4";
      ctx.font = "600 14px Segoe UI, sans-serif";
      ctx.fillText(lane.mol.formula, 18, y + 17);
      ctx.fillStyle = "#1f3140";
      ctx.beginPath();
      ctx.roundRect(left, y, barW, 24, 6);
      ctx.fill();
      if (n > 0) {
        ctx.fillStyle = lane.color;
        ctx.beginPath();
        ctx.roundRect(left, y, Math.max(8, (barW * n) / scale), 24, 6);
        ctx.fill();
      }
      ctx.fillStyle = "#e7eef4";
      ctx.font = "13px Segoe UI, sans-serif";
      ctx.fillText(`${n} escaped`, right + 12, y + 17);
    });

    const ty = 118;
    ctx.fillStyle = "#9fb0be";
    ctx.font = "12px Segoe UI, sans-serif";
    ctx.fillText("Time", 18, ty + 4);
    ctx.fillStyle = "#1f3140";
    ctx.fillRect(left, ty - 2, barW, 4);
    ctx.fillStyle = "#9fb0be";
    ctx.fillRect(left, ty - 2, (barW * effusion.time) / EFFUSION_TIME, 4);
    ctx.fillText(effusion.done ? "Finished" : `${Math.ceil(EFFUSION_TIME - effusion.time)} s left`, right + 12, ty + 4);

    el.graphRelation.textContent = effusionRatioText();
    drawBoltzmann(d, byId(state.molecule));
  }

  function updateRealCharts(d) {
    const mol = byId(state.molecule);
    const idealCurve = sampleCurve((V) => idealPressure(state.n, V, state.T), REAL_VMIN, REAL_VMAX, 70);
    const realCurve = sampleCurve((V) => realPressure(state.n, V, state.T, mol), REAL_VMIN, REAL_VMAX, 70);
    let peak = 1;
    for (const pt of idealCurve) peak = Math.max(peak, pt.y);
    for (const pt of realCurve) peak = Math.max(peak, pt.y);
    el.chartMainTitle.textContent = "Ideal vs. real pressure";
    drawChart(el.chartMain, {
      xMin: REAL_VMIN, xMax: REAL_VMAX, yMin: 0, yMax: niceMax(peak),
      xLabel: "Volume (L)", yLabel: "Pressure (atm)",
      series: [
        { type: "line", color: "#3ec6b0", data: idealCurve },
        { type: "line", color: "#e0b15a", width: 2.2, data: realCurve },
      ],
      marker: { x: d.V, y: Math.max(0, d.P) },
      legend: [
        { color: "#3ec6b0", label: "Ideal" },
        { color: "#e0b15a", label: "Real" },
      ],
    });
  }

  function lawCopy() {
    return {
      boyle: {
        title: "Boyle’s law",
        statement: "Squeeze a gas into a smaller space and the particles hit the walls more often, so the pressure goes up.",
        equation: "P₁V₁ = P₂V₂",
        proportion: "P ∝ 1/V",
        graph: "Smaller volume → higher pressure. Half the volume means double the pressure.",
        hint: "Drag the gold handle or use the Volume slider to squeeze or expand the gas.",
        held: "Temperature and amount stay the same.",
      },
      charles: {
        title: "Charles’s law",
        statement: "Heat a gas and the particles move faster and push harder, so the gas expands.",
        equation: "V₁ / T₁ = V₂ / T₂",
        proportion: "V ∝ T",
        graph: "Hotter → bigger volume. Double the kelvin temperature and the volume doubles.",
        hint: "Change the temperature and watch the piston move.",
        held: "Pressure and amount stay the same.",
      },
      gaylussac: {
        title: "Gay-Lussac’s law",
        statement: "Heat a gas in a fixed container and the particles hit the walls harder and more often, so the pressure goes up.",
        equation: "P₁ / T₁ = P₂ / T₂",
        proportion: "P ∝ T",
        graph: "Hotter → higher pressure. Double the kelvin temperature and the pressure doubles.",
        hint: "Change the temperature. Leave the piston where it is.",
        held: "Volume and amount stay the same.",
      },
      avogadro: {
        title: "Avogadro’s law",
        statement: "Add more gas particles and the gas needs more room, so the volume grows.",
        equation: "V₁ / n₁ = V₂ / n₂",
        proportion: "V ∝ n",
        graph: "More gas → bigger volume. Double the moles and the volume doubles.",
        hint: "Change the amount of gas and watch the piston move.",
        held: "Temperature and pressure stay the same.",
      },
      explore: {
        title: "Ideal gas law",
        statement: "All four gas laws combined into one equation.",
        equation: "PV = nRT",
        proportion: IDEAL_FORMULA[state.solveFor],
        graph: "",
        hint: "Pick a variable to calculate, then change the others.",
        held: `${IDEAL_VARS[state.solveFor].name} is calculated for you. Change the other variables in the PV = nRT panel.`,
      },
    }[state.mode];
  }

  function tabCopy() {
    if (state.tab === "speeds") {
      return {
        title: "Particle speeds",
        statement: "Temperature is a measure of how fast the particles move. At the same temperature, lighter particles move faster.",
        equation: "Hotter → faster",
        proportion: "Lighter → faster",
        graph: "Hotter gas → faster particles.",
        hint: "Change the temperature or the gas and watch the speed curve below.",
        held: "Change the temperature or the gas.",
      };
    }
    if (state.tab === "dalton") {
      return {
        title: "Dalton’s law of partial pressures",
        statement: "Each gas in a mixture pushes on the walls on its own. Add the pressures together to get the total.",
        equation: "P_total = P₁ + P₂",
        proportion: "More moles → more of the pressure",
        graph: "",
        hint: "Change the amount of each gas, or drag the piston.",
        held: "Temperature stays the same.",
      };
    }
    if (state.tab === "graham") {
      return {
        title: "Effusion",
        statement: "Effusion is gas escaping through a tiny hole. Lighter particles move faster, so they escape faster.",
        equation: "Lighter → escapes faster",
        proportion: "",
        graph: "",
        hint: "Pick two gases and watch the race.",
        held: `Each container holds ${EFFUSION_COUNT} particles at the same temperature.`,
      };
    }
    if (state.tab === "real") {
      return {
        title: "Real gases",
        statement: "Real particles attract each other and take up space. This matters most when the gas is squeezed (high pressure) or cold (low temperature).",
        equation: "Ideal: high T, low P",
        proportion: "Least ideal: low T, high P",
        graph: "The two curves split apart when the gas is squeezed into a small volume.",
        hint: "Drag the piston to squeeze the gas, or lower the temperature.",
        held: "Teal = ideal gas. Gold = real gas.",
      };
    }
    return lawCopy();
  }

  function buildIdealPanel() {
    el.pvnrtGrid.innerHTML = IDEAL_ORDER.map((k) => {
      const c = IDEAL_VARS[k];
      return `<div class="var-card" data-var="${k}">
        <div class="var-top"><span class="var-sym">${k}</span><span class="var-name">${c.name}</span><span class="var-tag">calculated</span></div>
        <div class="var-value"><input type="number" class="var-num" data-var="${k}" min="${c.min}" max="${c.max}" step="${c.step}" aria-label="${c.name}" /><span class="unit">${c.unit}</span></div>
        <input type="range" class="var-range" data-var="${k}" min="${c.min}" max="${c.max}" step="${c.step}" aria-label="${c.name} slider" />
      </div>`;
    }).join("");
  }

  function updateIdealPanel() {
    const vals = idealVals();
    const s = state.solveFor;
    el.pvnrtPanel.querySelectorAll(".solve").forEach((b) => b.classList.toggle("active", b.dataset.solve === s));
    el.pvnrtGrid.querySelectorAll(".var-card").forEach((card) => {
      const k = card.dataset.var;
      const solved = k === s;
      card.classList.toggle("solved", solved);
      const num = card.querySelector(".var-num");
      const range = card.querySelector(".var-range");
      num.readOnly = solved;
      range.disabled = solved;
      const cfg = IDEAL_VARS[k];
      const span = solved ? idealSpan(state.idealX, k, vals) : cfg;
      range.min = String(span.min);
      range.max = String(span.max);
      range.step = solved ? "any" : String(cfg.step);
      num.min = String(span.min);
      num.max = String(span.max);
      num.step = solved ? "any" : String(cfg.step);
      const text = formatIdeal(k, vals[k]);
      if (document.activeElement !== num) num.value = text;
      if (document.activeElement !== range) range.value = String(vals[k]);
    });
    const lhs = vals.P * vals.V;
    const rhs = vals.n * R * vals.T;
    el.pvnrtEquation.textContent = `PV = ${lhs.toFixed(2)}     nRT = ${rhs.toFixed(2)}     Both sides match.`;
    el.pvnrtChange.textContent = state.idealMessage || "Move a slider to see how the calculated variable responds.";
  }

  function stats(rows) {
    el.readouts.innerHTML = rows.map(([k, v]) => `<div class="stat"><span>${k}</span><strong>${v}</strong></div>`).join("");
  }

  function updatePanels(d) {
    const copy = tabCopy();
    const mol = byId(state.molecule);
    el.lawTitle.textContent = copy.title;
    el.lawStatement.textContent = copy.statement;
    el.lawEquation.textContent = copy.equation;
    el.lawProportion.textContent = copy.proportion;
    if (state.tab !== "dalton" && state.tab !== "graham" && !isIdealExplorer()) el.graphRelation.textContent = copy.graph;
    if (isIdealExplorer()) updateIdealPanel();
    el.lawHint.textContent = copy.hint;
    el.heldNote.textContent = copy.held;
    el.massNote.textContent = `${mol.name}, ${mol.mass.toFixed(2)} g/mol`;
    if (state.tab === "graham") el.chamberCaption.textContent = "Particles that reach the hole escape into the space on the right.";
    else if (isIdealExplorer() && state.solveFor === "V") el.chamberCaption.textContent = "Volume is being calculated, so the piston moves by itself.";
    else if (canDragVolume()) el.chamberCaption.textContent = "Drag the gold handle on the piston, or use the Volume slider, to change the volume.";
    else el.chamberCaption.textContent = "The piston moves by itself to keep the pressure constant.";
    el.volumeLabel.textContent = `${d.V.toFixed(2)} L`;
    el.tempC.textContent = `${(state.T - 273.15).toFixed(0)} °C`;
    if (document.activeElement !== el.tempNum) el.tempNum.value = String(Math.round(state.T));
    if (document.activeElement !== el.amountNum) el.amountNum.value = state.n.toFixed(2);
    if (document.activeElement !== el.amountBNum) el.amountBNum.value = state.nB.toFixed(2);
    if (document.activeElement !== el.pressureHeldNum) el.pressureHeldNum.value = state.Pheld.toFixed(2);
    if (document.activeElement !== el.amountSlider) el.amountSlider.value = String(state.n);
    if (document.activeElement !== el.amountBSlider) el.amountBSlider.value = String(state.nB);
    if (document.activeElement !== el.pressureHeldSlider) el.pressureHeldSlider.value = String(state.Pheld);
    const vRange = volumeRange();
    el.volumeSlider.min = String(vRange.min);
    el.volumeSlider.max = String(vRange.max);
    el.volumeSlider.step = canDragVolume() ? "0.01" : "any";
    el.volumeSlider.disabled = !canDragVolume();
    if (document.activeElement !== el.volumeSlider) el.volumeSlider.value = String(d.V);
    if (document.activeElement !== el.tempBNum) el.tempBNum.value = String(Math.round(state.TB));
    if (document.activeElement !== el.tempSlider) el.tempSlider.value = String(Math.round(state.T));
    if (document.activeElement !== el.tempBSlider) el.tempBSlider.value = String(Math.round(state.TB));

    if (state.tab === "dalton") {
      const total = state.n + state.nB;
      const other = secondGas();
      const pA = (state.n / total) * d.P;
      const pB = d.P - pA;
      stats([
        [`Pressure from ${mol.formula}`, `${pA.toFixed(2)} atm`],
        [`Pressure from ${other.formula}`, `${pB.toFixed(2)} atm`],
        ["Total pressure", `${d.P.toFixed(2)} atm`],
        ["Volume", `${d.V.toFixed(2)} L`],
      ]);
      el.invariantNote.textContent = `${pA.toFixed(2)} + ${pB.toFixed(2)} = ${d.P.toFixed(2)} atm. The partial pressures add up to the total.`;
      return;
    }

    if (state.tab === "graham") {
      const other = secondGas();
      stats([
        [`${mol.formula} molar mass`, `${mol.mass.toFixed(1)} g/mol`],
        [`${mol.formula} average speed`, `${Math.round(vAvg(d.T, mol.mass))} m/s`],
        [`${other.formula} molar mass`, `${other.mass.toFixed(1)} g/mol`],
        [`${other.formula} average speed`, `${Math.round(vAvg(d.T, other.mass))} m/s`],
      ]);
      el.invariantNote.textContent = effusion.done ? "Race finished. Press Start again to run it once more." : "";
      return;
    }

    if (state.tab === "real") {
      const ideal = idealPressure(state.n, d.V, d.T);
      const diff = ((d.P - ideal) / ideal) * 100;
      stats([
        ["Ideal pressure", `${ideal.toFixed(2)} atm`],
        ["Real pressure", `${d.P.toFixed(2)} atm`],
        ["Volume", `${d.V.toFixed(2)} L`],
        ["Temperature", `${d.T.toFixed(0)} K`],
      ]);
      el.invariantNote.textContent = Math.abs(diff) < 3
        ? "Real ≈ ideal. The particles are spread out, so the gas behaves ideally."
        : diff < 0
          ? `Real pressure is ${Math.abs(diff).toFixed(0)}% lower than ideal. The particles attract each other, so they hit the walls less hard.`
          : `Real pressure is ${diff.toFixed(0)}% higher than ideal. The particles take up space, so there is less room to move.`;
      return;
    }

    stats([
      ["Pressure", `${d.P.toFixed(2)} atm`],
      ["Volume", `${d.V.toFixed(2)} L`],
      ["Temperature", `${d.T.toFixed(0)} K`],
      ["Amount", `${d.n.toFixed(2)} mol`],
    ]);

    if (state.tab === "speeds") el.invariantNote.textContent = `${mol.formula} at ${d.T.toFixed(0)} K moves about ${Math.round(vAvg(d.T, mol.mass))} m/s on average.`;
    else if (state.mode === "boyle") el.invariantNote.textContent = `P × V = ${(d.P * d.V).toFixed(1)}. This number stays the same as you move the piston.`;
    else if (state.mode === "charles") el.invariantNote.textContent = `V ÷ T = ${(d.V / d.T).toFixed(3)}. This number stays the same as you change the temperature.`;
    else if (state.mode === "gaylussac") el.invariantNote.textContent = `P ÷ T = ${(d.P / d.T).toFixed(4)}. This number stays the same as you change the temperature.`;
    else if (state.mode === "avogadro") el.invariantNote.textContent = `V ÷ n = ${(d.V / d.n).toFixed(1)}. This number stays the same as you add or remove gas.`;
    else el.invariantNote.textContent = "";
  }

  function syncVisibility() {
    const tab = state.tab;
    const mode = state.mode;
    const explorer = tab === "laws" && mode === "explore";
    el.lawModes.classList.toggle("hidden", tab !== "laws");
    el.pvnrtPanel.classList.toggle("hidden", !explorer);
    el.tempWrap.classList.toggle("hidden", explorer || (tab === "laws" && (mode === "boyle" || mode === "avogadro")));
    const race = tab === "graham";
    el.amountWrap.classList.toggle("hidden", race || explorer || (tab === "laws" && (mode === "boyle" || mode === "charles" || mode === "gaylussac")));
    document.getElementById("volumeWrap").classList.toggle("hidden", race);
    document.getElementById("gasLabel").textContent = race || tab === "dalton" ? "First gas" : "Gas";
    el.effusionRestart.classList.toggle("hidden", !race);
    el.chamber.classList.toggle("race", race);
    el.chartMain.classList.toggle("race", race);
    el.amountBWrap.classList.toggle("hidden", tab !== "dalton");
    el.pressureHeldWrap.classList.toggle("hidden", !(tab === "laws" && mode === "avogadro"));
    el.compareWrap.classList.toggle("hidden", tab !== "speeds");
    el.tempBWrap.classList.toggle("hidden", !(tab === "speeds" && state.compare));
    el.mixtureWrap.classList.toggle("hidden", tab !== "speeds");
    const showSecond = tab === "dalton" || tab === "graham" || (tab === "speeds" && state.mixture);
    el.mixtureControls.classList.toggle("hidden", !showSecond);
    el.amountLabel.textContent = tab === "dalton" ? "Amount of first gas" : "Amount";
    el.clearBtn.classList.toggle("hidden", tab !== "laws" && tab !== "speeds");
    el.boltzmannCard.classList.toggle("hidden", tab === "dalton" || tab === "real");
    el.boltzmannTitle.textContent = tab === "graham" ? "Why the lighter gas escapes faster" : "How fast are the molecules moving?";
    const speciesColors = tab === "dalton" || race;
    el.speedLegend.classList.toggle("hidden", speciesColors);
    el.legendNote.textContent = speciesColors
      ? "Teal particles are the first gas. Gold particles are the second gas."
      : "Particle colour shows speed. Blue is slower. Red is faster.";
    if (tab === "real") el.amountWrap.classList.remove("hidden");
  }

  function resetEffusion() {
    state.moleculeB = secondGas().id;
    el.moleculeB.value = state.moleculeB;
    effusion.time = 0;
    effusion.done = false;
    effusion.lanes = [];
    effusion.size = "";
  }

  function applyModeDefaults(mode) {
    state.records = [];
    state.compare = false;
    el.compareToggle.checked = false;
    state.T = DEFAULT_T;
    state.n = DEFAULT_N;
    state.V = DEFAULT_V;
    state.Pheld = PHELD_MIN;
    state.P = (state.n * R * state.T) / state.V;
    state.idealX = IDEAL_DEFAULT_X[state.solveFor];
    state.idealMessage = "";
    chambers.a.particles = [];
    chambers.b.particles = [];
    chambers.a.hist.fill(0);
    chambers.b.hist.fill(0);
    state.ref = { T: state.T, molecule: state.molecule, n: state.n };
    recordPoint();
    syncVisibility();
  }

  function applyTabDefaults(tab) {
    state.tab = tab;
    state.dragging = false;
    state.mixture = false;
    el.mixtureToggle.checked = false;
    state.compare = false;
    el.compareToggle.checked = false;
    state.records = [];
    chambers.a.particles = [];
    chambers.b.particles = [];
    if (tab === "laws") {
      if (!["boyle", "charles", "gaylussac", "avogadro", "explore"].includes(state.mode)) state.mode = "boyle";
      document.querySelectorAll(".mode").forEach((b) => b.classList.toggle("active", b.dataset.mode === state.mode));
      applyModeDefaults(state.mode);
      return;
    }
    state.T = DEFAULT_T;
    state.TB = 450;
    state.n = DEFAULT_N;
    state.nB = 0.4;
    state.V = DEFAULT_V;
    state.Pheld = PHELD_MIN;
    if (tab === "speeds") {
      state.mode = "boltzmann";
      recordPoint();
    }
    if (tab === "dalton") {
      state.moleculeB = state.molecule === "H2" ? "CO2" : "H2";
      el.moleculeB.value = state.moleculeB;
      state.n = 0.4;
      state.nB = 0.4;
    }
    if (tab === "graham") {
      state.molecule = "He";
      el.molecule.value = "He";
      state.moleculeB = "CO2";
      resetEffusion();
    }
    if (tab === "real") {
      state.n = N_MAX;
      state.V = 0.6;
      state.molecule = "CO2";
      el.molecule.value = "CO2";
    }
    state.ref = { T: state.T, molecule: state.molecule, n: state.n };
    syncVisibility();
  }

  function setTemperature(next) {
    const value = clamp(Number(next), T_MIN, T_MAX);
    if (!Number.isFinite(value)) return;
    rescaleTemperature(chambers.a.particles, state.T, value);
    rescaleTemperature(chambers.b.particles, state.T, value);
    state.T = value;
    recordPoint();
    if (state.tab === "graham") resetEffusion();
  }

  function setTemperatureB(next) {
    const value = clamp(Number(next), T_MIN, T_MAX);
    if (!Number.isFinite(value)) return;
    rescaleTemperature(chambers.b.particles, state.TB, value);
    state.TB = value;
  }

  function setAmount(next) {
    const value = clamp(Number(next), N_MIN, N_MAX);
    if (!Number.isFinite(value)) return;
    state.n = Math.round(value * 100) / 100;
    recordPoint();
  }

  function setAmountB(next) {
    const value = clamp(Number(next), N_MIN, N_MAX);
    if (!Number.isFinite(value)) return;
    state.nB = Math.round(value * 100) / 100;
  }

  function setPressure(next) {
    const value = clamp(Number(next), PHELD_MIN, PHELD_MAX);
    if (!Number.isFinite(value)) return;
    state.Pheld = value;
    state.records = [];
    recordPoint();
  }

  function setVolume(next) {
    if (!canDragVolume()) return;
    const range = volumeRange();
    const value = clamp(Math.round(Number(next) * 100) / 100, range.min, range.max);
    if (!Number.isFinite(value)) return;
    if (isIdealExplorer()) {
      setIdealVar("V", value);
      return;
    }
    state.V = value;
    recordPoint();
  }

  function canvasPoint(event) {
    const rect = el.chamber.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  function nearPiston(point) {
    const box = layout.box;
    if (!box) return false;
    const pistonX = box.x + box.w;
    return Math.abs(point.x - pistonX) <= 28 && point.y >= box.y - 16 && point.y <= box.y + box.h + 16;
  }

  function bindPiston() {
    el.chamber.addEventListener("pointerdown", (event) => {
      if (!canDragVolume()) return;
      const point = canvasPoint(event);
      if (!nearPiston(point)) return;
      state.dragging = true;
      el.chamber.setPointerCapture(event.pointerId);
      event.preventDefault();
    });
    el.chamber.addEventListener("pointermove", (event) => {
      const point = canvasPoint(event);
      if (!state.dragging) {
        el.chamber.style.cursor = canDragVolume() && nearPiston(point) ? "ew-resize" : "default";
        return;
      }
      const width = point.x - layout.left;
      const nextV = Math.round(widthToVolume(width, layout.maxW) * 100) / 100;
      if (isIdealExplorer()) {
        setIdealVar("V", nextV);
        return;
      }
      state.V = nextV;
      recordPoint();
    });
    const stop = () => {
      state.dragging = false;
    };
    el.chamber.addEventListener("pointerup", stop);
    el.chamber.addEventListener("pointercancel", stop);
  }

  function fillSelect(select, selected) {
    select.innerHTML = MOLECULES.map((m) => `<option value="${m.id}">${m.formula}  ${m.name}</option>`).join("");
    select.value = selected;
  }

  function bindIdealPanel() {
    el.pvnrtPanel.querySelectorAll(".solve").forEach((btn) => {
      btn.addEventListener("click", () => setSolveFor(btn.dataset.solve));
    });
    el.pvnrtGrid.addEventListener("input", (event) => {
      const t = event.target;
      if (t.classList.contains("var-range")) setIdealVar(t.dataset.var, t.value);
    });
    el.pvnrtGrid.addEventListener("change", (event) => {
      const t = event.target;
      if (t.classList.contains("var-num")) setIdealVar(t.dataset.var, t.value);
    });
    el.pvnrtGrid.addEventListener("keydown", (event) => {
      const t = event.target;
      if (event.key === "Enter" && t.classList.contains("var-num")) {
        setIdealVar(t.dataset.var, t.value);
        t.blur();
      }
    });
  }

  function bindTheme() {
    const root = document.documentElement;
    const btn = document.getElementById("themeBtn");
    const apply = (dark) => {
      root.dataset.theme = dark ? "dark" : "light";
      btn.textContent = dark ? "Light mode" : "Dark mode";
    };
    apply(root.dataset.theme === "dark");
    btn.addEventListener("click", () => {
      const dark = root.dataset.theme !== "dark";
      apply(dark);
      try { localStorage.setItem("idealGasTheme", root.dataset.theme); } catch (e) {}
    });
  }

  function bind() {
    bindTheme();
    bindIdealPanel();
    document.querySelectorAll(".tab").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".tab").forEach((b) => b.classList.toggle("active", b === btn));
        applyTabDefaults(btn.dataset.tab);
      });
    });

    document.querySelectorAll(".mode").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".mode").forEach((b) => b.classList.toggle("active", b === btn));
        state.mode = btn.dataset.mode;
        applyModeDefaults(state.mode);
      });
    });

    el.molecule.addEventListener("change", () => {
      state.molecule = el.molecule.value;
      chambers.a.hist.fill(0);
      chambers.b.hist.fill(0);
      if (state.tab === "graham") resetEffusion();
      if (state.tab === "dalton") chambers.a.particles = [];
    });
    el.moleculeB.addEventListener("change", () => {
      state.moleculeB = el.moleculeB.value;
      chambers.a.particles = [];
      chambers.b.particles = [];
      if (state.tab === "graham") resetEffusion();
    });
    el.mixtureToggle.addEventListener("change", () => {
      state.mixture = el.mixtureToggle.checked;
      if (state.mixture && state.moleculeB === state.molecule) {
        state.moleculeB = state.molecule === "H2" ? "CO2" : "H2";
        el.moleculeB.value = state.moleculeB;
      }
      chambers.a.particles = [];
      syncVisibility();
    });

    document.querySelectorAll(".step").forEach((btn) => {
      btn.addEventListener("click", () => {
        const dir = Number(btn.dataset.dir);
        if (btn.dataset.target === "temp") setTemperature(state.T + dir * 10);
        if (btn.dataset.target === "tempB") setTemperatureB(state.TB + dir * 10);
        if (btn.dataset.target === "amount") setAmount(state.n + dir * 0.05);
        if (btn.dataset.target === "amountB") setAmountB(state.nB + dir * 0.05);
        if (btn.dataset.target === "pressure") setPressure(state.Pheld + dir * 0.1);
      });
    });

    el.tempNum.addEventListener("change", () => setTemperature(el.tempNum.value));
    el.tempNum.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        setTemperature(el.tempNum.value);
        el.tempNum.blur();
      }
    });
    el.tempSlider.addEventListener("input", () => setTemperature(el.tempSlider.value));
    el.tempBNum.addEventListener("change", () => setTemperatureB(el.tempBNum.value));
    el.tempBNum.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        setTemperatureB(el.tempBNum.value);
        el.tempBNum.blur();
      }
    });
    el.tempBSlider.addEventListener("input", () => setTemperatureB(el.tempBSlider.value));
    el.amountNum.addEventListener("change", () => setAmount(el.amountNum.value));
    el.amountBNum.addEventListener("change", () => setAmountB(el.amountBNum.value));
    el.pressureHeldNum.addEventListener("change", () => setPressure(el.pressureHeldNum.value));
    el.amountSlider.addEventListener("input", () => setAmount(el.amountSlider.value));
    el.amountBSlider.addEventListener("input", () => setAmountB(el.amountBSlider.value));
    el.pressureHeldSlider.addEventListener("input", () => setPressure(el.pressureHeldSlider.value));
    el.volumeSlider.addEventListener("input", () => setVolume(el.volumeSlider.value));

    el.compareToggle.addEventListener("change", () => {
      state.compare = el.compareToggle.checked;
      chambers.b.particles = [];
      syncVisibility();
    });

    el.pauseBtn.addEventListener("click", () => {
      state.paused = !state.paused;
      el.pauseBtn.textContent = state.paused ? "Resume" : "Pause";
    });
    el.resetBtn.addEventListener("click", () => {
      if (state.tab === "laws") applyModeDefaults(state.mode);
      else applyTabDefaults(state.tab);
    });
    el.effusionRestart.addEventListener("click", () => {
      resetEffusion();
      state.paused = false;
      el.pauseBtn.textContent = "Pause";
    });
    el.clearBtn.addEventListener("click", () => {
      state.records = [];
    });

    bindPiston();
  }

  let last = performance.now();

  function frame(now) {
    const dt = clamp((now - last) / 1000, 0.001, 0.033);
    last = now;
    const d = derived();
    const rect = el.chamber.getBoundingClientRect();

    if (state.tab === "graham") {
      const cw = rect.width || 900;
      const ch = rect.height || 420;
      const lanes = effusionLanes(cw, ch);
      const size = `${Math.round(cw)}x${Math.round(ch)}`;
      if (!effusion.lanes.length) setupEffusion(lanes, size);
      else if (effusion.size !== size) resizeEffusion(lanes, size);
      if (!state.paused && !effusion.done) stepEffusion(lanes, dt);
      drawEffusion(lanes);
      updateGrahamCharts(d);
    } else {
      const boxes = chamberBoxes(d, rect.width || 900, rect.height || 420);
      if (state.tab === "dalton") syncDalton(boxes[0]);
      else syncChamber("a", boxes[0], d.n, d.T, byId(state.molecule), state.mixture && state.tab !== "real");
      if (boxes[1]) syncChamber("b", boxes[1], d.n, state.TB, byId(state.molecule), false);
      else chambers.b.particles = [];

      if (!state.paused) {
        stepParticles(chambers.a.particles, boxes[0], dt);
        if (boxes[1]) stepParticles(chambers.b.particles, boxes[1], dt);
      }

      drawChamber(boxes, d);
      if (state.tab === "dalton") updateDaltonCharts(d);
      else if (state.tab === "real") updateRealCharts(d);
      else updateLawCharts(d);
    }

    updatePanels(d);
    requestAnimationFrame(frame);
  }

  fillSelect(el.molecule, state.molecule);
  fillSelect(el.moleculeB, state.moleculeB);
  buildIdealPanel();
  bind();
  applyModeDefaults("boyle");
  requestAnimationFrame(frame);
})();
