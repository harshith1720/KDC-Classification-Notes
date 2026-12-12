import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  Crosshair,
  Eye,
  Focus,
  Layers,
  Pause,
  Play,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { RDFNodeMeta, RDFTriple } from '../engine/rdfEngine';

export type RelationFilter = 'all' | 'internal' | 'external';

interface Graph3DViewProps {
  nodes: RDFNodeMeta[];
  triples: RDFTriple[];
  highlightNodeIds?: string[];
  highlightTripleIds?: string[];
  compact?: boolean;
  onResetCustomTriples?: () => void;
  customTripleCount?: number;
}

interface SimNode {
  meta: RDFNodeMeta;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  radius: number;
}

interface SimEdge {
  triple: RDFTriple;
  sourceIdx: number;
  targetIdx: number;
}

// Module-scoped reusable math helpers (zero GC inside animation loop)
const _projVec = new THREE.Vector3();
const _midVec = new THREE.Vector3();
const _dirVec = new THREE.Vector3();
const _upVec = new THREE.Vector3(0, 1, 0);
const _quat = new THREE.Quaternion();

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function seededPosition(id: string, index: number, total: number): THREE.Vector3 {
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = (hash * 31 + id.charCodeAt(i)) | 0;
  }
  const angle = (index / Math.max(total, 1)) * Math.PI * 2 + (Math.abs(hash) % 100) * 0.015;
  const r = id === 'kdc:026' ? 0.5 : id.startsWith('kdc:') ? 12.5 : 22.0;
  const y = (((Math.abs(hash) >> 4) % 200) / 100 - 1) * 9.5;
  return new THREE.Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r);
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

