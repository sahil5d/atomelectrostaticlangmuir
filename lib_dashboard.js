// =============================================================================
// lib_dashboard.js — Rendering Logic for Lite dashboard.html (Z = 1..6, Ions, Muonic H & Ps-)
// =============================================================================

const ELEMENT_CONFIGS_LIGHT = [
  null,
  "1e in Shell 1",
  "2e Antipodal Pair in Shell 1",
  "2e (Shell 1) + 1e Valence (Shell 2)",
  "2e (Shell 1) + 2e Linear Pair (Shell 2)",
  "2e (Shell 1) + 3e Trigonal Planar (Shell 2)",
  "2e (Shell 1) + 4e Regular Tetrahedron (Shell 2)",
  "2e (Shell 1) + 5e Trigonal Bipyramid (Shell 2)",
];

const atomSolveCache = new Map();

function formatErrBadge(errPct, decimals = 2) {
  const absErr = Math.abs(errPct);
  const tierClass =
    absErr < 1.0 ? "err-good" : absErr <= 5.0 ? "err-warn" : "err-high";
  const sign = errPct >= 0 ? "+" : "";
  return `<span class="badge-err ${tierClass}">${sign}${errPct.toFixed(decimals)}%</span>`;
}

function solveAtomCached(Z, Ne) {
  const key = `${Z}_${Ne}`;
  if (atomSolveCache.has(key)) {
    return atomSolveCache.get(key);
  }
  const steps = Ne === 1 ? 1 : Ne === 2 ? 140 : 280;
  const res = solveAtomGroundState3D(Z, Ne, steps, 16);
  atomSolveCache.set(key, res);
  return res;
}

function describeEquilibriumGeometry(Ne, pos, state) {
  if (Ne === 1) return "Shell 1 Single Electron";
  if (Ne === 3) return "2 (Shell 1) Pair + 1 (Shell 2) Valence";

  const outerIndices = [];
  for (let i = 0; i < Ne; i++) {
    if (state.n[i] > 1.5) outerIndices.push(i);
  }
  const indices = outerIndices.length >= 2 ? outerIndices : [0, 1];
  const angles = [];
  for (let a = 0; a < indices.length; a++) {
    for (let b = a + 1; b < indices.length; b++) {
      const pa = pos[indices[a]];
      const pb = pos[indices[b]];
      const dot =
        (pa[0] * pb[0] + pa[1] * pb[1] + pa[2] * pb[2]) /
        Math.max(1e-10, Math.hypot(pa[0], pa[1], pa[2]) * Math.hypot(pb[0], pb[1], pb[2]));
      angles.push((Math.acos(Math.max(-1, Math.min(1, dot))) * 180) / Math.PI);
    }
  }
  const avgDeg = angles.reduce((a, b) => a + b, 0) / angles.length;
  if (Ne === 2) return `Shell 1 Antipodal Pair (${avgDeg.toFixed(1)}\u00b0)`;
  if (Ne === 4) return `2 (Shell 1) + 2 (Shell 2) Linear (${avgDeg.toFixed(1)}\u00b0)`;
  if (Ne === 5) return `2 (Shell 1) + 3 (Shell 2) Trigonal (${avgDeg.toFixed(1)}\u00b0)`;
  if (Ne === 6) return `2 (Shell 1) + 4 (Shell 2) Tetrahedron (${avgDeg.toFixed(2)}\u00b0)`;
  if (Ne === 7) return `2 (Shell 1) + 5 (Shell 2) Bipyramid (${avgDeg.toFixed(1)}\u00b0)`;
  return `${avgDeg.toFixed(1)}\u00b0`;
}

