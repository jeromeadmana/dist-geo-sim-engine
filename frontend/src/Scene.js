import React, { useRef, useMemo, useCallback, useState } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { OrbitControls, Html } from "@react-three/drei";
import * as THREE from "three";

// ─── Draggable Vertex ───────────────────────────────────────────────

function DraggableVertex({ position, index, isArticulation, onDrag, draggable }) {
  const meshRef = useRef();
  const [hovered, setHovered] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const { camera, gl, raycaster } = useThree();
  const planeNormal = useRef(new THREE.Vector3());
  const planePoint = useRef(new THREE.Vector3());
  const offset = useRef(new THREE.Vector3());

  const color = isArticulation ? "#ff9800" : hovered ? "#fff" : "#4fc3f7";
  const scale = isArticulation ? 1.5 : hovered ? 1.3 : 1;

  const onPointerDown = useCallback((e) => {
    if (!draggable) return;
    e.stopPropagation();
    setIsDragging(true);
    gl.domElement.style.cursor = "grabbing";
    const pos = new THREE.Vector3(...position);
    planeNormal.current.copy(camera.position).sub(pos).normalize();
    planePoint.current.copy(pos);
    offset.current.copy(pos).sub(e.point);
    e.target.setPointerCapture(e.pointerId);
  }, [draggable, position, camera, gl]);

  const onPointerMove = useCallback((e) => {
    if (!isDragging) return;
    e.stopPropagation();
    const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(
      planeNormal.current, planePoint.current
    );
    const intersection = new THREE.Vector3();
    raycaster.ray.intersectPlane(plane, intersection);
    if (intersection) {
      const newPos = intersection.add(offset.current);
      onDrag(index, [
        Math.round(newPos.x * 1000) / 1000,
        Math.round(newPos.y * 1000) / 1000,
        Math.round(newPos.z * 1000) / 1000,
      ]);
    }
  }, [isDragging, index, onDrag, raycaster]);

  const onPointerUp = useCallback(() => {
    setIsDragging(false);
    gl.domElement.style.cursor = "auto";
  }, [gl]);

  return (
    <mesh
      ref={meshRef}
      position={position}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerOver={() => { setHovered(true); gl.domElement.style.cursor = "grab"; }}
      onPointerOut={() => { setHovered(false); if (!isDragging) gl.domElement.style.cursor = "auto"; }}
      scale={scale}
    >
      <sphereGeometry args={[0.06, 16, 16]} />
      <meshStandardMaterial
        color={color}
        emissive={isArticulation ? "#ff9800" : "#000"}
        emissiveIntensity={isArticulation ? 0.3 : 0}
      />
      {hovered && (
        <Html center style={{ pointerEvents: "none" }}>
          <div style={{
            background: "rgba(0,0,0,0.85)", color: "#fff", padding: "2px 6px",
            borderRadius: 3, fontSize: 10, whiteSpace: "nowrap",
          }}>
            v{index} [{position.map(v => typeof v === "number" ? v.toFixed(2) : v).join(", ")}]
            {isArticulation ? " CRITICAL" : ""}
          </div>
        </Html>
      )}
    </mesh>
  );
}

// ─── Edge ───────────────────────────────────────────────────────────

function Edge({ start, end, value = 0, isBridge = false, viewMode }) {
  const color = useMemo(() => {
    const low = viewMode === "displacement"
      ? new THREE.Color(0x2196f3)
      : viewMode === "force"
        ? new THREE.Color(0x9c27b0)
        : new THREE.Color(0x4caf50);
    const high = viewMode === "displacement"
      ? new THREE.Color(0xff9800)
      : viewMode === "force"
        ? new THREE.Color(0xf44336)
        : new THREE.Color(0xf44336);
    return new THREE.Color().lerpColors(low, high, Math.min(value, 1));
  }, [value, viewMode]);

  const geometry = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position",
      new THREE.Float32BufferAttribute([...start, ...end], 3));
    return g;
  }, [start, end]);

  return (
    <line geometry={geometry}>
      <lineBasicMaterial
        color={isBridge ? "#ffeb3b" : color}
        linewidth={isBridge ? 3 : 2}
      />
    </line>
  );
}

// ─── Main Scene ─────────────────────────────────────────────────────

export default function Scene({
  vertices, edges, stressValues, forceValues, viewMode,
  origVertices, graphAnalysis, onVertexDrag, draggable,
}) {
  const articulationSet = useMemo(() => {
    return new Set(graphAnalysis?.articulation_points || []);
  }, [graphAnalysis]);

  const bridgeSet = useMemo(() => {
    const set = new Set();
    (graphAnalysis?.redundancy?.bridges || []).forEach(([i, j]) => {
      set.add(`${Math.min(i, j)}-${Math.max(i, j)}`);
    });
    return set;
  }, [graphAnalysis]);

  // Compute per-edge display value based on view mode
  const edgeDisplayValues = useMemo(() => {
    if (viewMode === "stress") return stressValues;
    if (viewMode === "force") {
      if (!forceValues || !forceValues.length) return [];
      const maxF = Math.max(...forceValues, 0.001);
      return forceValues.map((f) => f / maxF);
    }
    if (viewMode === "displacement" && origVertices && origVertices.length === vertices.length) {
      return edges.map(([i, j]) => {
        const ov = origVertices;
        if (!vertices[i] || !vertices[j] || !ov[i] || !ov[j]) return 0;
        const di = Math.sqrt(
          (vertices[i][0] - ov[i][0]) ** 2 +
          (vertices[i][1] - ov[i][1]) ** 2 +
          (vertices[i][2] - ov[i][2]) ** 2
        );
        const dj = Math.sqrt(
          (vertices[j][0] - ov[j][0]) ** 2 +
          (vertices[j][1] - ov[j][1]) ** 2 +
          (vertices[j][2] - ov[j][2]) ** 2
        );
        return Math.min((di + dj) / 2 * 10, 1);
      });
    }
    return stressValues;
  }, [viewMode, stressValues, forceValues, vertices, origVertices, edges]);

  return (
    <Canvas camera={{ position: [6, 5, 6], fov: 50 }} style={{ height: "100%" }}>
      <ambientLight intensity={0.5} />
      <pointLight position={[8, 8, 8]} intensity={0.8} />
      <pointLight position={[-5, 3, -5]} intensity={0.3} />
      <OrbitControls enableDamping />

      {vertices.map((v, i) => (
        <DraggableVertex
          key={i}
          position={v}
          index={i}
          isArticulation={articulationSet.has(i)}
          onDrag={onVertexDrag}
          draggable={draggable}
        />
      ))}

      {edges.map(([i, j], idx) => {
        if (!vertices[i] || !vertices[j]) return null;
        const bridgeKey = `${Math.min(i, j)}-${Math.max(i, j)}`;
        return (
          <Edge
            key={idx}
            start={vertices[i]}
            end={vertices[j]}
            value={(edgeDisplayValues && edgeDisplayValues[idx]) || 0}
            isBridge={bridgeSet.has(bridgeKey)}
            viewMode={viewMode}
          />
        );
      })}

      <gridHelper args={[14, 14, "#444", "#2a2a2a"]} />
      <axesHelper args={[2]} />
    </Canvas>
  );
}
