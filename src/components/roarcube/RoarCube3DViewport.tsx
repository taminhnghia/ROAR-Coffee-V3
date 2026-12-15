import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  CUBE_SKINS,
  DIR_VECTORS,
  type CubeBlockType,
  type CubeDir,
  type RoarCubeBlock,
} from '../../lib/roarCubeEngine';

export interface RoarCube3DViewportProps {
  blocks: RoarCubeBlock[];
  skinId: string;
  darkMode: boolean;
  hintBlockId: string | null;
  wandMode: boolean;
  onTapBlock: (blockId: string) => void;
  flyOutEvent: { id: string; dir: CubeDir; seq: number; portal?: boolean; goldRail?: boolean } | null;
  bumpEvent: { id: string; dir: CubeDir; seq: number } | null;
  crackEvent: { id: string; seq: number } | null;
  rotateEvent: { id: string; seq: number } | null;
  resetCameraSeq: number;
}

function detectSoftwareWebGL(): boolean {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) return true;
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    if (dbg) {
      const r = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '');
      if (/SwiftShader|llvmpipe|Software|Mesa/i.test(r)) return true;
    }
    return false;
  } catch {
    return false;
  }
}

function createRoundedBoxGeometry(size: number, radius: number, segments = 3): THREE.BufferGeometry {
  const s = size / 2 - radius;
  const shape = new THREE.Shape();
  shape.moveTo(-s, -s - radius);
  shape.lineTo(s, -s - radius);
  shape.quadraticCurveTo(s + radius, -s - radius, s + radius, -s);
  shape.lineTo(s + radius, s);
  shape.quadraticCurveTo(s + radius, s + radius, s, s + radius);
  shape.lineTo(-s, s + radius);
  shape.quadraticCurveTo(-s - radius, s + radius, -s - radius, s);
  shape.lineTo(-s - radius, -s);
  shape.quadraticCurveTo(-s - radius, -s - radius, -s, -s - radius);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: size - radius * 2,
    bevelEnabled: true,
    bevelSegments: segments,
    steps: 1,
    bevelSize: radius,
    bevelThickness: radius,
    curveSegments: segments,
  });
  geo.center();
  return geo;
}

