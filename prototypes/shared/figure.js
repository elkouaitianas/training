/* Figura SVG parametrica condivisa dai prototipi (usa e getta).
 * Espone: RIG, EXERCISES, skeleton, poseAt, validate, createRenderer(svg). */
"use strict";
/* ------------------------------------------------------------------
 * 1. RIG: proporzioni della figura (unità arbitrarie, altezza ~175).
 *    Coordinate del mondo: x verso destra, y verso l'alto, suolo a y = 0.
 *    Angoli assoluti in gradi: 0 = verso destra, 90 = verso l'alto.
 * ------------------------------------------------------------------ */
const RIG = { torso: 52, neck: 9, headR: 10.5, upperArm: 30, forearm: 28, thigh: 44, shin: 42, foot: 15 };

/* ------------------------------------------------------------------
 * 2. DATI ESERCIZI. Questo è l'unico lavoro richiesto per aggiungere
 *    un esercizio. Arti: { ik:[x,y], bend:±1 } = estremità ancorata
 *    (mano/caviglia ferma, articolazione calcolata con IK a 2 ossa; arc = sollevamento
 *    a metà traiettoria);
 *    { fk:[a1,a2] } = angoli assoluti di braccio/avambraccio o coscia/tibia.
 *    Ogni arto deve usare la stessa modalità in tutte le pose.
 * ------------------------------------------------------------------ */
