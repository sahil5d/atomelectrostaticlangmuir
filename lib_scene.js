// =============================================================================
// lib_scene.js — Three.js WebGPU Scene (10^-11 m Scale), Pointillist Shells & Hover Inspector (Z = 1..6)
// =============================================================================

const SCENE_UNIT_METERS = 1e-11;
const AU_TO_SCENE = BOHR_X / SCENE_UNIT_METERS; // ~5.2917721 (10^-11 m units per a_0)

const sceneState = {
  scene: null,
  camera: null,
  renderer: null,
  controls: null,
  nucleusMesh: null,
  elecMeshes: [],
  kShellSphere: null,
  lShellSphere: null,
  scaleCubeGroup: null,
  inspectorGeom: null,
  inspectorLines: null,
  pointerX: -1000,
  pointerY: -1000,
  pointerInside: false,
  shellFade: 0.0,
  MAX_ELEC: 7,
};

function createPointillistShell(colorHex, dotOpacityBase) {
  const numDots = 480;
  const dotPositions = new Float32Array(numDots * 3);
  const goldenAngle = Math.PI * (1.0 + Math.sqrt(5.0));
  for (let i = 0; i < numDots; i++) {
    const y = 1.0 - (2.0 * (i + 0.5)) / numDots;
    const rSlice = Math.sqrt(Math.max(0.0, 1.0 - y * y));
    const theta = goldenAngle * i;
    dotPositions[i * 3] = rSlice * Math.cos(theta);
    dotPositions[i * 3 + 1] = y;
    dotPositions[i * 3 + 2] = rSlice * Math.sin(theta);
  }
  const dotGeom = new THREE.BufferGeometry();
  dotGeom.setAttribute("position", new THREE.BufferAttribute(dotPositions, 3));
  const dotMat = new THREE.PointsMaterial({
    color: colorHex,
    size: 0.032 * AU_TO_SCENE,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
  });
  const dotPoints = new THREE.Points(dotGeom, dotMat);
  dotPoints.userData = { dotMat, dotOpacityBase };
  return dotPoints;
}