function buildReducedMassSectionHtml() {
  const muH = getReducedMass(M_ELEC, M_PROT) / M_ELEC;
  const rEqHPm = (1.0 / muH) * BOHR_TO_PM;
  const eHydEv = solveAtomCached(1, 1).state.energyEv;
  const labHydEv = -13.598434;
  const errHyd = ((eHydEv - labHydEv) / Math.abs(labHydEv)) * 100.0;

  const muMuP = getReducedMass(M_MUON, M_PROT) / M_ELEC;
  const rEqMuPFm = ((1.0 / muMuP) * BOHR_TO_PM) * 1e3;
  const eMuPEv = -0.5 * muMuP * HARTREE_EV;
  const labMuPEv = -2528.5;
  const errMuP = ((eMuPEv - labMuPEv) / Math.abs(labMuPEv)) * 100.0;

  return `
    <h2>Reduced Mass Proof: Hydrogen (p<sup>+</sup> + e<sup>&minus;</sup>) &amp; Muonic Hydrogen (p<sup>+</sup> + &mu;<sup>&minus;</sup>)</h2>
    <div class="element-section">
      <div class="table-scroll">
        <table>
          <thead>
            <tr>
              <th>Two-Body System</th>
              <th>Constituents</th>
              <th>Reduced Mass (&mu; / m<sub>e</sub>)</th>
              <th class="geom-col">3D Equilibrium Radius</th>
              <th>Model Energy (eV)</th>
              <th>Lab Energy (eV)</th>
              <th>Error</th>
            </tr>
          </thead>
          <tbody>
            <tr class="sim-row" data-sim-z="1" data-sim-ne="1" title="Click to simulate Hydrogen (1e) in 3D">
              <td>Hydrogen (H) <span class="sim-link-pill">3D &nearr;</span></td>
              <td>1p<sup>+</sup> + 1e<sup>&minus;</sup></td>
              <td>${muH.toFixed(6)}</td>
              <td class="geom-col">Shell 1 Single Electron (r = 1.0005 a<sub>0</sub> &middot; ${rEqHPm.toFixed(2)} pm)</td>
              <td>${eHydEv.toFixed(4)}</td>
              <td>${labHydEv.toFixed(4)}</td>
              <td>${formatErrBadge(errHyd, 3)}</td>
            </tr>
            <tr>
              <td>Muonic Hydrogen (&mu;H)</td>
              <td>1p<sup>+</sup> + 1&mu;<sup>&minus;</sup></td>
              <td>${muMuP.toFixed(4)}</td>
              <td class="geom-col">Shell 1 Single Muon (r = a<sub>0</sub> / 185.84 &middot; ${rEqMuPFm.toFixed(2)} fm)</td>
              <td>${eMuPEv.toFixed(2)}</td>
              <td>${labMuPEv.toFixed(2)}</td>
              <td>${formatErrBadge(errMuP, 3)}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function buildSingleElementCardHtml(Z) {
  let rowsHtml = "";

  for (let Ne = 1; Ne <= Z; Ne++) {
    const res = solveAtomCached(Z, Ne);
    const st = res.state;
    const labEv = ELEMENT_ENERGIES_EV[Z][Ne];
    const diffEv = st.energyEv - labEv;
    const errPct = (diffEv / Math.abs(labEv)) * 100.0;

    const n1Radii = [];
    const n1Val = [];
    const n2Radii = [];
    const n2Val = [];
    for (let i = 0; i < Ne; i++) {
      if (st.n[i] < 1.5) {
        n1Radii.push(st.r[i]);
        n1Val.push(st.n[i]);
      } else {
        n2Radii.push(st.r[i]);
        n2Val.push(st.n[i]);
      }
    }

    const avg = (arr) => arr.reduce((a, b) => a + b, 0) / arr.length;
    const r1Str = n1Radii.length ? `${avg(n1Radii).toFixed(4)} (${n1Radii.length}e)` : "—";
    const r2Str = n2Radii.length ? `${avg(n2Radii).toFixed(4)} (${n2Radii.length}e)` : "—";

    const nParts = [];
    if (n1Val.length) nParts.push(avg(n1Val).toFixed(3));
    if (n2Val.length) nParts.push(avg(n2Val).toFixed(3));
    const nStr = nParts.join(" / ");

    const charge = Z - Ne;
    const ionLabel =
      charge === 0
        ? `${ELEMENT_SYMBOLS[Z]} (Neutral)`
        : charge === 1
        ? `${ELEMENT_SYMBOLS[Z]}<sup>+</sup>`
        : `${ELEMENT_SYMBOLS[Z]}<sup>${charge}+</sup>`;

    rowsHtml += `<tr class="sim-row ${Ne === Z ? "neutral-row" : ""}" data-sim-z="${Z}" data-sim-ne="${Ne}" title="Click to simulate Z=${Z}, Ne=${Ne} in 3D">
      <td>${ionLabel} <span class="mono" style="color:var(--dash-gray-500);font-weight:400;">(${Ne}e)</span> <span class="sim-link-pill">3D &nearr;</span></td>
      <td>${r1Str}</td>
      <td>${r2Str}</td>
      <td class="shell-n-col">${nStr}</td>
      <td class="geom-col">${describeEquilibriumGeometry(Ne, res.pos, st)}</td>
      <td>${st.energyEv.toFixed(3)}</td>
      <td>${labEv.toFixed(3)}</td>
      <td>${diffEv >= 0 ? "+" : ""}${diffEv.toFixed(3)}</td>
      <td>${formatErrBadge(errPct, 3)}</td>
    </tr>`;
  }

  return `
    <div class="element-section" id="element-card-${Z}">
      <div class="element-header">
        <div class="element-title">
          <span class="element-z-pill">Z = ${Z}</span>
          <span>${ELEMENT_NAMES[Z]} (${ELEMENT_SYMBOLS[Z]})</span>
        </div>
        <div class="element-meta">A = ${NUCLEON_COUNT[Z]} nucleons &nbsp;&middot;&nbsp; ${ELEMENT_CONFIGS_LIGHT[Z]}</div>
      </div>
      <div class="table-scroll">
        <table>
          <thead>
            <tr>
              <th>State / Ion</th>
              <th>r Emergent Shell 1 (a<sub>0</sub>)</th>
              <th>r Emergent Shell 2 (a<sub>0</sub>)</th>
              <th class="shell-n-col">Emergent Shell f<sub>a</sub></th>
              <th class="geom-col">3D Equilibrium Geometry</th>
              <th>Model Energy (eV)</th>
              <th>Lab Energy (eV)</th>
              <th>Diff (eV)</th>
              <th>Error</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>
    </div>
  `;
}

function bindSimRowClicks() {
  document.body.addEventListener("click", (e) => {
    const row = e.target.closest("tr.sim-row");
    if (!row) return;
    if (row.dataset.simPs === "1") {
      window.location.href = "./index.html?ps=1";
    } else if (row.dataset.simZ && row.dataset.simNe) {
      window.location.href = `./index.html?z=${row.dataset.simZ}&ne=${row.dataset.simNe}`;
    }
  });
}

function renderDashboard() {
  const exoticContainer = document.getElementById("exotic-container");
  if (exoticContainer) {
    exoticContainer.innerHTML = buildReducedMassSectionHtml();
  }
  const elementsContainer = document.getElementById("elements-container");
  if (elementsContainer) {
    let sectionsHtml = "";
    for (let Z = 1; Z <= 7; Z++) {
      sectionsHtml += buildSingleElementCardHtml(Z);
    }
    elementsContainer.innerHTML = sectionsHtml;
  }
  bindSimRowClicks();
}
