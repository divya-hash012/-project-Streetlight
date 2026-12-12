import { Camera, Lightbulb, RotateCcw } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

type CameraPreset = 'overview' | 'aerial';
export type StreetlightStateMode =
  | 'working'
  | 'not-working'
  | 'flickering'
  | 'damaged'
  | 'other';

const POLE_COUNT = 4;

const STATE_OPTIONS: Array<{
  id: StreetlightStateMode;
  label: string;
  swatchClass: string;
  description: string;
}> = [
  {
    id: 'working',
    label: 'Working',
    swatchClass: 'bg-emerald-500',
    description: 'Steady LED light, full ground illumination, and green operational beacon.',
  },
  {
    id: 'not-working',
    label: 'Not Working',
    swatchClass: 'bg-red-500',
    description: 'Lamp off with zero street illumination and red fault alert beacon.',
  },
  {
    id: 'flickering',
    label: 'Flickering',
    swatchClass: 'bg-amber-500',
    description: 'Unstable power driver causing rapid light flicker and amber warning beacon.',
  },
  {
    id: 'damaged',
    label: 'Damaged',
    swatchClass: 'bg-orange-500',
    description: 'Bent or leaning streetlight pole with impact hazard and orange alert beacon.',
  },
  {
    id: 'other',
    label: 'Other',
    swatchClass: 'bg-violet-500',
    description: 'Electrical wiring, timer, or sensor malfunction with dim violet status light.',
  },
];

const COLOR_DIFFUSER_ON = new THREE.Color(0xf8fafc);
const COLOR_DIFFUSER_OFF = new THREE.Color(0x334155);
const COLOR_EMISSIVE_WORKING = new THREE.Color(0xfff7ed);
const COLOR_EMISSIVE_OFF = new THREE.Color(0x000000);
const COLOR_EMISSIVE_FLICKER = new THREE.Color(0xfef3c7);
const COLOR_EMISSIVE_DAMAGED = new THREE.Color(0xf97316);
const COLOR_EMISSIVE_OTHER = new THREE.Color(0xc084fc);

const COLOR_BEACON_GREEN = new THREE.Color(0x22c55e);
const COLOR_BEACON_RED = new THREE.Color(0xef4444);
const COLOR_BEACON_AMBER = new THREE.Color(0xf59e0b);
const COLOR_BEACON_ORANGE = new THREE.Color(0xf97316);
const COLOR_BEACON_VIOLET = new THREE.Color(0xa855f7);

const COLOR_BEAM_WORKING = new THREE.Color(0xe0f2fe);
const COLOR_BEAM_FLICKER = new THREE.Color(0xfde68a);
const COLOR_BEAM_DAMAGED = new THREE.Color(0xfdba74);
const COLOR_BEAM_OTHER = new THREE.Color(0xd8b4fe);

interface PoleAnimEntry {
  poleGroup: THREE.Group;
  position: THREE.Vector3;
  armDir: number;
  diffuserMat: THREE.MeshStandardMaterial;
  beaconMat: THREE.MeshStandardMaterial;
  beamMat: THREE.MeshBasicMaterial;
  poolMat: THREE.MeshBasicMaterial;
}

function createAsphaltTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#15192e';
    ctx.fillRect(0, 0, 512, 512);

    for (let i = 0; i < 6500; i += 1) {
      const x = (i * 73) % 512;
      const y = (i * 197) % 512;
      ctx.fillStyle = i % 3 === 0 ? '#1f2542' : '#0f1324';
      ctx.fillRect(x, y, 2, 2);
    }

    ctx.fillStyle = 'rgba(191, 219, 254, 0.55)';
    ctx.fillRect(252, 20, 8, 180);
    ctx.fillRect(252, 276, 8, 180);

    ctx.fillStyle = 'rgba(139, 92, 246, 0.34)';
    ctx.fillRect(14, 0, 6, 512);
    ctx.fillRect(492, 0, 6, 512);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createSidewalkTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#252b48';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.lineWidth = 2;
    for (let y = 0; y <= 256; y += 64) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(256, y);
      ctx.stroke();
    }
    for (let x = 0; x <= 256; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 256);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createLightPoolTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 8, 128, 128, 126);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
    grad.addColorStop(0.35, 'rgba(255, 255, 255, 0.54)');
    grad.addColorStop(0.75, 'rgba(255, 255, 255, 0.16)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createLightBeamTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.82)');
    grad.addColorStop(0.35, 'rgba(255, 255, 255, 0.36)');
    grad.addColorStop(0.85, 'rgba(255, 255, 255, 0.07)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function Streetlight3DViewer() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [contextLost, setContextLost] = useState(false);
  const [activeState, setActiveState] = useState<StreetlightStateMode>('working');

  const statusModeRef = useRef<StreetlightStateMode>('working');
  const poleEntriesRef = useRef<PoleAnimEntry[]>([]);

  const handleSelectState = useCallback((mode: StreetlightStateMode) => {
    statusModeRef.current = mode;
    setActiveState(mode);
  }, []);

  const cameraGoalRef = useRef<{
    active: boolean;
    pos: THREE.Vector3;
    target: THREE.Vector3;
  }>({
    active: false,
    pos: new THREE.Vector3(12.2, 7.6, 17.8),
    target: new THREE.Vector3(0, 2.7, -0.4),
  });

  const focusOnPole = useCallback((poleIndex: number) => {
    const entry = poleEntriesRef.current[poleIndex];
    if (!entry) return;
    const poleX = entry.position.x;
    const poleZ = entry.position.z;
    const roadSideOffset = poleX < 0 ? 7.8 : -7.8;
    cameraGoalRef.current = {
      active: true,
      pos: new THREE.Vector3(poleX + roadSideOffset, 5.2, poleZ + 8.6),
      target: new THREE.Vector3(poleX + entry.armDir * 1.4, 3.2, poleZ),
    };
  }, []);

  const applyCameraPreset = useCallback((preset: CameraPreset) => {
    if (preset === 'aerial') {
      cameraGoalRef.current = {
        active: true,
        pos: new THREE.Vector3(0, 20, 12),
        target: new THREE.Vector3(0, 0, -1),
      };
    } else {
      cameraGoalRef.current = {
        active: true,
        pos: new THREE.Vector3(12.2, 7.6, 17.8),
        target: new THREE.Vector3(0, 2.7, -0.4),
      };
    }
  }, []);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const testCanvas = document.createElement('canvas');
    const gl =
      testCanvas.getContext('webgl2', { powerPreference: 'high-performance' }) ||
      testCanvas.getContext('webgl');
    if (!gl) {
      setWebglError('3D streetlight preview requires WebGL support in your browser.');
      return;
    }

    const dbgInfo = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererString = dbgInfo
      ? String(gl.getParameter(dbgInfo.UNMASKED_RENDERER_WEBGL) || '')
      : '';
    const isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(
      rendererString
    );

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      setWebglError('Unable to initialize 3D WebGL renderer on this device.');
      return;
    }

    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(container.clientWidth || 800, container.clientHeight || 520);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';

    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b1128);
    scene.fog = new THREE.FogExp2(0x0b1128, 0.0115);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmrem.dispose();

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 520;
    const camera = new THREE.PerspectiveCamera(45, width / height, 0.25, 260);
    camera.position.set(12.2, 7.6, 17.8);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI * 0.485;
    controls.minDistance = 4.5;
    controls.maxDistance = 88;
    controls.target.set(0, 2.7, -0.4);
    controls.update();

    const handleControlStart = () => {
      cameraGoalRef.current.active = false;
    };
    controls.addEventListener('start', handleControlStart);

    const hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x1e1b4b, 0.72);
    scene.add(hemiLight);

    const moonKey = new THREE.DirectionalLight(0xc7d2fe, 1.35);
    moonKey.position.set(22, 34, 18);
    if (!isSoftwareGl) {
      moonKey.castShadow = true;
      moonKey.shadow.mapSize.set(1024, 1024);
      moonKey.shadow.camera.near = 2;
      moonKey.shadow.camera.far = 110;
      moonKey.shadow.camera.left = -45;
      moonKey.shadow.camera.right = 45;
      moonKey.shadow.camera.top = 45;
      moonKey.shadow.camera.bottom = -45;
      moonKey.shadow.bias = -0.0005;
      moonKey.shadow.normalBias = 0.02;
    }
    scene.add(moonKey);

    const violetRim = new THREE.DirectionalLight(0x8b5cf6, 0.55);
    violetRim.position.set(-24, 14, -22);
    scene.add(violetRim);

    const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy() || 1);
    const asphaltTex = createAsphaltTexture(maxAnisotropy);
    const sidewalkTex = createSidewalkTexture(maxAnisotropy);
    const poolTex = createLightPoolTexture();
    const beamTex = createLightBeamTexture();

    const worldGroup = new THREE.Group();
    scene.add(worldGroup);

    const outerGroundGeo = new THREE.PlaneGeometry(240, 240);
    const outerGroundMat = new THREE.MeshStandardMaterial({
      color: 0x0f1530,
      roughness: 0.95,
      metalness: 0.05,
    });
    const outerGround = new THREE.Mesh(outerGroundGeo, outerGroundMat);
    outerGround.rotation.x = -Math.PI / 2;
    outerGround.position.y = -0.04;
    outerGround.receiveShadow = !isSoftwareGl;
    worldGroup.add(outerGround);

    asphaltTex.repeat.set(1, 16);
    const roadGeo = new THREE.PlaneGeometry(11.6, 170);
    const roadMat = new THREE.MeshStandardMaterial({
      map: asphaltTex,
      roughness: 0.82,
      metalness: 0.12,
    });
    const roadMesh = new THREE.Mesh(roadGeo, roadMat);
    roadMesh.rotation.x = -Math.PI / 2;
    roadMesh.position.y = 0;
    roadMesh.receiveShadow = !isSoftwareGl;
    worldGroup.add(roadMesh);

    sidewalkTex.repeat.set(2, 26);
    const sidewalkMat = new THREE.MeshStandardMaterial({
      map: sidewalkTex,
      roughness: 0.78,
      metalness: 0.08,
    });
    const sidewalkGeo = new THREE.BoxGeometry(3.8, 0.16, 170);
    const leftSidewalk = new THREE.Mesh(sidewalkGeo, sidewalkMat);
    leftSidewalk.position.set(-7.7, 0.06, 0);
    leftSidewalk.receiveShadow = !isSoftwareGl;
    worldGroup.add(leftSidewalk);

    const rightSidewalk = new THREE.Mesh(sidewalkGeo, sidewalkMat);
    rightSidewalk.position.set(7.7, 0.06, 0);
    rightSidewalk.receiveShadow = !isSoftwareGl;
    worldGroup.add(rightSidewalk);

    const skylineMat = new THREE.MeshStandardMaterial({
      color: 0x171d3d,
      roughness: 0.85,
      metalness: 0.2,
    });
    const windowMat = new THREE.MeshStandardMaterial({
      color: 0x312e81,
      emissive: 0x4338ca,
      emissiveIntensity: 0.35,
      roughness: 0.6,
    });
    const skylinePositions: Array<[number, number, number, number, number]> = [
      [-26, -38, 8, 18, 9],
      [-32, -16, 10, 24, 10],
      [-28, 12, 9, 15, 9],
      [-34, 34, 11, 21, 10],
      [27, -34, 9, 22, 9],
      [31, -8, 10, 17, 10],
      [29, 18, 9, 26, 9],
      [33, 40, 10, 14, 8],
    ];
    skylinePositions.forEach(([bx, bz, bw, bh, bd], idx) => {
      const bGeo = new THREE.BoxGeometry(bw, bh, bd);
      const building = new THREE.Mesh(bGeo, skylineMat);
      building.position.set(bx, bh / 2 - 0.1, bz);
      worldGroup.add(building);

      const bandGeo = new THREE.BoxGeometry(bw * 0.72, 0.45, bd * 0.72);
      const band = new THREE.Mesh(bandGeo, windowMat);
      band.position.set(bx, bh - 1.4 - (idx % 3), bz);
      worldGroup.add(band);
    });

    const plinthGeo = new THREE.CylinderGeometry(0.42, 0.48, 0.38, 8);
    const flangeGeo = new THREE.CylinderGeometry(0.28, 0.32, 0.08, 12);
    const hatchGeo = new THREE.BoxGeometry(0.16, 0.48, 0.14);
    const mastGeo = new THREE.CylinderGeometry(0.085, 0.16, 5.4, 12);
    const collarGeo = new THREE.TorusGeometry(0.145, 0.038, 10, 24);
    const armCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 5.3, 0),
      new THREE.Vector3(0.55, 5.85, 0),
      new THREE.Vector3(1.55, 6.02, 0),
      new THREE.Vector3(2.25, 5.95, 0),
    ]);
    const armGeo = new THREE.TubeGeometry(armCurve, 16, 0.052, 8, false);
    const headGeo = new THREE.BoxGeometry(0.72, 0.14, 0.36);
    const photocellGeo = new THREE.CylinderGeometry(0.055, 0.065, 0.1, 10);
    const diffuserGeo = new THREE.BoxGeometry(0.58, 0.05, 0.28);
    const beamGeo = new THREE.ConeGeometry(3.3, 5.8, 24, 1, true);
    const poolGeo = new THREE.CircleGeometry(4.45, 32);
    const proxyGeo = new THREE.CylinderGeometry(1.25, 1.25, 6.8, 10);

    const concreteMat = new THREE.MeshStandardMaterial({
      color: 0x475569,
      roughness: 0.88,
      metalness: 0.08,
    });
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0x64748b,
      roughness: 0.34,
      metalness: 0.82,
    });
    const darkMetalMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.42,
      metalness: 0.72,
    });
    const proxyMat = new THREE.MeshBasicMaterial({ visible: false });

    const polesContainer = new THREE.Group();
    scene.add(polesContainer);

    const entries: PoleAnimEntry[] = [];
    const spacingZ = 9.0;
    const startZ = spacingZ / 2;

    for (let index = 0; index < POLE_COUNT; index += 1) {
      const isLeft = index % 2 === 0;
      const rowIndex = Math.floor(index / 2);
      const poleX = isLeft ? -6.85 : 6.85;
      const poleZ = startZ - rowIndex * spacingZ;
      const armDir = isLeft ? 1 : -1;

      const poleGroup = new THREE.Group();
      poleGroup.position.set(poleX, 0.14, poleZ);
      if (!isLeft) {
        poleGroup.rotation.y = Math.PI;
      }

      const plinth = new THREE.Mesh(plinthGeo, concreteMat);
      plinth.position.y = 0.19;
      plinth.castShadow = !isSoftwareGl;
      plinth.receiveShadow = !isSoftwareGl;
      poleGroup.add(plinth);

      const flange = new THREE.Mesh(flangeGeo, darkMetalMat);
      flange.position.y = 0.42;
      poleGroup.add(flange);

      const hatch = new THREE.Mesh(hatchGeo, darkMetalMat);
      hatch.position.set(0.11, 1.05, 0);
      poleGroup.add(hatch);

      const mast = new THREE.Mesh(mastGeo, steelMat);
      mast.position.y = 3.12;
      mast.castShadow = !isSoftwareGl;
      poleGroup.add(mast);

      const beaconMat = new THREE.MeshStandardMaterial({
        color: 0x22c55e,
        emissive: 0x22c55e,
        emissiveIntensity: 1.6,
        roughness: 0.24,
        metalness: 0.2,
      });
      const collar = new THREE.Mesh(collarGeo, beaconMat);
      collar.rotation.x = Math.PI / 2;
      collar.position.y = 4.65;
      poleGroup.add(collar);

      const arm = new THREE.Mesh(armGeo, steelMat);
      arm.castShadow = !isSoftwareGl;
      poleGroup.add(arm);

      const headAssembly = new THREE.Group();
      headAssembly.position.set(2.48, 5.94, 0);
      poleGroup.add(headAssembly);

      const head = new THREE.Mesh(headGeo, darkMetalMat);
      head.castShadow = !isSoftwareGl;
      headAssembly.add(head);

      const photocell = new THREE.Mesh(photocellGeo, beaconMat);
      photocell.position.set(-0.1, 0.12, 0);
      headAssembly.add(photocell);

      const diffuserMat = new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        emissive: 0xfff7ed,
        emissiveIntensity: 3.5,
        roughness: 0.16,
        metalness: 0.04,
      });
      const diffuser = new THREE.Mesh(diffuserGeo, diffuserMat);
      diffuser.position.set(0.02, -0.08, 0);
      headAssembly.add(diffuser);

      const beamMat = new THREE.MeshBasicMaterial({
        map: beamTex,
        color: 0xe0f2fe,
        transparent: true,
        opacity: 0.28,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const beamMesh = new THREE.Mesh(beamGeo, beamMat);
      beamMesh.position.set(poleX + armDir * 2.5, 2.95, poleZ);
      polesContainer.add(beamMesh);

      const poolMat = new THREE.MeshBasicMaterial({
        map: poolTex,
        color: 0xe0f2fe,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      });
      const poolMesh = new THREE.Mesh(poolGeo, poolMat);
      poolMesh.rotation.x = -Math.PI / 2;
      poolMesh.position.set(poleX + armDir * 2.5, 0.03, poleZ);
      polesContainer.add(poolMesh);

      const proxy = new THREE.Mesh(proxyGeo, proxyMat);
      proxy.position.set(0.75, 3.3, 0);
      proxy.layers.set(1);
      proxy.userData = { poleIndex: index };
      poleGroup.add(proxy);

      polesContainer.add(poleGroup);
      entries.push({
        poleGroup,
        position: new THREE.Vector3(poleX, 0.14, poleZ),
        armDir,
        diffuserMat,
        beaconMat,
        beamMat,
        poolMat,
      });
    }

    poleEntriesRef.current = entries;

    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    const pointerNdc = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

    const handlePointerDown = (ev: PointerEvent) => {
      pointerDownPos = { x: ev.clientX, y: ev.clientY };
    };

    const handlePointerUp = (ev: PointerEvent) => {
      const dist = Math.hypot(ev.clientX - pointerDownPos.x, ev.clientY - pointerDownPos.y);
      if (dist > 6) return;

      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      pointerNdc.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(polesContainer.children, true);
      if (hits.length > 0) {
        const hitPoleIndex = hits[0].object.userData?.poleIndex as number | undefined;
        if (typeof hitPoleIndex === 'number') {
          focusOnPole(hitPoleIndex);
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);

    const resizeObserver = new ResizeObserver((obsEntries) => {
      const entry = obsEntries[0];
      if (!entry) return;
      const w = Math.max(1, Math.floor(entry.contentRect.width));
      const h = Math.max(1, Math.floor(entry.contentRect.height));
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    const handleContextLost = (ev: Event) => {
      ev.preventDefault();
      setContextLost(true);
      disposed = true;
    };
    const handleContextRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    let disposed = false;
    let rafId = 0;
    let timerId = 0;
    let prevNow = performance.now();

    const afterDraw = (onReady: () => void) => {
      const glCtx = renderer.getContext() as WebGL2RenderingContext;
      const sync =
        typeof glCtx.fenceSync === 'function'
          ? glCtx.fenceSync(glCtx.SYNC_GPU_COMMANDS_COMPLETE, 0)
          : null;
      if (sync) {
        glCtx.flush();
        let done = false;
        const finish = () => {
          if (done) return;
          done = true;
          clearTimeout(fallbackTimer);
          glCtx.deleteSync(sync);
          if (!disposed) onReady();
        };
        const fallbackTimer = window.setTimeout(finish, 80);
        const poll = () => {
          if (done || disposed) return;
          const status = glCtx.clientWaitSync(sync, 0, 0);
          if (
            status === glCtx.ALREADY_SIGNALED ||
            status === glCtx.CONDITION_SATISFIED
          ) {
            finish();
          } else {
            timerId = window.setTimeout(poll, 4);
          }
        };
        poll();
      } else {
        timerId = window.setTimeout(() => {
          if (!disposed) onReady();
        }, 32);
      }
    };

    const tick = () => {
      if (disposed) return;

      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - prevNow) / 1000));
      prevNow = now;

      if (cameraGoalRef.current.active) {
        const lambda = 4.5;
        camera.position.x = THREE.MathUtils.damp(
          camera.position.x,
          cameraGoalRef.current.pos.x,
          lambda,
          dt
        );
        camera.position.y = THREE.MathUtils.damp(
          camera.position.y,
          cameraGoalRef.current.pos.y,
          lambda,
          dt
        );
        camera.position.z = THREE.MathUtils.damp(
          camera.position.z,
          cameraGoalRef.current.pos.z,
          lambda,
          dt
        );
        controls.target.x = THREE.MathUtils.damp(
          controls.target.x,
          cameraGoalRef.current.target.x,
          lambda,
          dt
        );
        controls.target.y = THREE.MathUtils.damp(
          controls.target.y,
          cameraGoalRef.current.target.y,
          lambda,
          dt
        );
        controls.target.z = THREE.MathUtils.damp(
          controls.target.z,
          cameraGoalRef.current.target.z,
          lambda,
          dt
        );

        if (
          camera.position.distanceTo(cameraGoalRef.current.pos) < 0.08 &&
          controls.target.distanceTo(cameraGoalRef.current.target) < 0.05
        ) {
          cameraGoalRef.current.active = false;
        }
      }

      const mode = statusModeRef.current;
      const elapsedSec = now * 0.001;

      for (let idx = 0; idx < entries.length; idx += 1) {
        const entry = entries[idx];
        const targetTilt =
          mode === 'damaged' ? (idx % 2 === 0 ? 0.13 : -0.15) : 0;
        entry.poleGroup.rotation.z = THREE.MathUtils.damp(
          entry.poleGroup.rotation.z,
          targetTilt,
          5.5,
          dt
        );

        if (mode === 'working') {
          entry.diffuserMat.color.copy(COLOR_DIFFUSER_ON);
          entry.diffuserMat.emissive.copy(COLOR_EMISSIVE_WORKING);
          entry.diffuserMat.emissiveIntensity = 3.5;
          entry.beaconMat.color.copy(COLOR_BEACON_GREEN);
          entry.beaconMat.emissive.copy(COLOR_BEACON_GREEN);
          entry.beaconMat.emissiveIntensity = 1.6;
          entry.beamMat.color.copy(COLOR_BEAM_WORKING);
          entry.beamMat.opacity = 0.28;
          entry.poolMat.color.copy(COLOR_BEAM_WORKING);
          entry.poolMat.opacity = 0.72;
        } else if (mode === 'not-working') {
          entry.diffuserMat.color.copy(COLOR_DIFFUSER_OFF);
          entry.diffuserMat.emissive.copy(COLOR_EMISSIVE_OFF);
          entry.diffuserMat.emissiveIntensity = 0;
          entry.beaconMat.color.copy(COLOR_BEACON_RED);
          entry.beaconMat.emissive.copy(COLOR_BEACON_RED);
          entry.beaconMat.emissiveIntensity = 1.9;
          entry.beamMat.opacity = 0;
          entry.poolMat.opacity = 0;
        } else if (mode === 'flickering') {
          const phase = idx * 1.37;
          const wave =
            Math.sin(elapsedSec * 19 + phase) * 0.5 +
            Math.sin(elapsedSec * 37 + phase * 1.7) * 0.5;
          const dropout = Math.sin(elapsedSec * 7.5 + idx * 2.1) < -0.25 ? 0.08 : 1;
          const level = Math.max(0.06, (0.55 + 0.45 * wave) * dropout);

          entry.diffuserMat.color.copy(COLOR_DIFFUSER_ON);
          entry.diffuserMat.emissive.copy(COLOR_EMISSIVE_FLICKER);
          entry.diffuserMat.emissiveIntensity = level * 3.1;
          entry.beaconMat.color.copy(COLOR_BEACON_AMBER);
          entry.beaconMat.emissive.copy(COLOR_BEACON_AMBER);
          entry.beaconMat.emissiveIntensity = 1.1 + level * 0.9;
          entry.beamMat.color.copy(COLOR_BEAM_FLICKER);
          entry.beamMat.opacity = level * 0.26;
          entry.poolMat.color.copy(COLOR_BEAM_FLICKER);
          entry.poolMat.opacity = level * 0.65;
        } else if (mode === 'damaged') {
          const spark = Math.sin(elapsedSec * 11 + idx * 1.9) > 0.85 ? 0.75 : 0.08;
          const beaconWave = 0.5 + 0.5 * Math.sin(elapsedSec * 4.5 + idx * 1.1);
          entry.diffuserMat.color.copy(COLOR_DIFFUSER_OFF);
          entry.diffuserMat.emissive.copy(COLOR_EMISSIVE_DAMAGED);
          entry.diffuserMat.emissiveIntensity = spark;
          entry.beaconMat.color.copy(COLOR_BEACON_ORANGE);
          entry.beaconMat.emissive.copy(COLOR_BEACON_ORANGE);
          entry.beaconMat.emissiveIntensity = 1.3 + beaconWave * 1.1;
          entry.beamMat.color.copy(COLOR_BEAM_DAMAGED);
          entry.beamMat.opacity = spark > 0.5 ? 0.06 : 0;
          entry.poolMat.color.copy(COLOR_BEAM_DAMAGED);
          entry.poolMat.opacity = spark > 0.5 ? 0.14 : 0;
        } else {
          const pulse = 0.5 + 0.5 * Math.sin(elapsedSec * 3.2 + idx * 0.9);
          entry.diffuserMat.color.copy(COLOR_DIFFUSER_OFF);
          entry.diffuserMat.emissive.copy(COLOR_EMISSIVE_OTHER);
          entry.diffuserMat.emissiveIntensity = 0.45 + pulse * 0.65;
          entry.beaconMat.color.copy(COLOR_BEACON_VIOLET);
          entry.beaconMat.emissive.copy(COLOR_BEACON_VIOLET);
          entry.beaconMat.emissiveIntensity = 1.2 + pulse * 1.1;
          entry.beamMat.color.copy(COLOR_BEAM_OTHER);
          entry.beamMat.opacity = 0.06 + pulse * 0.07;
          entry.poolMat.color.copy(COLOR_BEAM_OTHER);
          entry.poolMat.opacity = 0.16 + pulse * 0.16;
        }
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    if (isSoftwareGl) {
      timerId = window.setTimeout(tick, 0);
    } else {
      rafId = window.requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timerId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', handleControlStart);
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);

      for (const entry of poleEntriesRef.current) {
        entry.diffuserMat.dispose();
        entry.beaconMat.dispose();
        entry.beamMat.dispose();
        entry.poolMat.dispose();
      }
      poleEntriesRef.current = [];

      plinthGeo.dispose();
      flangeGeo.dispose();
      hatchGeo.dispose();
      mastGeo.dispose();
      collarGeo.dispose();
      armGeo.dispose();
      headGeo.dispose();
      photocellGeo.dispose();
      diffuserGeo.dispose();
      beamGeo.dispose();
      poolGeo.dispose();
      proxyGeo.dispose();
      outerGroundGeo.dispose();
      roadGeo.dispose();
      sidewalkGeo.dispose();

      concreteMat.dispose();
      steelMat.dispose();
      darkMetalMat.dispose();
      proxyMat.dispose();
      outerGroundMat.dispose();
      roadMat.dispose();
      sidewalkMat.dispose();
      skylineMat.dispose();
      windowMat.dispose();

      asphaltTex.dispose();
      sidewalkTex.dispose();
      poolTex.dispose();
      beamTex.dispose();
      envTarget.dispose();

      controls.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [focusOnPole]);

  const currentOption =
    STATE_OPTIONS.find((opt) => opt.id === activeState) ?? STATE_OPTIONS[0];

  return (
    <div className="space-y-3">
      <div className="relative w-full h-[460px] sm:h-[540px] rounded-2xl overflow-hidden border border-indigo-900 bg-[#0b1128] select-none">
        <div
          ref={mountRef}
          className="w-full h-full cursor-grab active:cursor-grabbing"
          aria-label="Interactive 3D Streetlights"
        />

        {(webglError || contextLost) && (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-[#0b1128] text-white">
            <Lightbulb className="h-10 w-10 text-violet-400 mb-3" />
            <p className="text-base font-semibold">
              {contextLost ? '3D Graphics Context Interrupted' : '3D Preview Unavailable'}
            </p>
            <p className="text-sm text-blue-200 max-w-md mt-1">
              {webglError ||
                'Your browser paused the 3D WebGL context. Reload the page to restore interactive rendering.'}
            </p>
          </div>
        )}

        {/* Bottom Canvas Controls */}
        <div className="pointer-events-none absolute bottom-4 left-4 right-4 flex flex-wrap items-center justify-between gap-2">
          <div className="pointer-events-auto bg-indigo-950/92 border border-indigo-800/80 rounded-xl px-3 py-1.5 text-xs text-blue-200">
            Drag to orbit · Scroll to zoom · Click a streetlight to focus
          </div>

          <div className="pointer-events-auto flex flex-wrap items-center gap-2 bg-indigo-950/92 border border-indigo-800/80 rounded-xl p-1.5">
            <button
              type="button"
              onClick={() => applyCameraPreset('overview')}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium bg-indigo-900/70 text-blue-100 hover:bg-indigo-800 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5 text-violet-300" />
              <span>Reset View</span>
            </button>

            <button
              type="button"
              onClick={() => applyCameraPreset('aerial')}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium bg-indigo-900/70 text-blue-100 hover:bg-indigo-800 cursor-pointer"
            >
              <Camera className="h-3.5 w-3.5 text-sky-300" />
              <span>Top View</span>
            </button>
          </div>
        </div>
      </div>

      {/* Small-Letter Interactive Fault State Bar Under 3D Picture */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-1 pt-0.5">
        <div
          className="flex flex-wrap items-center gap-2"
          role="group"
          aria-label="Streetlight condition preview"
        >
          {STATE_OPTIONS.map((option) => {
            const isSelected = activeState === option.id;
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => handleSelectState(option.id)}
                aria-pressed={isSelected}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-indigo-950 text-white border-indigo-950 shadow-xs'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <span className={`h-2 w-2 rounded-sm ${option.swatchClass}`} aria-hidden="true" />
                <span>{option.label}</span>
              </button>
            );
          })}
        </div>

        <p className="text-xs text-slate-600">
          <span className="font-semibold text-slate-900">{currentOption.label}:</span>{' '}
          {currentOption.description}
        </p>
      </div>
    </div>
  );
}
