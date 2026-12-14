import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ChevronDown,
  ChevronUp,
  Eye,
  Layers,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
import {
  BiomechanicalForecast,
  CTAnalysisResult,
  ImplantArchetypeId,
  ImplantPlacement,
  JointKinematics,
} from '../types/clinical';

export type CameraPreset = 'fullarm' | 'ap' | 'axial' | 'lateral' | 'enface';

interface DigitalTwinViewportProps {
  analysis: CTAnalysisResult;
  implantId: ImplantArchetypeId;
  placement: ImplantPlacement;
  kinematics: JointKinematics;
  onKinematicsChange?: (updater: (prev: JointKinematics) => JointKinematics) => void;
  biomechanics: BiomechanicalForecast;
  postOpOverlay?: {
    achievedVersionDeg: number;
    achievedInclinationDeg: number;
    achievedOffsetMm: number;
    achievedResectionMm: number;
  } | null;
  transparentOverlay?: boolean;
  shiftTransform?: {
    shiftX: number;
    shiftY: number;
    tiltDeg: number;
    zoom: number;
  };
  compactHud?: boolean;
}

function createBoneTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#ddd3c0';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1800; i++) {
      const x = (Math.sin(i * 12.9898) * 43758.5453) % 1;
      const y = (Math.sin(i * 78.233) * 43758.5453) % 1;
      const px = Math.abs(x) * 256;
      const py = Math.abs(y) * 256;
      ctx.fillStyle =
        i % 2 === 0 ? 'rgba(165,152,130,0.22)' : 'rgba(248,243,234,0.2)';
      ctx.fillRect(px, py, 3, 2);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 124);
    grad.addColorStop(0, 'rgba(2, 6, 14, 0.72)');
    grad.addColorStop(0.55, 'rgba(2, 6, 14, 0.28)');
    grad.addColorStop(1, 'rgba(2, 6, 14, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createLongBoneMesh(
  length: number,
  proxRadius: number,
  midRadius: number,
  distRadius: number,
  material: THREE.Material
): THREE.Mesh {
  const pts = [
    new THREE.Vector2(0, 0.03),
    new THREE.Vector2(proxRadius * 0.92, 0.01),
    new THREE.Vector2(proxRadius, -length * 0.06),
    new THREE.Vector2(midRadius * 1.1, -length * 0.22),
    new THREE.Vector2(midRadius, -length * 0.52),
    new THREE.Vector2(midRadius * 1.06, -length * 0.78),
    new THREE.Vector2(distRadius, -length * 0.94),
    new THREE.Vector2(distRadius * 0.85, -length),
    new THREE.Vector2(0, -length - 0.02),
  ];
  const geo = new THREE.LatheGeometry(pts, 18);
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function createJointAxisGizmo(
  radius: number,
  lineMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  const arcGeo = new THREE.TorusGeometry(radius, 0.006, 8, 28, Math.PI * 0.75);
  const arcMesh = new THREE.Mesh(arcGeo, lineMat);
  arcMesh.rotation.z = -Math.PI * 0.37;
  g.add(arcMesh);

  const pinGeo = new THREE.CylinderGeometry(0.006, 0.006, radius * 2.2, 8);
  const pin = new THREE.Mesh(pinGeo, lineMat);
  pin.rotation.x = Math.PI / 2;
  g.add(pin);

  const tipGeo = new THREE.ConeGeometry(0.018, 0.045, 10);
  const tip1 = new THREE.Mesh(tipGeo, lineMat);
  tip1.rotation.x = Math.PI / 2;
  tip1.position.z = radius * 1.12;
  g.add(tip1);

  return g;
}

function createXyzTriadGizmo(
  len: number,
  redMat: THREE.Material,
  greenMat: THREE.Material,
  blueMat: THREE.Material,
  coreMat: THREE.Material
): THREE.Group {
  const triad = new THREE.Group();
  const core = new THREE.Mesh(new THREE.SphereGeometry(len * 0.11, 14, 14), coreMat);
  triad.add(core);

  const addAxis = (mat: THREE.Material, rotAxis: 'x' | 'y' | 'z', rotAngle: number, pos: [number, number, number], tipPos: [number, number, number]) => {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(len * 0.025, len * 0.025, len, 10), mat);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(len * 0.072, len * 0.22, 12), mat);
    if (rotAxis === 'z') {
      shaft.rotation.z = rotAngle;
      cone.rotation.z = rotAngle;
    } else if (rotAxis === 'x') {
      shaft.rotation.x = rotAngle;
      cone.rotation.x = rotAngle;
    }
    shaft.position.set(pos[0], pos[1], pos[2]);
    cone.position.set(tipPos[0], tipPos[1], tipPos[2]);
    triad.add(shaft);
    triad.add(cone);
  };

  addAxis(redMat, 'z', -Math.PI / 2, [len * 0.5, 0, 0], [len * 1.06, 0, 0]);
  addAxis(greenMat, 'y', 0, [0, len * 0.5, 0], [0, len * 1.06, 0]);
  addAxis(blueMat, 'x', Math.PI / 2, [0, 0, len * 0.5], [0, 0, len * 1.06]);

  return triad;
}

function buildHandSkeleton(
  boneMat: THREE.Material,
  softMat?: THREE.Material
): { handBones: THREE.Group; handSoft: THREE.Group } {
  const handBones = new THREE.Group();
  const handSoft = new THREE.Group();

  const carpalOffsets: [number, number, number, number, number][] = [
    [-0.085, -0.042, 0.008, 0.036, 1.15],
    [-0.026, -0.04, 0.014, 0.04, 1.12],
    [0.038, -0.04, 0.012, 0.042, 1.18],
    [0.095, -0.046, 0.004, 0.036, 1.1],
    [-0.088, -0.102, 0.01, 0.035, 1.08],
    [-0.028, -0.104, 0.012, 0.04, 1.15],
    [0.036, -0.102, 0.012, 0.038, 1.12],
    [0.094, -0.104, 0.016, 0.035, 1.08],
  ];
  for (const [cx, cy, cz, cr, sx] of carpalOffsets) {
    const carpal = new THREE.Mesh(new THREE.DodecahedronGeometry(cr, 1), boneMat);
    carpal.scale.set(sx, 0.88, 0.78);
    carpal.position.set(cx, cy, cz);
    carpal.castShadow = true;
    carpal.receiveShadow = true;
    handBones.add(carpal);
  }

  const digitSpecs = [
    { baseX: 0.118, baseY: -0.09, baseZ: 0.032, angleZ: 0.62, angleX: 0.12, mcLen: 0.2, p1Len: 0.135, p2Len: 0, p3Len: 0.105, rad: 0.026 },
    { baseX: 0.078, baseY: -0.132, baseZ: 0.012, angleZ: 0.16, angleX: 0.04, mcLen: 0.26, p1Len: 0.155, p2Len: 0.105, p3Len: 0.082, rad: 0.023 },
    { baseX: 0.024, baseY: -0.138, baseZ: 0.012, angleZ: 0.04, angleX: 0.03, mcLen: 0.285, p1Len: 0.175, p2Len: 0.115, p3Len: 0.088, rad: 0.024 },
    { baseX: -0.032, baseY: -0.134, baseZ: 0.008, angleZ: -0.09, angleX: 0.05, mcLen: 0.255, p1Len: 0.155, p2Len: 0.102, p3Len: 0.08, rad: 0.022 },
    { baseX: -0.084, baseY: -0.128, baseZ: 0.004, angleZ: -0.24, angleX: 0.07, mcLen: 0.215, p1Len: 0.122, p2Len: 0.082, p3Len: 0.07, rad: 0.02 },
  ];

  for (const d of digitSpecs) {
    const digitGroup = new THREE.Group();
    digitGroup.position.set(d.baseX, d.baseY, d.baseZ);
    digitGroup.rotation.set(d.angleX, 0, d.angleZ);
    handBones.add(digitGroup);

    const segments = [d.mcLen, d.p1Len, d.p2Len, d.p3Len].filter((l) => l > 0);
    let cursorY = 0;
    segments.forEach((segLen, sIdx) => {
      const segScale = 1 - sIdx * 0.13;
      const r = d.rad * segScale;
      const boneSeg = createLongBoneMesh(segLen, r * 1.24, r * 0.7, r * 1.18, boneMat);
      boneSeg.position.y = cursorY;
      digitGroup.add(boneSeg);
      cursorY -= segLen + 0.017;
    });

    if (softMat) {
      const totalDigitLen = Math.abs(cursorY) + 0.03;
      const digitSoft = new THREE.Mesh(
        new THREE.CapsuleGeometry(d.rad * 1.9, Math.max(0.12, totalDigitLen - 0.12), 6, 12),
        softMat
      );
      digitSoft.position.set(d.baseX, d.baseY, d.baseZ);
      digitSoft.rotation.set(d.angleX, 0, d.angleZ);
      digitSoft.translateY(-totalDigitLen * 0.5);
      handSoft.add(digitSoft);
    }
  }

  if (softMat) {
    const palmCurve = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.145, 0.16, 8, 16),
      softMat
    );
    palmCurve.scale.set(1.08, 1.0, 0.42);
    palmCurve.position.set(0.01, -0.22, 0.01);
    handSoft.add(palmCurve);
  }

  return { handBones, handSoft };
}