async function initScene(containerEl) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x090a0d);

  const camera = new THREE.PerspectiveCamera(
    45,
    window.innerWidth / window.innerHeight,
    0.25,
    600
  );
  camera.position.set(2.8 * AU_TO_SCENE, 2.1 * AU_TO_SCENE, 3.7 * AU_TO_SCENE);

  const renderer = new THREE.WebGPURenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  await renderer.init();

  containerEl.appendChild(renderer.domElement);

  const controls = new THREE.OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.minDistance = 0.02 * AU_TO_SCENE;
  controls.maxDistance = 65.0 * AU_TO_SCENE;
  controls.autoRotate = Boolean(config.autoRotate);
  controls.autoRotateSpeed = 1.35;

  window.addEventListener("resize", () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  scene.add(new THREE.AmbientLight(0x949eb2, 0.6));
  const keyLight = new THREE.DirectionalLight(0xffffff, 2.0);
  keyLight.position.set(30, 45, 35);
  scene.add(keyLight);

  const scaleCubeGroup = new THREE.Group();
  const unitBoxEdges = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.0, 1.0, 1.0));
  const unitBoxMat = new THREE.LineBasicMaterial({
    color: 0x2b7fff,
    transparent: true,
    opacity: 0.65,
  });
  scaleCubeGroup.add(new THREE.LineSegments(unitBoxEdges, unitBoxMat));
  scaleCubeGroup.visible = Boolean(config.showCube);
  scene.add(scaleCubeGroup);

  const NUCLEON_RADIUS = 0.0095 * AU_TO_SCENE;
  const ELECTRON_RADIUS = NUCLEON_RADIUS * 2.0;

  const nucleonGeom = new THREE.SphereGeometry(NUCLEON_RADIUS, 24, 18);
  const nucleonMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.35,
    metalness: 0.0,
    emissive: 0xffffff,
    emissiveIntensity: 0.7,
  });
  const nucleusMesh = new THREE.Mesh(nucleonGeom, nucleonMat);
  scene.add(nucleusMesh);

  const kShellSphere = createPointillistShell(0x8c96a8, 0.52);
  const lShellSphere = createPointillistShell(0x8c96a8, 0.52);
  scene.add(kShellSphere, lShellSphere);

  const elecGeom = new THREE.SphereGeometry(ELECTRON_RADIUS, 28, 20);
  const elecMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.3,
    metalness: 0.0,
    emissive: 0xffffff,
    emissiveIntensity: 0.65,
  });

  const elecMeshes = [];
  for (let i = 0; i < sceneState.MAX_ELEC; i++) {
    const mesh = new THREE.Mesh(elecGeom, elecMat);
    scene.add(mesh);
    elecMeshes.push(mesh);
  }

  // Highlighted spoke for Inspector hover mode
  const inspectorPositions = new Float32Array(6);
  const inspectorGeom = new THREE.BufferGeometry();
  inspectorGeom.setAttribute("position", new THREE.BufferAttribute(inspectorPositions, 3));
  inspectorGeom.setDrawRange(0, 0);
  const inspectorMat = new THREE.LineBasicMaterial({
    color: 0x2b7fff,
    transparent: true,
    opacity: 0.98,
  });
  const inspectorLines = new THREE.LineSegments(inspectorGeom, inspectorMat);
  inspectorLines.frustumCulled = false;
  inspectorLines.visible = false;
  scene.add(inspectorLines);

  renderer.domElement.addEventListener("pointermove", (e) => {
    const rect = renderer.domElement.getBoundingClientRect();
    sceneState.pointerX = e.clientX - rect.left;
    sceneState.pointerY = e.clientY - rect.top;
    sceneState.pointerInside = true;
  });
  renderer.domElement.addEventListener("pointerleave", () => {
    sceneState.pointerInside = false;
  });

  sceneState.scene = scene;
  sceneState.camera = camera;
  sceneState.renderer = renderer;
  sceneState.controls = controls;
  sceneState.nucleusMesh = nucleusMesh;
  sceneState.elecMeshes = elecMeshes;
  sceneState.kShellSphere = kShellSphere;
  sceneState.lShellSphere = lShellSphere;
  sceneState.scaleCubeGroup = scaleCubeGroup;
  sceneState.inspectorGeom = inspectorGeom;
  sceneState.inspectorLines = inspectorLines;

  return sceneState;
}

function updatePointillistShell(shellPoints, radiusAu, fadeFactor) {
  if (radiusAu === null || fadeFactor <= 0.004) {
    shellPoints.visible = false;
    return;
  }
  shellPoints.visible = true;
  shellPoints.scale.setScalar(radiusAu * AU_TO_SCENE);
  const { dotMat, dotOpacityBase } = shellPoints.userData;
  dotMat.opacity = dotOpacityBase * fadeFactor;
}

