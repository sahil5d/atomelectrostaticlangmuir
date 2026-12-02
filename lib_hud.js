// =============================================================================
// lib_hud.js — Controls Panel, Live Telemetry HUD, Energy Chart & State Persistence (Z = 1..6)
// =============================================================================

const ui = {
  container: document.getElementById("scene-container"),
  plotCanvas: document.getElementById("plot-canvas"),
  btnPlay: document.getElementById("btn-play"),
  btnStep: document.getElementById("btn-step"),
  btnReset: document.getElementById("btn-reset"),
  hudStep: document.getElementById("hud-step"),
  ctrlZ: document.getElementById("ctrl-z"),
  ctrlNe: document.getElementById("ctrl-ne"),
  sliderZ: document.getElementById("slider-z"),
  sliderNe: document.getElementById("slider-ne"),
  numZ: document.getElementById("num-z"),
  numNe: document.getElementById("num-ne"),
  btnNeMinus: document.getElementById("btn-ne-minus"),
  btnNePlus: document.getElementById("btn-ne-plus"),
  sliderR0: document.getElementById("slider-r0"),
  btnDampBounce: document.getElementById("btn-damp-bounce"),
  btnDampFast: document.getElementById("btn-damp-fast"),
  sliderSpeed: document.getElementById("slider-speed"),
  chkAutoRotate: document.getElementById("chk-autorotate"),
  chkShowCube: document.getElementById("chk-show-cube"),
  chkShowBonds: document.getElementById("chk-show-bonds"),
  chkShowShells: document.getElementById("chk-show-shells"),
  valZ: document.getElementById("val-z"),
  valR0: document.getElementById("val-r0"),
  valSpeed: document.getElementById("val-speed"),
  statE: document.getElementById("stat-e"),
  statElab: document.getElementById("stat-elab"),
  statErr: document.getElementById("stat-err"),
  statRout: document.getElementById("stat-rout"),
  statAngles: document.getElementById("stat-angles"),
  legendNucleonItem: document.getElementById("legend-nucleon-item"),
  legendElecLabel: document.getElementById("legend-elec-label"),
  controlsPanel: document.getElementById("controls-panel"),
  btnFormulaToggle: document.getElementById("btn-formula-toggle"),
  formulaFull: document.getElementById("formula-full"),
  formulaChevron: document.getElementById("formula-chevron"),
};

const PRESET_CONFIGS = {
  "h-1e-drop":  { Z: 1, Ne: 1, r0: 2.2 },
  "he-2e-drop": { Z: 2, Ne: 2, r0: 2.2 },
  "li-2e-drop": { Z: 3, Ne: 2, r0: 2.2 },
  "li-3e-drop": { Z: 3, Ne: 3, r0: 2.6 },
  "be-3e-drop": { Z: 4, Ne: 3, r0: 2.5 },
  "be-4e-drop": { Z: 4, Ne: 4, r0: 2.6 },
  "b-5e-drop":  { Z: 5, Ne: 5, r0: 2.6 },
  "c-4e-drop":  { Z: 6, Ne: 4, r0: 2.4 },
  "c-5e-drop":  { Z: 6, Ne: 5, r0: 2.5 },
  "c-6e-drop":  { Z: 6, Ne: 6, r0: 2.6 },
  "n-7e-drop":  { Z: 7, Ne: 7, r0: 2.4 },
};

const plotCtx = ui.plotCanvas.getContext("2d");

const ICON_PAUSE_SVG =
  '<svg class="btn-icon" viewBox="0 0 12 12" width="11" height="11" aria-hidden="true"><rect x="2" y="1.5" width="2.8" height="9" rx="0.7" fill="currentColor"/><rect x="7.2" y="1.5" width="2.8" height="9" rx="0.7" fill="currentColor"/></svg><span>Pause</span><kbd class="keycap-inline">Space</kbd>';
const ICON_PLAY_SVG =
  '<svg class="btn-icon" viewBox="0 0 12 12" width="11" height="11" aria-hidden="true"><path d="M2.5 1.5L10.5 6L2.5 10.5V1.5Z" fill="currentColor"/></svg><span>Play</span><kbd class="keycap-inline">Space</kbd>';

const HUD_STORAGE_KEY = "electrostatic_atom_lite_hud_state_v1";

function updatePlayButtonLabel() {
  ui.btnPlay.innerHTML = config.running ? ICON_PAUSE_SVG : ICON_PLAY_SVG;
}