export const Graph3DView: React.FC<Graph3DViewProps> = ({
  nodes,
  triples,
  highlightNodeIds = [],
  highlightTripleIds = [],
  compact = false,
  onResetCustomTriples,
  customTripleCount = 0,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const labelLayerRef = useRef<HTMLDivElement | null>(null);
  const tooltipRef = useRef<HTMLDivElement | null>(null);

  const [filter, setFilter] = useState<RelationFilter>('all');
  const [autoRotate, setAutoRotate] = useState<boolean>(!compact);
  // Predicate labels OFF by default to prevent visual overlap & DOM overhead
  const [showEdgeLabels, setShowEdgeLabels] = useState<boolean>(false);
  const [selectedNodeId, setSelectedNodeId] = useState<string>('kdc:026');
  const [webglError, setWebglError] = useState<string | null>(null);

  // Refs for zero-re-render hover & camera glide control
  const hoveredNodeIdRef = useRef<string | null>(null);
  const autoRotateRef = useRef<boolean>(autoRotate);
  const showEdgeLabelsRef = useRef<boolean>(showEdgeLabels);
  const selectedNodeIdRef = useRef<string>(selectedNodeId);

  const cameraGlideRef = useRef<{
    active: boolean;
    startTime: number;
    durationMs: number;
    startPos: THREE.Vector3;
    endPos: THREE.Vector3;
    startTarget: THREE.Vector3;
    endTarget: THREE.Vector3;
  }>({
    active: false,
    startTime: 0,
    durationMs: 800,
    startPos: new THREE.Vector3(),
    endPos: new THREE.Vector3(),
    startTarget: new THREE.Vector3(),
    endTarget: new THREE.Vector3(),
  });

  // Live camera & controls refs for smooth 800ms glide from any UI button
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const simNodesRef = useRef<SimNode[]>([]);

  useEffect(() => {
    autoRotateRef.current = autoRotate;
  }, [autoRotate]);

  useEffect(() => {
    showEdgeLabelsRef.current = showEdgeLabels;
  }, [showEdgeLabels]);

  useEffect(() => {
    selectedNodeIdRef.current = selectedNodeId;
  }, [selectedNodeId]);

  // Filter visible triples and connected nodes
  const visibleData = useMemo(() => {
    const filteredTriples = triples.filter((t) => {
      if (filter === 'internal') return t.scope === 'internal' || t.scope === 'taxonomy';
      if (filter === 'external') return t.scope === 'external' || t.scope === 'taxonomy';
      return true;
    });

    const referencedIds = new Set<string>();
    filteredTriples.forEach((t) => {
      referencedIds.add(t.subject);
      referencedIds.add(t.object);
    });
    nodes.forEach((n) => {
      if (n.kind === 'kdc_class') referencedIds.add(n.id);
    });

    const visibleNodes = nodes.filter((n) => referencedIds.has(n.id));
    return { visibleNodes, filteredTriples };
  }, [nodes, triples, filter]);

  const selectedNode = useMemo(
    () => nodes.find((n) => n.id === selectedNodeId) ?? nodes[0] ?? null,
    [nodes, selectedNodeId]
  );

  const selectedNodeRelations = useMemo(() => {
    if (!selectedNode) return { outgoing: [] as RDFTriple[], incoming: [] as RDFTriple[] };
    return {
      outgoing: triples.filter((t) => t.subject === selectedNode.id),
      incoming: triples.filter((t) => t.object === selectedNode.id),
    };
  }, [triples, selectedNode]);

  const nodeLookup = useMemo(() => {
    const map = new Map<string, RDFNodeMeta>();
    nodes.forEach((n) => map.set(n.id, n));
    return map;
  }, [nodes]);

  const startCameraGlide = (endPos: THREE.Vector3, endTarget: THREE.Vector3, durationMs = 800) => {
    const cam = cameraRef.current;
    const ctrl = controlsRef.current;
    if (!cam || !ctrl) return;
    cameraGlideRef.current = {
      active: true,
      startTime: performance.now(),
      durationMs,
      startPos: cam.position.clone(),
      endPos: endPos.clone(),
      startTarget: ctrl.target.clone(),
      endTarget: endTarget.clone(),
    };
  };

  const triggerFocusNode = (nodeId: string, distance = 19) => {
    const targetSim = simNodesRef.current.find((sn) => sn.meta.id === nodeId);
    setSelectedNodeId(nodeId);
    if (!targetSim) return;

    const endTarget = targetSim.pos.clone();
    const endPos = new THREE.Vector3(
      targetSim.pos.x + distance * 0.42,
      targetSim.pos.y + distance * 0.3,
      targetSim.pos.z + distance
    );
    startCameraGlide(endPos, endTarget, 800);
  };

  const triggerResetCamera = () => {
    startCameraGlide(
      new THREE.Vector3(0, 14, compact ? 38 : 44),
      new THREE.Vector3(0, 0, 0),
      800
    );
  };

  // Focus on highlighted destination if in compact classifier preview
  useEffect(() => {
    if (compact && highlightNodeIds.length > 0) {
      const targetId = highlightNodeIds[highlightNodeIds.length - 1];
      setSelectedNodeId(targetId);
    }
  }, [compact, highlightNodeIds]);

  // Main Three.js WebGL scene mount & simulation
  useEffect(() => {
    const container = mountRef.current;
    const labelLayer = labelLayerRef.current;
    if (!container || !labelLayer) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 320);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: false,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError('WebGL rendering context is unavailable in this browser.');
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    // Cap DPR at 1.5 for crisp visuals + smooth 60fps performance
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = false;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf8fafc);
    scene.fog = new THREE.FogExp2(0xf8fafc, 0.0055);

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 320);
    camera.position.set(0, 14, compact ? 38 : 44);
    cameraRef.current = camera;

    // Lightweight studio environment reflection
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envRT = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envRT.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    // Warm/cool light-mode studio lighting
    const hemiLight = new THREE.HemisphereLight(0xffffff, 0xcbd5e1, 1.15);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfffbeb, 1.25);
    keyLight.position.set(22, 32, 24);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xe0e7ff, 0.7);
    rimLight.position.set(-22, -12, -20);
    scene.add(rimLight);

    // Subtle ground reference grid
    const grid = new THREE.GridHelper(70, 28, 0xcbd5e1, 0xe2e8f0);
    grid.position.y = -15;
    (grid.material as THREE.Material).transparent = true;
    (grid.material as THREE.Material).opacity = 0.45;
    scene.add(grid);

    // OrbitControls with smooth damping and calibrated rotation/zoom speed
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.rotateSpeed = 0.7;
    controls.zoomSpeed = 0.8;
    controls.minDistance = 10;
    controls.maxDistance = 95;
    controls.autoRotateSpeed = 0.65;
    controlsRef.current = controls;

    controls.addEventListener('start', () => {
      cameraGlideRef.current.active = false;
    });

    // Build simulation nodes & edges
    const { visibleNodes, filteredTriples } = visibleData;
    const nodeIndexById = new Map<string, number>();

    const simNodes: SimNode[] = visibleNodes.map((meta, idx) => {
      nodeIndexById.set(meta.id, idx);
      const radius =
        meta.kind === 'kdc_class' ? 1.2 : meta.kind === 'external_resource' ? 0.98 : 0.78;
      return {
        meta,
        pos: seededPosition(meta.id, idx, visibleNodes.length),
        vel: new THREE.Vector3(),
        radius,
      };
    });
    simNodesRef.current = simNodes;

    const simEdges: SimEdge[] = [];
    const adjacencyMap = new Map<string, Set<string>>();
    visibleNodes.forEach((n) => adjacencyMap.set(n.id, new Set([n.id])));

    for (const t of filteredTriples) {
      const sIdx = nodeIndexById.get(t.subject);
      const tIdx = nodeIndexById.get(t.object);
      if (sIdx !== undefined && tIdx !== undefined) {
        simEdges.push({ triple: t, sourceIdx: sIdx, targetIdx: tIdx });
        adjacencyMap.get(t.subject)?.add(t.object);
        adjacencyMap.get(t.object)?.add(t.subject);
      }
    }

    // Force-directed layout: charge = -450 equivalent, linkDistance = 130 (13.0 world units),
    // cooldownTicks = 80 with alphaDecay = 0.04 so nodes settle cleanly & freeze with zero jitter.
    const cooldownTicks = 80;
    const alphaDecay = 0.04;
    let alpha = 1.0;
    const chargeStrength = 450 * 0.12; // scaled to world coordinates
    const linkDistance = 13.0; // corresponds to 130px graph spacing

    for (let iter = 0; iter < cooldownTicks; iter++) {
      // Pairwise charge repulsion
      for (let i = 0; i < simNodes.length; i++) {
        for (let j = i + 1; j < simNodes.length; j++) {
          const a = simNodes[i];
          const b = simNodes[j];
          _dirVec.subVectors(a.pos, b.pos);
          let distSq = _dirVec.lengthSq();
          if (distSq < 1.0) distSq = 1.0;
          const force = (chargeStrength / distSq) * alpha;
          _dirVec.normalize().multiplyScalar(force * 0.045);
          a.vel.add(_dirVec);
          b.vel.sub(_dirVec);
        }
      }

      // Spring attraction along links (distance ~ 13.0)
      for (const edge of simEdges) {
        const a = simNodes[edge.sourceIdx];
        const b = simNodes[edge.targetIdx];
        _dirVec.subVectors(b.pos, a.pos);
        const dist = _dirVec.length() || 0.01;
        const targetDist = edge.triple.scope === 'taxonomy' ? linkDistance * 0.85 : linkDistance;
        const spring = (dist - targetDist) * 0.048 * alpha;
        _dirVec.normalize().multiplyScalar(spring);
        a.vel.add(_dirVec);
        b.vel.sub(_dirVec);
      }

      // Gentle centering + velocity damping
      for (const sn of simNodes) {
        const centerPull = sn.meta.id === 'kdc:026' ? 0.035 : 0.008;
        sn.vel.addScaledVector(sn.pos, -centerPull * alpha);
        sn.vel.multiplyScalar(0.76);
        sn.pos.add(sn.vel);
        sn.pos.y = THREE.MathUtils.clamp(sn.pos.y, -11.5, 11.5);
      }

      alpha = Math.max(0.05, alpha * (1 - alphaDecay));
    }

    // Shared geometries (low poly counts for high 60fps performance)
    const disposables: Array<{ dispose: () => void }> = [];

    const kdcCoreGeo = new THREE.IcosahedronGeometry(0.96, 1);
    const kdcRingGeo = new THREE.TorusGeometry(1.3, 0.07, 8, 26);
    const kdcCapGeo = new THREE.CylinderGeometry(0.32, 0.42, 0.22, 12);

    const internalBoxGeo = new THREE.OctahedronGeometry(0.76, 0);
    const internalHaloGeo = new THREE.TorusGeometry(0.96, 0.045, 8, 22);

    const externalGeo = new THREE.DodecahedronGeometry(0.88, 0);
    const externalRingGeo = new THREE.TorusGeometry(1.22, 0.055, 8, 24);

    const hitSphereGeo = new THREE.SphereGeometry(1.6, 10, 10);
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });

    const edgeCylGeo = new THREE.CylinderGeometry(0.036, 0.036, 1, 6);
    const highlightEdgeCylGeo = new THREE.CylinderGeometry(0.07, 0.07, 1, 6);
    const particleGeo = new THREE.SphereGeometry(0.14, 8, 8);

    disposables.push(
      kdcCoreGeo,
      kdcRingGeo,
      kdcCapGeo,
      internalBoxGeo,
      internalHaloGeo,
      externalGeo,
      externalRingGeo,
      hitSphereGeo,
      hitMat,
      edgeCylGeo,
      highlightEdgeCylGeo,
      particleGeo
    );

    const highlightNodeSet = new Set(highlightNodeIds);
    const highlightTripleSet = new Set(highlightTripleIds);

    interface NodeVisual {
      group: THREE.Group;
      materials: THREE.MeshStandardMaterial[];
      primaryMat: THREE.MeshStandardMaterial;
      baseScale: number;
      baseColorHex: number;
    }

    const nodeVisuals: NodeVisual[] = [];
    const clickableMeshes: THREE.Object3D[] = [];

    simNodes.forEach((sn, idx) => {
      const group = new THREE.Group();
      group.position.copy(sn.pos);
      const isHighlighted = highlightNodeSet.has(sn.meta.id);
      const nodeMats: THREE.MeshStandardMaterial[] = [];
      let primaryMat: THREE.MeshStandardMaterial;

      if (sn.meta.kind === 'kdc_class') {
        const matCore = new THREE.MeshStandardMaterial({
          color: isHighlighted ? 0xb45309 : 0xd97706,
          roughness: 0.32,
          metalness: 0.25,
          transparent: true,
          opacity: 1,
        });
        const matRing = new THREE.MeshStandardMaterial({
          color: 0xfbbf24,
          roughness: 0.5,
          metalness: 0.65,
          transparent: true,
          opacity: 1,
        });
        const matCap = new THREE.MeshStandardMaterial({
          color: 0x78350f,
          roughness: 0.65,
          metalness: 0.35,
          transparent: true,
          opacity: 1,
        });
        disposables.push(matCore, matRing, matCap);
        nodeMats.push(matCore, matRing, matCap);
        primaryMat = matCore;

        const core = new THREE.Mesh(kdcCoreGeo, matCore);
        const ring = new THREE.Mesh(kdcRingGeo, matRing);
        ring.rotation.x = Math.PI / 2.4;
        const cap = new THREE.Mesh(kdcCapGeo, matCap);
        cap.position.y = -1.05;
        group.add(core, ring, cap);
      } else if (sn.meta.kind === 'external_resource') {
        const matExt = new THREE.MeshStandardMaterial({
          color: 0x4f46e5,
          roughness: 0.28,
          metalness: 0.35,
          transparent: true,
          opacity: 1,
        });
        const matExtRing = new THREE.MeshStandardMaterial({
          color: 0xa5b4fc,
          roughness: 0.5,
          metalness: 0.5,
          transparent: true,
          opacity: 1,
        });
        disposables.push(matExt, matExtRing);
        nodeMats.push(matExt, matExtRing);
        primaryMat = matExt;

        const body = new THREE.Mesh(externalGeo, matExt);
        const orbit1 = new THREE.Mesh(externalRingGeo, matExtRing);
        orbit1.rotation.x = Math.PI / 3;
        const orbit2 = new THREE.Mesh(externalRingGeo, matExtRing);
        orbit2.rotation.y = Math.PI / 3;
        group.add(body, orbit1, orbit2);
      } else {
        const matInt = new THREE.MeshStandardMaterial({
          color: 0x059669,
          roughness: 0.35,
          metalness: 0.18,
          transparent: true,
          opacity: 1,
        });
        const matHalo = new THREE.MeshStandardMaterial({
          color: 0x6ee7b7,
          roughness: 0.6,
          metalness: 0.3,
          transparent: true,
          opacity: 1,
        });
        disposables.push(matInt, matHalo);
        nodeMats.push(matInt, matHalo);
        primaryMat = matInt;

        const crystal = new THREE.Mesh(internalBoxGeo, matInt);
        const halo = new THREE.Mesh(internalHaloGeo, matHalo);
        halo.rotation.x = Math.PI / 2;
        const tip = new THREE.Mesh(kdcCapGeo, matHalo);
        tip.scale.set(0.65, 0.65, 0.65);
        tip.position.y = 0.88;
        group.add(crystal, halo, tip);
      }

      const hitProxy = new THREE.Mesh(hitSphereGeo, hitMat);
      hitProxy.userData = { nodeId: sn.meta.id, nodeIndex: idx };
      group.add(hitProxy);
      clickableMeshes.push(hitProxy);

      const baseScale =
        highlightNodeSet.size > 0 ? (isHighlighted ? 1.18 : 0.82) : 1.0;
      group.scale.setScalar(baseScale);

      scene.add(group);
      nodeVisuals.push({
        group,
        materials: nodeMats,
        primaryMat,
        baseScale,
        baseColorHex: primaryMat.color.getHex(),
      });
    });

    interface EdgeVisual {
      edge: SimEdge;
      cylinder: THREE.Mesh;
      edgeMat: THREE.MeshBasicMaterial;
      particle: THREE.Mesh;
      phaseOffset: number;
      isClassifierHighlighted: boolean;
      baseOpacity: number;
    }

    const edgeVisuals: EdgeVisual[] = simEdges.map((edge, idx) => {
      const isClassifierHighlighted = highlightTripleSet.has(edge.triple.id);
      const colorHex =
        edge.triple.scope === 'internal'
          ? 0x059669
          : edge.triple.scope === 'external'
          ? 0x4f46e5
          : 0x94a3b8;

      const baseOpacity =
        highlightTripleSet.size > 0
          ? isClassifierHighlighted
            ? 0.92
            : 0.16
          : edge.triple.scope === 'taxonomy'
          ? 0.38
          : 0.72;

      const edgeMat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: baseOpacity,
      });

      const particleMat = new THREE.MeshBasicMaterial({
        color:
          edge.triple.scope === 'internal'
            ? 0x047857
            : edge.triple.scope === 'external'
            ? 0x4338ca
            : 0x64748b,
      });
      disposables.push(edgeMat, particleMat);

      const cylinder = new THREE.Mesh(
        isClassifierHighlighted ? highlightEdgeCylGeo : edgeCylGeo,
        edgeMat
      );
      const particle = new THREE.Mesh(particleGeo, particleMat);
      particle.visible = highlightTripleSet.size === 0 || isClassifierHighlighted;

      scene.add(cylinder);
      scene.add(particle);

      const a = simNodes[edge.sourceIdx].pos;
      const b = simNodes[edge.targetIdx].pos;
      _midVec.addVectors(a, b).multiplyScalar(0.5);
      _dirVec.subVectors(b, a);
      const dist = _dirVec.length() || 0.01;
      cylinder.position.copy(_midVec);
      cylinder.scale.set(1, dist, 1);
      _quat.setFromUnitVectors(_upVec, _dirVec.clone().normalize());
      cylinder.quaternion.copy(_quat);

      return {
        edge,
        cylinder,
        edgeMat,
        particle,
        phaseOffset: (idx * 0.27) % 1,
        isClassifierHighlighted,
        baseOpacity,
      };
    });

    // Build projected DOM label elements
    labelLayer.innerHTML = '';
    const nodeLabelEls: HTMLDivElement[] = simNodes.map((sn) => {
      const el = document.createElement('div');
      el.className =
        'absolute top-0 left-0 pointer-events-none select-none opacity-0';
      const isKdc = sn.meta.kind === 'kdc_class';
      const isExt = sn.meta.kind === 'external_resource';

      const badgeBg = isKdc
        ? 'bg-amber-50/95 border-amber-300 text-amber-950'
        : isExt
        ? 'bg-indigo-50/95 border-indigo-300 text-indigo-950'
        : 'bg-emerald-50/95 border-emerald-300 text-emerald-950';

      el.innerHTML = isKdc
        ? `<div class="px-2 py-0.5 rounded-md border shadow-xs text-[11px] font-medium whitespace-nowrap ${badgeBg}"><span class="font-mono font-bold mr-1">${sn.meta.kdcCode ?? ''}</span><span>${sn.meta.labelKo}</span></div>`
        : `<div class="px-1.5 py-0.5 rounded border shadow-xs text-[10px] font-medium whitespace-nowrap max-w-[155px] truncate ${badgeBg}">${sn.meta.labelEn}</div>`;

      labelLayer.appendChild(el);
      return el;
    });

    const edgeLabelEls: HTMLDivElement[] = edgeVisuals.map((ev) => {
      const el = document.createElement('div');
      el.className =
        'absolute top-0 left-0 pointer-events-none select-none opacity-0';
      const isInt = ev.edge.triple.scope === 'internal';
      const isExt = ev.edge.triple.scope === 'external';
      const cls = isInt
        ? 'bg-white/95 border-emerald-300 text-emerald-800'
        : isExt
        ? 'bg-white/95 border-indigo-300 text-indigo-800'
        : 'bg-white/90 border-slate-200 text-slate-500';
      el.innerHTML = `<span class="px-1.5 py-0.5 rounded border font-mono text-[10px] font-medium whitespace-nowrap ${cls}">${ev.edge.triple.predicate}</span>`;
      labelLayer.appendChild(el);
      return el;
    });

    // Helper: Update hover tooltip DOM directly without React setState
    const updateHoverTooltipDOM = (nodeId: string | null) => {
      const tip = tooltipRef.current;
      if (!tip) return;
      if (!nodeId) {
        tip.style.opacity = '0';
        return;
      }
      const sn = simNodes.find((n) => n.meta.id === nodeId);
      if (!sn) {
        tip.style.opacity = '0';
        return;
      }
      tip.textContent = sn.meta.kdcCode
        ? `${sn.meta.kdcCode} · ${sn.meta.labelKo} (${sn.meta.labelEn})`
        : `${sn.meta.id} · ${sn.meta.labelEn}`;
      tip.style.opacity = '1';
    };

    // Helper: Apply Three.js material/scale highlight for hovered node without React re-render
    const applyHoverVisuals = (hoveredId: string | null) => {
      const selId = selectedNodeIdRef.current;
      const connected = hoveredId ? adjacencyMap.get(hoveredId) : null;

      simNodes.forEach((sn, idx) => {
        const nv = nodeVisuals[idx];
        const isHovered = sn.meta.id === hoveredId;
        const isSelected = sn.meta.id === selId;
        const isNeighbor = connected ? connected.has(sn.meta.id) : false;

        let targetOpacity = 1.0;
        let targetScale = nv.baseScale;

        if (hoveredId) {
          if (isHovered) {
            targetOpacity = 1.0;
            targetScale = nv.baseScale * 1.22;
          } else if (isNeighbor) {
            targetOpacity = 1.0;
            targetScale = nv.baseScale * 1.06;
          } else {
            targetOpacity = 0.25;
            targetScale = nv.baseScale * 0.92;
          }
        } else if (highlightNodeSet.size > 0 && !highlightNodeSet.has(sn.meta.id)) {
          targetOpacity = 0.35;
        }

        nv.group.scale.setScalar(targetScale);
        nv.materials.forEach((m) => {
          m.opacity = targetOpacity;
        });
        nv.primaryMat.emissive.setHex(
          isHovered || isSelected ? nv.baseColorHex : 0x000000
        );
        nv.primaryMat.emissiveIntensity = isHovered ? 0.35 : isSelected ? 0.2 : 0;
      });

      edgeVisuals.forEach((ev) => {
        const subj = simNodes[ev.edge.sourceIdx].meta.id;
        const obj = simNodes[ev.edge.targetIdx].meta.id;
        const isConnectedToHover = hoveredId ? subj === hoveredId || obj === hoveredId : false;

        if (hoveredId) {
          ev.edgeMat.opacity = isConnectedToHover ? 0.95 : 0.1;
          ev.particle.visible = isConnectedToHover;
        } else {
          ev.edgeMat.opacity = ev.baseOpacity;
          ev.particle.visible =
            highlightTripleSet.size === 0 || ev.isClassifierHighlighted;
        }
      });
    };

    // Raycasting for click & zero-re-render hover
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };
    let isPointerDragging = false;
    let lastMoveCheck = 0;

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
      isPointerDragging = true;
    };

    const onPointerUp = (e: PointerEvent) => {
      isPointerDragging = false;
      const dx = e.clientX - pointerDownPos.x;
      const dy = e.clientY - pointerDownPos.y;
      if (dx * dx + dy * dy > 25) return; // drag, not click

      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickableMeshes, false);
      if (hits.length > 0) {
        const nodeId = hits[0].object.userData.nodeId as string | undefined;
        if (nodeId) {
          selectedNodeIdRef.current = nodeId;
          setSelectedNodeId(nodeId);
          const targetSim = simNodes.find((sn) => sn.meta.id === nodeId);
          if (targetSim) {
            const dist = 19;
            cameraGlideRef.current = {
              active: true,
              startTime: performance.now(),
              durationMs: 800,
              startPos: camera.position.clone(),
              endPos: new THREE.Vector3(
                targetSim.pos.x + dist * 0.42,
                targetSim.pos.y + dist * 0.3,
                targetSim.pos.z + dist
              ),
              startTarget: controls.target.clone(),
              endTarget: targetSim.pos.clone(),
            };
          }
          applyHoverVisuals(hoveredNodeIdRef.current);
        }
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (isPointerDragging) return; // skip raycasting while orbiting
      const now = performance.now();
      if (now - lastMoveCheck < 32) return; // ~30Hz raycast cap
      lastMoveCheck = now;

      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickableMeshes, false);

      const nextHoveredId =
        hits.length > 0 ? ((hits[0].object.userData.nodeId as string | undefined) ?? null) : null;

      if (nextHoveredId !== hoveredNodeIdRef.current) {
        hoveredNodeIdRef.current = nextHoveredId;
        renderer.domElement.style.cursor = nextHoveredId ? 'pointer' : 'grab';
        updateHoverTooltipDOM(nextHoveredId);
        applyHoverVisuals(nextHoveredId);
      }
    };

    const onPointerLeave = () => {
      isPointerDragging = false;
      if (hoveredNodeIdRef.current !== null) {
        hoveredNodeIdRef.current = null;
        renderer.domElement.style.cursor = 'grab';
        updateHoverTooltipDOM(null);
        applyHoverVisuals(null);
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerleave', onPointerLeave);

    const resizeObserver = new ResizeObserver(() => {
      if (!container) return;
      const w = Math.max(container.clientWidth, 240);
      const h = Math.max(container.clientHeight, 240);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Apply initial highlight styling
    applyHoverVisuals(null);

    let frameId = 0;
    let disposed = false;
    const clock = new THREE.Clock();

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) return;
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else {
        frameId = window.setTimeout(cb, 80);
      }
    };

    const tick = () => {
      if (disposed) return;
      const elapsed = clock.getElapsedTime();

      // Smooth 800ms eased camera glide when focusing/jumping to a node
      const glide = cameraGlideRef.current;
      if (glide.active) {
        const rawT = (performance.now() - glide.startTime) / glide.durationMs;
        if (rawT >= 1) {
          camera.position.copy(glide.endPos);
          controls.target.copy(glide.endTarget);
          glide.active = false;
        } else {
          const eased = easeOutCubic(Math.max(0, rawT));
          camera.position.lerpVectors(glide.startPos, glide.endPos, eased);
          controls.target.lerpVectors(glide.startTarget, glide.endTarget, eased);
        }
      }

      controls.autoRotate = !isSoftwareGl && autoRotateRef.current && !glide.active;
      controls.update();

      // Gentle node spin (positions remain settled & frozen)
      for (let idx = 0; idx < nodeVisuals.length; idx++) {
        const sn = simNodes[idx];
        nodeVisuals[idx].group.rotation.y =
          elapsed * (sn.meta.kind === 'kdc_class' ? 0.3 : 0.2) + idx * 0.4;
      }

      // Animate directional particles along visible edges
      for (let i = 0; i < edgeVisuals.length; i++) {
        const ev = edgeVisuals[i];
        if (!ev.particle.visible) continue;
        const a = simNodes[ev.edge.sourceIdx].pos;
        const b = simNodes[ev.edge.targetIdx].pos;
        const t = (elapsed * (ev.isClassifierHighlighted ? 0.52 : 0.3) + ev.phaseOffset) % 1;
        ev.particle.position.lerpVectors(a, b, t);
      }

      renderer.render(scene, camera);

      // Update projected DOM labels cleanly
      const cw = renderer.domElement.clientWidth;
      const ch = renderer.domElement.clientHeight;
      const selId = selectedNodeIdRef.current;
      const hovId = hoveredNodeIdRef.current;
      const activeId = hovId ?? selId;
      const activeNeighbors = activeId ? adjacencyMap.get(activeId) : null;

      for (let idx = 0; idx < simNodes.length; idx++) {
        const sn = simNodes[idx];
        const el = nodeLabelEls[idx];

        const showLabel =
          sn.meta.kind !== 'internal_literal' ||
          sn.meta.id === activeId ||
          (activeNeighbors ? activeNeighbors.has(sn.meta.id) : false) ||
          highlightNodeSet.has(sn.meta.id);

        if (!showLabel) {
          if (el.style.opacity !== '0') el.style.opacity = '0';
          continue;
        }

        _projVec.copy(sn.pos);
        _projVec.y += sn.radius + 0.4;
        _projVec.project(camera);

        if (_projVec.z < -1 || _projVec.z > 1) {
          if (el.style.opacity !== '0') el.style.opacity = '0';
          continue;
        }

        const sx = ((_projVec.x + 1) / 2) * cw;
        const sy = ((-_projVec.y + 1) / 2) * ch;
        if (sx < -40 || sx > cw + 40 || sy < -20 || sy > ch + 20) {
          if (el.style.opacity !== '0') el.style.opacity = '0';
          continue;
        }

        // Dim unrelated labels slightly when hovering
        const targetOp =
          hovId && activeNeighbors && !activeNeighbors.has(sn.meta.id) ? '0.35' : '1';
        el.style.opacity = targetOp;
        el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
      }

      // Predicate labels: OFF by default; when toggled ON or when hovering/selecting,
      // only show labels for edges directly connected to hovered/selected node (or classifier path)
      const showLabelsToggle = showEdgeLabelsRef.current;
      const focusNodeForEdges = hovId ?? (showLabelsToggle ? selId : null);

      for (let idx = 0; idx < edgeVisuals.length; idx++) {
        const ev = edgeVisuals[idx];
        const el = edgeLabelEls[idx];

        const isConnectedToFocus = focusNodeForEdges
          ? ev.edge.triple.subject === focusNodeForEdges ||
            ev.edge.triple.object === focusNodeForEdges
          : false;

        const shouldShow =
          ev.edge.triple.scope !== 'taxonomy' &&
          (isConnectedToFocus || (showLabelsToggle && ev.isClassifierHighlighted));

        if (!shouldShow) {
          if (el.style.opacity !== '0') el.style.opacity = '0';
          continue;
        }

        const a = simNodes[ev.edge.sourceIdx].pos;
        const b = simNodes[ev.edge.targetIdx].pos;
        _projVec.addVectors(a, b).multiplyScalar(0.5);
        _projVec.project(camera);
        if (_projVec.z < -1 || _projVec.z > 1) {
          if (el.style.opacity !== '0') el.style.opacity = '0';
          continue;
        }

        const sx = ((_projVec.x + 1) / 2) * cw;
        const sy = ((-_projVec.y + 1) / 2) * ch;
        if (sx < -40 || sx > cw + 40 || sy < -20 || sy > ch + 20) {
          if (el.style.opacity !== '0') el.style.opacity = '0';
          continue;
        }

        el.style.opacity = '1';
        el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -50%)`;
      }

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    if (isSoftwareGl) {
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerleave', onPointerLeave);
      controls.dispose();
      cameraRef.current = null;
      controlsRef.current = null;
      envRT.dispose();
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
    };
  }, [visibleData, highlightNodeIds, highlightTripleIds, compact]);

  return (
    <div className={compact ? 'space-y-3' : 'space-y-6 pb-10'}>
      {!compact && (
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs font-medium text-slate-500">
              Interactive WebGL Knowledge Graph · Light Mode Canvas
            </div>
            <h1 className="text-2xl font-semibold text-slate-900">
              3D KDC Linked Data Knowledge Graph Explorer
            </h1>
            <p className="text-sm text-slate-600">
              Orbit, zoom, hover to isolate neighborhoods, and click any 3D node to inspect its incoming and outgoing RDF triples across Internal (<span className="font-mono text-emerald-700 font-medium">in:</span>) and External (<span className="font-mono text-indigo-700 font-medium">ex:</span>) relations.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              onClick={() => triggerFocusNode('kdc:026', 18)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-amber-50 border border-amber-300 text-amber-900 text-xs font-semibold hover:bg-amber-100 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Focus className="w-3.5 h-3.5" />
              <span>Focus on 026 일반 도서관</span>
            </button>
            <button
              onClick={triggerResetCamera}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-100 text-slate-800 text-xs font-medium hover:bg-slate-200 transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset 3D Camera</span>
            </button>
            <button
              onClick={() => setAutoRotate((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                autoRotate
                  ? 'bg-slate-900 border-slate-900 text-white'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              {autoRotate ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{autoRotate ? 'Auto-Rotate On' : 'Auto-Rotate Off'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Main Split: 3D Stage + Inspector Side Panel */}
      <div className={compact ? 'space-y-3' : 'grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch'}>
        {/* 3D Canvas Stage */}
        <div
          className={`${
            compact ? 'h-[360px]' : 'lg:col-span-8 h-[560px]'
          } relative bg-[#F8FAFC] border border-slate-200 rounded-2xl overflow-hidden shadow-sm`}
        >
          {webglError ? (
            <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center space-y-2">
              <div className="text-sm font-semibold text-slate-900">{webglError}</div>
              <div className="text-xs text-slate-500">
                Inspect all {triples.length} RDF triples in the Node Inspector panel.
              </div>
            </div>
          ) : (
            <>
              <div ref={mountRef} className="w-full h-full" />
              <div ref={labelLayerRef} className="absolute inset-0 pointer-events-none overflow-hidden" />
            </>
          )}

          {/* Top-left subtle legend */}
          <div className="absolute top-3 left-3 bg-white/95 border border-slate-200 rounded-xl px-3 py-2 shadow-xs flex flex-wrap items-center gap-3 text-[11px] font-medium pointer-events-auto">
            <span className="inline-flex items-center gap-1.5 text-amber-800">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-600 inline-block" />
              KDC Class
            </span>
            <span className="inline-flex items-center gap-1.5 text-emerald-800">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 inline-block" />
              Internal (in:)
            </span>
            <span className="inline-flex items-center gap-1.5 text-indigo-800">
              <span className="w-2.5 h-2.5 rounded-full bg-indigo-600 inline-block" />
              External (ex:)
            </span>
          </div>

          {/* Zero-re-render hover tooltip controlled directly via ref */}
          <div
            ref={tooltipRef}
            style={{ opacity: 0 }}
            className="absolute top-3 right-3 bg-white/95 border border-slate-200 rounded-lg px-2.5 py-1.5 shadow-xs text-xs font-mono text-slate-800 pointer-events-none transition-opacity duration-100 max-w-[280px] truncate"
          />

          {/* Unified Compact Bottom Dock */}
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 bg-white/95 border border-slate-200 rounded-xl px-2.5 py-1.5 shadow-sm flex flex-wrap items-center justify-center gap-2 max-w-[94%] pointer-events-auto">
            <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg">
              {(['all', 'internal', 'external'] as const).map((f) => (
                <button
                  key={f}
                  onClick={() => setFilter(f)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    filter === f
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {f === 'all'
                    ? 'All Relations'
                    : f === 'internal'
                    ? 'Internal Only (in:)'
                    : 'External Only (ex:)'}
                </button>
              ))}
            </div>

            <button
              onClick={() => setShowEdgeLabels((v) => !v)}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                showEdgeLabels
                  ? 'bg-slate-900 border-slate-900 text-white'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Eye className="w-3 h-3" />
              <span>Predicate Labels</span>
            </button>

            {compact && (
              <button
                onClick={triggerResetCamera}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-[11px] font-medium hover:bg-slate-200 transition-colors cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset View</span>
              </button>
            )}

            {!compact && customTripleCount > 0 && onResetCustomTriples && (
              <button
                onClick={onResetCustomTriples}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-medium hover:bg-rose-100 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Trash2 className="w-3 h-3" />
                <span>Clear Pushed ({customTripleCount})</span>
              </button>
            )}
          </div>
        </div>

        {/* Node Inspector Side Panel */}
        {!compact && (
          <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl p-5 shadow-sm flex flex-col justify-between space-y-4 h-[560px]">
            {selectedNode ? (
              <>
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-xs font-semibold px-2.5 py-1 rounded-md border ${
                        selectedNode.kind === 'kdc_class'
                          ? 'bg-amber-50 border-amber-200 text-amber-800'
                          : selectedNode.kind === 'external_resource'
                          ? 'bg-indigo-50 border-indigo-200 text-indigo-800'
                          : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      }`}
                    >
                      {selectedNode.kind === 'kdc_class'
                        ? 'KDC Class Node'
                        : selectedNode.kind === 'external_resource'
                        ? 'External Resource'
                        : 'Internal Rule Literal'}
                    </span>
                    <button
                      onClick={() => triggerFocusNode(selectedNode.id, 17)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                    >
                      <Crosshair className="w-3.5 h-3.5" />
                      <span>Center Node</span>
                    </button>
                  </div>

                  <div>
                    <code className="font-mono text-xs text-slate-500">{selectedNode.id}</code>
                    <h2 className="text-lg font-semibold text-slate-900 mt-0.5">
                      {selectedNode.kdcCode ? `${selectedNode.kdcCode} · ` : ''}
                      {selectedNode.labelKo}
                    </h2>
                    <div className="text-sm text-slate-600">{selectedNode.labelEn}</div>
                    {selectedNode.description && (
                      <p className="text-xs text-slate-500 mt-2 leading-relaxed">
                        {selectedNode.description}
                      </p>
                    )}
                  </div>
                </div>

                {/* Quick Jump Chips */}
                <div className="space-y-1.5">
                  <div className="text-xs font-medium text-slate-500 flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5" />
                    <span>Quick Jump to KDC Class</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {nodes
                      .filter((n) => n.kind === 'kdc_class')
                      .map((n) => (
                        <button
                          key={n.id}
                          onClick={() => triggerFocusNode(n.id, 18)}
                          className={`px-2 py-1 rounded text-xs font-mono border cursor-pointer transition-colors ${
                            selectedNode.id === n.id
                              ? 'bg-amber-100 border-amber-400 text-amber-950 font-semibold'
                              : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          {n.kdcCode}
                        </button>
                      ))}
                  </div>
                </div>

                {/* Outgoing & Incoming Triples */}
                <div className="flex-1 overflow-y-auto space-y-4 pr-1 border-t border-slate-100 pt-3">
                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-slate-700 tabular-nums">
                      Outgoing Triples ({selectedNodeRelations.outgoing.length})
                    </div>
                    {selectedNodeRelations.outgoing.length === 0 ? (
                      <div className="text-xs text-slate-400">No outgoing triples from this node.</div>
                    ) : (
                      selectedNodeRelations.outgoing.map((t) => {
                        const objMeta = nodeLookup.get(t.object);
                        return (
                          <button
                            key={t.id}
                            onClick={() => triggerFocusNode(t.object, 18)}
                            className="w-full text-left p-2.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100/80 transition-colors cursor-pointer space-y-1"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <code
                                className={`font-mono text-xs font-semibold ${
                                  t.scope === 'internal'
                                    ? 'text-emerald-700'
                                    : t.scope === 'external'
                                    ? 'text-indigo-700'
                                    : 'text-slate-600'
                                }`}
                              >
                                {t.predicate}
                              </code>
                              <span className="text-[10px] font-medium text-slate-500">
                                {t.noteType}
                              </span>
                            </div>
                            <div className="text-xs text-slate-800 leading-snug">
                              {objMeta ? objMeta.labelEn : t.object}
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>

                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-slate-700 tabular-nums">
                      Incoming Triples ({selectedNodeRelations.incoming.length})
                    </div>
                    {selectedNodeRelations.incoming.length === 0 ? (
                      <div className="text-xs text-slate-400">No incoming triples targeting this node.</div>
                    ) : (
                      selectedNodeRelations.incoming.map((t) => {
                        const subjMeta = nodeLookup.get(t.subject);
                        return (
                          <button
                            key={t.id}
                            onClick={() => triggerFocusNode(t.subject, 18)}
                            className="w-full text-left p-2.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100/80 transition-colors cursor-pointer space-y-1"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono text-xs font-semibold text-amber-800">
                                {subjMeta?.kdcCode ?? t.subject}
                              </span>
                              <code
                                className={`font-mono text-xs font-semibold ${
                                  t.scope === 'internal'
                                    ? 'text-emerald-700'
                                    : t.scope === 'external'
                                    ? 'text-indigo-700'
                                    : 'text-slate-600'
                                }`}
                              >
                                {t.predicate}
                              </code>
                            </div>
                            <div className="text-xs text-slate-700">
                              {subjMeta ? `${subjMeta.labelKo} (${subjMeta.labelEn})` : t.subject}
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              </>
            ) : (
              <div className="text-sm text-slate-500">Select a node in the 3D scene to inspect.</div>
            )}
          </aside>
        )}
      </div>
    </div>
  );
};
