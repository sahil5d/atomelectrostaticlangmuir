// =============================================================================
// lib_stats.js — Geometric & Shell Property Measurements (Z = 1..6, Shells 1 & 2)
// =============================================================================

/**
 * Compute maximum force magnitude across a list of 3D force vectors.
 */
function calcMaxForce(forces) {
  let maxF = 0.0;
  for (let i = 0; i < forces.length; i++) {
    const f = Math.hypot(forces[i][0], forces[i][1], forces[i][2]);
    if (f > maxF) maxF = f;
  }
  return maxF;
}

/**
 * Partition electrons into Shell 1 and Shell 2 and compute mean radii and f values.
 */
function measureShellStats(state, Ne) {
  const kRadii = [];
  const kN = [];
  const lRadii = [];
  const lN = [];
  const kIndices = [];
  const lIndices = [];
  const outerIndices = [];

  for (let i = 0; i < Ne; i++) {
    if (state.K[i] > 0.5 || state.n[i] < 1.5) {
      kRadii.push(state.r[i]);
      kN.push(state.n[i]);
      kIndices.push(i);
    } else {
      lRadii.push(state.r[i]);
      lN.push(state.n[i]);
      lIndices.push(i);
      outerIndices.push(i);
    }
  }

  const avg = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null);

  return {
    kRadii,
    lRadii,
    kIndices,
    lIndices,
    outerIndices,
    avgRk: avg(kRadii),
    avgNk: avg(kN),
    avgRl: avg(lRadii),
    avgNl: avg(lN),
  };
}

/**
 * Measure pairwise inter-electron angles (in degrees) for the given shell indices.
 */
function measureValenceAngles(posAu, rList, indices, centerPosAu = [0.0, 0.0, 0.0]) {
  if (!indices || indices.length < 2) {
    return { angles: [], minDeg: null, maxDeg: null, avgDeg: null, text: "—" };
  }

  const angles = [];
  for (let a = 0; a < indices.length; a++) {
    for (let b = a + 1; b < indices.length; b++) {
      const ia = indices[a];
      const ib = indices[b];
      const dxA = posAu[ia][0] - centerPosAu[0];
      const dyA = posAu[ia][1] - centerPosAu[1];
      const dzA = posAu[ia][2] - centerPosAu[2];
      const dxB = posAu[ib][0] - centerPosAu[0];
      const dyB = posAu[ib][1] - centerPosAu[1];
      const dzB = posAu[ib][2] - centerPosAu[2];
      const lenA = Math.max(1e-10, Math.hypot(dxA, dyA, dzA));
      const lenB = Math.max(1e-10, Math.hypot(dxB, dyB, dzB));
      const dot = (dxA * dxB + dyA * dyB + dzA * dzB) / (lenA * lenB);
      const deg = (Math.acos(Math.max(-1, Math.min(1, dot))) * 180) / Math.PI;
      angles.push(deg);
    }
  }

  const minDeg = Math.min(...angles);
  const maxDeg = Math.max(...angles);
  const avgDeg = angles.reduce((a, b) => a + b, 0) / angles.length;
  const text =
    Math.abs(maxDeg - minDeg) < 0.8
      ? `${((minDeg + maxDeg) * 0.5).toFixed(2)}\u00b0`
      : `${minDeg.toFixed(1)}\u00b0\u2013${maxDeg.toFixed(1)}\u00b0`;

  return { angles, minDeg, maxDeg, avgDeg, text };
}