function pauseSimulation() {
  config.running = false;
  updatePlayButtonLabel();
}

function findMatchingPresetKey(Z, Ne, isPs) {
  if (isPs && Z === 1 && Ne === 2) return "ps-minus-drop";
  for (const [k, cfg] of Object.entries(PRESET_CONFIGS)) {
    if (!cfg.isPositronium && cfg.Z === Z && cfg.Ne === Ne) return k;
  }
  return null;
}

function saveHudState() {
  try {
    const activeBtn = document.querySelector(".preset-btn.active");
    const payload = {
      activePreset: activeBtn ? activeBtn.dataset.preset : null,
      Z: config.Z,
      Ne: config.Ne,
      isPositronium: Boolean(config.isPositronium),
      r0: config.r0,
      damping: config.damping,
      dtAttoseconds: config.dtAttoseconds,
      showShells: Boolean(config.showShells),
      showBonds: Boolean(config.showBonds),
      autoRotate: Boolean(config.autoRotate),
      showCube: Boolean(config.showCube),
      formulaOpen: ui.formulaFull ? !ui.formulaFull.hidden : false,
      hudsHidden: document.body.classList.contains("huds-hidden"),
    };
    localStorage.setItem(HUD_STORAGE_KEY, JSON.stringify(payload));
  } catch (_) {}
}

function loadHudState() {
  try {
    const raw = localStorage.getItem(HUD_STORAGE_KEY);
    if (raw) {
      const saved = JSON.parse(raw);
      if (saved && typeof saved === "object") {
        if (typeof saved.Z === "number" && saved.Z >= 1 && saved.Z <= 7) {
          config.Z = saved.Z;
        }
        if (typeof saved.Ne === "number" && saved.Ne >= 1 && saved.Ne <= 7) {
          config.Ne = saved.Ne;
        }
        config.isPositronium = Boolean(saved.isPositronium);
        config.particleMass = config.isPositronium ? M_ELEC : M_PROT;
        if (typeof saved.r0 === "number" && saved.r0 >= 0.5 && saved.r0 <= 6.0) {
          config.r0 = saved.r0;
        }
        if (typeof saved.damping === "number" && saved.damping >= 0.5 && saved.damping <= 1.0) {
          config.damping = saved.damping;
        }
        if (
          typeof saved.dtAttoseconds === "number" &&
          saved.dtAttoseconds >= 0.5 &&
          saved.dtAttoseconds <= 20.0
        ) {
          config.dtAttoseconds = saved.dtAttoseconds;
        }
        if (typeof saved.showShells === "boolean") config.showShells = saved.showShells;
        if (typeof saved.showBonds === "boolean") config.showBonds = saved.showBonds;
        if (typeof saved.autoRotate === "boolean") config.autoRotate = saved.autoRotate;
        if (typeof saved.showCube === "boolean") config.showCube = saved.showCube;

        document.querySelectorAll(".preset-btn").forEach((b) => {
          b.classList.toggle("active", Boolean(saved.activePreset && b.dataset.preset === saved.activePreset));
        });

        if (ui.formulaFull && ui.btnFormulaToggle) {
          const open = Boolean(saved.formulaOpen);
          ui.formulaFull.hidden = !open;
          ui.btnFormulaToggle.setAttribute("aria-expanded", String(open));
          if (ui.controlsPanel) ui.controlsPanel.classList.toggle("formula-open", open);
          if (ui.formulaChevron) {
            ui.formulaChevron.innerHTML = open ? "Close &#9652;" : "Formula &#9662;";
          }
        }

        document.body.classList.toggle("huds-hidden", Boolean(saved.hudsHidden));
      }
    }

    // Override with URL query params if launched from Click-Row-to-Simulate on dashboard.html
    const params = new URLSearchParams(window.location.search);
    if (params.has("ps") && params.get("ps") === "1") {
      config.Z = 1;
      config.Ne = 2;
      config.isPositronium = true;
      config.particleMass = M_ELEC;
      config.r0 = 2.4;
      config.running = true;
      const matchKey = "ps-minus-drop";
      document.querySelectorAll(".preset-btn").forEach((b) => {
        b.classList.toggle("active", b.dataset.preset === matchKey);
      });
      window.history.replaceState({}, "", window.location.pathname);
    } else if (params.has("z") && params.has("ne")) {
      const qZ = Math.max(1, Math.min(7, parseInt(params.get("z"), 10) || 6));
      const qNe = Math.max(1, Math.min(7, parseInt(params.get("ne"), 10) || qZ));
      config.Z = qZ;
      config.Ne = qNe;
      config.isPositronium = false;
      config.particleMass = M_PROT;
      config.running = true;
      const matchKey = findMatchingPresetKey(qZ, qNe, false);
      document.querySelectorAll(".preset-btn").forEach((b) => {
        b.classList.toggle("active", Boolean(matchKey && b.dataset.preset === matchKey));
      });
      window.history.replaceState({}, "", window.location.pathname);
    }

    if (ui.sliderZ) ui.sliderZ.value = String(config.Z);
    if (ui.numZ) ui.numZ.value = String(config.Z);
    if (ui.sliderNe) ui.sliderNe.value = String(config.Ne);
    if (ui.numNe) ui.numNe.value = String(config.Ne);
    if (ui.sliderR0) ui.sliderR0.value = String(config.r0);
    if (ui.sliderSpeed) ui.sliderSpeed.value = String(config.dtAttoseconds);
    if (ui.chkShowShells) ui.chkShowShells.checked = config.showShells;
    if (ui.chkShowBonds) ui.chkShowBonds.checked = config.showBonds;
    if (ui.chkAutoRotate) ui.chkAutoRotate.checked = config.autoRotate;
    if (ui.chkShowCube) ui.chkShowCube.checked = config.showCube;
  } catch (_) {}
}

