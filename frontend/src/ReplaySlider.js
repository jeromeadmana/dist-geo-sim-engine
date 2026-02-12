import React from "react";

export default function ReplaySlider({ steps, currentStep, onChange }) {
  return (
    <div>
      <label style={{ display: "block", fontSize: 11, opacity: 0.5, marginBottom: 4 }}>
        Replay (Step {currentStep < 0 ? "LIVE" : currentStep + 1} / {steps})
      </label>
      <input
        type="range"
        min={0}
        max={steps - 1}
        value={currentStep < 0 ? steps - 1 : currentStep}
        onChange={(e) => onChange(parseInt(e.target.value, 10))}
        style={{ width: "100%", accentColor: "#4fc3f7" }}
      />
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10, opacity: 0.4 }}>
        <span>Step 1</span>
        <span>Step {steps}</span>
      </div>
    </div>
  );
}
