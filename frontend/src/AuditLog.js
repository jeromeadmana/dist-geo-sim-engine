import React, { useRef, useEffect } from "react";

const LEVEL_COLORS = {
  info: "#4fc3f7",
  warn: "#ff9800",
  error: "#f44336",
};

const STAGE_LABELS = {
  "validate_geometry": "VALIDATE",
  "graph_analysis.articulation": "GRAPH:AP",
  "graph_analysis.redundancy": "GRAPH:RED",
  "graph_analysis.degree": "GRAPH:DEG",
  "graph_analysis": "GRAPH",
  "fea_simulation": "FEA",
  "generate_report": "REPORT",
  "pipeline": "PIPELINE",
};

export default function AuditLog({ logs }) {
  const bottomRef = useRef();

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [logs.length]);

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
      <div style={{
        padding: "12px 16px", borderBottom: "1px solid #333",
        fontSize: 13, fontWeight: "bold", color: "#4fc3f7",
      }}>
        Pipeline Audit Log ({logs.length})
      </div>
      <div style={{
        flex: 1, overflowY: "auto", padding: "8px 12px",
        fontFamily: "monospace", fontSize: 11, lineHeight: 1.6,
      }}>
        {logs.length === 0 && (
          <div style={{ opacity: 0.3, textAlign: "center", marginTop: 40 }}>
            Run a simulation to see audit trail
          </div>
        )}
        {logs.map((log, i) => {
          const time = log.timestamp
            ? new Date(log.timestamp).toLocaleTimeString()
            : "";
          const stageLabel = STAGE_LABELS[log.stage] || log.stage;
          return (
            <div key={i} style={{ marginBottom: 4 }}>
              <span style={{ opacity: 0.4 }}>{time}</span>{" "}
              <span style={{
                color: LEVEL_COLORS[log.level] || "#4fc3f7",
                fontWeight: "bold",
              }}>
                [{stageLabel}]
              </span>{" "}
              <span>{log.message}</span>
              {log.data && Object.keys(log.data).length > 0 && (
                <details style={{ marginLeft: 16, opacity: 0.6 }}>
                  <summary style={{ cursor: "pointer", fontSize: 10 }}>data</summary>
                  <pre style={{ fontSize: 9, maxHeight: 100, overflow: "auto" }}>
                    {JSON.stringify(log.data, null, 2)}
                  </pre>
                </details>
              )}
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>
    </div>
  );
}