function updateBadge() {
  if (ui.valZ) {
    ui.valZ.textContent = config.isPositronium
      ? "Positron e\u207a"
      : `${ELEMENT_NAMES[config.Z] || ""} (${ELEMENT_SYMBOLS[config.Z] || ""})`;
  }
  if (ui.legendElecLabel) {
    ui.legendElecLabel.textContent = config.isPositronium ? "Electron and Positron" : "Electron";
    if (ui.legendNucleonItem) {
      ui.legendNucleonItem.style.display = config.isPositronium ? "none" : "flex";
    }
  }
  if (ui.numZ) ui.numZ.value = String(config.Z);
  if (ui.numNe) ui.numNe.value = String(config.Ne);
  if (ui.sliderZ) ui.sliderZ.value = String(config.Z);
  if (ui.sliderNe) ui.sliderNe.value = String(config.Ne);
  ui.valR0.innerHTML = `${config.r0.toFixed(2)} a<sub>0</sub>`;
  if (ui.btnDampBounce && ui.btnDampFast) {
    ui.btnDampBounce.classList.toggle("active", config.damping >= 0.92);
    ui.btnDampFast.classList.toggle("active", config.damping < 0.92);
  }
  ui.valSpeed.textContent = `${config.dtAttoseconds.toFixed(1)} as/f`;
  saveHudState();
}

function getTargetLabEnergyEv() {
  if (config.isPositronium && config.Z === 1 && config.Ne === 2) {
    return -7.1295;
  }
  return ELEMENT_ENERGIES_EV[config.Z]?.[config.Ne] ?? null;
}