const EXERCISES = [
  {
    id: "push-up", name: "Push-up", repsLabel: "10 REPS", tempo: 2.4, repsPerCycle: 1, mat: true,
    muscles: ["Pettorali", "Tricipiti", "Deltoidi anteriori", "Core"],
    focus: ["torso", "upperArm", "forearm"],
    howto: ["Mani sotto le spalle, corpo in linea da testa a talloni.",
            "Scendi piegando i gomiti a circa 45° dal busto.",
            "Petto vicino al tappetino, poi spingi fino a braccia distese."],
    errors: ["Bacino che cede verso il basso.", "Gomiti aperti a 90°.", "Movimento parziale."],
    poses: {
      up:   { label: "Braccia distese", hip: [-8.6, 41.1], torso: 18.4, head: 22,
              armN: { ik: [41, 0], bend: -1 }, armF: { ik: [38, 0], bend: -1 },
              legN: { ik: [-91, 14], bend: 1 }, legF: { ik: [-93, 14], bend: 1 }, footN: -70, footF: -70 },
      down: { label: "Petto vicino a terra", hip: [-4.4, 19.0], torso: 3.4, head: 8,
              armN: { ik: [41, 0], bend: -1 }, armF: { ik: [38, 0], bend: -1 },
              legN: { ik: [-91, 14], bend: 1 }, legF: { ik: [-93, 14], bend: 1 }, footN: -70, footF: -70 },
    },
    cycle: [{ pose: "up", hold: 0.18 }, { pose: "down", hold: 0.08 }],
  },
  {
    id: "squat", name: "Squat", repsLabel: "10 REPS", tempo: 2.6, repsPerCycle: 1, mat: false,
    muscles: ["Quadricipiti", "Glutei", "Femorali", "Core"],
    focus: ["thigh", "shin"],
    howto: ["Piedi alla larghezza delle spalle, punte leggermente aperte.",
            "Spingi i fianchi indietro e scendi come per sederti.",
            "Cosce parallele al pavimento, poi risali spingendo sui talloni."],
    errors: ["Talloni che si sollevano.", "Ginocchia che cedono verso l'interno.", "Schiena incurvata."],
    poses: {
      up:   { label: "In piedi", hip: [-2, 90.8], torso: 89, head: 90,
              armN: { fk: [-92, -88] }, armF: { fk: [-96, -92] },
              legN: { ik: [2, 5], bend: 1 }, legF: { ik: [-1, 5], bend: 1 }, footN: 0, footF: 0 },
      down: { label: "Cosce parallele", hip: [-25, 51], torso: 50, head: 70,
              armN: { fk: [8, 6] }, armF: { fk: [4, 2] },
              legN: { ik: [2, 5], bend: 1 }, legF: { ik: [-1, 5], bend: 1 }, footN: 0, footF: 0 },
    },
    cycle: [{ pose: "up", hold: 0.15 }, { pose: "down", hold: 0.12 }],
  },
  {
    id: "leg-raise", name: "Leg raise", repsLabel: "12 REPS", tempo: 3.2, repsPerCycle: 1, mat: true,
    muscles: ["Retto addominale", "Flessori dell'anca", "Core"],
    focus: ["torso", "thigh"],
    howto: ["Supino sul tappetino, braccia lungo i fianchi, zona lombare a terra.",
            "Gambe tese verso l'alto.",
            "Abbassa lentamente le gambe senza toccare terra, poi risali."],
    errors: ["Schiena che si inarca.", "Gambe che cadono di colpo.", "Spinta con le braccia."],
    poses: {
      up:   { label: "Gambe in alto", hip: [10, 10], torso: 180, head: 176,
              armN: { fk: [-8, 0] }, armF: { fk: [-9, -1] },
              legN: { fk: [88, 90] }, legF: { fk: [86, 88] }, footN: 92, footF: 90 },
      down: { label: "Gambe sospese", hip: [10, 10], torso: 180, head: 172,
              armN: { fk: [-8, 0] }, armF: { fk: [-9, -1] },
              legN: { fk: [9, 7] }, legF: { fk: [8, 6] }, footN: 12, footF: 10 },
    },
    cycle: [{ pose: "up", hold: 0.12 }, { pose: "down", hold: 0.12 }],
  },
  {
    id: "mountain-climber", name: "Mountain climber", repsLabel: "30 SEC", tempo: 0.9, repsPerCycle: 2, mat: true,
    muscles: ["Core", "Flessori dell'anca", "Spalle", "Cardio"],
    focus: ["thigh", "shin", "torso"],
    howto: ["Posizione di plank alto, mani sotto le spalle.",
            "Porta un ginocchio verso il petto, poi alterna rapidamente.",
            "Bacino basso e stabile."],
    errors: ["Bacino troppo alto.", "Spalle oltre le mani.", "Piede che non torna indietro."],
    poses: {
      nearIn: { label: "Ginocchio destro", hip: [-10, 47], torso: 11.7, head: 18,
                armN: { ik: [41, 0], bend: -1 }, armF: { ik: [38, 0], bend: -1 },
                legN: { ik: [-10, 14], bend: 1, arc: 24 }, legF: { ik: [-89, 14], bend: 1, arc: 24 }, footN: -55, footF: -70 },
      farIn:  { label: "Ginocchio sinistro", hip: [-10, 47], torso: 11.7, head: 18,
                armN: { ik: [41, 0], bend: -1 }, armF: { ik: [38, 0], bend: -1 },
                legN: { ik: [-89, 14], bend: 1, arc: 24 }, legF: { ik: [-12, 14], bend: 1, arc: 24 }, footN: -70, footF: -55 },
    },
    cycle: [{ pose: "nearIn", hold: 0.05 }, { pose: "farIn", hold: 0.05 }],
  },
  /* Pose di riposo (non sono esercizi): respiro lento, ciclo di 4 s */
  {
    id: "rest-stand", name: "Riposo in piedi", repsLabel: "30 SEC", tempo: 4, repsPerCycle: 1, mat: false,
    muscles: ["Recupero"], focus: [], howto: ["Mani sulle ginocchia, respira lentamente."], errors: ["Trattenere il respiro."],
    poses: {
      out: { label: "Espira", hip: [-14, 80], torso: 30, head: 20,
             armN: { ik: [18, 50], bend: 1 }, armF: { ik: [15, 50], bend: 1 },
             legN: { ik: [2, 5], bend: 1 }, legF: { ik: [-1, 5], bend: 1 }, footN: 0, footF: 0 },
      in:  { label: "Inspira", hip: [-14, 80.5], torso: 34, head: 30,
             armN: { ik: [18, 50], bend: 1 }, armF: { ik: [15, 50], bend: 1 },
             legN: { ik: [2, 5], bend: 1 }, legF: { ik: [-1, 5], bend: 1 }, footN: 0, footF: 0 },
    },
    cycle: [{ pose: "out", hold: 0.1 }, { pose: "in", hold: 0.1 }],
  },
  {
    id: "rest-sit", name: "Riposo seduto", repsLabel: "30 SEC", tempo: 4, repsPerCycle: 1, mat: true,
    muscles: ["Recupero"], focus: [], howto: ["Seduto, gambe distese, appoggiato sulle mani."], errors: ["Spalle contratte."],
    poses: {
      out: { label: "Espira", hip: [-6, 10], torso: 110, head: 96,
             armN: { ik: [-33, 1], bend: 1 }, armF: { ik: [-36, 1], bend: 1 },
             legN: { fk: [2, -1] }, legF: { fk: [4, 1] }, footN: 78, footF: 80 },
      in:  { label: "Inspira", hip: [-6, 10], torso: 106, head: 100,
             armN: { ik: [-33, 1], bend: 1 }, armF: { ik: [-36, 1], bend: 1 },
             legN: { fk: [2, -1] }, legF: { fk: [4, 1] }, footN: 78, footF: 80 },
    },
    cycle: [{ pose: "out", hold: 0.1 }, { pose: "in", hold: 0.1 }],
  },
];