function updateScene() {
  const Ne = config.Ne;
  const st = sim.state;
  const posScale = config.isPositronium && config.Z === 1 ? 2.0 : 1.0;

  if (sceneState.nucleusMesh) {
    sceneState.nucleusMesh.scale.setScalar(config.isPositronium ? 2.0 : 1.0);
  }
  if (sceneState.scaleCubeGroup) {
    sceneState.scaleCubeGroup.visible = Boolean(config.showCube);
  }
  if (sceneState.controls) {
    sceneState.controls.autoRotate = Boolean(config.autoRotate);
  }

  for (let i = 0; i < sceneState.MAX_ELEC; i++) {
    if (i < Ne) {
      const [x, y, z] = sim.pos[i];
      sceneState.elecMeshes[i].visible = true;
      sceneState.elecMeshes[i].scale.setScalar(1.0);
      sceneState.elecMeshes[i].position.set(
        x * posScale * AU_TO_SCENE,
        y * posScale * AU_TO_SCENE,
        z * posScale * AU_TO_SCENE
      );
    } else {
      sceneState.elecMeshes[i].visible = false;
    }
  }

  const shellStats = measureShellStats(st, Ne);
  const isSettled =
    config.showShells &&
    sim.stepCount > 18 &&
    sim.maxForceAu < 0.45 &&
    (sim.maxSpeedAu || 0.0) < 0.55;

  const targetFade = isSettled ? 1.0 : 0.0;
  const fadeRate = isSettled ? 0.045 : 0.18;
  sceneState.shellFade += (targetFade - sceneState.shellFade) * fadeRate;

  if (config.showShells && sceneState.shellFade > 0.004) {
    const f = sceneState.shellFade;
    updatePointillistShell(
      sceneState.kShellSphere,
      shellStats.avgRk !== null ? shellStats.avgRk * posScale : null,
      f
    );
    updatePointillistShell(
      sceneState.lShellSphere,
      shellStats.avgRl !== null ? shellStats.avgRl * posScale : null,
      f
    );
  } else {
    sceneState.kShellSphere.visible = false;
    sceneState.lShellSphere.visible = false;
  }

  // Hover Inspector: Show electron-to-nucleus spoke and distance r in a0, Angstrom, and pm
  const tooltipEl = document.getElementById("inspector-tooltip");
  let showTooltip = false;

  if (config.showBonds && sceneState.pointerInside && st) {
    let bestIdx = -1;
    let bestDist = 28.0;
    let bestScreen = null;
    const w = window.innerWidth;
    const h = window.innerHeight;

    for (let i = 0; i < Ne; i++) {
      const meshPos = sceneState.elecMeshes[i].position;
      const v = new THREE.Vector3(meshPos.x, meshPos.y, meshPos.z).project(sceneState.camera);
      if (v.z < -1.0 || v.z > 1.0) continue;
      const sx = (v.x * 0.5 + 0.5) * w;
      const sy = (-v.y * 0.5 + 0.5) * h;
      const dPx = Math.hypot(sceneState.pointerX - sx, sceneState.pointerY - sy);
      if (dPx < bestDist) {
        bestDist = dPx;
        bestIdx = i;
        bestScreen = { x: sx, y: sy };
      }
    }

    if (bestIdx >= 0 && bestScreen) {
      sceneState.elecMeshes[bestIdx].scale.setScalar(1.65);
      const meshPos = sceneState.elecMeshes[bestIdx].position;
      const inspAttr = sceneState.inspectorGeom.getAttribute("position");
      const iArr = inspAttr.array;
      iArr[0] = 0.0;
      iArr[1] = 0.0;
      iArr[2] = 0.0;
      iArr[3] = meshPos.x;
      iArr[4] = meshPos.y;
      iArr[5] = meshPos.z;
      inspAttr.needsUpdate = true;
      sceneState.inspectorGeom.setDrawRange(0, 2);
      sceneState.inspectorLines.visible = true;

      const rAu = (st.r[bestIdx] || 0.0) * posScale;
      const rAng = rAu * BOHR_TO_ANGSTROM;
      const rPm = rAu * BOHR_TO_PM;
      const fVal = st.n ? st.n[bestIdx] : 1.0;
      const shellLabel = st.K && st.K[bestIdx] > 0.5 ? "Shell 1" : "Shell 2";

      if (tooltipEl) {
        tooltipEl.innerHTML = `
          <div class="inspector-title">Electron #${bestIdx + 1} &middot; ${shellLabel} (f = ${fVal.toFixed(3)})</div>
          <div class="inspector-row"><span class="inspector-key">Distance r</span><span class="inspector-val accent">${rAu.toFixed(3)} a<sub>0</sub> &middot; ${rAng.toFixed(3)} &Aring; &middot; ${rPm.toFixed(1)} pm</span></div>
        `;
        const tx = Math.min(w - 320, Math.max(16, bestScreen.x));
        const ty = Math.min(h - 60, Math.max(40, bestScreen.y));
        tooltipEl.style.left = `${tx}px`;
        tooltipEl.style.top = `${ty}px`;
        showTooltip = true;
      }
    } else {
      sceneState.inspectorLines.visible = false;
    }
  } else {
    sceneState.inspectorLines.visible = false;
  }

  if (tooltipEl) {
    tooltipEl.hidden = !showTooltip;
  }

  sceneState.controls.update();
  sceneState.renderer.render(sceneState.scene, sceneState.camera);
}
