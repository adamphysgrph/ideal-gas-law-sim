(() => {
  const R = 0.08205746;
  const R_SI = 8.314462618;
  const SPEED_MAX = 2800;
  const V_MIN = 2;
  const V_MAX = 24;
  const REAL_VMIN = 0.4;
  const REAL_VMAX = 8;

  const MOLECULES = [
    { id: "H2", name: "Hydrogen", formula: "H₂", mass: 2.016, radius: 4.2, a: 0.244, b: 0.0266 },
    { id: "He", name: "Helium", formula: "He", mass: 4.003, radius: 4.0, a: 0.034, b: 0.0237 },
    { id: "CH4", name: "Methane", formula: "CH₄", mass: 16.043, radius: 5.4, a: 2.25, b: 0.0428 },
    { id: "Ne", name: "Neon", formula: "Ne", mass: 20.18, radius: 4.3, a: 0.211, b: 0.0171 },
    { id: "N2", name: "Nitrogen", formula: "N₂", mass: 28.014, radius: 5.3, a: 1.39, b: 0.0391 },
    { id: "O2", name: "Oxygen", formula: "O₂", mass: 31.998, radius: 5.1, a: 1.36, b: 0.0318 },
    { id: "Ar", name: "Argon", formula: "Ar", mass: 39.948, radius: 5.1, a: 1.34, b: 0.0322 },
    { id: "CO2", name: "Carbon dioxide", formula: "CO₂", mass: 44.009, radius: 5.0, a: 3.59, b: 0.0427 },
  ];

  const byId = (id) => MOLECULES.find((m) => m.id === id) || MOLECULES[4];

  const state = {
    tab: "laws",
    mode: "boyle",
    molecule: "N2",
    moleculeB: "H2",
    mixture: false,
    T: 298,
    TB: 600,
    V: 8,
    n: 0.5,
    nB: 0.4,
    Pheld: 1,
    paused: false,
    compare: false,
    records: [],
    dragging: false,
  };

  const chambers = {
    a: { particles: [], hist: new Float64Array(24) },
    b: { particles: [], hist: new Float64Array(24) },
  };

  const stableHist = {
    key: "",
    accum: new Float64Array(24),
    samples: 0,
    shown: new Float64Array(24),
    ready: false,
    lastUpdate: 0,
    vMax: 1600,
    yMax: 0.004,
  };

  const effusion = {
    countA: 0,
    countB: 0,
    started: 0,
    history: [],
    lastSample: 0,
    key: "",
  };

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
    amountBWrap: document.getElementById("amountBWrap"),
    amountBNum: document.getElementById("amountBNum"),
    pressureHeldWrap: document.getElementById("pressureHeldWrap"),
    pressureHeldNum: document.getElementById("pressureHeldNum"),
    volumeLabel: document.getElementById("volumeLabel"),
    compareWrap: document.getElementById("compareWrap"),
    compareToggle: document.getElementById("compareToggle"),
    pauseBtn: document.getElementById("pauseBtn"),
    resetBtn: document.getElementById("resetBtn"),
    clearBtn: document.getElementById("clearBtn"),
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
    return { min: V_MIN, max: V_MAX };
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
    } else if (state.tab === "dalton") {
      P = idealPressure(state.n + state.nB, V, T);
    } else if (state.tab === "real") {
      P = realPressure(n, V, T, byId(state.molecule));
    } else {
      P = idealPressure(n, V, T);
    }
    return { T, V, n, P };
  }

  function canDragVolume() {
    if (state.tab === "graham") return false;
    if (state.tab === "dalton" || state.tab === "real") return true;
    if (state.tab === "speeds") return true;
    return state.mode !== "charles" && state.mode !== "avogadro";
  }

  function volumeToWidth(V, maxW) {
    const range = volumeRange();
    const t = clamp((V - range.min) / (range.max - range.min), 0, 1);
    return maxW * (0.28 + 0.72 * t);
  }

  function widthToVolume(w, maxW) {
    const range = volumeRange();
    const t = (w / maxW - 0.28) / 0.72;
    return clamp(range.min + t * (range.max - range.min), range.min, range.max);
  }

  function particleCount(n) {
    return clamp(Math.round(n * 70), 10, 90);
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
      p.x = clamp(p.x, box.x + p.r + 1, box.x + box.w - p.r - 1);
      p.y = clamp(p.y, box.y + p.r + 1, box.y + box.h - p.r - 1);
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
    const w = Math.max(80, volumeToWidth(d.V, fullW));
    layout = { left: padL, maxW: fullW, box: null };
    const a = { x: padL, y: padT, w, h, T: d.T };
    layout.box = a;
    const boxes = [a];
    if (compare) {
      boxes.push({
        x: padL + fullW + gap,
        y: padT,
        w: Math.max(80, volumeToWidth(d.V, fullW)),
        h,
        T: state.TB,
      });
    }
    return boxes;
  }

  function effusionBoxes(width, height) {
    const padL = 18;
    const padR = 28;
    const padT = 34;
    const padB = 18;
    const gap = 22;
    const w = Math.max(90, (width - padL - padR - gap) / 2);
    const h = height - padT - padB;
    layout = { left: padL, maxW: w, box: null };
    return [
      { x: padL, y: padT, w, h, T: state.T, key: "a" },
      { x: padL + w + gap, y: padT, w, h, T: state.T, key: "b" },
    ];
  }

  function holeRange(box) {
    const mid = box.y + box.h / 2;
    return { top: mid - 30, bottom: mid + 30 };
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

  function stepParticles(particles, box, dt, escapeKey) {
    const visual = escapeKey ? 0.55 : 0.22;
    let maxSpeed = 1;
    for (const p of particles) maxSpeed = Math.max(maxSpeed, Math.hypot(p.vx, p.vy));
    const steps = clamp(Math.ceil((maxSpeed * visual * dt) / 3.5), 1, 10);
    const h = dt / steps;
    const hole = escapeKey ? holeRange(box) : null;

    for (let s = 0; s < steps; s++) {
      for (const p of particles) {
        p.x += p.vx * visual * h;
        p.y += p.vy * visual * h;
        const left = box.x + p.r;
        const right = box.x + box.w - p.r;
        const top = box.y + p.r;
        const bottom = box.y + box.h - p.r;
        if (p.x < left) {
          p.x = left;
          p.vx = Math.abs(p.vx);
        } else if (p.x > right) {
          const inHole = hole && p.y > hole.top && p.y < hole.bottom && p.vx > 0;
          if (inHole) {
            p.x = box.x + p.r + 4 + Math.random() * Math.max(8, box.w * 0.45);
            p.y = box.y + p.r + 2 + Math.random() * Math.max(4, box.h - 2 * p.r - 4);
            if (!state.paused) {
              if (escapeKey === "a") effusion.countA++;
              else effusion.countB++;
            }
          } else {
            p.x = right;
            p.vx = -Math.abs(p.vx);
          }
        }
        if (p.y < top) {
          p.y = top;
          p.vy = Math.abs(p.vy);
        } else if (p.y > bottom) {
          p.y = bottom;
          p.vy = -Math.abs(p.vy);
        }
      }
      collide(particles);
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
      const heat = clamp((box.T - 150) / 550, 0, 1);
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

  function drawEffusion(boxes) {
    const { ctx, w, h } = fitCanvas(el.chamber);
    ctx.fillStyle = "#12202b";
    ctx.fillRect(0, 0, w, h);
    const mols = [byId(state.molecule), secondGas()];
    const counts = [effusion.countA, effusion.countB];
    boxes.forEach((box, index) => {
      ctx.fillStyle = "rgba(40, 68, 92, 0.55)";
      ctx.fillRect(box.x, box.y, box.w, box.h);
      ctx.strokeStyle = "#9eb0be";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(box.x, box.y);
      ctx.lineTo(box.x + box.w, box.y);
      ctx.lineTo(box.x + box.w, box.y + box.h);
      ctx.lineTo(box.x, box.y + box.h);
      ctx.closePath();
      ctx.stroke();
      const hole = holeRange(box);
      ctx.strokeStyle = "#9eb0be";
      ctx.beginPath();
      ctx.moveTo(box.x + box.w, box.y);
      ctx.lineTo(box.x + box.w, hole.top);
      ctx.moveTo(box.x + box.w, hole.bottom);
      ctx.lineTo(box.x + box.w, box.y + box.h);
      ctx.stroke();
      ctx.fillStyle = "#d7a24a";
      ctx.fillRect(box.x + box.w + 2, hole.top, 8, hole.bottom - hole.top);
      const particles = index === 0 ? chambers.a.particles : chambers.b.particles;
      drawParticles(ctx, particles, false);
      ctx.fillStyle = "#e7eef4";
      ctx.font = "13px Segoe UI, sans-serif";
      ctx.fillText(`${mols[index].formula}   escaped ${counts[index]}`, box.x + 8, box.y - 12);
    });
  }

  function niceMax(value) {
    if (!(value > 0)) return 1;
    const exp = Math.pow(10, Math.floor(Math.log10(value)));
    const n = value / exp;
    const nice = n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10;
    return nice * exp;
  }

  function formatTick(v) {
    const a = Math.abs(v);
    if (a >= 100) return v.toFixed(0);
    if (a >= 10) return v.toFixed(1);
    if (a >= 1) return v.toFixed(2);
    if (a === 0) return "0";
    return v.toFixed(2);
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
    for (let i = 0; i <= 4; i++) {
      const y = spec.yMin + ((yMax - spec.yMin) * i) / 4;
      const py = Y(y);
      ctx.beginPath();
      ctx.moveTo(pad.l, py);
      ctx.lineTo(pad.l + plotW, py);
      ctx.stroke();
      ctx.fillText(formatTick(y), 18, py + 3);
      const x = spec.xMin + ((xMax - spec.xMin) * i) / 4;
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
    if (state.mode === "boyle" || state.mode === "explore") return { x: d.V, y: d.P, tol: 0.15 };
    if (state.mode === "charles") return { x: d.T, y: d.V, tol: 8 };
    if (state.mode === "gaylussac") return { x: d.T, y: d.P, tol: 8 };
    if (state.mode === "avogadro") return { x: d.n, y: d.V, tol: 0.04 };
    return { x: d.T, y: vRms(d.T, byId(state.molecule).mass), tol: 8 };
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

  function stableHistogram(d, mol, vMax) {
    const bins = 24;
    const key = [state.tab, state.molecule, state.moleculeB, state.mixture, Math.round(d.T), state.compare, Math.round(state.TB)].join("|");
    if (key !== stableHist.key) {
      stableHist.key = key;
      stableHist.accum.fill(0);
      stableHist.samples = 0;
      stableHist.ready = false;
      stableHist.lastUpdate = performance.now();
      stableHist.vMax = vMax;
      let peak = 0.0004;
      for (let v = 0; v <= vMax; v += vMax / 80) peak = Math.max(peak, mb(v, d.T, mol.mass));
      stableHist.yMax = peak * 1.35;
    }

    const width = stableHist.vMax / bins;
    const particles = chambers.a.particles;
    for (const p of particles) {
      stableHist.accum[clamp(Math.floor(speedOf(p) / width), 0, bins - 1)]++;
      stableHist.samples++;
    }

    const now = performance.now();
    if (stableHist.samples > 0 && now - stableHist.lastUpdate > 1400) {
      const next = new Float64Array(bins);
      for (let i = 0; i < bins; i++) next[i] = stableHist.accum[i] / (stableHist.samples * width);
      if (!stableHist.ready) {
        stableHist.shown.set(next);
        stableHist.ready = true;
      } else {
        for (let i = 0; i < bins; i++) stableHist.shown[i] = stableHist.shown[i] * 0.65 + next[i] * 0.35;
      }
      stableHist.accum.fill(0);
      stableHist.samples = 0;
      stableHist.lastUpdate = now;
    }

    return Array.from(stableHist.shown, (y, i) => ({ x: (i + 0.5) * width, y }));
  }

  function drawBoltzmann(d, mol) {
    const other = secondGas();
    const lightest = Math.min(mol.mass, state.mixture || state.tab === "graham" ? other.mass : mol.mass);
    const vMax = Math.max(1600, vRms(Math.max(d.T, state.compare ? state.TB : d.T), lightest) * 2.3);
    const histA = stableHistogram(d, mol, vMax);
    const plotMax = stableHist.vMax;
    const series = [
      { type: "bars", color: "#4d7f9c", data: histA },
      { type: "line", color: "#3ec6b0", width: 2.2, data: sampleCurve((v) => mb(v, d.T, mol.mass), 0, plotMax, 80) },
    ];
    const legend = [
      { color: "#4d7f9c", label: "Measured" },
      { color: "#3ec6b0", label: `${mol.formula} ${d.T.toFixed(0)} K` },
    ];
    if (state.tab === "speeds") {
      series.push({ type: "line", color: "#7eafff", data: sampleCurve((v) => mb(v, 200, mol.mass), 0, plotMax, 60) });
      series.push({ type: "line", color: "#e07a6a", data: sampleCurve((v) => mb(v, 600, mol.mass), 0, plotMax, 60) });
      legend.push({ color: "#7eafff", label: "200 K" }, { color: "#e07a6a", label: "600 K" });
    }
    if (state.mixture && state.tab !== "graham") {
      series.push({ type: "line", color: "#d7a0ff", data: sampleCurve((v) => mb(v, d.T, other.mass), 0, plotMax, 70) });
      legend.push({ color: "#d7a0ff", label: other.formula });
    }
    if (state.tab === "speeds" && state.compare) {
      series.push({ type: "line", color: "#f08c30", width: 2.2, data: sampleCurve((v) => mb(v, state.TB, mol.mass), 0, plotMax, 70) });
      legend.push({ color: "#f08c30", label: `${state.TB.toFixed(0)} K` });
    }
    if (state.tab === "graham") {
      series.push({ type: "line", color: "#e0b15a", width: 2.2, data: sampleCurve((v) => mb(v, d.T, other.mass), 0, plotMax, 70) });
      legend.push({ color: "#e0b15a", label: other.formula });
    }
    let peak = 0.0004;
    for (const s of series) for (const pt of s.data) peak = Math.max(peak, pt.y);
    if (peak * 1.2 > stableHist.yMax) stableHist.yMax = peak * 1.2;
    drawChart(el.chartBoltzmann, {
      xMin: 0, xMax: plotMax, yMin: 0, yMax: stableHist.yMax,
      xLabel: "Speed (m/s)", yLabel: "Relative frequency",
      series, legend,
    });
    el.boltzmannNote.textContent = `${mol.name} at ${d.T.toFixed(0)} K: most probable ${vMp(d.T, mol.mass).toFixed(0)} m/s, average ${vAvg(d.T, mol.mass).toFixed(0)} m/s, rms ${vRms(d.T, mol.mass).toFixed(0)} m/s.`;
  }

  function updateLawCharts(d) {
    const mol = byId(state.molecule);
    const records = state.records;
    if (state.tab === "speeds") {
      el.chartMainTitle.textContent = "rms speed versus T: v ∝ √T";
      drawChart(el.chartMain, {
        xMin: 100, xMax: 720, yMin: 0, yMax: niceMax(vRms(700, mol.mass) * 1.1),
        xLabel: "Temperature (K)", yLabel: "Speed (m/s)",
        series: [
          { type: "line", color: "#3ec6b0", data: sampleCurve((T) => vRms(T, mol.mass), 150, 700, 40) },
          { type: "points", color: "#e0b15a", data: records.map((r) => ({ x: r.x, y: r.y })) },
        ],
        marker: { x: d.T, y: vRms(d.T, mol.mass) },
      });
      drawBoltzmann(d, mol);
      return;
    }

    if (state.mode === "boyle" || state.mode === "explore") {
      el.chartMainTitle.textContent = "P versus V: P ∝ 1/V";
      const curve = sampleCurve((V) => (d.n * R * d.T) / V, V_MIN, V_MAX, 70);
      drawChart(el.chartMain, {
        xMin: 0, xMax: V_MAX, yMin: 0, yMax: niceMax((d.n * R * d.T) / V_MIN),
        xLabel: "Volume (L)", yLabel: "Pressure (atm)",
        series: [
          { type: "line", color: "#3ec6b0", data: curve },
          { type: "points", color: "#e0b15a", data: records.map((r) => ({ x: r.x, y: r.y })) },
        ],
        marker: { x: d.V, y: d.P },
      });
    } else if (state.mode === "charles") {
      el.chartMainTitle.textContent = "V versus T: V ∝ T";
      drawChart(el.chartMain, {
        xMin: 0, xMax: 720, yMin: 0, yMax: niceMax((d.n * R * 700) / d.P),
        xLabel: "Temperature (K)", yLabel: "Volume (L)",
        series: [
          { type: "line", color: "#3ec6b0", data: sampleCurve((T) => (d.n * R * T) / d.P, 0, 700, 50) },
          { type: "points", color: "#e0b15a", data: records.map((r) => ({ x: r.x, y: r.y })) },
        ],
        marker: { x: d.T, y: d.V },
      });
    } else if (state.mode === "gaylussac") {
      el.chartMainTitle.textContent = "P versus T: P ∝ T";
      drawChart(el.chartMain, {
        xMin: 0, xMax: 720, yMin: 0, yMax: niceMax((d.n * R * 700) / d.V),
        xLabel: "Temperature (K)", yLabel: "Pressure (atm)",
        series: [
          { type: "line", color: "#3ec6b0", data: sampleCurve((T) => (d.n * R * T) / d.V, 0, 700, 50) },
          { type: "points", color: "#e0b15a", data: records.map((r) => ({ x: r.x, y: r.y })) },
        ],
        marker: { x: d.T, y: d.P },
      });
    } else if (state.mode === "avogadro") {
      el.chartMainTitle.textContent = "V versus n: V ∝ n";
      drawChart(el.chartMain, {
        xMin: 0, xMax: 1.1, yMin: 0, yMax: niceMax((1.0 * R * d.T) / d.P),
        xLabel: "Amount (mol)", yLabel: "Volume (L)",
        series: [
          { type: "line", color: "#3ec6b0", data: sampleCurve((n) => (n * R * d.T) / d.P, 0, 1, 40) },
          { type: "points", color: "#e0b15a", data: records.map((r) => ({ x: r.x, y: r.y })) },
        ],
        marker: { x: d.n, y: d.V },
      });
    }
    drawBoltzmann(d, mol);
  }

  function updateDaltonCharts(d) {
    const total = state.n + state.nB;
    const xA = state.n / total;
    const pA = xA * d.P;
    const pB = d.P - pA;
    el.chartMainTitle.textContent = "Partial pressure versus mole fraction";
    const curve = sampleCurve((x) => x * d.P, 0, 1, 40);
    drawChart(el.chartMain, {
      xMin: 0, xMax: 1, yMin: 0, yMax: niceMax(d.P * 1.15),
      xLabel: "Mole fraction of first gas", yLabel: "Partial pressure (atm)",
      series: [
        { type: "line", color: "#3ec6b0", data: curve },
        { type: "points", color: "#e0b15a", data: [{ x: xA, y: pA }] },
      ],
      marker: { x: xA, y: pA },
    });
    el.graphRelation.textContent = `P₁ = X₁P_total. Here X₁ = ${xA.toFixed(2)}, so P₁ = ${pA.toFixed(2)} atm and P₂ = ${pB.toFixed(2)} atm.`;
  }

  function updateGrahamCharts(d) {
    const a = byId(state.molecule);
    const b = secondGas();
    const elapsed = Math.max(0.2, (performance.now() - effusion.started) / 1000);
    if (performance.now() - effusion.lastSample > 400) {
      effusion.history.push({ t: elapsed, a: effusion.countA, b: effusion.countB });
      if (effusion.history.length > 80) effusion.history.shift();
      effusion.lastSample = performance.now();
    }
    const maxCount = Math.max(4, effusion.countA, effusion.countB);
    el.chartMainTitle.textContent = "Particles escaped versus time";
    drawChart(el.chartMain, {
      xMin: 0, xMax: Math.max(8, elapsed), yMin: 0, yMax: niceMax(maxCount * 1.15),
      xLabel: "Time (s)", yLabel: "Escaped particles",
      series: [
        { type: "line", color: "#3ec6b0", data: effusion.history.map((p) => ({ x: p.t, y: p.a })) },
        { type: "line", color: "#e0b15a", data: effusion.history.map((p) => ({ x: p.t, y: p.b })) },
      ],
      legend: [
        { color: "#3ec6b0", label: a.formula },
        { color: "#e0b15a", label: b.formula },
      ],
    });
    const theory = Math.sqrt(b.mass / a.mass);
    const measured = effusion.countB > 2 ? effusion.countA / effusion.countB : null;
    el.graphRelation.textContent = measured
      ? `Measured rate ratio ${a.formula}/${b.formula} = ${measured.toFixed(2)}. Graham’s law predicts ${theory.toFixed(2)}.`
      : `Graham’s law predicts rate(${a.formula}) / rate(${b.formula}) = ${theory.toFixed(2)}.`;
    drawBoltzmann(d, a);
  }

  function updateRealCharts(d) {
    const mol = byId(state.molecule);
    const idealCurve = sampleCurve((V) => idealPressure(state.n, V, state.T), REAL_VMIN, REAL_VMAX, 70);
    const realCurve = sampleCurve((V) => realPressure(state.n, V, state.T, mol), REAL_VMIN, REAL_VMAX, 70);
    let peak = 1;
    for (const pt of idealCurve) peak = Math.max(peak, pt.y);
    for (const pt of realCurve) peak = Math.max(peak, pt.y);
    el.chartMainTitle.textContent = "Ideal pressure and real pressure versus volume";
    drawChart(el.chartMain, {
      xMin: 0, xMax: REAL_VMAX, yMin: 0, yMax: niceMax(peak * 1.1),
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
    const zCurve = sampleCurve((V) => (realPressure(state.n, V, state.T, mol) * V) / (state.n * R * state.T), REAL_VMIN, REAL_VMAX, 60);
    let zMax = 1.2;
    let zMin = 0.6;
    for (const pt of zCurve) {
      zMax = Math.max(zMax, pt.y);
      zMin = Math.min(zMin, pt.y);
    }
    drawChart(el.chartBoltzmann, {
      xMin: 0, xMax: REAL_VMAX, yMin: Math.max(0, zMin - 0.1), yMax: zMax + 0.1,
      xLabel: "Volume (L)", yLabel: "Compressibility Z",
      series: [
        { type: "line", color: "#7eafff", data: sampleCurve(() => 1, REAL_VMIN, REAL_VMAX, 8) },
        { type: "line", color: "#e0b15a", width: 2.2, data: zCurve },
      ],
      marker: { x: d.V, y: (d.P * d.V) / (state.n * R * state.T) },
      legend: [
        { color: "#7eafff", label: "Ideal Z = 1" },
        { color: "#e0b15a", label: "Real Z" },
      ],
    });
    el.boltzmannNote.textContent = "Z = PV / nRT. Z is 1 for an ideal gas. Attractions pull Z below 1. Molecular volume pushes Z above 1.";
  }

  function lawCopy() {
    return {
      boyle: {
        title: "Boyle’s law",
        statement: "At constant temperature and amount of gas, pressure and volume are inversely proportional.",
        equation: "P₁V₁ = P₂V₂",
        proportion: "P ∝ 1/V",
        graph: "The graph falls as volume rises. Halving the volume doubles the pressure.",
        hint: "Drag the piston to change the volume. Temperature and amount stay constant.",
        held: "Temperature and amount are held constant.",
      },
      charles: {
        title: "Charles’s law",
        statement: "At constant pressure and amount of gas, volume is directly proportional to absolute temperature.",
        equation: "V₁ / T₁ = V₂ / T₂",
        proportion: "V ∝ T",
        graph: "The graph is a straight line through 0 K. Doubling the kelvin temperature doubles the volume.",
        hint: "Change the temperature. The piston moves so the pressure can stay constant.",
        held: "Pressure and amount are held constant.",
      },
      gaylussac: {
        title: "Gay-Lussac’s law",
        statement: "At constant volume and amount of gas, pressure is directly proportional to absolute temperature.",
        equation: "P₁ / T₁ = P₂ / T₂",
        proportion: "P ∝ T",
        graph: "The graph is a straight line through 0 K. Doubling the kelvin temperature doubles the pressure.",
        hint: "Drag the piston to choose a volume, then change the temperature and leave the volume fixed.",
        held: "Amount is held constant. Keep the volume fixed while changing temperature.",
      },
      avogadro: {
        title: "Avogadro’s law",
        statement: "At constant temperature and pressure, volume is directly proportional to the amount of gas.",
        equation: "V₁ / n₁ = V₂ / n₂",
        proportion: "V ∝ n",
        graph: "The graph is a straight line through the origin. Doubling the amount of gas doubles the volume.",
        hint: "Change the amount of gas. The piston moves so the pressure can stay constant.",
        held: "Temperature and pressure are held constant.",
      },
      explore: {
        title: "Ideal gas law",
        statement: "Pressure, volume, amount, and absolute temperature are related by one equation.",
        equation: "PV = nRT",
        proportion: "P ∝ nT / V",
        graph: "At constant temperature and amount, pressure falls as volume rises.",
        hint: "Drag the piston to change volume, and change temperature or amount to see the pressure respond.",
        held: "Pressure is calculated from PV = nRT.",
      },
    }[state.mode];
  }

  function tabCopy() {
    if (state.tab === "speeds") {
      return {
        title: "Particle speeds",
        statement: "Temperature measures average kinetic energy. Molecular speeds follow the Maxwell–Boltzmann distribution.",
        equation: "vᵣₘₛ = √(3RT / M)",
        proportion: "vᵣₘₛ ∝ √T    and    vᵣₘₛ ∝ 1/√M",
        graph: "rms speed rises with the square root of temperature. A lighter gas moves faster.",
        hint: "Change the temperature or the gas. Lighter molecules move faster at the same temperature.",
        held: "Watch how the speed distribution changes.",
      };
    }
    if (state.tab === "dalton") {
      return {
        title: "Dalton’s law of partial pressures",
        statement: "In a mixture, each gas exerts the pressure it would exert alone. The total pressure is the sum of the partial pressures.",
        equation: "P_total = P₁ + P₂",
        proportion: "P₁ = X₁ P_total",
        graph: "Partial pressure rises with mole fraction.",
        hint: "Change the amount of each gas, or drag the piston. Identity does not change the pressure of an ideal gas.",
        held: "Temperature and volume set the total pressure from the total amount of gas.",
      };
    }
    if (state.tab === "graham") {
      return {
        title: "Graham’s law of effusion",
        statement: "At the same temperature, a lighter gas effuses faster than a heavier gas.",
        equation: "rate₁ / rate₂ = √(M₂ / M₁)",
        proportion: "rate ∝ 1/√M",
        graph: "The lighter gas escapes more often, so its line rises faster.",
        hint: "Choose two gases and watch particles leave through the opening. Reset to start the count again.",
        held: "Both chambers have the same temperature and the same amount of gas.",
      };
    }
    if (state.tab === "real") {
      return {
        title: "Real gases",
        statement: "Real gases deviate from PV = nRT when molecules attract each other and when their own volume matters.",
        equation: "(P + a n² / V²)(V − nb) = nRT",
        proportion: "Z = PV / nRT",
        graph: "The ideal and real curves separate when the gas is compressed.",
        hint: "Drag the piston to compress the gas, and lower the temperature to make attractions more important.",
        held: "The gold curve is the van der Waals pressure. The teal curve is the ideal pressure.",
      };
    }
    return lawCopy();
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
    if (state.tab !== "dalton" && state.tab !== "graham") el.graphRelation.textContent = copy.graph;
    el.lawHint.textContent = copy.hint;
    el.heldNote.textContent = copy.held;
    el.massNote.textContent = `${mol.name}, ${mol.mass.toFixed(2)} g/mol`;
    if (state.tab === "graham") el.chamberCaption.textContent = "Particles leave through the gold opening. Faster particles reach it more often.";
    else if (canDragVolume()) el.chamberCaption.textContent = "Drag the gold handle on the piston to change the volume.";
    else el.chamberCaption.textContent = "The piston moves by itself to keep the pressure constant.";
    el.volumeLabel.textContent = state.tab === "graham" ? "Fixed" : `${d.V.toFixed(2)} L`;
    el.tempC.textContent = `${(state.T - 273.15).toFixed(0)} °C`;
    if (document.activeElement !== el.tempNum) el.tempNum.value = String(Math.round(state.T));
    if (document.activeElement !== el.amountNum) el.amountNum.value = state.n.toFixed(2);
    if (document.activeElement !== el.amountBNum) el.amountBNum.value = state.nB.toFixed(2);
    if (document.activeElement !== el.pressureHeldNum) el.pressureHeldNum.value = state.Pheld.toFixed(2);
    if (document.activeElement !== el.tempBNum) el.tempBNum.value = String(Math.round(state.TB));
    if (document.activeElement !== el.tempSlider) el.tempSlider.value = String(Math.round(state.T));
    if (document.activeElement !== el.tempBSlider) el.tempBSlider.value = String(Math.round(state.TB));

    const mean = chambers.a.particles.length
      ? chambers.a.particles.reduce((s, p) => s + speedOf(p), 0) / chambers.a.particles.length
      : 0;

    if (state.tab === "dalton") {
      const total = state.n + state.nB;
      const xA = state.n / total;
      const xB = state.nB / total;
      stats([
        ["Total pressure", `${d.P.toFixed(2)} atm`],
        ["P of first gas", `${(xA * d.P).toFixed(2)} atm`],
        ["P of second gas", `${(xB * d.P).toFixed(2)} atm`],
        ["Mole fraction 1", xA.toFixed(2)],
        ["Mole fraction 2", xB.toFixed(2)],
        ["Volume", `${d.V.toFixed(2)} L`],
      ]);
      el.invariantNote.textContent = `P₁ + P₂ = ${(xA * d.P + xB * d.P).toFixed(2)} atm, which equals the total pressure.`;
      return;
    }

    if (state.tab === "graham") {
      const other = secondGas();
      const theory = Math.sqrt(other.mass / mol.mass);
      const measured = effusion.countB > 0 ? (effusion.countA / effusion.countB).toFixed(2) : "—";
      stats([
        ["Escaped, first gas", String(effusion.countA)],
        ["Escaped, second gas", String(effusion.countB)],
        ["Measured ratio", measured],
        ["Graham ratio", theory.toFixed(2)],
        ["rms, first gas", `${vRms(state.T, mol.mass).toFixed(0)} m/s`],
        ["rms, second gas", `${vRms(state.T, other.mass).toFixed(0)} m/s`],
      ]);
      el.invariantNote.textContent = `rate(${mol.formula}) / rate(${other.formula}) should approach ${theory.toFixed(2)}.`;
      return;
    }

    if (state.tab === "real") {
      const ideal = idealPressure(state.n, d.V, d.T);
      const z = (d.P * d.V) / (state.n * R * d.T);
      stats([
        ["Ideal pressure", `${ideal.toFixed(2)} atm`],
        ["Real pressure", `${d.P.toFixed(2)} atm`],
        ["Compressibility Z", z.toFixed(3)],
        ["Volume", `${d.V.toFixed(2)} L`],
        ["Temperature", `${d.T.toFixed(0)} K`],
        ["Amount", `${d.n.toFixed(2)} mol`],
      ]);
      el.invariantNote.textContent = z < 0.98
        ? "Z is below 1, so attractions are lowering the pressure."
        : z > 1.02
          ? "Z is above 1, so the volume of the molecules is raising the pressure."
          : "Z is close to 1, so this sample is behaving nearly ideally.";
      return;
    }

    stats([
      ["Pressure", `${d.P.toFixed(2)} atm`],
      ["Volume", `${d.V.toFixed(2)} L`],
      ["Temperature", `${d.T.toFixed(0)} K`],
      ["Amount", `${d.n.toFixed(2)} mol`],
      ["Average speed", `${mean.toFixed(0)} m/s`],
    ]);

    if (state.tab === "speeds") el.invariantNote.textContent = `rms speed = ${vRms(d.T, mol.mass).toFixed(0)} m/s. Higher temperature and lower molar mass both increase speed.`;
    else if (state.mode === "boyle") el.invariantNote.textContent = `P × V = ${(d.P * d.V).toFixed(2)} L·atm. This stays constant while temperature and amount are constant.`;
    else if (state.mode === "charles") el.invariantNote.textContent = `V / T = ${(d.V / d.T).toFixed(4)} L/K. This stays constant while pressure and amount are constant.`;
    else if (state.mode === "gaylussac") el.invariantNote.textContent = `P / T = ${(d.P / d.T).toFixed(4)} atm/K. This stays constant while volume and amount are constant.`;
    else if (state.mode === "avogadro") el.invariantNote.textContent = `V / n = ${(d.V / d.n).toFixed(2)} L/mol. This stays constant while temperature and pressure are constant.`;
    else el.invariantNote.textContent = `PV / nT = ${((d.P * d.V) / (d.n * d.T)).toFixed(4)}, which matches R = 0.0821 L·atm/(mol·K).`;
  }

  function syncVisibility() {
    const tab = state.tab;
    const mode = state.mode;
    el.lawModes.classList.toggle("hidden", tab !== "laws");
    el.tempWrap.classList.toggle("hidden", tab === "laws" && (mode === "boyle" || mode === "avogadro"));
    el.amountWrap.classList.toggle("hidden", tab === "laws" && (mode === "boyle" || mode === "charles" || mode === "gaylussac"));
    el.amountBWrap.classList.toggle("hidden", tab !== "dalton");
    el.pressureHeldWrap.classList.toggle("hidden", !(tab === "laws" && mode === "avogadro"));
    el.compareWrap.classList.toggle("hidden", tab !== "speeds");
    el.tempBWrap.classList.toggle("hidden", !(tab === "speeds" && state.compare));
    el.mixtureWrap.classList.toggle("hidden", tab === "dalton" || tab === "graham" || tab === "real");
    const showSecond = tab === "dalton" || tab === "graham" || ((tab === "laws" || tab === "speeds") && state.mixture);
    el.mixtureControls.classList.toggle("hidden", !showSecond);
    el.amountLabel.textContent = tab === "dalton" ? "Amount of first gas" : "Amount";
    el.clearBtn.classList.toggle("hidden", tab !== "laws" && tab !== "speeds");
    el.boltzmannCard.classList.toggle("hidden", tab === "dalton");
    el.boltzmannTitle.textContent = tab === "real" ? "Compressibility factor" : tab === "graham" ? "Why the lighter gas leaves faster" : "Speed distribution";
    const speciesColors = tab === "dalton";
    el.speedLegend.classList.toggle("hidden", speciesColors);
    el.legendNote.textContent = speciesColors
      ? "Teal particles are the first gas. Gold particles are the second gas."
      : "Particle colour shows speed. Blue is slower. Red is faster.";
    if (tab === "real") el.amountWrap.classList.remove("hidden");
  }

  function resetEffusion() {
    effusion.countA = 0;
    effusion.countB = 0;
    effusion.history = [];
    effusion.started = performance.now();
    effusion.lastSample = 0;
    chambers.a.particles = [];
    chambers.b.particles = [];
  }

  function applyModeDefaults(mode) {
    state.records = [];
    state.compare = false;
    el.compareToggle.checked = false;
    state.T = 298;
    state.n = 0.5;
    state.V = 8;
    state.Pheld = 1;
    if (mode === "charles") {
      state.n = 0.4;
      state.Pheld = 1;
    }
    if (mode === "avogadro") state.n = 0.4;
    chambers.a.particles = [];
    chambers.b.particles = [];
    chambers.a.hist.fill(0);
    chambers.b.hist.fill(0);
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
    stableHist.key = "";
    if (tab === "laws") {
      if (!["boyle", "charles", "gaylussac", "avogadro", "explore"].includes(state.mode)) state.mode = "boyle";
      document.querySelectorAll(".mode").forEach((b) => b.classList.toggle("active", b.dataset.mode === state.mode));
      applyModeDefaults(state.mode);
      return;
    }
    state.T = 298;
    state.TB = 600;
    state.n = 0.5;
    state.nB = 0.4;
    state.V = 8;
    state.Pheld = 1;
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
      state.n = 0.5;
      state.moleculeB = state.molecule === "H2" ? "CO2" : "H2";
      el.moleculeB.value = state.moleculeB;
      resetEffusion();
    }
    if (tab === "real") {
      state.n = 1;
      state.V = 1.2;
      state.molecule = "CO2";
      el.molecule.value = "CO2";
    }
    syncVisibility();
  }

  function setTemperature(next) {
    const value = clamp(Number(next), 150, 700);
    if (!Number.isFinite(value)) return;
    rescaleTemperature(chambers.a.particles, state.T, value);
    rescaleTemperature(chambers.b.particles, state.T, value);
    state.T = value;
    recordPoint();
    if (state.tab === "graham") resetEffusion();
  }

  function setTemperatureB(next) {
    const value = clamp(Number(next), 150, 700);
    if (!Number.isFinite(value)) return;
    rescaleTemperature(chambers.b.particles, state.TB, value);
    state.TB = value;
  }

  function setAmount(next) {
    const value = clamp(Number(next), 0.1, 1);
    if (!Number.isFinite(value)) return;
    state.n = Math.round(value * 100) / 100;
    recordPoint();
  }

  function setAmountB(next) {
    const value = clamp(Number(next), 0.1, 1);
    if (!Number.isFinite(value)) return;
    state.nB = Math.round(value * 100) / 100;
  }

  function setPressure(next) {
    const value = clamp(Number(next), 0.5, 3);
    if (!Number.isFinite(value)) return;
    state.Pheld = value;
    state.records = [];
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
      state.V = Math.round(widthToVolume(width, layout.maxW) * 100) / 100;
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

  function bind() {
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
        if (btn.dataset.target === "amount") setAmount(state.n + dir * 0.1);
        if (btn.dataset.target === "amountB") setAmountB(state.nB + dir * 0.1);
        if (btn.dataset.target === "pressure") setPressure(state.Pheld + dir * 0.25);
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
      const boxes = effusionBoxes(rect.width || 900, rect.height || 420);
      const shown = clamp(Math.round(state.n * 90), 16, 80);
      syncChamber("a", boxes[0], state.n, state.T, byId(state.molecule), false, shown);
      syncChamber("b", boxes[1], state.n, state.T, secondGas(), false, shown);
      if (!state.paused) {
        stepParticles(chambers.a.particles, boxes[0], dt, "a");
        stepParticles(chambers.b.particles, boxes[1], dt, "b");
      }
      drawEffusion(boxes);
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
  bind();
  applyModeDefaults("boyle");
  requestAnimationFrame(frame);
})();