function drawPlot() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const cssW = ui.plotCanvas.clientWidth || 310;
  const cssH = ui.plotCanvas.clientHeight || 148;
  if (
    ui.plotCanvas.width !== Math.round(cssW * dpr) ||
    ui.plotCanvas.height !== Math.round(cssH * dpr)
  ) {
    ui.plotCanvas.width = Math.round(cssW * dpr);
    ui.plotCanvas.height = Math.round(cssH * dpr);
  }

  plotCtx.save();
  plotCtx.scale(dpr, dpr);
  plotCtx.clearRect(0, 0, cssW, cssH);

  const labEv = getTargetLabEnergyEv();
  const hist = sim.energyHistory;
  if (!hist.length) {
    plotCtx.restore();
    return;
  }

  const currentE = hist[hist.length - 1];
  const bound90 = currentE * 0.9;
  const bound103 = currentE * 1.03;

  let minE = Math.min(...hist, bound90, bound103);
  let maxE = Math.max(...hist, bound90, bound103);
  if (labEv !== null) {
    minE = Math.min(minE, labEv);
    maxE = Math.max(maxE, labEv);
  }
  const span = Math.max(0.5, maxE - minE);
  const yMin = minE - 0.08 * span;
  const yMax = maxE + 0.08 * span;

  const padL = 54;
  const padR = 12;
  const padT = 22;
  const padB = 22;
  const plotW = cssW - padL - padR;
  const plotH = cssH - padT - padB;

  const toX = (idx) => padL + (idx / Math.max(1, hist.length - 1)) * plotW;
  const toY = (e) => padT + plotH - ((e - yMin) / (yMax - yMin)) * plotH;

  plotCtx.strokeStyle = "rgba(255, 255, 255, 0.05)";
  plotCtx.lineWidth = 1;
  plotCtx.font = '9.5px "SF Mono", "JetBrains Mono", ui-monospace, monospace';
  plotCtx.fillStyle = "#687185";
  plotCtx.textAlign = "right";

  const yTicks = [yMax - 0.1 * span, 0.5 * (yMin + yMax), yMin + 0.1 * span];
  for (let t = 0; t < yTicks.length; t++) {
    const val = yTicks[t];
    const py = Math.round(toY(val)) + 0.5;
    plotCtx.beginPath();
    plotCtx.moveTo(padL, py);
    plotCtx.lineTo(cssW - padR, py);
    plotCtx.stroke();
    plotCtx.fillText(`${val.toFixed(0)}`, padL - 6, py + 3);
  }

  for (let gx = 0.25; gx <= 0.75; gx += 0.25) {
    const px = Math.round(padL + gx * plotW) + 0.5;
    plotCtx.beginPath();
    plotCtx.moveTo(px, padT);
    plotCtx.lineTo(px, padT + plotH);
    plotCtx.stroke();
  }

  plotCtx.strokeStyle = "rgba(255, 255, 255, 0.09)";
  plotCtx.beginPath();
  plotCtx.moveTo(padL + 0.5, padT);
  plotCtx.lineTo(padL + 0.5, padT + plotH);
  plotCtx.lineTo(cssW - padR, padT + plotH);
  plotCtx.stroke();

  if (labEv !== null) {
    const yLab = toY(labEv);
    plotCtx.strokeStyle = "rgba(213, 219, 230, 0.55)";
    plotCtx.lineWidth = 1.15;
    plotCtx.setLineDash([3, 3]);
    plotCtx.beginPath();
    plotCtx.moveTo(padL, yLab);
    plotCtx.lineTo(cssW - padR, yLab);
    plotCtx.stroke();
    plotCtx.setLineDash([]);

    plotCtx.textAlign = "left";
    plotCtx.fillStyle = "#949eb2";
    plotCtx.fillText(`LAB ${labEv.toFixed(1)} eV`, padL + 6, Math.max(padT + 10, yLab - 5));
  }

  const grad = plotCtx.createLinearGradient(0, padT, 0, padT + plotH);
  grad.addColorStop(0.0, "rgba(0, 102, 255, 0.22)");
  grad.addColorStop(1.0, "rgba(0, 102, 255, 0.01)");
  plotCtx.fillStyle = grad;
  plotCtx.beginPath();
  for (let i = 0; i < hist.length; i++) {
    const x = toX(i);
    const y = toY(hist[i]);
    if (i === 0) plotCtx.moveTo(x, y);
    else plotCtx.lineTo(x, y);
  }
  plotCtx.lineTo(toX(hist.length - 1), padT + plotH);
  plotCtx.lineTo(toX(0), padT + plotH);
  plotCtx.closePath();
  plotCtx.fill();

  plotCtx.strokeStyle = "#0066ff";
  plotCtx.lineWidth = 1.85;
  plotCtx.beginPath();
  for (let i = 0; i < hist.length; i++) {
    const x = toX(i);
    const y = toY(hist[i]);
    if (i === 0) plotCtx.moveTo(x, y);
    else plotCtx.lineTo(x, y);
  }
  plotCtx.stroke();

  const lastE = hist[hist.length - 1];
  const lastX = toX(hist.length - 1);
  const lastY = toY(lastE);
  plotCtx.fillStyle = "#ffffff";
  plotCtx.beginPath();
  plotCtx.arc(lastX, lastY, 2.6, 0, Math.PI * 2);
  plotCtx.fill();

  plotCtx.textAlign = "left";
  plotCtx.fillStyle = "#687185";
  plotCtx.fillText("E (eV)", 8, 14);

  if (labEv !== null) {
    const dE = lastE - labEv;
    plotCtx.textAlign = "right";
    plotCtx.fillStyle = "#d5dbe6";
    plotCtx.fillText(`\u0394E ${dE >= 0 ? "+" : ""}${dE.toFixed(2)} eV`, cssW - padR, 14);
  }

  plotCtx.textAlign = "right";
  plotCtx.fillStyle = "#687185";
  plotCtx.fillText(`${sim.elapsedAttoseconds.toFixed(0)} as`, cssW - padR, cssH - 6);

  plotCtx.restore();
}

