import React from "react";

const PARAMS_CONFIG = [
  { key: "youngs_modulus", label: "Material Stiffness (E)", min: 10, max: 1000, step: 10 },
  { key: "cross_section", label: "Cross-Section Area", min: 0.001, max: 0.1, step: 0.001 },
  { key: "gravity", label: "Gravity Load", min: -2, max: 0, step: 0.05 },
  { key: "damping", label: "Damping Factor", min: 0.1, max: 1.0, step: 0.05 },
  { key: "num_steps", label: "Simulation Steps", min: 3, max: 20, step: 1 },
];

export default function ParameterPanel({ params, setParams, disabled }) {
  const handleChange = (key, value) => {
    setParams((prev) => ({ ...prev, [key]: parseFloat(value) }));
  };

  return (
    <div>
      <label style={{ display: "block", fontSize: 11, opacity: 0.5, marginBottom: 4 }}>
        Simulation Parameters
      </label>
      {PARAMS_CONFIG.map(({ key, label, min, max, step }) => (
        <div key={key} style={{ marginBottom: 6 }}>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11 }}>
            <span style={{ opacity: 0.7 }}>{label}</span>
            <span style={{ color: "#4fc3f7" }}>{params[key]}</span>
          </div>
          <input
            type="range"
            min={min} max={max} step={step}
            value={params[key]}
            onChange={(e) => handleChange(key, e.target.value)}
            disabled={disabled}
            style={{ width: "100%", accentColor: "#4fc3f7" }}
          />
        </div>
      ))}
    </div>
  );
}