/* ------------------------------------------------------------------
 * 3. MOTORE: interpolazione delle pose + cinematica.
 * ------------------------------------------------------------------ */
const rad = d => d * Math.PI / 180;
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => 0.5 - 0.5 * Math.cos(Math.PI * t);           // easeInOutSine
const add = (p, len, deg) => [p[0] + len * Math.cos(rad(deg)), p[1] + len * Math.sin(rad(deg))];

function lerpLimb(a, b, t) {
  // arc: sollevamento opzionale a metà traiettoria (passi, salti, piede che si stacca)
  if (a.ik) return { ik: [lerp(a.ik[0], b.ik[0], t),
                          lerp(a.ik[1], b.ik[1], t) + Math.max(a.arc || 0, b.arc || 0) * Math.sin(Math.PI * t)],
                     bend: a.bend };
  return { fk: [lerp(a.fk[0], b.fk[0], t), lerp(a.fk[1], b.fk[1], t)] };
}
function lerpPose(a, b, t) {
  return {
    hip: [lerp(a.hip[0], b.hip[0], t), lerp(a.hip[1], b.hip[1], t)],
    torso: lerp(a.torso, b.torso, t), head: lerp(a.head, b.head, t),
    armN: lerpLimb(a.armN, b.armN, t), armF: lerpLimb(a.armF, b.armF, t),
    legN: lerpLimb(a.legN, b.legN, t), legF: lerpLimb(a.legF, b.legF, t),
    footN: lerp(a.footN, b.footN, t), footF: lerp(a.footF, b.footF, t),
  };
}
/** IK a due ossa: restituisce [articolazione intermedia, estremità]. */
function solveLimb(root, spec, l1, l2) {
  if (spec.fk) { const j = add(root, l1, spec.fk[0]); return [j, add(j, l2, spec.fk[1])]; }
  const dx = spec.ik[0] - root[0], dy = spec.ik[1] - root[1];
  const d = Math.min(Math.max(Math.hypot(dx, dy), Math.abs(l1 - l2) + 1e-3), l1 + l2 - 1e-3);
  const th = Math.atan2(dy, dx);
  const al = Math.acos((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d));
  const j = [root[0] + l1 * Math.cos(th + spec.bend * al), root[1] + l1 * Math.sin(th + spec.bend * al)];
  return [j, [root[0] + d * Math.cos(th), root[1] + d * Math.sin(th)]];
}
function skeleton(p) {
  const hip = p.hip, shoulder = add(hip, RIG.torso, p.torso);
  const headC = add(shoulder, RIG.neck + RIG.headR, p.head);
  const [elbowN, wristN] = solveLimb(shoulder, p.armN, RIG.upperArm, RIG.forearm);
  const [elbowF, wristF] = solveLimb(shoulder, p.armF, RIG.upperArm, RIG.forearm);
  const [kneeN, ankleN] = solveLimb(hip, p.legN, RIG.thigh, RIG.shin);
  const [kneeF, ankleF] = solveLimb(hip, p.legF, RIG.thigh, RIG.shin);
  return { hip, shoulder, headC, elbowN, wristN, elbowF, wristF, kneeN, ankleN, kneeF, ankleF,
           toeN: add(ankleN, RIG.foot, p.footN), toeF: add(ankleF, RIG.foot, p.footF) };
}
/** Posa al punto u ∈ [0,1) del ciclo, con pause (hold) sulle pose chiave. */
function poseAt(ex, u) {
  const n = ex.cycle.length, slot = 1 / n;
  const i = Math.min(n - 1, Math.floor(u / slot));
  const local = (u - i * slot) / slot;
  const cur = ex.cycle[i], next = ex.cycle[(i + 1) % n];
  const hold = cur.hold;
  const t = local < hold ? 0 : ease((local - hold) / (1 - hold));
  return { pose: lerpPose(ex.poses[cur.pose], ex.poses[next.pose], t),
           label: (local < hold || t < 0.5) ? ex.poses[cur.pose].label : ex.poses[next.pose].label };
}
/** Controllo di coerenza dei dati (in un'app reale: test unitario). */
function validate(ex) {
  const issues = [], names = Object.keys(ex.poses);
  for (const limb of ["armN", "armF", "legN", "legF"]) {
    const modes = new Set(names.map(n => ex.poses[n][limb].ik ? "ik" : "fk"));
    if (modes.size > 1) issues.push(`${ex.id}: ${limb} mescola ik e fk`);
  }
  for (const c of ex.cycle) if (!ex.poses[c.pose]) issues.push(`${ex.id}: posa mancante ${c.pose}`);
  return issues;
}


