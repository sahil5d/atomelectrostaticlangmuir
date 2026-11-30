// =============================================================================
// lib_calc.js — Lite All-Particle Energy Expression & 3D Forces (Z = 1..6, Ne = 1..6)
// =============================================================================
//
// Master Formula (Lite):
//   E = sum_{1 <= a < b <= M} U_{ab}
//
//   U_{ab} = (k_e q_a q_b / d_{ab})
//          + (3/16) * (k_e q_a q_b / d_{ab}) * ((2 - cos^2(theta_{ab}/2)) / (f_a f_b) - 1)   [if q_a q_b > 0]
//          + f_a^2 (k_e e^2)^2 / (2 alpha^2 mu_{ab} c^2 d_{ab}^2)                            [if q_a q_b < 0]
//
//   f_a = 1 + tanh(2 * sum_{c != a} (r_a^4 / (r_a^4 + r_c^4)) * cos^2(theta_{ac}/2))
// =============================================================================

const _MAX_ATOM_N = 8;
const _buf_r = new Float64Array(_MAX_ATOM_N);
const _buf_r2 = new Float64Array(_MAX_ATOM_N);
const _buf_r4 = new Float64Array(_MAX_ATOM_N);
const _buf_rx = new Float64Array(_MAX_ATOM_N);
const _buf_ry = new Float64Array(_MAX_ATOM_N);
const _buf_rz = new Float64Array(_MAX_ATOM_N);
const _buf_f3 = new Float64Array(_MAX_ATOM_N * _MAX_ATOM_N);
const _buf_s = new Float64Array(_MAX_ATOM_N);
const _buf_f = new Float64Array(_MAX_ATOM_N);
const _buf_w = new Float64Array(_MAX_ATOM_N);
const _buf_l = new Float64Array(_MAX_ATOM_N);

/**
 * Lite All-Particle Energy Expression for Z = 1..6 and Ions (Ne = 1..6):
 * Zero hidden adjustments, no outer square root, no (f_a - f_b)^2 term.
 */
function fastAtomEnergyHa(Z, posAu, customParticleMass = null, nucPosAu = [0.0, 0.0, 0.0]) {
  const centralMass = customParticleMass || getNuclearMass(Z);
  const mu = getReducedMass(M_ELEC, centralMass);
  const muFactor = mu / M_ELEC;
  const N = posAu.length;
  const nx = nucPosAu[0];
  const ny = nucPosAu[1];
  const nz = nucPosAu[2];

  // 1. Electron-nucleus distances r_i and unit vectors rhat_i
  for (let i = 0; i < N; i++) {
    const p = posAu[i];
    const dx = p[0] - nx;
    const dy = p[1] - ny;
    const dz = p[2] - nz;
    const ri2 = Math.max(1e-10, dx * dx + dy * dy + dz * dz);
    const ri = Math.sqrt(ri2);
    _buf_r[i] = ri;
    _buf_r2[i] = ri2;
    _buf_r4[i] = ri2 * ri2;
    const invR = 1.0 / ri;
    _buf_rx[i] = dx * invR;
    _buf_ry[i] = dy * invR;
    _buf_rz[i] = dz * invR;
    _buf_s[i] = 0.0;
  }

  // 2. Emergent shell number f_i = 1 + tanh(2 * sum_{j != i} (r_i^4 / (r_i^4 + r_j^4)) * cos^2(theta_{ij}/2))
  for (let i = 0; i < N; i++) {
    const ri4 = _buf_r4[i];
    const rxi = _buf_rx[i];
    const ryi = _buf_ry[i];
    const rzi = _buf_rz[i];
    const row = i * N;
    for (let j = 0; j < N; j++) {
      if (i === j) continue;
      const f21 = ri4 / (ri4 + _buf_r4[j]);
      const f3IJ = 0.5 * (1.0 + rxi * _buf_rx[j] + ryi * _buf_ry[j] + rzi * _buf_rz[j]);
      _buf_f3[row + j] = f3IJ;
      _buf_s[i] += f21 * f3IJ;
    }
    const fi = 1.0 + Math.tanh(2.0 * _buf_s[i]);
    _buf_f[i] = fi;
    _buf_w[i] = fi < 1.5 ? 1.0 : 0.0;
    _buf_l[i] = 1.0 - _buf_w[i];
  }

  // 3. Electron-nucleus pairs (q_a q_b < 0): U_{i,nuc} = -Z / r_i + f_i^2 / (2 r_i^2)
  let totalHa = 0.0;
  for (let i = 0; i < N; i++) {
    const fi = _buf_f[i];
    totalHa += -Z / _buf_r[i] + (fi * fi) / (2.0 * _buf_r2[i]);
  }

  // 4. Electron-electron pairs (q_a q_b > 0): U_{ij} = (1 + (3/16)*((2 - cos^2(theta_{ij}/2))/(f_i f_j) - 1)) / d_{ij}
  for (let i = 0; i < N; i++) {
    const pi = posAu[i];
    const fi = _buf_f[i];
    const row = i * N;
    for (let j = i + 1; j < N; j++) {
      const pj = posAu[j];
      const dx = pi[0] - pj[0];
      const dy = pi[1] - pj[1];
      const dz = pi[2] - pj[2];
      const dij = Math.sqrt(Math.max(1e-10, dx * dx + dy * dy + dz * dz));
      const f3IJ = _buf_f3[row + j];
      const fj = _buf_f[j];
      const f1IJ = (3.0 / 16.0) * ((2.0 - f3IJ) / (fi * fj) - 1.0);
      totalHa += (1.0 + f1IJ) / dij;
    }
  }

  return totalHa * muFactor;
}

/**
 * Evaluate full 3D state of an atom or ion (Z = 1..6, Ne = 1..6).
 */
function evaluateAtomState(Z, posAu, customParticleMass = null, nucPosAu = [0.0, 0.0, 0.0]) {
  const N = posAu.length;
  const totalHa = fastAtomEnergyHa(Z, posAu, customParticleMass, nucPosAu);
  return {
    energyHa: totalHa,
    energyEv: totalHa * HARTREE_EV,
    r: Array.from(_buf_r.subarray(0, N)),
    n: Array.from(_buf_f.subarray(0, N)),
    K: Array.from(_buf_w.subarray(0, N)),
    L: Array.from(_buf_l.subarray(0, N)),
  };
}

/**
 * Compute conservative 3D electrostatic forces F_i = -grad_{r_i} E in atomic units (Ha / a_0).
 */
function computeAtomForces(Z, posAu, customParticleMass = null, nucPosAu = [0.0, 0.0, 0.0]) {
  const N = posAu.length;
  const state0 = evaluateAtomState(Z, posAu, customParticleMass, nucPosAu);
  const forces = Array.from({ length: N }, () => [0.0, 0.0, 0.0]);
  const eps = 1e-7;
  const e0 = state0.energyHa;

  for (let i = 0; i < N; i++) {
    for (let d = 0; d < 3; d++) {
      const orig = posAu[i][d];
      posAu[i][d] = orig + eps;
      const ePlus = fastAtomEnergyHa(Z, posAu, customParticleMass, nucPosAu);
      posAu[i][d] = orig;
      forces[i][d] = -(ePlus - e0) / eps;
    }
  }

  return { state: state0, forces };
}
