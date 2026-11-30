// =============================================================================
// lib_sim.js — Simulation State, Drop Generator, Time-Stepping & Ground Solver (Z = 1..6)
// =============================================================================

const ATTOSECONDS_PER_AU = TIME_AU * 1e18; // ~24.18884 as
const BASE_DT_AU = 0.065;
const BASE_DT_AS = BASE_DT_AU * ATTOSECONDS_PER_AU;

const config = {
  running: true,
  Z: 6,
  Ne: 6,
  isPositronium: false,
  particleMass: M_PROT,
  r0: 2.6,
  damping: 0.97,
  dtAttoseconds: 4.7,
  autoRotate: false,
  showCube: false,
  showBonds: false,
  showShells: true,
  seed: 16,
};

const sim = {
  pos: [],
  vel: [],
  forces: [],
  state: null,
  stepCount: 0,
  elapsedAttoseconds: 0.0,
  energyHistory: [],
  maxForceAu: 0,
  maxSpeedAu: 0,
};

function createSeededRandom(seed = 16) {
  let a = seed >>> 0;
  return function () {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createDroppedPositions(Ne, rBase = 2.2, seed = 16) {
  const rng = createSeededRandom(seed);
  const pos = [];
  const goldenAngle = Math.PI * (1.0 + Math.sqrt(5.0));

  for (let i = 0; i < Ne; i++) {
    const phi = Math.acos(1.0 - (2.0 * (i + 0.5)) / Ne);
    const theta = goldenAngle * i;
    const rad = rBase * (0.92 + 0.04 * i);
    const jx = (rng() - 0.5) * 0.08 * rad;
    const jy = (rng() - 0.5) * 0.08 * rad;
    const jz = (rng() - 0.5) * 0.08 * rad;
    pos.push([
      rad * Math.sin(phi) * Math.cos(theta) + jx,
      rad * Math.sin(phi) * Math.sin(theta) + jy,
      rad * Math.cos(phi) + jz,
    ]);
  }
  return pos;
}

function stepIonizeOrAddElectron(deltaNe) {
  const targetNe = Math.max(1, Math.min(6, config.Ne + deltaNe));
  if (targetNe === config.Ne) return;

  if (targetNe < config.Ne) {
    let maxIdx = 0;
    let maxR = -1.0;
    for (let i = 0; i < sim.pos.length; i++) {
      const ri = Math.hypot(sim.pos[i][0], sim.pos[i][1], sim.pos[i][2]);
      if (ri > maxR) {
        maxR = ri;
        maxIdx = i;
      }
    }
    sim.pos.splice(maxIdx, 1);
    sim.vel.splice(maxIdx, 1);
    config.Ne = targetNe;
  } else {
    for (let i = 0; i < sim.vel.length; i++) {
      sim.vel[i][0] *= 0.25;
      sim.vel[i][1] *= 0.25;
      sim.vel[i][2] *= 0.25;
    }
    const refPos = createDroppedPositions(targetNe, config.r0, config.seed);
    const pNew = refPos[targetNe - 1];
    sim.pos.push([pNew[0], pNew[1], pNew[2]]);
    sim.vel.push([0.0, 0.0, 0.0]);
    config.Ne = targetNe;
  }

  const cMass = config.isPositronium ? M_ELEC : null;
  const { state, forces } = computeAtomForces(config.Z, sim.pos, cMass);
  sim.state = state;
  sim.forces = forces;
  sim.maxForceAu = calcMaxForce(forces);
  if (typeof sceneState !== "undefined" && sceneState) {
    sceneState.shellFade = 0.0;
  }
  sim.energyHistory.push(state.energyEv);
  if (sim.energyHistory.length > 240) sim.energyHistory.shift();
}

function resetSim() {
  sim.stepCount = 0;
  sim.elapsedAttoseconds = 0.0;
  sim.energyHistory = [];
  sim.maxSpeedAu = 0.0;
  if (typeof sceneState !== "undefined" && sceneState) {
    sceneState.shellFade = 0.0;
  }

  sim.pos = createDroppedPositions(config.Ne, config.r0, config.seed);
  sim.vel = Array.from({ length: config.Ne }, () => [0.0, 0.0, 0.0]);
  const cMass = config.isPositronium ? M_ELEC : null;
  const { state, forces } = computeAtomForces(config.Z, sim.pos, cMass);
  sim.state = state;
  sim.forces = forces;
  sim.maxForceAu = calcMaxForce(forces);
  sim.energyHistory.push(state.energyEv);
}

function stepPhysics() {
  const Z = config.Z;
  const Ne = config.Ne;
  const cMass = config.isPositronium ? M_ELEC : null;
  const totalStepAs = Math.max(0.5, config.dtAttoseconds);
  const substeps = Math.max(1, Math.min(8, Math.round(totalStepAs / BASE_DT_AS)));
  const dtScale = totalStepAs / (substeps * BASE_DT_AS);

  for (let s = 0; s < substeps; s++) {
    const { state, forces } = computeAtomForces(Z, sim.pos, cMass);
    sim.state = state;
    sim.forces = forces;
    sim.maxForceAu = calcMaxForce(forces);

    let maxSpd = 0.0;
    const bounceMode = config.damping >= 0.92;
    const rCut = 1.6;
    const rFloor = 0.15;

    for (let i = 0; i < Ne; i++) {
      const ri = Math.hypot(sim.pos[i][0], sim.pos[i][1], sim.pos[i][2]);
      const dtLocal = bounceMode
        ? 0.042 * dtScale * Math.pow(Math.max(rFloor, ri), 1.15)
        : BASE_DT_AU * dtScale * Math.pow(ri, 1.5);
      const vDotF =
        sim.vel[i][0] * forces[i][0] +
        sim.vel[i][1] * forces[i][1] +
        sim.vel[i][2] * forces[i][2];
      const vDotR =
        sim.vel[i][0] * sim.pos[i][0] +
        sim.vel[i][1] * sim.pos[i][1] +
        sim.vel[i][2] * sim.pos[i][2];

      if (!bounceMode && vDotF < 0) {
        sim.vel[i][0] = 0.0;
        sim.vel[i][1] = 0.0;
        sim.vel[i][2] = 0.0;
      }

      const dampEff =
        bounceMode && vDotF < 0 && vDotR > 0 && ri > rCut
          ? Math.min(config.damping, 0.86)
          : config.damping;

      const maxDisp = bounceMode ? 0.075 * Math.max(rFloor, ri) : 0.12 * ri;
      for (let d = 0; d < 3; d++) {
        sim.vel[i][d] = (sim.vel[i][d] + forces[i][d] * dtLocal) * dampEff;
        const disp = Math.max(-maxDisp, Math.min(maxDisp, sim.vel[i][d] * dtLocal));
        sim.pos[i][d] += disp;
      }
      const spd = Math.hypot(sim.vel[i][0], sim.vel[i][1], sim.vel[i][2]);
      if (spd > maxSpd) maxSpd = spd;
    }
    sim.maxSpeedAu = maxSpd;

    sim.stepCount++;
    sim.elapsedAttoseconds += BASE_DT_AS * dtScale;
    sim.energyHistory.push(sim.state.energyEv);
    if (sim.energyHistory.length > 240) sim.energyHistory.shift();
  }
}

function solveAtomGroundState3D(Z, Ne, maxSteps = 260, seed = 16, customParticleMass = null) {
  if (Ne === 1) {
    const pos = [[1.0 / Z, 0.0, 0.0]];
    const { state, forces } = computeAtomForces(Z, pos, customParticleMass);
    return { pos, state, forces };
  }

  const rInit = Math.max(0.95, 3.2 / Math.max(1.0, Z - 1.5));
  const pos = createDroppedPositions(Ne, rInit, seed + Z * 7 + Ne);
  const vel = Array.from({ length: Ne }, () => [0.0, 0.0, 0.0]);

  for (let step = 0; step < maxSteps; step++) {
    const { state, forces } = computeAtomForces(Z, pos, customParticleMass);
    for (let i = 0; i < Ne; i++) {
      const ri = state.r[i];
      const dtLocal = 0.068 * Math.pow(ri, 1.5);
      const vDotF =
        vel[i][0] * forces[i][0] +
        vel[i][1] * forces[i][1] +
        vel[i][2] * forces[i][2];

      if (vDotF < 0) {
        vel[i][0] = 0.0;
        vel[i][1] = 0.0;
        vel[i][2] = 0.0;
      } else {
        vel[i][0] *= 0.85;
        vel[i][1] *= 0.85;
        vel[i][2] *= 0.85;
      }

      const maxDisp = 0.12 * ri;
      for (let d = 0; d < 3; d++) {
        vel[i][d] += forces[i][d] * dtLocal;
        const disp = Math.max(-maxDisp, Math.min(maxDisp, vel[i][d] * dtLocal));
        pos[i][d] += disp;
      }
    }
  }

  const { state, forces } = computeAtomForces(Z, pos, customParticleMass);
  return { pos, state, forces };
}