/* ------------------------------------------------------------------
 * 4. RENDER SVG: createRenderer(svg) prepara suolo, tappetino, ombra e
 *    restituisce le funzioni per disegnare una o più figure.
 * ------------------------------------------------------------------ */
function createRenderer(svg) {
  const NS = "http://www.w3.org/2000/svg";
  const el = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]); parent.appendChild(e); return e; };
  const P = p => `${p[0].toFixed(2)},${(-p[1]).toFixed(2)}`;            // y del mondo → y SVG

  el("line", { x1: -128, y1: 0, x2: 128, y2: 0, stroke: "#2b323d", "stroke-width": 1.5 }, svg);
  const mat = el("rect", { x: -112, y: -2.2, width: 224, height: 2.6, rx: 1.3, fill: "#3a2a5c" }, svg);
  const shadow = el("ellipse", { cx: 0, cy: 1.5, rx: 60, ry: 3, fill: "#000", opacity: .35 }, svg);

  function makeFigure(opacity) {
    const g = el("g", { opacity, "stroke-linecap": "round", "stroke-linejoin": "round", fill: "none" }, svg);
    const mk = (cls, w) => el("polyline", { "stroke-width": w, "data-part": cls }, g);
    const f = {
      g,
      armF: mk("arm far", 8), legF: mk("leg far", 9.5),
      torso: mk("torso", 14), neck: mk("neck", 7),
      legN: mk("leg near", 9.5), armN: mk("arm near", 8),
    };
    f.head = el("circle", { r: RIG.headR }, g);
    return f;
  }

  function colorFor(seg, far, showFocus, ex) {
    const focused = showFocus && ex.focus.includes(seg);
    if (focused) return far ? "var(--focus-far)" : "var(--focus)";
    return far ? "var(--body-far)" : "var(--body)";
  }
  function drawLimb(line, pts, color) {
    line.setAttribute("points", pts.map(P).join(" "));
    line.setAttribute("stroke", color);
  }
  function drawFigure(f, s, ex, showFocus, mono) {
    const C = (seg, far) => mono ? "#ffffff" : colorFor(seg, far, showFocus, ex);
    const armSeg = ex.focus.includes("upperArm") || ex.focus.includes("forearm") ? "upperArm" : "x";
    const legSeg = ex.focus.includes("thigh") || ex.focus.includes("shin") ? "thigh" : "x";
    drawLimb(f.armF, [s.shoulder, s.elbowF, s.wristF], C(armSeg, true));
    drawLimb(f.legF, [s.hip, s.kneeF, s.ankleF, s.toeF], C(legSeg, true));
    f.torso.setAttribute("points", `${P(s.hip)} ${P(s.shoulder)}`); f.torso.setAttribute("stroke", C("torso", false));
    const neckEnd = add(s.shoulder, RIG.neck, Math.atan2(s.headC[1] - s.shoulder[1], s.headC[0] - s.shoulder[0]) * 180 / Math.PI);
    f.neck.setAttribute("points", `${P(s.shoulder)} ${P(neckEnd)}`); f.neck.setAttribute("stroke", C("x", false));
    drawLimb(f.legN, [s.hip, s.kneeN, s.ankleN, s.toeN], C(legSeg, false));
    drawLimb(f.armN, [s.shoulder, s.elbowN, s.wristN], C(armSeg, false));
    f.head.setAttribute("cx", s.headC[0].toFixed(2)); f.head.setAttribute("cy", (-s.headC[1]).toFixed(2));
    f.head.setAttribute("fill", mono ? "#ffffff" : "var(--body)");
  }

  /** Inquadratura automatica: bounding box di tutto il ciclo + margine. */
  function frameView(e) {
    let x0 = Infinity, x1 = -Infinity, y1 = 0;
    for (let u = 0; u < 1; u += 0.02) {
      const s = skeleton(poseAt(e, u).pose);
      for (const k in s) { const [x, y] = s[k]; const pad = k === "headC" ? RIG.headR : 6;
        x0 = Math.min(x0, x - pad); x1 = Math.max(x1, x + pad); y1 = Math.max(y1, y + pad); }
    }
    let w = x1 - x0 + 24, h = y1 + 16;
    const minAspect = 1.25;                              // evita inquadrature troppo strette
    if (w < h * minAspect) { const extra = h * minAspect - w; x0 -= extra / 2; w = h * minAspect; }
    svg.setAttribute("viewBox", `${(x0 - 12).toFixed(1)} ${(-y1 - 8).toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)}`);
  }
  return { mat, shadow, makeFigure, drawFigure, frameView };
}