function updateTelemetry() {
  const st = sim.state;
  if (!st) return;

  const labEv = getTargetLabEnergyEv();
  ui.statE.textContent = `${st.energyEv.toFixed(2)} eV`;

  if (labEv !== null) {
    const errPct = ((st.energyEv - labEv) / Math.abs(labEv)) * 100;
    ui.statElab.textContent = `${labEv.toFixed(2)} eV`;
    ui.statErr.textContent = `${errPct >= 0 ? "+" : ""}${errPct.toFixed(3)}%`;
  } else {
    ui.statElab.textContent = "—";
    ui.statErr.textContent = "—";
  }

  const posScale = config.isPositronium && config.Z === 1 ? 2.0 : 1.0;
  const shellStats = measureShellStats(st, config.Ne);
  const shellItems = [];
  if (shellStats.avgRk !== null) {
    shellItems.push(
      `<span class="shell-tier-item"><span class="shell-tier-idx">1</span><span>${(
        shellStats.avgRk * posScale
      ).toFixed(3)} a<sub>0</sub></span><span class="shell-tier-f">(f=${shellStats.avgNk.toFixed(
        2
      )})</span></span>`
    );
  }
  if (shellStats.avgRl !== null) {
    shellItems.push(
      `<span class="shell-tier-item"><span class="shell-tier-idx">2</span><span>${(
        shellStats.avgRl * posScale
      ).toFixed(3)} a<sub>0</sub></span><span class="shell-tier-f">(f=${shellStats.avgNl.toFixed(
        2
      )})</span></span>`
    );
  }
  ui.statRout.innerHTML = shellItems.length ? shellItems.join("") : "—";

  const angleIndices =
    shellStats.outerIndices.length >= 2
      ? shellStats.outerIndices
      : config.Ne === 2
      ? [0, 1]
      : [];
  const angleStats = measureValenceAngles(sim.pos, st.r, angleIndices);
  ui.statAngles.textContent = angleStats.text;

  ui.hudStep.textContent = `${sim.elapsedAttoseconds.toFixed(0)} as`;
}