export const DigitalTwinViewport: React.FC<DigitalTwinViewportProps> = ({
  analysis,
  implantId,
  placement,
  kinematics,
  onKinematicsChange,
  biomechanics,
  postOpOverlay,
  transparentOverlay = false,
  shiftTransform,
  compactHud = false,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const jointType = analysis.jointType;
  const isShoulder = jointType === 'shoulder';
  const isForearm = jointType === 'forearm';
  const isSpine = jointType === 'spine';

  const [cameraPreset, setCameraPreset] = useState<CameraPreset>(
    isShoulder ? 'fullarm' : 'ap'
  );
  const [showLandmarks, setShowLandmarks] = useState<boolean>(true);
  const [showSlicePlane, setShowSlicePlane] = useState<boolean>(false);
  const [showSoftTissue, setShowSoftTissue] = useState<boolean>(true);
  const [xrayBone, setXrayBone] = useState<boolean>(false);
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(false);
  const [webglError, setWebglError] = useState<string | null>(null);

  const stateRef = useRef({
    analysis,
    implantId,
    placement,
    kinematics,
    biomechanics,
    showLandmarks,
    showSlicePlane,
    showSoftTissue,
    xrayBone,
    cameraPreset,
    postOpOverlay,
    transparentOverlay,
    shiftTransform,
    onKinematicsChange,
    cameraTransitionActive: false,
    targetCamPos: new THREE.Vector3(1.15, -0.45, 5.2),
    targetCamLook: new THREE.Vector3(0.42, -1.05, 0),
  });

  stateRef.current.analysis = analysis;
  stateRef.current.implantId = implantId;
  stateRef.current.placement = placement;
  stateRef.current.kinematics = kinematics;
  stateRef.current.biomechanics = biomechanics;
  stateRef.current.showLandmarks = showLandmarks;
  stateRef.current.showSlicePlane = showSlicePlane;
  stateRef.current.showSoftTissue = showSoftTissue;
  stateRef.current.xrayBone = xrayBone;
  stateRef.current.postOpOverlay = postOpOverlay;
  stateRef.current.transparentOverlay = transparentOverlay;
  stateRef.current.shiftTransform = shiftTransform;
  stateRef.current.onKinematicsChange = onKinematicsChange;

  const triggerCameraPreset = (preset: CameraPreset) => {
    setCameraPreset(preset);
    const s = stateRef.current;
    s.cameraPreset = preset;
    s.cameraTransitionActive = true;
    const flip = s.analysis.laterality === 'Left' ? -1 : 1;
    if (s.analysis.jointType === 'forearm') {
      if (preset === 'lateral') {
        s.targetCamPos.set(2.9, -0.22, 0.4);
      } else if (preset === 'axial') {
        s.targetCamPos.set(0, 2.9, 0.45);
      } else if (preset === 'enface') {
        s.targetCamPos.set(0.85, -0.55, 2.45);
      } else {
        s.targetCamPos.set(0.08, -0.22, 2.85);
      }
      s.targetCamLook.set(0.02, -0.32, 0);
      return;
    }
    if (s.analysis.jointType === 'spine') {
      if (preset === 'ap') {
        s.targetCamPos.set(0, 0.05, 3.1);
      } else if (preset === 'axial') {
        s.targetCamPos.set(0, 3.1, 0.35);
      } else {
        s.targetCamPos.set(3.0, 0.05, 0.45);
      }
      s.targetCamLook.set(0, 0.02, 0);
      return;
    }
    if (preset === 'fullarm') {
      s.targetCamPos.set(1.15 * flip, -0.45, 5.2);
      s.targetCamLook.set(0.42 * flip, -1.05, 0);
    } else if (preset === 'ap') {
      s.targetCamPos.set(0.25 * flip, 0.2, 3.4);
      s.targetCamLook.set(0, -0.05, 0);
    } else if (preset === 'axial') {
      s.targetCamPos.set(0, 3.6, 0.45);
      s.targetCamLook.set(0, 0, 0);
    } else if (preset === 'lateral') {
      s.targetCamPos.set(3.4 * flip, 0.2, 0.35);
      s.targetCamLook.set(0, -0.05, 0);
    } else {
      s.targetCamPos.set(-1.6 * flip, 0.15, 2.7);
      s.targetCamLook.set(-0.15 * flip, 0.05, 0);
    }
  };

  useEffect(() => {
    triggerCameraPreset(isShoulder ? 'fullarm' : isSpine ? 'lateral' : 'ap');
  }, [jointType, analysis.studyId]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError('WebGL context could not be initialized on this display.');
      return;
    }

    const canvas = renderer.domElement;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    container.appendChild(canvas);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError('3D Viewport context suspended. Restoring...');
    };
    const handleContextRestored = () => {
      setWebglError(null);
    };
    canvas.addEventListener('webglcontextlost', handleContextLost);
    canvas.addEventListener('webglcontextrestored', handleContextRestored);

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const scene = new THREE.Scene();
    scene.background = stateRef.current.transparentOverlay
      ? null
      : new THREE.Color(0x070a11);
    scene.fog = stateRef.current.transparentOverlay
      ? null
      : new THREE.FogExp2(0x070a11, 0.028);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    const width = Math.max(260, container.clientWidth);
    const height = Math.max(260, container.clientHeight);
    renderer.setSize(width, height, false);

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 60);
    camera.position.set(1.15, -0.45, 5.2);

    const controls = new OrbitControls(camera, canvas);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 1.2;
    controls.maxDistance = 11.5;
    controls.target.set(0.42, -1.05, 0);

    controls.addEventListener('start', () => {
      stateRef.current.cameraTransitionActive = false;
    });

    const hemiLight = new THREE.HemisphereLight(0xcbe4ff, 0x1e293b, 0.72);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff4e6, 1.85);
    keyLight.position.set(4.5, 5.0, 5.0);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 18;
    keyLight.shadow.camera.left = -4.0;
    keyLight.shadow.camera.right = 4.0;
    keyLight.shadow.camera.top = 4.0;
    keyLight.shadow.camera.bottom = -4.0;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.9);
    rimLight.position.set(-4.0, 2.0, -3.5);
    scene.add(rimLight);

    const shadowTex = createContactShadowTexture();
    const contactPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(5.5, 5.5),
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.5,
      })
    );
    contactPlane.rotation.x = -Math.PI / 2;
    contactPlane.position.set(0.4, -3.15, 0);
    scene.add(contactPlane);

    const cadGridGroup = new THREE.Group();
    const gridHelper = new THREE.GridHelper(12, 28, 0x334155, 0x1e293b);
    const gridMat = gridHelper.material as THREE.Material | THREE.Material[];
    if (Array.isArray(gridMat)) {
      gridMat.forEach((m) => {
        m.transparent = true;
        m.opacity = 0.55;
      });
    } else {
      gridMat.transparent = true;
      gridMat.opacity = 0.55;
    }
    cadGridGroup.add(gridHelper);

    const gridXAxis = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(-6, 0.004, 0),
        new THREE.Vector3(6, 0.004, 0),
      ]),
      new THREE.LineBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.6 })
    );
    const gridZAxis = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, 0.004, -6),
        new THREE.Vector3(0, 0.004, 6),
      ]),
      new THREE.LineBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0.6 })
    );
    cadGridGroup.add(gridXAxis);
    cadGridGroup.add(gridZAxis);
    cadGridGroup.position.set(0.4, -3.17, 0);
    scene.add(cadGridGroup);

    const boneTex = createBoneTexture();
    boneTex.anisotropy = renderer.capabilities.getMaxAnisotropy();

    const boneMat = new THREE.MeshStandardMaterial({
      color: 0xe6dcc8,
      map: boneTex,
      roughness: 0.72,
      metalness: 0.04,
      transparent: false,
      opacity: 1.0,
    });

    const forearmCortexMat = new THREE.MeshPhysicalMaterial({
      color: 0x94a3b8,
      roughness: 0.45,
      metalness: 0.06,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      clearcoat: 0.18,
    });

    const cartilageMat = new THREE.MeshPhysicalMaterial({
      color: 0xb6c7dd,
      roughness: 0.34,
      metalness: 0.06,
      clearcoat: 0.42,
      clearcoatRoughness: 0.22,
    });

    const titaniumMat = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      roughness: 0.28,
      metalness: 0.9,
    });

    const anodizedBlueMat = new THREE.MeshPhysicalMaterial({
      color: 0x1d6ef2,
      metalness: 0.86,
      roughness: 0.22,
      clearcoat: 0.58,
      clearcoatRoughness: 0.14,
      anisotropy: 0.65,
    });

    const porousTiMat = new THREE.MeshStandardMaterial({
      color: 0x64748b,
      roughness: 0.78,
      metalness: 0.75,
    });

    const cocrPolishMat = new THREE.MeshPhysicalMaterial({
      color: 0xf1f5f9,
      metalness: 0.96,
      roughness: 0.12,
      clearcoat: 0.6,
      clearcoatRoughness: 0.1,
      anisotropy: 0.75,
    });

    const polyMat = new THREE.MeshPhysicalMaterial({
      color: 0xe2e8f0,
      metalness: 0.02,
      roughness: 0.24,
      clearcoat: 0.4,
    });

    const softTissueMat = new THREE.MeshPhysicalMaterial({
      color: 0xcbd5e1,
      roughness: 0.38,
      metalness: 0.02,
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
      side: THREE.FrontSide,
    });

    const gizmoMat = new THREE.MeshBasicMaterial({
      color: 0x94a3b8,
      transparent: true,
      opacity: 0.8,
    });

    const axisRedMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    const axisGreenMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
    const axisBlueMat = new THREE.MeshBasicMaterial({ color: 0x3b82f6 });
    const axisCoreMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });

    const plannedGhostMat = new THREE.MeshBasicMaterial({
      color: 0x06b6d4,
      wireframe: true,
      transparent: true,
      opacity: 0.48,
    });

    const impingementMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
    });

    const digitalTwinRoot = new THREE.Group();
    scene.add(digitalTwinRoot);

    // =========================================================
    // 1. FULL UPPER-EXTREMITY ARM SKELETON ASSEMBLY
    // =========================================================
    const shoulderAssembly = new THREE.Group();
    digitalTwinRoot.add(shoulderAssembly);

    const scapulaGroup = new THREE.Group();
    shoulderAssembly.add(scapulaGroup);

    const bladeShape = new THREE.Shape();
    bladeShape.moveTo(-0.22, 0.24);
    bladeShape.quadraticCurveTo(-0.64, 0.35, -0.96, 0.22);
    bladeShape.quadraticCurveTo(-1.05, -0.26, -0.82, -0.94);
    bladeShape.quadraticCurveTo(-0.54, -0.7, -0.25, -0.28);
    bladeShape.quadraticCurveTo(-0.14, -0.05, -0.22, 0.24);

    const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
      depth: 0.085,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.028,
      bevelSegments: 3,
    });
    bladeGeo.translate(0, 0, -0.042);
    const bladeMesh = new THREE.Mesh(bladeGeo, boneMat);
    bladeMesh.castShadow = true;
    bladeMesh.receiveShadow = true;
    scapulaGroup.add(bladeMesh);

    const acromionCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.88, 0.16, -0.07),
      new THREE.Vector3(-0.44, 0.31, -0.13),
      new THREE.Vector3(-0.08, 0.43, -0.05),
      new THREE.Vector3(0.24, 0.45, 0.07),
    ]);
    const acromionMesh = new THREE.Mesh(
      new THREE.TubeGeometry(acromionCurve, 24, 0.062, 12, false),
      boneMat
    );
    acromionMesh.castShadow = true;
    scapulaGroup.add(acromionMesh);

    const clavicleCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.22, 0.46, 0.08),
      new THREE.Vector3(0.02, 0.52, 0.16),
      new THREE.Vector3(-0.34, 0.5, 0.24),
      new THREE.Vector3(-0.76, 0.48, 0.22),
    ]);
    const clavicleMesh = new THREE.Mesh(
      new THREE.TubeGeometry(clavicleCurve, 26, 0.044, 12, false),
      boneMat
    );
    clavicleMesh.castShadow = true;
    scapulaGroup.add(clavicleMesh);

    const sternalEnd = new THREE.Mesh(
      new THREE.SphereGeometry(0.068, 16, 14),
      boneMat
    );
    sternalEnd.scale.set(1.2, 0.9, 0.9);
    sternalEnd.position.set(-0.78, 0.48, 0.22);
    scapulaGroup.add(sternalEnd);

    const coracoidCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.26, 0.22, 0.08),
      new THREE.Vector3(-0.14, 0.28, 0.26),
      new THREE.Vector3(0.02, 0.23, 0.33),
    ]);
    const coracoidMesh = new THREE.Mesh(
      new THREE.TubeGeometry(coracoidCurve, 16, 0.044, 10, false),
      boneMat
    );
    coracoidMesh.castShadow = true;
    scapulaGroup.add(coracoidMesh);

    const glenoidVaultPivot = new THREE.Group();
    glenoidVaultPivot.position.set(-0.16, 0.02, 0);
    scapulaGroup.add(glenoidVaultPivot);

    const glenoidNeck = new THREE.Mesh(
      new THREE.CylinderGeometry(0.17, 0.2, 0.24, 24),
      boneMat
    );
    glenoidNeck.rotation.z = Math.PI / 2;
    glenoidNeck.position.x = -0.09;
    glenoidNeck.castShadow = true;
    glenoidVaultPivot.add(glenoidNeck);

    const glenoidFossa = new THREE.Mesh(
      new THREE.CylinderGeometry(0.185, 0.165, 0.06, 24),
      cartilageMat
    );
    glenoidFossa.rotation.z = Math.PI / 2;
    glenoidFossa.scale.set(1, 1, 1.3);
    glenoidFossa.position.x = 0.03;
    glenoidVaultPivot.add(glenoidFossa);

    const glenoidImplantGroup = new THREE.Group();
    glenoidImplantGroup.position.set(0.05, 0, 0);
    glenoidVaultPivot.add(glenoidImplantGroup);

    const glenoidBaseplate = new THREE.Mesh(
      new THREE.CylinderGeometry(0.165, 0.165, 0.045, 28),
      porousTiMat
    );
    glenoidBaseplate.rotation.z = Math.PI / 2;
    glenoidImplantGroup.add(glenoidBaseplate);

    const glenoidCentralPeg = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.03, 0.18, 16),
      titaniumMat
    );
    glenoidCentralPeg.rotation.z = Math.PI / 2;
    glenoidCentralPeg.position.x = -0.1;
    glenoidImplantGroup.add(glenoidCentralPeg);

    const glenoidPolyInsert = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.15, 0.055, 28),
      polyMat
    );
    glenoidPolyInsert.rotation.z = Math.PI / 2;
    glenoidPolyInsert.scale.set(1, 1, 1.24);
    glenoidPolyInsert.position.x = 0.04;
    glenoidImplantGroup.add(glenoidPolyInsert);

    const glenosphereMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.205, 32, 24, 0, Math.PI * 2, 0, Math.PI * 0.65),
      cocrPolishMat
    );
    glenosphereMesh.rotation.z = -Math.PI / 2;
    glenosphereMesh.position.x = 0.04;
    glenoidImplantGroup.add(glenosphereMesh);

    const glenoidGhost = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.18, 0.08, 20),
      plannedGhostMat
    );
    glenoidGhost.rotation.z = Math.PI / 2;
    glenoidGhost.visible = false;
    glenoidVaultPivot.add(glenoidGhost);

    const softTissueGroup = new THREE.Group();
    shoulderAssembly.add(softTissueGroup);

    const shoulderDomeShell = new THREE.Mesh(
      new THREE.SphereGeometry(0.56, 28, 22),
      softTissueMat
    );
    shoulderDomeShell.scale.set(1.15, 0.95, 0.78);
    shoulderDomeShell.position.set(0.05, 0.12, 0.04);
    softTissueGroup.add(shoulderDomeShell);

    const torsoSilhouettePts = [
      new THREE.Vector2(0.01, -1.75),
      new THREE.Vector2(0.62, -1.65),
      new THREE.Vector2(0.7, -0.75),
      new THREE.Vector2(0.74, 0.15),
      new THREE.Vector2(0.52, 0.56),
      new THREE.Vector2(0.28, 0.74),
      new THREE.Vector2(0.25, 1.05),
      new THREE.Vector2(0.01, 1.1),
    ];
    const torsoSilhouette = new THREE.Mesh(
      new THREE.LatheGeometry(torsoSilhouettePts, 24),
      softTissueMat
    );
    torsoSilhouette.scale.set(1.05, 1.0, 0.65);
    torsoSilhouette.position.set(-0.62, -0.05, 0.02);
    softTissueGroup.add(torsoSilhouette);

    const shoulderTriadGizmo = createXyzTriadGizmo(
      0.28,
      axisRedMat,
      axisGreenMat,
      axisBlueMat,
      axisCoreMat
    );
    shoulderTriadGizmo.position.set(0.22, 0.05, 0.02);
    shoulderAssembly.add(shoulderTriadGizmo);

    const clavicleTriadGizmo = createXyzTriadGizmo(
      0.22,
      axisRedMat,
      axisGreenMat,
      axisBlueMat,
      axisCoreMat
    );
    clavicleTriadGizmo.position.set(0.2, 0.47, 0.08);
    shoulderAssembly.add(clavicleTriadGizmo);

    const humerusJointPivot = new THREE.Group();
    humerusJointPivot.position.set(0.24, 0.02, 0);
    shoulderAssembly.add(humerusJointPivot);

    const humerusBoneGroup = new THREE.Group();
    humerusJointPivot.add(humerusBoneGroup);

    const HUMERUS_LEN = 1.62;
    const humerusShaft = createLongBoneMesh(
      HUMERUS_LEN,
      0.165,
      0.082,
      0.135,
      boneMat
    );
    humerusShaft.position.set(0.06, -0.02, 0);
    humerusBoneGroup.add(humerusShaft);

    const tuberosityMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.13, 20, 16),
      boneMat
    );
    tuberosityMesh.scale.set(0.95, 1.15, 0.95);
    tuberosityMesh.position.set(0.15, 0.05, -0.02);
    tuberosityMesh.castShadow = true;
    humerusBoneGroup.add(tuberosityMesh);

    const nativeHumeralHead = new THREE.Mesh(
      new THREE.SphereGeometry(0.215, 28, 24),
      cartilageMat
    );
    nativeHumeralHead.position.set(-0.02, 0.04, 0);
    humerusBoneGroup.add(nativeHumeralHead);

    const distalHumerusFlare = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.16, 0.14, 18),
      boneMat
    );
    distalHumerusFlare.scale.set(1.35, 1, 0.65);
    distalHumerusFlare.position.set(0.06, -HUMERUS_LEN + 0.08, 0);
    humerusBoneGroup.add(distalHumerusFlare);

    const elbowTrochlea = new THREE.Mesh(
      new THREE.CylinderGeometry(0.102, 0.088, 0.14, 24),
      cartilageMat
    );
    elbowTrochlea.rotation.z = Math.PI / 2;
    elbowTrochlea.position.set(0.01, -HUMERUS_LEN, 0);
    humerusBoneGroup.add(elbowTrochlea);

    const elbowCapitellum = new THREE.Mesh(
      new THREE.SphereGeometry(0.098, 22, 20),
      cartilageMat
    );
    elbowCapitellum.scale.set(1.05, 1.0, 0.95);
    elbowCapitellum.position.set(0.13, -HUMERUS_LEN, 0.01);
    humerusBoneGroup.add(elbowCapitellum);

    const elbowMedEpicondyle = new THREE.Mesh(
      new THREE.SphereGeometry(0.072, 16, 16),
      boneMat
    );
    elbowMedEpicondyle.position.set(-0.08, -HUMERUS_LEN + 0.03, 0);
    humerusBoneGroup.add(elbowMedEpicondyle);

    const elbowLatEpicondyle = new THREE.Mesh(
      new THREE.SphereGeometry(0.068, 16, 16),
      boneMat
    );
    elbowLatEpicondyle.position.set(0.2, -HUMERUS_LEN + 0.03, 0);
    humerusBoneGroup.add(elbowLatEpicondyle);

    const upperArmSoftGroup = new THREE.Group();
    humerusBoneGroup.add(upperArmSoftGroup);
    const upperArmSleeve = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.21, HUMERUS_LEN * 0.94, 24),
      softTissueMat
    );
    upperArmSleeve.position.set(0.06, -HUMERUS_LEN * 0.5, 0);
    upperArmSoftGroup.add(upperArmSleeve);

    const humeralImplantGroup = new THREE.Group();
    humerusJointPivot.add(humeralImplantGroup);

    const humStemPoints = [
      new THREE.Vector2(0.028, -0.82),
      new THREE.Vector2(0.044, -0.45),
      new THREE.Vector2(0.068, -0.15),
      new THREE.Vector2(0.095, -0.02),
      new THREE.Vector2(0.0, 0.02),
    ];
    const humStemMesh = new THREE.Mesh(
      new THREE.LatheGeometry(humStemPoints, 24),
      titaniumMat
    );
    humStemMesh.position.set(0.06, -0.04, 0);
    humeralImplantGroup.add(humStemMesh);

    const stemlessCage = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.07, 0.22, 6),
      porousTiMat
    );
    stemlessCage.rotation.z = Math.PI / 4;
    stemlessCage.position.set(0.05, 0.01, 0);
    humeralImplantGroup.add(stemlessCage);

    const prostheticHead = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 32, 24, 0, Math.PI * 2, 0, Math.PI * 0.54),
      cocrPolishMat
    );
    prostheticHead.rotation.z = Math.PI * 0.65;
    prostheticHead.position.set(-0.01, 0.03, 0);
    humeralImplantGroup.add(prostheticHead);

    const reversePolyCup = new THREE.Mesh(
      new THREE.CylinderGeometry(0.19, 0.14, 0.075, 28),
      polyMat
    );
    reversePolyCup.rotation.z = Math.PI * 0.68;
    reversePolyCup.position.set(0.01, 0.04, 0);
    humeralImplantGroup.add(reversePolyCup);

    const forearmPivot = new THREE.Group();
    forearmPivot.position.set(0.06, -HUMERUS_LEN, 0);
    humerusJointPivot.add(forearmPivot);

    const elbowGizmo = createJointAxisGizmo(0.24, gizmoMat);
    elbowGizmo.rotation.y = Math.PI / 2;
    forearmPivot.add(elbowGizmo);

    const FOREARM_LEN = 1.42;

    const ulnaShaft = createLongBoneMesh(FOREARM_LEN, 0.068, 0.042, 0.046, boneMat);
    ulnaShaft.position.set(-0.065, 0.02, -0.02);
    ulnaShaft.rotation.z = -0.02;
    forearmPivot.add(ulnaShaft);

    const olecranon = new THREE.Mesh(new THREE.SphereGeometry(0.078, 16, 14), boneMat);
    olecranon.scale.set(0.85, 1.2, 1.0);
    olecranon.position.set(-0.065, 0.05, -0.045);
    forearmPivot.add(olecranon);

    const radiusHead = new THREE.Mesh(
      new THREE.CylinderGeometry(0.065, 0.062, 0.055, 18),
      boneMat
    );
    radiusHead.position.set(0.085, -0.04, 0.01);
    forearmPivot.add(radiusHead);

    const radiusShaft = createLongBoneMesh(FOREARM_LEN - 0.04, 0.054, 0.044, 0.082, boneMat);
    radiusShaft.position.set(0.085, -0.06, 0.01);
    radiusShaft.rotation.z = 0.025;
    forearmPivot.add(radiusShaft);

    const forearmSoftGroup = new THREE.Group();
    forearmPivot.add(forearmSoftGroup);
    const forearmSleeve = new THREE.Mesh(
      new THREE.CylinderGeometry(0.21, 0.145, FOREARM_LEN * 0.96, 24),
      softTissueMat
    );
    forearmSleeve.scale.set(1.05, 1, 0.78);
    forearmSleeve.position.set(0.01, -FOREARM_LEN * 0.5, 0);
    forearmSoftGroup.add(forearmSleeve);

    const handGroup = new THREE.Group();
    handGroup.position.set(0.01, -FOREARM_LEN - 0.02, 0);
    forearmPivot.add(handGroup);

    const wristGizmo = createXyzTriadGizmo(
      0.22,
      axisRedMat,
      axisGreenMat,
      axisBlueMat,
      axisCoreMat
    );
    wristGizmo.position.set(0.01, -0.04, 0.02);
    handGroup.add(wristGizmo);

    const { handBones: armHandBones, handSoft: armHandSoft } = buildHandSkeleton(
      boneMat,
      softTissueMat
    );
    handGroup.add(armHandBones);

    const handSoftGroup = new THREE.Group();
    handSoftGroup.add(armHandSoft);
    handGroup.add(handSoftGroup);

    const impingementRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.13, 0.018, 12, 32),
      impingementMat
    );
    impingementRing.position.set(-0.06, -0.22, 0);
    impingementRing.visible = false;
    scapulaGroup.add(impingementRing);

    // =========================================================
    // 2. KNEE ASSEMBLY
    // =========================================================
    const kneeAssembly = new THREE.Group();
    digitalTwinRoot.add(kneeAssembly);

    const femurGroup = new THREE.Group();
    femurGroup.position.set(0, 0.12, 0);
    kneeAssembly.add(femurGroup);

    const femurShaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.18, 0.92, 24),
      boneMat
    );
    femurShaft.position.set(0, 0.56, 0);
    femurShaft.castShadow = true;
    femurGroup.add(femurShaft);

    const medialCondyle = new THREE.Mesh(new THREE.SphereGeometry(0.21, 24, 20), boneMat);
    medialCondyle.scale.set(0.9, 0.95, 1.18);
    medialCondyle.position.set(-0.15, 0.06, -0.03);
    femurGroup.add(medialCondyle);

    const lateralCondyle = new THREE.Mesh(new THREE.SphereGeometry(0.21, 24, 20), boneMat);
    lateralCondyle.scale.set(0.9, 0.95, 1.18);
    lateralCondyle.position.set(0.15, 0.06, -0.03);
    femurGroup.add(lateralCondyle);

    const femoralImplantGroup = new THREE.Group();
    femurGroup.add(femoralImplantGroup);

    const femShieldGeo = new THREE.TorusGeometry(0.18, 0.095, 16, 28, Math.PI * 1.15);
    const femCondyleMed = new THREE.Mesh(femShieldGeo, cocrPolishMat);
    femCondyleMed.rotation.y = Math.PI / 2;
    femCondyleMed.rotation.z = -Math.PI * 0.65;
    femCondyleMed.position.set(-0.14, 0.06, -0.02);
    femoralImplantGroup.add(femCondyleMed);

    const femCondyleLat = new THREE.Mesh(femShieldGeo, cocrPolishMat);
    femCondyleLat.rotation.y = Math.PI / 2;
    femCondyleLat.rotation.z = -Math.PI * 0.65;
    femCondyleLat.position.set(0.14, 0.06, -0.02);
    femoralImplantGroup.add(femCondyleLat);

    const femTrochlea = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.24, 0.12), cocrPolishMat);
    femTrochlea.position.set(0, 0.12, 0.11);
    femoralImplantGroup.add(femTrochlea);

    const tibiaPivot = new THREE.Group();
    tibiaPivot.position.set(0, -0.06, 0);
    kneeAssembly.add(tibiaPivot);

    const tibiaPlateau = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.22, 0.18, 28), boneMat);
    tibiaPlateau.scale.set(1.0, 1.0, 0.78);
    tibiaPlateau.position.set(0, -0.14, 0);
    tibiaPlateau.castShadow = true;
    tibiaPivot.add(tibiaPlateau);

    const tibiaShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.11, 0.92, 24), boneMat);
    tibiaShaft.position.set(0, -0.68, 0);
    tibiaShaft.castShadow = true;
    tibiaPivot.add(tibiaShaft);

    const tibialImplantGroup = new THREE.Group();
    tibiaPivot.add(tibialImplantGroup);

    const polySpacer = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.28, 0.065, 28), polyMat);
    polySpacer.scale.set(1.0, 1.0, 0.76);
    polySpacer.position.set(0, 0.01, 0);
    tibialImplantGroup.add(polySpacer);

    const tibialTray = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.29, 0.035, 28), titaniumMat);
    tibialTray.scale.set(1.0, 1.0, 0.76);
    tibialTray.position.set(0, -0.04, 0);
    tibialImplantGroup.add(tibialTray);

    const tibialKeel = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.032, 0.34, 12), titaniumMat);
    tibialKeel.position.set(0, -0.22, 0);
    tibialImplantGroup.add(tibialKeel);

    // =========================================================
    // 3. FOREARM + HAND DUAL ANODIZED TITANIUM PLATE ORIF ASSEMBLY
    // =========================================================
    const forearmOrifAssembly = new THREE.Group();
    digitalTwinRoot.add(forearmOrifAssembly);

    // Proximal Forearm Shafts (semi-translucent X-ray cortex so internal screws shine clearly)
    const orifProxUlna = createLongBoneMesh(0.68, 0.082, 0.052, 0.048, forearmCortexMat);
    orifProxUlna.position.set(-0.1, 0.62, 0);
    forearmOrifAssembly.add(orifProxUlna);

    const orifProxRadius = createLongBoneMesh(0.68, 0.066, 0.052, 0.054, forearmCortexMat);
    orifProxRadius.position.set(0.11, 0.6, 0);
    forearmOrifAssembly.add(orifProxRadius);

    // Distal Forearm & Articulated Hand Pivot (rotates/reduces cleanly)
    const orifDistalFragmentPivot = new THREE.Group();
    orifDistalFragmentPivot.position.set(0, -0.06, 0);
    forearmOrifAssembly.add(orifDistalFragmentPivot);

    const orifDistalUlna = createLongBoneMesh(0.64, 0.048, 0.046, 0.062, forearmCortexMat);
    orifDistalUlna.position.set(-0.1, 0, 0);
    orifDistalFragmentPivot.add(orifDistalUlna);

    // Flared Distal Radius Metaphysis & Styloid
    const distalRadiusPts = [
      new THREE.Vector2(0, 0.02),
      new THREE.Vector2(0.054, 0),
      new THREE.Vector2(0.056, -0.24),
      new THREE.Vector2(0.072, -0.44),
      new THREE.Vector2(0.118, -0.58),
      new THREE.Vector2(0.112, -0.64),
      new THREE.Vector2(0, -0.65),
    ];
    const orifDistalRadius = new THREE.Mesh(
      new THREE.LatheGeometry(distalRadiusPts, 20),
      forearmCortexMat
    );
    orifDistalRadius.scale.set(1.12, 1, 0.78);
    orifDistalRadius.position.set(0.11, 0, 0);
    orifDistalFragmentPivot.add(orifDistalRadius);

    // Full Articulated Hand Skeleton (8 Carpals + 5 Metacarpals + 14 Phalanges) in Crisp Solid Ivory
    const orifHandPivot = new THREE.Group();
    orifHandPivot.position.set(0.01, -0.68, 0);
    orifDistalFragmentPivot.add(orifHandPivot);
    const { handBones: orifHandBones } = buildHandSkeleton(boneMat);
    orifHandBones.scale.setScalar(1.12);
    orifHandPivot.add(orifHandBones);

    // Anodized Cobalt-Blue Distal Radius Volar T-Plate + Silver Locking Screws
    const radiusTPlateGroup = new THREE.Group();
    radiusTPlateGroup.position.set(0.11, -0.42, 0.082);
    forearmOrifAssembly.add(radiusTPlateGroup);

    const tPlateShape = new THREE.Shape();
    tPlateShape.moveTo(-0.032, 0.24);
    tPlateShape.quadraticCurveTo(0, 0.26, 0.032, 0.24);
    tPlateShape.lineTo(0.034, -0.05);
    tPlateShape.quadraticCurveTo(0.045, -0.09, 0.088, -0.105);
    tPlateShape.quadraticCurveTo(0.105, -0.125, 0.082, -0.155);
    tPlateShape.lineTo(-0.082, -0.155);
    tPlateShape.quadraticCurveTo(-0.105, -0.125, -0.088, -0.105);
    tPlateShape.quadraticCurveTo(-0.045, -0.09, -0.034, -0.05);
    tPlateShape.closePath();

    const tPlateMesh = new THREE.Mesh(
      new THREE.ExtrudeGeometry(tPlateShape, {
        depth: 0.016,
        bevelEnabled: true,
        bevelThickness: 0.005,
        bevelSize: 0.004,
        bevelSegments: 2,
      }),
      anodizedBlueMat
    );
    tPlateMesh.castShadow = true;
    radiusTPlateGroup.add(tPlateMesh);

    const tPlateScrewCoords: [number, number][] = [
      [-0.055, -0.126],
      [0, -0.128],
      [0.055, -0.126],
      [0, -0.055],
      [0, 0.035],
      [0, 0.125],
      [0, 0.205],
    ];
    for (const [sx, sy] of tPlateScrewCoords) {
      const collar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.016, 0.014, 0.022, 14),
        cocrPolishMat
      );
      collar.rotation.x = Math.PI / 2;
      collar.position.set(sx, sy, 0.014);
      radiusTPlateGroup.add(collar);

      const shaft = new THREE.Mesh(
        new THREE.CylinderGeometry(0.01, 0.008, 0.15, 10),
        titaniumMat
      );
      shaft.rotation.x = Math.PI / 2;
      shaft.position.set(sx, sy, -0.072);
      radiusTPlateGroup.add(shaft);
    }

    // Anodized Cobalt-Blue Ulnar Shaft Locking Compression Plate (LCP) + Bicortical Screws
    const lcpPlateGroup = new THREE.Group();
    lcpPlateGroup.position.set(-0.11, 0.14, 0.054);
    forearmOrifAssembly.add(lcpPlateGroup);

    const ulnaPlateShape = new THREE.Shape();
    ulnaPlateShape.moveTo(-0.026, 0.3);
    ulnaPlateShape.quadraticCurveTo(0, 0.33, 0.026, 0.3);
    ulnaPlateShape.lineTo(0.026, -0.3);
    ulnaPlateShape.quadraticCurveTo(0, -0.33, -0.026, -0.3);
    ulnaPlateShape.closePath();

    const plateBody = new THREE.Mesh(
      new THREE.ExtrudeGeometry(ulnaPlateShape, {
        depth: 0.016,
        bevelEnabled: true,
        bevelThickness: 0.004,
        bevelSize: 0.003,
        bevelSegments: 2,
      }),
      anodizedBlueMat
    );
    plateBody.castShadow = true;
    lcpPlateGroup.add(plateBody);

    for (let sIdx = 0; sIdx < 5; sIdx++) {
      const sy = -0.23 + sIdx * 0.115;
      const screwHead = new THREE.Mesh(
        new THREE.CylinderGeometry(0.015, 0.013, 0.022, 14),
        cocrPolishMat
      );
      screwHead.rotation.x = Math.PI / 2;
      screwHead.position.set(0, sy, 0.014);
      lcpPlateGroup.add(screwHead);

      const screw = new THREE.Mesh(
        new THREE.CylinderGeometry(0.01, 0.008, 0.13, 10),
        titaniumMat
      );
      screw.rotation.x = Math.PI / 2;
      screw.position.set(0, sy, -0.062);
      lcpPlateGroup.add(screw);
    }

    // Secondary Lateral Plate for Bicolumnar Distal Humerus ORIF
    const secondaryPlateGroup = new THREE.Group();
    secondaryPlateGroup.position.set(0.17, 0.72, 0);
    forearmOrifAssembly.add(secondaryPlateGroup);
    const secPlate = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.68, 0.065), anodizedBlueMat);
    secondaryPlateGroup.add(secPlate);
    for (let sIdx = 0; sIdx < 4; sIdx++) {
      const sy = -0.24 + sIdx * 0.16;
      const screw = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.01, 0.18, 10), cocrPolishMat);
      screw.rotation.z = Math.PI / 2;
      screw.position.set(-0.09, sy, 0);
      secondaryPlateGroup.add(screw);
    }

    // Soft-Tissue Shell for Forearm ORIF
    const orifSoftShell = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.18, 1.5, 24),
      softTissueMat
    );
    orifSoftShell.position.set(0, 0.02, 0);
    forearmOrifAssembly.add(orifSoftShell);

    // =========================================================
    // 4. CERVICAL SPINE PLATE & POSTERIOR ROD FIXATION ASSEMBLY
    // =========================================================
    const spineAssembly = new THREE.Group();
    digitalTwinRoot.add(spineAssembly);

    for (let v = 0; v < 5; v++) {
      const vy = 0.62 - v * 0.31;
      const vertBody = new THREE.Mesh(
        new THREE.CylinderGeometry(0.19, 0.2, 0.22, 20),
        boneMat
      );
      vertBody.scale.set(1.1, 1, 0.92);
      vertBody.position.set(0, vy, 0.08);
      vertBody.castShadow = true;
      spineAssembly.add(vertBody);

      // Spinous Process posteriorly
      const spinous = new THREE.Mesh(
        new THREE.BoxGeometry(0.07, 0.11, 0.26),
        boneMat
      );
      spinous.position.set(0, vy - 0.04, -0.18);
      spinous.rotation.x = 0.3;
      spineAssembly.add(spinous);

      if (v < 4) {
        const disc = new THREE.Mesh(
          new THREE.CylinderGeometry(0.175, 0.175, 0.065, 20),
          polyMat
        );
        disc.position.set(0, vy - 0.15, 0.08);
        spineAssembly.add(disc);
      }
    }

    // Anterior Cervical Titanium Plate + Screws
    const spinePlateGroup = new THREE.Group();
    spinePlateGroup.position.set(0, 0.14, 0.29);
    spineAssembly.add(spinePlateGroup);

    const antPlate = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.72, 0.028), cocrPolishMat);
    spinePlateGroup.add(antPlate);

    for (let r = 0; r < 3; r++) {
      const sy = 0.26 - r * 0.26;
      for (const sx of [-0.045, 0.045]) {
        const antScrew = new THREE.Mesh(
          new THREE.CylinderGeometry(0.016, 0.012, 0.22, 10),
          titaniumMat
        );
        antScrew.rotation.x = Math.PI / 2;
        antScrew.position.set(sx, sy, -0.11);
        spinePlateGroup.add(antScrew);
      }
    }

    // Posterior Lateral Mass Rod & Screws
    const postRod = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.88, 12), cocrPolishMat);
    postRod.position.set(0.11, 0.06, -0.12);
    spineAssembly.add(postRod);

    // =========================================================
    // 5. ANATOMICAL LANDMARKS & CT SLICE PLANE
    // =========================================================
    const landmarksGroup = new THREE.Group();
    digitalTwinRoot.add(landmarksGroup);

    const landmarkMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee });
    const landmarkNodes: THREE.Mesh[] = [];
    for (let i = 0; i < 6; i++) {
      const marker = new THREE.Mesh(new THREE.SphereGeometry(0.026, 14, 14), landmarkMat);
      landmarksGroup.add(marker);
      landmarkNodes.push(marker);
    }

    const axisGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-1.1, 0.02, 0),
      new THREE.Vector3(0.6, 0.02, 0),
    ]);
    const axisLine = new THREE.Line(
      axisGeo,
      new THREE.LineDashedMaterial({ color: 0x06b6d4, dashSize: 0.06, gapSize: 0.04 })
    );
    axisLine.computeLineDistances();
    landmarksGroup.add(axisLine);

    const slicePlaneGroup = new THREE.Group();
    const slicePlaneMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(2.4, 2.4),
      new THREE.MeshBasicMaterial({
        color: 0x06b6d4,
        transparent: true,
        opacity: 0.08,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    slicePlaneMesh.rotation.x = Math.PI / 2;
    slicePlaneGroup.add(slicePlaneMesh);

    const sliceBorder = new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(-1.2, 0, -1.2),
        new THREE.Vector3(1.2, 0, -1.2),
        new THREE.Vector3(1.2, 0, 1.2),
        new THREE.Vector3(-1.2, 0, 1.2),
      ]),
      new THREE.LineBasicMaterial({ color: 0x0891b2, transparent: true, opacity: 0.5 })
    );
    slicePlaneGroup.add(sliceBorder);
    digitalTwinRoot.add(slicePlaneGroup);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(260, entry.contentRect.width);
        const h = Math.max(260, entry.contentRect.height);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
      }
    });
    resizeObserver.observe(container);

    const cur = {
      abduction: 28,
      flexion: 14,
      rotation: 0,
      elbowFlexion: 18,
      explode: 0,
      version: 0,
      inclination: 0,
      offset: 0,
      resection: 0,
    };

    const clock = new THREE.Clock();
    let frameId = 0;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (st === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      const delta = Math.min(0.05, clock.getDelta());
      const elapsed = clock.getElapsedTime();
      const s = stateRef.current;

      const jt = s.analysis.jointType;
      const shoulderMode = jt === 'shoulder';
      const kneeMode = jt === 'knee';
      const forearmMode = jt === 'forearm';
      const spineMode = jt === 'spine';

      const flip = shoulderMode && s.analysis.laterality === 'Left' ? -1 : 1;
      const baseScale = s.shiftTransform ? s.shiftTransform.zoom : 1;
      digitalTwinRoot.scale.set(flip * baseScale, baseScale, baseScale);

      if (s.shiftTransform) {
        digitalTwinRoot.position.set(
          s.shiftTransform.shiftX * 0.008,
          -s.shiftTransform.shiftY * 0.008,
          0
        );
        digitalTwinRoot.rotation.z = THREE.MathUtils.degToRad(s.shiftTransform.tiltDeg);
      } else {
        digitalTwinRoot.position.set(0, 0, 0);
        digitalTwinRoot.rotation.z = 0;
      }

      shoulderAssembly.visible = shoulderMode;
      kneeAssembly.visible = kneeMode;
      forearmOrifAssembly.visible = forearmMode;
      spineAssembly.visible = spineMode;

      contactPlane.visible = !s.transparentOverlay;
      contactPlane.position.y = shoulderMode ? -3.15 : -1.38;
      cadGridGroup.visible = !s.transparentOverlay;
      cadGridGroup.position.y = shoulderMode ? -3.17 : -1.4;

      if (s.kinematics.autoSimulate && s.onKinematicsChange) {
        const sweepAbd = shoulderMode ? Math.round(68 + Math.sin(elapsed * 1.1) * 58) : 0;
        const sweepFlex = Math.round(55 + Math.cos(elapsed * 0.9) * 52);
        const sweepRot = Math.round(Math.sin(elapsed * 0.7) * 35);
        const sweepElbow = shoulderMode ? Math.round(32 + Math.sin(elapsed * 1.0) * 24) : 0;
        cur.abduction = THREE.MathUtils.damp(cur.abduction, sweepAbd, 7, delta);
        cur.flexion = THREE.MathUtils.damp(cur.flexion, sweepFlex, 7, delta);
        cur.rotation = THREE.MathUtils.damp(cur.rotation, sweepRot, 7, delta);
        cur.elbowFlexion = THREE.MathUtils.damp(cur.elbowFlexion, sweepElbow, 7, delta);
      } else {
        cur.abduction = THREE.MathUtils.damp(cur.abduction, s.kinematics.abductionDeg, 9, delta);
        cur.flexion = THREE.MathUtils.damp(cur.flexion, s.kinematics.flexionDeg, 9, delta);
        cur.rotation = THREE.MathUtils.damp(cur.rotation, s.kinematics.rotationDeg, 9, delta);
        cur.elbowFlexion = THREE.MathUtils.damp(
          cur.elbowFlexion,
          s.kinematics.elbowFlexionDeg ?? 18,
          9,
          delta
        );
      }

      cur.explode = THREE.MathUtils.damp(cur.explode, s.kinematics.explodedFactor, 8, delta);
      cur.version = THREE.MathUtils.damp(cur.version, s.placement.versionDeg, 10, delta);
      cur.inclination = THREE.MathUtils.damp(cur.inclination, s.placement.inclinationDeg, 10, delta);
      cur.offset = THREE.MathUtils.damp(cur.offset, s.placement.offsetMm, 10, delta);
      cur.resection = THREE.MathUtils.damp(cur.resection, s.placement.resectionMm, 10, delta);

      boneMat.transparent = s.xrayBone;
      boneMat.opacity = s.xrayBone ? 0.34 : 1.0;
      boneMat.depthWrite = !s.xrayBone;
      forearmCortexMat.opacity = s.xrayBone ? 0.24 : 0.42;

      landmarksGroup.visible = s.showLandmarks;
      slicePlaneGroup.visible = s.showSlicePlane;
      elbowGizmo.visible = s.showLandmarks;
      wristGizmo.visible = s.showLandmarks;
      shoulderTriadGizmo.visible = s.showLandmarks;
      clavicleTriadGizmo.visible = s.showLandmarks;

      softTissueGroup.visible = s.showSoftTissue;
      upperArmSoftGroup.visible = s.showSoftTissue;
      forearmSoftGroup.visible = s.showSoftTissue;
      handSoftGroup.visible = s.showSoftTissue;
      orifSoftShell.visible = s.showSoftTissue && !forearmMode;

      if (shoulderMode) {
        const isReverse = s.implantId === 'shoulder-reverse-lateralized';
        const isStemless = s.implantId === 'shoulder-anatomic-stemless';
        const isResurfacing = s.implantId === 'shoulder-resurfacing';

        glenoidBaseplate.visible = !isResurfacing;
        glenoidCentralPeg.visible = !isResurfacing;
        glenoidPolyInsert.visible = !isReverse && !isResurfacing;
        glenosphereMesh.visible = isReverse;

        humStemMesh.visible = !isStemless && !isResurfacing;
        stemlessCage.visible = isStemless || isResurfacing;
        prostheticHead.visible = !isReverse;
        reversePolyCup.visible = isReverse;
        nativeHumeralHead.visible = cur.explode > 0.15 || s.xrayBone;

        const verRad = THREE.MathUtils.degToRad(cur.version);
        const incRad = THREE.MathUtils.degToRad(cur.inclination);
        const latShift = cur.offset * 0.014;
        const sizeScale = s.placement.sizeMm / 44;

        glenoidVaultPivot.rotation.set(0, verRad, incRad);
        glenoidImplantGroup.position.set(0.05 + cur.explode * 0.34 + latShift, 0, 0);
        glenoidImplantGroup.scale.setScalar(sizeScale);

        humerusJointPivot.position.set(
          0.24 + cur.explode * 0.42 + latShift + cur.resection * 0.008,
          0.02,
          0
        );
        humerusJointPivot.rotation.set(
          THREE.MathUtils.degToRad(cur.flexion * 0.72),
          THREE.MathUtils.degToRad(cur.rotation * 0.65),
          THREE.MathUtils.degToRad(cur.abduction * 0.78)
        );

        forearmPivot.rotation.set(
          -THREE.MathUtils.degToRad(cur.elbowFlexion),
          0,
          THREE.MathUtils.degToRad(cur.elbowFlexion * 0.12)
        );

        humeralImplantGroup.position.set(-cur.explode * 0.24, cur.explode * 0.22, 0);
        humeralImplantGroup.scale.setScalar(sizeScale);

        if (s.postOpOverlay) {
          glenoidGhost.visible = true;
          glenoidGhost.rotation.set(
            0,
            THREE.MathUtils.degToRad(s.postOpOverlay.achievedVersionDeg),
            THREE.MathUtils.degToRad(s.postOpOverlay.achievedInclinationDeg)
          );
          glenoidGhost.position.set(0.05 + s.postOpOverlay.achievedOffsetMm * 0.014, 0, 0);
        } else {
          glenoidGhost.visible = false;
        }

        impingementRing.visible = s.biomechanics.impingementRisk !== 'None';
        if (impingementRing.visible) {
          const pulseScale = 1 + Math.sin(elapsed * 6) * 0.12;
          impingementRing.scale.setScalar(pulseScale);
        }

        if (landmarkNodes.length >= 6) {
          landmarkNodes[0].position.set(-0.14, 0.02, 0);
          landmarkNodes[1].position.set(-0.92, 0.2, 0);
          landmarkNodes[2].position.set(0.22, 0.45, 0.07);
          landmarkNodes[3].position.set(0.02, 0.23, 0.33);
          landmarkNodes[4].position.set(0.38, 0.08, 0);
          landmarkNodes[5].position.set(-0.78, 0.48, 0.22);
        }
      } else if (kneeMode) {
        const isUka = s.implantId === 'knee-uka-medial';
        femCondyleLat.visible = !isUka;
        femTrochlea.visible = !isUka;

        const sizeScale = s.placement.sizeMm / 66;
        femoralImplantGroup.scale.setScalar(sizeScale);
        tibialImplantGroup.scale.setScalar(sizeScale);

        femurGroup.position.set(0, 0.12 + cur.explode * 0.32, 0);
        femoralImplantGroup.position.set(0, -cur.explode * 0.16, 0);
        femoralImplantGroup.rotation.set(
          THREE.MathUtils.degToRad(cur.inclination * 0.5),
          THREE.MathUtils.degToRad(cur.version * 0.7),
          THREE.MathUtils.degToRad(s.placement.stemVarusValgusDeg)
        );

        tibiaPivot.position.set(0, -0.06 - cur.explode * 0.25, 0);
        tibiaPivot.rotation.set(
          THREE.MathUtils.degToRad(cur.flexion * 0.85),
          THREE.MathUtils.degToRad(cur.rotation * 0.35),
          0
        );
        tibialImplantGroup.position.set(0, cur.explode * 0.18 + cur.resection * 0.01, 0);

        if (landmarkNodes.length >= 6) {
          landmarkNodes[0].position.set(0, 0.06, 0);
          landmarkNodes[1].position.set(-0.18, 0.05, 0);
          landmarkNodes[2].position.set(0.18, 0.05, 0);
          landmarkNodes[3].position.set(0, -0.06, 0.16);
          landmarkNodes[4].position.set(0, 0.85, 0);
          landmarkNodes[5].position.set(0, -0.85, 0);
        }
      } else if (forearmMode) {
        const isDistalHumerus = s.implantId === 'humerus-distal-orif';
        secondaryPlateGroup.visible = isDistalHumerus;
        const sizeScale = Math.max(0.7, Math.min(1.35, s.placement.sizeMm / 88));

        radiusTPlateGroup.position.set(
          0.11 + cur.offset * 0.008,
          -0.42 + cur.resection * 0.012,
          0.082 + cur.explode * 0.34
        );
        radiusTPlateGroup.scale.setScalar(sizeScale);
        radiusTPlateGroup.rotation.set(
          THREE.MathUtils.degToRad(cur.inclination * 0.45),
          THREE.MathUtils.degToRad(cur.version * 0.45),
          0
        );

        lcpPlateGroup.position.set(
          -0.11 - cur.explode * 0.14,
          0.14 + cur.resection * 0.012,
          0.054 + cur.explode * 0.28
        );
        lcpPlateGroup.scale.setScalar(sizeScale);

        orifDistalFragmentPivot.position.set(
          cur.offset * 0.012,
          -0.06 - cur.explode * 0.12,
          0
        );
        orifDistalFragmentPivot.rotation.set(
          THREE.MathUtils.degToRad(cur.inclination * 0.35),
          THREE.MathUtils.degToRad(cur.rotation * 0.45 + cur.version * 0.5),
          THREE.MathUtils.degToRad(s.placement.stemVarusValgusDeg)
        );

        orifHandPivot.rotation.x = THREE.MathUtils.degToRad(cur.flexion * 0.42);

        if (landmarkNodes.length >= 6) {
          landmarkNodes[0].position.set(0.11, -0.54, 0.08);
          landmarkNodes[1].position.set(-0.11, 0.14, 0.05);
          landmarkNodes[2].position.set(0.11, -0.22, 0.08);
          landmarkNodes[3].position.set(-0.11, 0.38, 0.05);
          landmarkNodes[4].position.set(0.01, -0.68, 0.02);
          landmarkNodes[5].position.set(0.02, -1.02, 0.02);
        }
      } else if (spineMode) {
        spinePlateGroup.position.set(
          cur.offset * 0.012,
          0.14,
          0.29 + cur.explode * 0.35
        );
        spinePlateGroup.rotation.set(
          THREE.MathUtils.degToRad(cur.inclination * 0.4),
          THREE.MathUtils.degToRad(cur.version * 0.4),
          0
        );
        spinePlateGroup.scale.y = Math.max(0.7, Math.min(1.35, s.placement.sizeMm / 38));

        if (landmarkNodes.length >= 6) {
          landmarkNodes[0].position.set(0, 0.62, 0.08);
          landmarkNodes[1].position.set(0, 0.31, 0.08);
          landmarkNodes[2].position.set(0, 0, 0.08);
          landmarkNodes[3].position.set(0, -0.31, 0.08);
          landmarkNodes[4].position.set(0, 0.14, 0.31);
          landmarkNodes[5].position.set(0.11, 0.06, -0.12);
        }
      }

      if (s.cameraTransitionActive) {
        camera.position.lerp(s.targetCamPos, 1 - Math.exp(-7 * delta));
        controls.target.lerp(s.targetCamLook, 1 - Math.exp(-7 * delta));
        if (camera.position.distanceTo(s.targetCamPos) < 0.02) {
          s.cameraTransitionActive = false;
        }
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    tick();

    return () => {
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      canvas.removeEventListener('webglcontextlost', handleContextLost);
      canvas.removeEventListener('webglcontextrestored', handleContextRestored);
      controls.dispose();
      envTex.dispose();
      boneTex.dispose();
      shadowTex.dispose();
      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry?.dispose();
          if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
          else m.material?.dispose();
        }
      });
      renderer.dispose();
      if (canvas.parentElement === container) {
        container.removeChild(canvas);
      }
    };
  }, []);

  const cameraButtons: { id: CameraPreset; label: string }[] = isShoulder
    ? [
        { id: 'fullarm', label: 'Full Arm' },
        { id: 'ap', label: 'Shoulder AP' },
        { id: 'axial', label: 'Axial' },
        { id: 'lateral', label: 'Lateral' },
        { id: 'enface', label: 'En-Face' },
      ]
    : [
        { id: 'ap', label: 'AP' },
        { id: 'axial', label: 'Axial' },
        { id: 'lateral', label: 'Lateral' },
        { id: 'enface', label: isForearm ? 'Oblique' : 'Condylar' },
      ];

  const assemblyLabel = isShoulder
    ? 'Full Arm & Shoulder'
    : isForearm
    ? 'Forearm / Elbow ORIF'
    : isSpine
    ? 'Cervical Spine Fixation'
    : 'Knee';

  return (
    <div
      className={`relative w-full h-full ${
        compactHud ? 'min-h-[320px]' : 'min-h-[480px]'
      } ${
        transparentOverlay ? 'bg-transparent' : 'bg-[#070A11] rounded-lg border border-slate-800'
      } overflow-hidden select-none`}
    >
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {webglError && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#070A11] p-6 text-center z-20">
          <div className="max-w-sm space-y-2">
            <p className="text-sm font-semibold text-slate-200">3D Viewport Unavailable</p>
            <p className="text-xs text-slate-400">{webglError}</p>
          </div>
        </div>
      )}

      {!compactHud && (
        <div className="pointer-events-none absolute top-3 left-3 z-10 px-3 py-2 rounded-md bg-[#0B0F19]/90 border border-slate-800/90 space-y-0.5">
          <div className="flex items-center gap-2 text-xs font-mono text-slate-200 tabular-nums">
            <span>
              {analysis.laterality} {assemblyLabel} Assembly
            </span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span className="text-cyan-400">{analysis.pathologyClassification}</span>
          </div>
          <div className="flex items-center gap-2 text-[11px] font-mono text-slate-400 tabular-nums">
            <span>Size {placement.sizeMm} mm</span>
            <span aria-hidden="true">·</span>
            <span>
              Ver {placement.versionDeg > 0 ? `+${placement.versionDeg}` : placement.versionDeg}°
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Inc {placement.inclinationDeg > 0 ? `+${placement.inclinationDeg}` : placement.inclinationDeg}°
            </span>
            <span aria-hidden="true">·</span>
            <span
              className={
                biomechanics.impingementRisk === 'None'
                  ? 'text-emerald-400'
                  : biomechanics.impingementRisk === 'Borderline'
                  ? 'text-amber-400'
                  : 'text-rose-400'
              }
            >
              {biomechanics.impingementRisk === 'None'
                ? '● Clearance Nominal'
                : `▲ ${biomechanics.impingementRisk}`}
            </span>
          </div>
        </div>
      )}

      {!compactHud && (
        <div
          className={`absolute left-1/2 -translate-x-1/2 z-10 transition-transform duration-200 ${
            dockCollapsed ? 'bottom-0 translate-y-[calc(100%-32px)]' : 'bottom-3'
          }`}
        >
          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => setDockCollapsed((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1 text-[11px] font-mono text-slate-300 bg-[#0B0F19]/95 border border-b-0 border-slate-800 rounded-t-md hover:text-cyan-300 transition-colors whitespace-nowrap"
            >
              {dockCollapsed ? (
                <>
                  <ChevronUp className="w-3.5 h-3.5" /> Show Viewport Controls
                </>
              ) : (
                <>
                  <ChevronDown className="w-3.5 h-3.5" /> Hide Controls
                </>
              )}
            </button>
          </div>

          <div className="bg-[#0B0F19]/95 border border-slate-800 rounded-lg px-3 py-2 flex flex-wrap items-center justify-center gap-2 max-w-[92vw]">
            <div className="flex items-center gap-1 bg-[#07090E] p-0.5 rounded border border-slate-800">
              {cameraButtons.map((cam) => (
                <button
                  key={cam.id}
                  type="button"
                  onClick={() => triggerCameraPreset(cam.id)}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap ${
                    cameraPreset === cam.id
                      ? 'bg-cyan-500/20 text-cyan-300'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {cam.label}
                </button>
              ))}
            </div>

            <div className="h-4 w-px bg-slate-800 hidden sm:block" />

            {(isShoulder || isForearm) && (
              <button
                type="button"
                onClick={() => setShowSoftTissue((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium rounded border transition-colors whitespace-nowrap ${
                  showSoftTissue
                    ? 'border-cyan-500/50 bg-cyan-950/30 text-cyan-300'
                    : 'border-slate-800 bg-[#07090E] text-slate-400 hover:text-slate-200'
                }`}
              >
                Soft Tissue
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowLandmarks((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium rounded border transition-colors whitespace-nowrap ${
                showLandmarks
                  ? 'border-cyan-500/50 bg-cyan-950/30 text-cyan-300'
                  : 'border-slate-800 bg-[#07090E] text-slate-400 hover:text-slate-200'
              }`}
            >
              <Layers className="w-3 h-3" />
              Gizmos
            </button>

            <button
              type="button"
              onClick={() => setShowSlicePlane((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium rounded border transition-colors whitespace-nowrap ${
                showSlicePlane
                  ? 'border-cyan-500/50 bg-cyan-950/30 text-cyan-300'
                  : 'border-slate-800 bg-[#07090E] text-slate-400 hover:text-slate-200'
              }`}
            >
              CT Plane
            </button>

            <button
              type="button"
              onClick={() => setXrayBone((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium rounded border transition-colors whitespace-nowrap ${
                xrayBone
                  ? 'border-cyan-500/50 bg-cyan-950/30 text-cyan-300'
                  : 'border-slate-800 bg-[#07090E] text-slate-400 hover:text-slate-200'
              }`}
            >
              <Eye className="w-3 h-3" />
              X-Ray Bone
            </button>

            {onKinematicsChange && (
              <>
                <div className="h-4 w-px bg-slate-800 hidden sm:block" />
                <button
                  type="button"
                  onClick={() =>
                    onKinematicsChange((prev) => ({
                      ...prev,
                      autoSimulate: !prev.autoSimulate,
                    }))
                  }
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium rounded border transition-colors whitespace-nowrap ${
                    kinematics.autoSimulate
                      ? 'border-emerald-500/50 bg-emerald-950/30 text-emerald-300'
                      : 'border-slate-800 bg-[#07090E] text-slate-300 hover:text-white'
                  }`}
                >
                  {kinematics.autoSimulate ? (
                    <>
                      <Pause className="w-3 h-3" /> Pause ROM
                    </>
                  ) : (
                    <>
                      <Play className="w-3 h-3" /> Auto ROM
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onKinematicsChange((prev) => ({
                      ...prev,
                      abductionDeg: 28,
                      flexionDeg: 14,
                      rotationDeg: 0,
                      elbowFlexionDeg: 18,
                      explodedFactor: 0,
                      autoSimulate: false,
                    }))
                  }
                  className="inline-flex items-center gap-1 px-2 py-1 text-[11px] text-slate-400 hover:text-slate-100 rounded border border-slate-800 bg-[#07090E] whitespace-nowrap"
                  title="Reset joint pose"
                >
                  <RotateCcw className="w-3 h-3" />
                  Reset
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