function createFrostedFaceTexture(
  baseHex: string,
  arrowHex: string,
  rotationRad: number,
  blockType: CubeBlockType,
  isArrowFace: boolean,
  cracked: boolean,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Base frosted glass gradient
  const grad = ctx.createLinearGradient(0, 0, size, size);
  if (blockType === 'blocker') {
    grad.addColorStop(0, '#B91C1C');
    grad.addColorStop(1, '#7F1D1D');
  } else if (blockType === 'gold_rail') {
    grad.addColorStop(0, '#F5DFA4');
    grad.addColorStop(0.5, '#D4B062');
    grad.addColorStop(1, '#A47E32');
  } else if (blockType === 'portal') {
    grad.addColorStop(0, '#4C1D95');
    grad.addColorStop(1, '#2E1065');
  } else if (blockType === 'redirector') {
    grad.addColorStop(0, '#0F766E');
    grad.addColorStop(1, '#115E59');
  } else if (blockType === 'ice') {
    grad.addColorStop(0, '#E0F7FA');
    grad.addColorStop(1, '#A5D8E6');
  } else {
    grad.addColorStop(0, baseHex);
    grad.addColorStop(1, baseHex);
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle frosted glass micro-sheen & crisp rim
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fillRect(0, 0, size, 16);
  ctx.strokeStyle =
    blockType === 'gold_rail'
      ? 'rgba(255,244,210,0.9)'
      : blockType === 'blocker'
      ? 'rgba(254,202,202,0.75)'
      : blockType === 'portal'
      ? 'rgba(196,181,253,0.85)'
      : 'rgba(255,255,255,0.58)';
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, size - 20, size - 20);

  // Special mechanic visual motif
  if (blockType === 'gold_rail') {
    ctx.strokeStyle = 'rgba(72,46,8,0.45)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(28, 36);
    ctx.lineTo(size - 28, 36);
    ctx.moveTo(28, size - 36);
    ctx.lineTo(size - 28, size - 36);
    ctx.stroke();
  } else if (blockType === 'portal') {
    ctx.strokeStyle = '#DDD6FE';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, 74, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#A78BFA';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, 54, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Crisp ultra-clean thin directional arrow (as requested: "mũi tên nét mảnh sắc nét trên nền kính mờ")
  if (isArrowFace) {
    ctx.save();
    ctx.translate(size / 2, size / 2);
    ctx.rotate(rotationRad);

    const stroke =
      blockType === 'blocker'
        ? '#FEE2E2'
        : blockType === 'portal'
        ? '#F5F3FF'
        : blockType === 'redirector'
        ? '#CCFBF1'
        : blockType === 'gold_rail'
        ? '#3B250A'
        : blockType === 'ice'
        ? '#0E4A5C'
        : arrowHex;

    ctx.strokeStyle = stroke;
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Thin shaft + precision chevron head pointing UP (-Y on canvas)
    ctx.beginPath();
    ctx.moveTo(0, 62);
    ctx.lineTo(0, -56);
    ctx.moveTo(-40, -16);
    ctx.lineTo(0, -58);
    ctx.lineTo(40, -16);
    ctx.stroke();

    if (blockType === 'redirector') {
      // Curved redirector indicator arc
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(0, 22, 26, Math.PI * 0.1, Math.PI * 1.1);
      ctx.stroke();
    }
    ctx.restore();
  } else {
    // End cap subtle dot/ring
    ctx.fillStyle =
      blockType === 'blocker'
        ? 'rgba(254,226,226,0.45)'
        : blockType === 'portal'
        ? 'rgba(221,214,254,0.65)'
        : 'rgba(0,0,0,0.12)';
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, 14, 0, Math.PI * 2);
    ctx.fill();
  }

  // Ice crystalline frost / crack lines
  if (blockType === 'ice') {
    ctx.strokeStyle = cracked ? 'rgba(14,74,92,0.78)' : 'rgba(255,255,255,0.85)';
    ctx.lineWidth = cracked ? 6 : 4;
    ctx.beginPath();
    ctx.moveTo(28, 32);
    ctx.lineTo(106, 118);
    ctx.lineTo(74, 212);
    ctx.moveTo(210, 44);
    ctx.lineTo(138, 128);
    ctx.lineTo(222, 198);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy || 4);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Returns the 2D canvas arrow rotation for each of the 6 faces of BoxGeometry
 * so all 4 side faces point unmistakably along `dir`.
 * Box face indices: 0:+x, 1:-x, 2:+y, 3:-y, 4:+z, 5:-z
 */
function getFaceSpecsForDir(dir: CubeDir): Array<{ showArrow: boolean; rot: number }> {
  // Default arrow in texture points UP (local +V of UV = +Y on side faces, -Z on +Y face, +Z on -Y face)
  switch (dir) {
    case '+y':
      return [
        { showArrow: true, rot: 0 },
        { showArrow: true, rot: 0 },
        { showArrow: false, rot: 0 },
        { showArrow: false, rot: 0 },
        { showArrow: true, rot: 0 },
        { showArrow: true, rot: 0 },
      ];
    case '-y':
      return [
        { showArrow: true, rot: Math.PI },
        { showArrow: true, rot: Math.PI },
        { showArrow: false, rot: 0 },
        { showArrow: false, rot: 0 },
        { showArrow: true, rot: Math.PI },
        { showArrow: true, rot: Math.PI },
      ];
    case '+x':
      return [
        { showArrow: false, rot: 0 },
        { showArrow: false, rot: 0 },
        { showArrow: true, rot: Math.PI / 2 },
        { showArrow: true, rot: Math.PI / 2 },
        { showArrow: true, rot: Math.PI / 2 },
        { showArrow: true, rot: -Math.PI / 2 },
      ];
    case '-x':
      return [
        { showArrow: false, rot: 0 },
        { showArrow: false, rot: 0 },
        { showArrow: true, rot: -Math.PI / 2 },
        { showArrow: true, rot: -Math.PI / 2 },
        { showArrow: true, rot: -Math.PI / 2 },
        { showArrow: true, rot: Math.PI / 2 },
      ];
    case '+z':
      return [
        { showArrow: true, rot: -Math.PI / 2 },
        { showArrow: true, rot: Math.PI / 2 },
        { showArrow: true, rot: Math.PI },
        { showArrow: true, rot: 0 },
        { showArrow: false, rot: 0 },
        { showArrow: false, rot: 0 },
      ];
    case '-z':
      return [
        { showArrow: true, rot: Math.PI / 2 },
        { showArrow: true, rot: -Math.PI / 2 },
        { showArrow: true, rot: 0 },
        { showArrow: true, rot: Math.PI },
        { showArrow: false, rot: 0 },
        { showArrow: false, rot: 0 },
      ];
  }
}

interface FlyingMesh {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  portal: boolean;
}

interface BumpAnim {
  blockId: string;
  dx: number;
  dy: number;
  dz: number;
  t: number;
}

export const RoarCube3DViewport: React.FC<RoarCube3DViewportProps> = ({
  blocks,
  skinId,
  darkMode,
  hintBlockId,
  wandMode,
  onTapBlock,
  flyOutEvent,
  bumpEvent,
  crackEvent,
  rotateEvent,
  resetCameraSeq,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [contextLost, setContextLost] = useState(false);

  const onTapRef = useRef(onTapBlock);
  onTapRef.current = onTapBlock;

  const sceneRefs = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    renderer: THREE.WebGLRenderer;
    rootGroup: THREE.Group;
    meshMap: Map<string, THREE.Mesh>;
    basePosMap: Map<string, THREE.Vector3>;
    flying: FlyingMesh[];
    bumps: BumpAnim[];
    rotQuatTarget: THREE.Quaternion;
    rotQuatCurrent: THREE.Quaternion;
    targetDist: number;
    currentDist: number;
    maxAniso: number;
    isSoft: boolean;
    texCache: Map<string, THREE.CanvasTexture>;
    boxGeo: THREE.BoxGeometry;
    bevelGeo: THREE.BufferGeometry;
    hintRing: THREE.Mesh;
  } | null>(null);

  const skin = CUBE_SKINS.find((s) => s.id === skinId) || CUBE_SKINS[0];

  // Initialize Three.js WebGL scene once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoft = detectSoftwareWebGL();
    const width = Math.max(240, container.clientWidth);
    const height = Math.max(240, container.clientHeight);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoft,
      alpha: false,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSoft ? 1 : 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(darkMode ? skin.bgDark : skin.bgLight);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(0, 0, 8.6);

    // Warm ROAR Espresso studio lighting
    const hemi = new THREE.HemisphereLight('#FFF8EC', '#13261D', 0.85);
    scene.add(hemi);
    const keyLight = new THREE.DirectionalLight('#FFF5E1', 1.4);
    keyLight.position.set(6, 9, 8);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight('#C6A667', 0.85);
    rimLight.position.set(-7, -4, -6);
    scene.add(rimLight);

    const rootGroup = new THREE.Group();
    scene.add(rootGroup);

    const boxGeo = new THREE.BoxGeometry(0.92, 0.92, 0.92);
    const bevelGeo = createRoundedBoxGeometry(0.94, 0.09, 2);

    const hintRingGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.04, 1.04, 1.04));
    const hintRingMat = new THREE.LineBasicMaterial({ color: '#FACC15' });
    const hintRing = new THREE.LineSegments(hintRingGeo, hintRingMat) as unknown as THREE.Mesh;
    hintRing.visible = false;
    rootGroup.add(hintRing);

    const initEuler = new THREE.Euler(0.42, -0.58, 0, 'YXZ');
    const rotQuatTarget = new THREE.Quaternion().setFromEuler(initEuler);
    const rotQuatCurrent = rotQuatTarget.clone();

    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    sceneRefs.current = {
      scene,
      camera,
      renderer,
      rootGroup,
      meshMap: new Map(),
      basePosMap: new Map(),
      flying: [],
      bumps: [],
      rotQuatTarget,
      rotQuatCurrent,
      targetDist: 8.6,
      currentDist: 8.6,
      maxAniso,
      isSoft,
      texCache: new Map(),
      boxGeo,
      bevelGeo,
      hintRing,
    };

    // Scratch objects for zero-GC interaction & render loop
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    const qDeltaY = new THREE.Quaternion();
    const qDeltaX = new THREE.Quaternion();
    const axisY = new THREE.Vector3(0, 1, 0);
    const axisX = new THREE.Vector3(1, 0, 0);
    const rayTargets: THREE.Object3D[] = [];

    // Touch / Mouse orbit + tap detection
    let dragging = false;
    let movedDist = 0;
    let lastX = 0;
    let lastY = 0;
    let pinchDist = 0;
    const activePointers = new Map<number, { x: number; y: number }>();

    const onPointerDown = (e: PointerEvent) => {
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
      if (activePointers.size === 1) {
        dragging = true;
        movedDist = 0;
        lastX = e.clientX;
        lastY = e.clientY;
      } else if (activePointers.size === 2) {
        dragging = false;
        const pts = Array.from(activePointers.values());
        pinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!activePointers.has(e.pointerId)) return;
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const sr = sceneRefs.current;
      if (!sr) return;

      if (activePointers.size === 2) {
        const pts = Array.from(activePointers.values());
        const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        if (pinchDist > 0) {
          const delta = (pinchDist - d) * 0.02;
          sr.targetDist = Math.max(4.5, Math.min(15, sr.targetDist + delta));
        }
        pinchDist = d;
        return;
      }

      if (!dragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      movedDist += Math.hypot(dx, dy);
      lastX = e.clientX;
      lastY = e.clientY;

      qDeltaY.setFromAxisAngle(axisY, dx * 0.0085);
      qDeltaX.setFromAxisAngle(axisX, dy * 0.0085);
      sr.rotQuatTarget.premultiply(qDeltaY);
      sr.rotQuatTarget.premultiply(qDeltaX);
      sr.rotQuatTarget.normalize();
    };

    const onPointerUp = (e: PointerEvent) => {
      const wasSingleTap = activePointers.size === 1 && dragging && movedDist < 8;
      activePointers.delete(e.pointerId);
      if (activePointers.size === 0) {
        dragging = false;
        pinchDist = 0;
      }

      if (wasSingleTap && sceneRefs.current) {
        const sr = sceneRefs.current;
        const rect = renderer.domElement.getBoundingClientRect();
        pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointerNdc, sr.camera);
        rayTargets.length = 0;
        sr.meshMap.forEach((m) => rayTargets.push(m));
        const hits = raycaster.intersectObjects(rayTargets, false);
        if (hits.length > 0) {
          const blockId = String(hits[0].object.userData.blockId || '');
          if (blockId) onTapRef.current(blockId);
        }
      }
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      if (!sceneRefs.current) return;
      sceneRefs.current.targetDist = Math.max(4.5, Math.min(15, sceneRefs.current.targetDist + e.deltaY * 0.004));
    };

    const dom = renderer.domElement;
    dom.addEventListener('pointerdown', onPointerDown);
    dom.addEventListener('pointermove', onPointerMove);
    dom.addEventListener('pointerup', onPointerUp);
    dom.addEventListener('pointercancel', onPointerUp);
    dom.addEventListener('wheel', onWheel, { passive: false });

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => {
      setContextLost(false);
    };
    dom.addEventListener('webglcontextlost', onContextLost);
    dom.addEventListener('webglcontextrestored', onContextRestored);

    const resizeObs = new ResizeObserver(() => {
      if (!container || !sceneRefs.current) return;
      const w = Math.max(200, container.clientWidth);
      const h = Math.max(200, container.clientHeight);
      sceneRefs.current.camera.aspect = w / h;
      sceneRefs.current.camera.updateProjectionMatrix();
      sceneRefs.current.renderer.setSize(w, h);
    });
    resizeObs.observe(container);

    let disposed = false;
    let rafId = 0;
    let timeoutId = 0;
    let lastTime = performance.now();

    const afterDraw = (fn: () => void) => {
      if (disposed) return;
      if (isSoft) {
        timeoutId = window.setTimeout(fn, 18);
      } else {
        rafId = window.requestAnimationFrame(fn);
      }
    };

    const tick = () => {
      if (disposed || !sceneRefs.current) return;
      const sr = sceneRefs.current;
      const now = performance.now();
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      // Smooth orbit damping
      sr.rotQuatCurrent.slerp(sr.rotQuatTarget, Math.min(1, dt * 14));
      sr.rootGroup.quaternion.copy(sr.rotQuatCurrent);

      sr.currentDist += (sr.targetDist - sr.currentDist) * Math.min(1, dt * 12);
      sr.camera.position.z = sr.currentDist;

      // Update bump-back animations
      for (let i = sr.bumps.length - 1; i >= 0; i--) {
        const b = sr.bumps[i];
        b.t += dt * 7.5;
        const m = sr.meshMap.get(b.blockId);
        const base = sr.basePosMap.get(b.blockId);
        if (m && base) {
          if (b.t >= 1) {
            m.position.copy(base);
            sr.bumps.splice(i, 1);
          } else {
            const offset = Math.sin(b.t * Math.PI) * 0.24;
            m.position.set(base.x + b.dx * offset, base.y + b.dy * offset, base.z + b.dz * offset);
          }
        } else {
          sr.bumps.splice(i, 1);
        }
      }

      // Update fly-out blocks
      for (let i = sr.flying.length - 1; i >= 0; i--) {
        const f = sr.flying[i];
        f.life += dt;
        f.mesh.position.x += f.vx * dt;
        f.mesh.position.y += f.vy * dt;
        f.mesh.position.z += f.vz * dt;
        if (f.portal) {
          const s = Math.max(0.01, 1 - f.life * 3.4);
          f.mesh.scale.setScalar(s);
          f.mesh.rotation.y += dt * 14;
        } else {
          const s = Math.max(0.01, 1 - f.life * 1.6);
          f.mesh.scale.setScalar(s);
        }
        if (f.life >= 0.45) {
          sr.rootGroup.remove(f.mesh);
          if (Array.isArray(f.mesh.material)) {
            f.mesh.material.forEach((mt) => mt.dispose());
          } else {
            f.mesh.material.dispose();
          }
          sr.flying.splice(i, 1);
        }
      }

      // Subtle breathing highlight on hint ring
      if (sr.hintRing.visible) {
        const pulse = 1 + Math.sin(now * 0.008) * 0.04;
        sr.hintRing.scale.setScalar(pulse);
      }

      sr.renderer.render(sr.scene, sr.camera);
      afterDraw(tick);
    };

    tick();

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timeoutId);
      resizeObs.disconnect();
      dom.removeEventListener('pointerdown', onPointerDown);
      dom.removeEventListener('pointermove', onPointerMove);
      dom.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('pointercancel', onPointerUp);
      dom.removeEventListener('wheel', onWheel);
      dom.removeEventListener('webglcontextlost', onContextLost);
      dom.removeEventListener('webglcontextrestored', onContextRestored);

      const sr = sceneRefs.current;
      if (sr) {
        sr.texCache.forEach((tex) => tex.dispose());
        sr.texCache.clear();
        sr.meshMap.forEach((m) => {
          if (Array.isArray(m.material)) m.material.forEach((mt) => mt.dispose());
          else m.material.dispose();
        });
        sr.boxGeo.dispose();
        sr.bevelGeo.dispose();
      }
      envRT.dispose();
      renderer.dispose();
      sceneRefs.current = null;
    };
  }, []);

  // Update background when darkMode or skin changes
  useEffect(() => {
    const sr = sceneRefs.current;
    if (!sr) return;
    sr.scene.background = new THREE.Color(darkMode ? skin.bgDark : skin.bgLight);
  }, [darkMode, skin.bgDark, skin.bgLight]);

  // Reset camera framing
  useEffect(() => {
    const sr = sceneRefs.current;
    if (!sr) return;
    const initEuler = new THREE.Euler(0.42, -0.58, 0, 'YXZ');
    sr.rotQuatTarget.setFromEuler(initEuler);
    sr.targetDist = Math.max(7.2, Math.min(12, 5.5 + Math.cbrt(Math.max(8, blocks.length)) * 1.4));
  }, [resetCameraSeq]);

  // Rebuild/sync block meshes whenever blocks or skin change
  useEffect(() => {
    const sr = sceneRefs.current;
    if (!sr) return;

    const activeIds = new Set(blocks.map((b) => b.id));

    // Remove deleted blocks (if not already moved into flying list)
    for (const [id, mesh] of sr.meshMap.entries()) {
      if (!activeIds.has(id)) {
        sr.rootGroup.remove(mesh);
        if (Array.isArray(mesh.material)) mesh.material.forEach((mt) => mt.dispose());
        else mesh.material.dispose();
        sr.meshMap.delete(id);
        sr.basePosMap.delete(id);
      }
    }

    // Center centroid
    let cx = 0;
    let cy = 0;
    let cz = 0;
    if (blocks.length > 0) {
      for (const b of blocks) {
        cx += b.x;
        cy += b.y;
        cz += b.z;
      }
      cx /= blocks.length;
      cy /= blocks.length;
      cz /= blocks.length;
    }

    const spacing = 1.06;

    const getCachedTex = (
      baseHex: string,
      arrowHex: string,
      rot: number,
      type: CubeBlockType,
      isArrow: boolean,
      cracked: boolean
    ) => {
      const key = `${baseHex}|${arrowHex}|${rot.toFixed(2)}|${type}|${isArrow ? 1 : 0}|${cracked ? 1 : 0}`;
      let tex = sr.texCache.get(key);
      if (!tex) {
        tex = createFrostedFaceTexture(baseHex, arrowHex, rot, type, isArrow, cracked, sr.maxAniso);
        sr.texCache.set(key, tex);
      }
      return tex;
    };

    const buildMaterials = (b: RoarCubeBlock) => {
      const baseHex = skin.colors[b.paletteIndex % skin.colors.length];
      const cracked = b.type === 'ice' && b.hp === 1;
      const specs = getFaceSpecsForDir(b.dir);
      return specs.map((sp) => {
        const map = getCachedTex(baseHex, skin.arrowColor, sp.rot, b.type, sp.showArrow, cracked);
        if (sr.isSoft) {
          return new THREE.MeshStandardMaterial({
            map,
            roughness: b.type === 'gold_rail' ? 0.25 : 0.36,
            metalness: b.type === 'gold_rail' ? 0.45 : 0.08,
          });
        }
        return new THREE.MeshPhysicalMaterial({
          map,
          roughness: b.type === 'gold_rail' ? 0.22 : b.type === 'ice' ? 0.14 : 0.28,
          metalness: b.type === 'gold_rail' ? 0.42 : 0.04,
          clearcoat: 0.72,
          clearcoatRoughness: 0.2,
          reflectivity: 0.85,
        });
      });
    };

    for (const b of blocks) {
      const px = (b.x - cx) * spacing;
      const py = (b.y - cy) * spacing;
      const pz = (b.z - cz) * spacing;
      const existing = sr.meshMap.get(b.id);
      const sig = `${skin.id}|${b.dir}|${b.type}|${b.hp}`;

      if (!existing) {
        const mesh = new THREE.Mesh(sr.boxGeo, buildMaterials(b));
        mesh.position.set(px, py, pz);
        mesh.userData = { blockId: b.id, sig };
        sr.rootGroup.add(mesh);
        sr.meshMap.set(b.id, mesh);
        sr.basePosMap.set(b.id, new THREE.Vector3(px, py, pz));
      } else {
        const base = sr.basePosMap.get(b.id);
        if (base) base.set(px, py, pz);
        existing.position.set(px, py, pz);
        if (existing.userData.sig !== sig) {
          if (Array.isArray(existing.material)) existing.material.forEach((mt) => mt.dispose());
          existing.material = buildMaterials(b);
          existing.userData.sig = sig;
        }
      }
    }

    // Update hint ring position
    if (hintBlockId && sr.basePosMap.has(hintBlockId)) {
      const pos = sr.basePosMap.get(hintBlockId)!;
      sr.hintRing.position.copy(pos);
      sr.hintRing.visible = true;
    } else {
      sr.hintRing.visible = false;
    }
  }, [blocks, skin, hintBlockId, crackEvent?.seq, rotateEvent?.seq]);

  // Trigger fly-out animation
  useEffect(() => {
    if (!flyOutEvent || !sceneRefs.current) return;
    const sr = sceneRefs.current;
    const mesh = sr.meshMap.get(flyOutEvent.id);
    if (!mesh) return;
    sr.meshMap.delete(flyOutEvent.id);
    sr.basePosMap.delete(flyOutEvent.id);
    const [dx, dy, dz] = DIR_VECTORS[flyOutEvent.dir];
    const speed = flyOutEvent.goldRail ? 24 : 18;
    sr.flying.push({
      mesh,
      vx: dx * speed,
      vy: dy * speed,
      vz: dz * speed,
      life: 0,
      portal: Boolean(flyOutEvent.portal),
    });
  }, [flyOutEvent]);

  // Trigger bump-back shake animation
  useEffect(() => {
    if (!bumpEvent || !sceneRefs.current) return;
    const sr = sceneRefs.current;
    const [dx, dy, dz] = DIR_VECTORS[bumpEvent.dir];
    sr.bumps = sr.bumps.filter((b) => b.blockId !== bumpEvent.id);
    sr.bumps.push({ blockId: bumpEvent.id, dx, dy, dz, t: 0 });
  }, [bumpEvent]);

  return (
    <div className="relative w-full h-full select-none overflow-hidden" style={{ touchAction: 'none' }}>
      <div
        ref={mountRef}
        className={`w-full h-full ${wandMode ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing'}`}
        style={{ touchAction: 'none' }}
      />
      {contextLost && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#0A1611]/90 text-[#F8F5EF] p-6 text-center">
          <div className="space-y-2 max-w-xs">
            <p className="text-sm font-bold text-[#C6A667]">Đang khôi phục đồ họa 3D...</p>
            <p className="text-xs text-[#F8F5EF]/75">WebGL context đang tự động làm mới, vui lòng đợi giây lát.</p>
          </div>
        </div>
      )}
    </div>
  );
};