function initHUD(onStepOnce) {
  ui.btnPlay.addEventListener("click", () => {
    ui.btnPlay.blur();
    config.running = !config.running;
    updatePlayButtonLabel();
  });

  ui.btnStep.addEventListener("click", () => {
    ui.btnStep.blur();
    pauseSimulation();
    onStepOnce();
  });

  ui.btnReset.addEventListener("click", () => {
    ui.btnReset.blur();
    config.seed = (config.seed + 1) % 1000;
    resetSim();
    updateBadge();
  });

  window.addEventListener("keydown", (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.code === "Space") {
      e.preventDefault();
      if (document.activeElement && typeof document.activeElement.blur === "function") {
        document.activeElement.blur();
      }
      config.running = !config.running;
      updatePlayButtonLabel();
    } else if (e.key === "h" || e.key === "H") {
      e.preventDefault();
      document.body.classList.toggle("huds-hidden");
      saveHudState();
    }
  });

  function applyAtomZ(newZ) {
    const clampedZ = Math.max(1, Math.min(7, parseInt(newZ, 10) || 6));
    pauseSimulation();
    config.Z = clampedZ;
    config.isPositronium = false;
    config.particleMass = M_PROT;
    document.querySelectorAll(".preset-btn").forEach((b) => b.classList.remove("active"));
    resetSim();
    updateBadge();
  }

  function applyAtomNe(newNe) {
    const clampedNe = Math.max(1, Math.min(7, parseInt(newNe, 10) || 1));
    pauseSimulation();
    config.Ne = clampedNe;
    config.isPositronium = false;
    config.particleMass = M_PROT;
    document.querySelectorAll(".preset-btn").forEach((b) => b.classList.remove("active"));
    resetSim();
    updateBadge();
  }

  ui.sliderZ.addEventListener("input", () => applyAtomZ(ui.sliderZ.value));
  if (ui.numZ) {
    ui.numZ.addEventListener("change", () => applyAtomZ(ui.numZ.value));
  }
  if (ui.ctrlZ) {
    ui.ctrlZ.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        const dir = e.deltaY < 0 ? 1 : -1;
        applyAtomZ(config.Z + dir);
      },
      { passive: false }
    );
  }

  ui.sliderNe.addEventListener("input", () => applyAtomNe(ui.sliderNe.value));
  if (ui.numNe) {
    ui.numNe.addEventListener("change", () => applyAtomNe(ui.numNe.value));
  }
  if (ui.ctrlNe) {
    ui.ctrlNe.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        const dir = e.deltaY < 0 ? 1 : -1;
        applyAtomNe(config.Ne + dir);
      },
      { passive: false }
    );
  }

  if (ui.btnNeMinus) {
    ui.btnNeMinus.addEventListener("click", () => {
      ui.btnNeMinus.blur();
      document.querySelectorAll(".preset-btn").forEach((b) => b.classList.remove("active"));
      stepIonizeOrAddElectron(-1);
      updateBadge();
    });
  }

  if (ui.btnNePlus) {
    ui.btnNePlus.addEventListener("click", () => {
      ui.btnNePlus.blur();
      document.querySelectorAll(".preset-btn").forEach((b) => b.classList.remove("active"));
      stepIonizeOrAddElectron(1);
      updateBadge();
    });
  }

  ui.sliderR0.addEventListener("input", () => {
    pauseSimulation();
    config.r0 = parseFloat(ui.sliderR0.value);
    resetSim();
    updateBadge();
  });

  if (ui.btnDampBounce) {
    ui.btnDampBounce.addEventListener("click", () => {
      ui.btnDampBounce.blur();
      config.damping = 0.97;
      updateBadge();
    });
  }

  if (ui.btnDampFast) {
    ui.btnDampFast.addEventListener("click", () => {
      ui.btnDampFast.blur();
      config.damping = 0.85;
      updateBadge();
    });
  }

  ui.sliderSpeed.addEventListener("input", () => {
    config.dtAttoseconds = parseFloat(ui.sliderSpeed.value);
    updateBadge();
  });

  if (ui.chkAutoRotate) {
    ui.chkAutoRotate.addEventListener("change", () => {
      config.autoRotate = ui.chkAutoRotate.checked;
      saveHudState();
    });
  }

  if (ui.chkShowCube) {
    ui.chkShowCube.addEventListener("change", () => {
      config.showCube = ui.chkShowCube.checked;
      saveHudState();
    });
  }

  ui.chkShowBonds.addEventListener("change", () => {
    config.showBonds = ui.chkShowBonds.checked;
    saveHudState();
  });

  ui.chkShowShells.addEventListener("change", () => {
    config.showShells = ui.chkShowShells.checked;
    saveHudState();
  });

  if (ui.btnFormulaToggle && ui.formulaFull) {
    ui.btnFormulaToggle.addEventListener("click", () => {
      ui.btnFormulaToggle.blur();
      const isExpanded = !ui.formulaFull.hidden;
      ui.formulaFull.hidden = isExpanded;
      ui.btnFormulaToggle.setAttribute("aria-expanded", String(!isExpanded));
      if (ui.controlsPanel) {
        ui.controlsPanel.classList.toggle("formula-open", !isExpanded);
      }
      if (ui.formulaChevron) {
        ui.formulaChevron.innerHTML = !isExpanded ? "Close &#9652;" : "Formula &#9662;";
      }
      saveHudState();
    });
  }

  document.querySelectorAll(".preset-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      btn.blur();
      const preset = PRESET_CONFIGS[btn.dataset.preset];
      if (!preset) return;
      document.querySelectorAll(".preset-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");

      config.Z = preset.Z;
      config.Ne = preset.Ne;
      config.r0 = preset.r0;
      config.isPositronium = Boolean(preset.isPositronium);
      config.particleMass = preset.particleMass || M_PROT;

      ui.sliderZ.value = config.Z;
      ui.sliderNe.value = config.Ne;
      ui.sliderR0.value = config.r0;
      resetSim();
      updateBadge();
    });
  });

  loadHudState();
  updatePlayButtonLabel();
  updateBadge();
}
