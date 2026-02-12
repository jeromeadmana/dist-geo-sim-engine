import React, { useState, useEffect, useCallback, useRef } from "react";
import Scene from "./Scene";
import ParameterPanel from "./ParameterPanel";
import AuditLog from "./AuditLog";
import ReplaySlider from "./ReplaySlider";
import useWebSocket from "./useWebSocket";

const API = process.env.REACT_APP_API_URL || "http://localhost:8000";

const DEFAULT_PARAMS = {
  youngs_modulus: 200,
  cross_section: 0.01,
  gravity: -0.5,
  damping: 0.85,
  num_steps: 8,
};

export default function App() {
  const [project, setProject] = useState(null);
  const [geometryType, setGeometryType] = useState("bridge_truss");
  const [params, setParams] = useState(DEFAULT_PARAMS);
  const [vertices, setVertices] = useState([]);
  const [edges, setEdges] = useState([]);
  const [stressValues, setStressValues] = useState([]);
  const [forceValues, setForceValues] = useState([]);
  const [viewMode, setViewMode] = useState("stress");
  const [status, setStatus] = useState("idle");
  const [pipelineStage, setPipelineStage] = useState(null);
  const [auditLogs, setAuditLogs] = useState([]);
  const [graphAnalysis, setGraphAnalysis] = useState(null);
  const [report, setReport] = useState(null);
  const [history, setHistory] = useState([]);
  const [replayStep, setReplayStep] = useState(-1);
  const [running, setRunning] = useState(false);

  const origVerticesRef = useRef([]);

  const { lastMessage, sendMessage } = useWebSocket(project?.id);

  // Handle all WebSocket messages
  useEffect(() => {
    if (!lastMessage) return;
    const msg = lastMessage;

    if (msg.type === "initial_state") {
      setVertices(msg.vertices || []);
      setEdges(msg.edges || []);
      origVerticesRef.current = msg.vertices || [];
    } else if (msg.type === "step") {
      setVertices(msg.vertices);
      setStressValues(msg.stress);
      setForceValues(msg.forces || []);
      const feaPct = Math.round(50 + (msg.step / msg.total_steps) * 40);
      setStatus(`FEA Step ${msg.step}/${msg.total_steps} — ${feaPct}%`);
      setHistory((prev) => [...prev, {
        step: msg.step,
        vertices: msg.vertices,
        stress: msg.stress,
        forces: msg.forces || [],
      }]);
    } else if (msg.type === "audit") {
      setAuditLogs((prev) => [...prev, msg]);
    } else if (msg.type === "pipeline_progress") {
      setPipelineStage(msg);
      const stageNames = { validate_geometry: "Validating", graph_analysis: "Graph Analysis", fea_simulation: "FEA Simulation", generate_report: "Generating Report" };
      const stagePcts = { 1: 10, 2: 50, 3: 50, 4: 95 };
      const pct = msg.status === "completed" ? (stagePcts[msg.stage_number] || 0) : (stagePcts[msg.stage_number - 1] || 0);
      setStatus(`${stageNames[msg.stage] || msg.stage} — ${pct}%`);
      if (msg.graph_analysis) setGraphAnalysis(msg.graph_analysis);
      if (msg.report) setReport(msg.report);
    } else if (msg.type === "vertex_update") {
      setVertices((prev) => {
        const next = [...prev];
        next[msg.vertex_index] = msg.position;
        return next;
      });
    } else if (msg.type === "done") {
      setStatus("Pipeline complete — 100%");
      setRunning(false);
      if (msg.report) setReport(msg.report);
    } else if (msg.type === "error") {
      setStatus(`Error: ${msg.msg}`);
      setRunning(false);
    }
  }, [lastMessage]);

  // Create project + start pipeline
  const handleSimulate = async () => {
    setRunning(true);
    setAuditLogs([]);
    setHistory([]);
    setReplayStep(-1);
    setReport(null);
    setGraphAnalysis(null);
    setStressValues([]);
    setForceValues([]);
    setStatus("Creating project...");

    try {
      let projId;
      if (!project) {
        const res = await fetch(`${API}/api/projects/`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: `${geometryType} analysis`,
            vertices: [],
            edges: [],
            geometry_type: geometryType,
            params: params,
          }),
        });
        if (!res.ok) throw new Error(`Create project failed: ${res.status}`);
        const proj = await res.json();
        setProject(proj);
        projId = proj.id;
      } else {
        projId = project.id;
      }

      // Wait for WebSocket to connect
      await new Promise((r) => setTimeout(r, 600));

      setStatus("Starting pipeline...");
      const simRes = await fetch(`${API}/api/projects/${projId}/simulate/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          geometry_type: geometryType,
          params: params,
        }),
      });
      if (!simRes.ok) throw new Error(`Simulate failed: ${simRes.status}`);
    } catch (err) {
      setStatus(`Error: ${err.message}. Is the backend running?`);
      setRunning(false);
    }
  };

  const handleReset = () => {
    setProject(null);
    setVertices([]);
    setEdges([]);
    setStressValues([]);
    setForceValues([]);
    setAuditLogs([]);
    setHistory([]);
    setReplayStep(-1);
    setGraphAnalysis(null);
    setReport(null);
    setPipelineStage(null);
    setStatus("idle");
    setRunning(false);
  };

  const handleReplayChange = (stepIndex) => {
    if (stepIndex < 0 || stepIndex >= history.length) {
      setReplayStep(-1);
      return;
    }
    setReplayStep(stepIndex);
    const snap = history[stepIndex];
    setVertices(snap.vertices);
    setStressValues(snap.stress);
    setForceValues(snap.forces);
  };

  const handleVertexDrag = useCallback((index, position) => {
    if (sendMessage) {
      sendMessage({
        type: "vertex_drag",
        vertex_index: index,
        position: position,
      });
    }
    setVertices((prev) => {
      const next = [...prev];
      next[index] = position;
      return next;
    });
  }, [sendMessage]);

  // Extract percentage from status string (e.g. "FEA Step 3/8 — 65%")
  const progressPct = (() => {
    const match = status.match(/(\d+)%/);
    return match ? parseInt(match[1], 10) : 0;
  })();

  return (
    <div style={{ display: "flex", height: "100vh", overflow: "hidden" }}>
      {/* ═══ Left panel: Controls ═══ */}
      <div style={{
        width: 280, background: "rgba(0,0,0,0.85)", padding: 16,
        overflowY: "auto", borderRight: "1px solid #222",
        display: "flex", flexDirection: "column", gap: 12,
      }}>
        <h2 style={{ margin: 0, fontSize: 16, color: "#4fc3f7", letterSpacing: 1 }}>
          GEOSIM ENGINE
        </h2>
        <p style={{ margin: 0, fontSize: 10, opacity: 0.4 }}>
          Distributed Structural Analysis
        </p>

        {/* Status */}
        <div style={{ fontSize: 12, opacity: 0.7 }}>{status}</div>

        {/* Progress bar */}
        {running && (
          <div style={{ height: 4, background: "#222", borderRadius: 2, overflow: "hidden" }}>
            <div style={{
              height: 4, background: "#4fc3f7", borderRadius: 2,
              width: `${progressPct}%`, transition: "width 0.3s",
            }} />
          </div>
        )}

        {/* Geometry selector */}
        <div>
          <label style={labelStyle}>Structure</label>
          <select
            value={geometryType}
            onChange={(e) => { setGeometryType(e.target.value); handleReset(); }}
            style={selectStyle}
            disabled={running}
          >
            <option value="cube">Cube (8v, 12e)</option>
            <option value="bridge_truss">Bridge Truss (14v, ~37e)</option>
            <option value="building_frame">Building Frame (36v, ~84e)</option>
            <option value="geodesic_dome">Geodesic Dome (42v, ~120e)</option>
          </select>
        </div>

        <ParameterPanel params={params} setParams={setParams} disabled={running} />

        {/* View mode */}
        <div>
          <label style={labelStyle}>Visualization Mode</label>
          <div style={{ display: "flex", gap: 4 }}>
            {["stress", "displacement", "force"].map((mode) => (
              <button
                key={mode}
                onClick={() => setViewMode(mode)}
                style={{
                  ...smallBtnStyle,
                  background: viewMode === mode ? "#4fc3f7" : "#333",
                  color: viewMode === mode ? "#000" : "#aaa",
                }}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>

        {/* Actions */}
        <button onClick={handleSimulate} style={{
          ...btnStyle, opacity: running ? 0.5 : 1,
        }} disabled={running}>
          {running ? `Running ${progressPct}%` : "Run Full Pipeline"}
        </button>
        <button onClick={handleReset} style={{ ...btnStyle, background: "#444" }}>
          Reset
        </button>

        {/* Graph analysis results */}
        {graphAnalysis && (
          <div style={{ fontSize: 11, background: "#111", padding: 10, borderRadius: 6 }}>
            <div style={{ color: "#4fc3f7", fontWeight: 600, marginBottom: 6 }}>
              Graph Analysis
            </div>
            <Row label="Articulation pts" value={graphAnalysis.articulation_points?.length ?? 0} />
            <Row label="Redundancy" value={graphAnalysis.redundancy?.redundancy_ratio ?? "N/A"} />
            <Row label="Bridges" value={graphAnalysis.redundancy?.num_bridges ?? 0} />
            <Row label="Mean degree" value={graphAnalysis.degree?.mean_degree?.toFixed(1) ?? "N/A"} />
            <Row label="Connected" value={graphAnalysis.redundancy?.is_connected ? "Yes" : "No"} />
          </div>
        )}

        {/* Report verdict */}
        {report && (
          <div style={{
            fontSize: 11, padding: 10, borderRadius: 6,
            background: report.verdict === "PASS" ? "#0d2e0d" : "#2e0d0d",
            border: `1px solid ${report.verdict === "PASS" ? "#4caf50" : "#f44336"}33`,
          }}>
            <div style={{
              fontWeight: 700, marginBottom: 6,
              color: report.verdict === "PASS" ? "#4caf50" : "#f44336",
            }}>
              Verdict: {report.verdict}
            </div>
            <Row label="Max stress" value={report.simulation?.max_stress} />
            <Row label="Max displacement" value={report.simulation?.max_displacement} />
            <Row label="Max force" value={report.simulation?.max_force} />
            <Row label="Mean stress" value={report.simulation?.mean_stress} />
          </div>
        )}

        {/* Replay slider */}
        {history.length > 0 && (
          <ReplaySlider
            steps={history.length}
            currentStep={replayStep}
            onChange={handleReplayChange}
          />
        )}

        {/* Color legend */}
        <div style={{ fontSize: 11, opacity: 0.7 }}>
          <label style={labelStyle}>Legend</label>
          <div style={{
            width: "100%", height: 10, borderRadius: 3, marginBottom: 4,
            background: viewMode === "displacement"
              ? "linear-gradient(to right, #2196f3, #ff9800)"
              : viewMode === "force"
                ? "linear-gradient(to right, #9c27b0, #f44336)"
                : "linear-gradient(to right, #4caf50, #f44336)",
          }} />
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10, opacity: 0.5 }}>
            <span>Low</span><span>High</span>
          </div>
          <div style={{ marginTop: 6, fontSize: 10 }}>
            <span style={{ color: "#ff9800" }}>&#9679;</span> Articulation point (critical)
            <br />
            <span style={{ color: "#ffeb3b" }}>&#9135;</span> Bridge edge
            <br />
            <span style={{ color: "#4fc3f7" }}>&#9679;</span> Free vertex (draggable)
          </div>
        </div>
      </div>

      {/* ═══ Center: 3D Scene ═══ */}
      <div style={{ flex: 1, position: "relative" }}>
        <Scene
          vertices={vertices}
          edges={edges}
          stressValues={stressValues}
          forceValues={forceValues}
          viewMode={viewMode}
          origVertices={origVerticesRef.current}
          graphAnalysis={graphAnalysis}
          onVertexDrag={handleVertexDrag}
          draggable={!running}
        />

        {/* Stats overlay */}
        <div style={{
          position: "absolute", top: 12, right: 12,
          background: "rgba(0,0,0,0.7)", padding: "10px 14px",
          borderRadius: 6, fontSize: 11,
        }}>
          <Row label="Vertices" value={vertices.length} />
          <Row label="Edges" value={edges.length} />
          <Row label="View" value={viewMode} />
        </div>
      </div>

      {/* ═══ Right panel: Audit Log ═══ */}
      <div style={{
        width: 320, background: "rgba(0,0,0,0.9)",
        borderLeft: "1px solid #222", display: "flex", flexDirection: "column",
      }}>
        <AuditLog logs={auditLogs} />
      </div>
    </div>
  );
}

function Row({ label, value }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 3 }}>
      <span style={{ opacity: 0.5 }}>{label}</span>
      <span style={{ fontWeight: 600 }}>{value}</span>
    </div>
  );
}

const labelStyle = { display: "block", fontSize: 11, opacity: 0.5, marginBottom: 4, fontWeight: 600 };
const selectStyle = {
  width: "100%", padding: "6px 8px", background: "#1a1a2e", color: "#eee",
  border: "1px solid #333", borderRadius: 4, fontSize: 13, cursor: "pointer",
};
const btnStyle = {
  background: "#4fc3f7", color: "#000", border: "none",
  padding: "10px 16px", borderRadius: 6, cursor: "pointer",
  fontWeight: 700, fontSize: 13, width: "100%", letterSpacing: 0.5,
};
const smallBtnStyle = {
  border: "none", padding: "5px 8px", borderRadius: 4,
  cursor: "pointer", fontSize: 11, flex: 1, fontWeight: 600,
};
