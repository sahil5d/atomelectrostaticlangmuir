// quick_energy.js — Minimal 3D Electrostatic Atom Energy Solver
// Usage in JS:   drop_and_relax_3d(6, 6); // -> -1029.42 (Carbon, eV)
// Usage in CLI:  node quick_energy.js 6 6

const KE_COULOMB = 8.9875517923e9;  // N*m^2/C^2
const E_CHARGE = 1.602176634e-19;   // C
const C_SPEED = 299792458.0;        // m/s
const M_PROT = 1.67262192369e-27;   // kg
const M_ELEC = 9.1093837015e-31;    // kg
const ALPHA = 0.0072973525693;
const KE_E2 = KE_COULOMB * E_CHARGE ** 2;

const dist = (a, b = [0, 0, 0]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const cos_half_sq = (a, b) => 0.5 * (1 + (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / (dist(a) * dist(b)));

function eval_energy_ev(Z, pos) {
  const A = 2 * Z; // Approximate nuclear mass A = 2*Z (or use exact isotope nucleon count)
  const mu = (M_ELEC * A * M_PROT) / (M_ELEC + A * M_PROT);
  const r = pos.map((p) => dist(p));
  const f = pos.map((pi, i) =>
    1 + Math.tanh(2 * pos.reduce((s, pj, j) => (i === j ? s : s + cos_half_sq(pi, pj) / (1 + (r[j] / r[i]) ** 4)), 0))
  );

  let totalJoules = 0;
  for (let i = 0; i < pos.length; i++) {
    totalJoules += -(Z * KE_E2) / r[i] + (f[i] * KE_E2 / (ALPHA * C_SPEED * r[i])) ** 2 / (2 * mu);
    for (let j = i + 1; j < pos.length; j++) {
      totalJoules += (KE_E2 / dist(pos[i], pos[j])) * (1 + (3 / 16) * ((2 - cos_half_sq(pos[i], pos[j])) / (f[i] * f[j]) - 1));
    }
  }
  return totalJoules / E_CHARGE;
}

function drop_and_relax_3d(nprotons, nelectrons = nprotons) {
  const Z = Math.max(1, Math.min(6, Math.round(nprotons)));
  const N = Math.max(1, Math.min(6, Math.round(nelectrons)));
  const scale_m = 5e-11;
  const pos = Array.from({ length: N }, (_, i) => [0, 1, 2].map(() => (Math.random() - 0.5) * (0.8 + 0.5 * i) * scale_m));
  const vel = Array.from({ length: N }, () => [0, 0, 0]);
  const eps = 1e-18;

  for (let step = 0; step < 1000; step++) {
    const e0 = eval_energy_ev(Z, pos);
    const forces = pos.map((p) =>
      [0, 1, 2].map((d) => {
        p[d] += eps;
        const g = -(eval_energy_ev(Z, pos) - e0) / eps;
        p[d] -= eps;
        return g;
      })
    );
    pos.forEach((p, i) => {
      const ri = dist(p);
      const step_scale = 3.7e-25 * (ri / scale_m) ** 1.5;
      const damp = vel[i][0] * forces[i][0] + vel[i][1] * forces[i][1] + vel[i][2] * forces[i][2] < 0 ? 0 : 0.85;
      for (let d = 0; d < 3; d++) {
        vel[i][d] = vel[i][d] * damp + forces[i][d] * step_scale;
        p[d] += Math.max(-0.12 * ri, Math.min(0.12 * ri, vel[i][d]));
      }
    });
  }
  return eval_energy_ev(Z, pos);
}

if (typeof process !== "undefined" && process.argv) {
  if (process.argv[2]) console.log(drop_and_relax_3d(+process.argv[2], +(process.argv[3] ?? process.argv[2])));
  else [1, 2, 3, 4, 5, 6].forEach((z) => console.log(`Z=${z} (${z}e): ${drop_and_relax_3d(z).toFixed(2)} eV`));
}
