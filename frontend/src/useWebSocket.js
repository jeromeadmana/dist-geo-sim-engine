import { useEffect, useRef, useState, useCallback } from "react";

const WS_BASE = process.env.REACT_APP_WS_URL || "ws://localhost:8000";

export default function useWebSocket(projectId) {
  const [lastMessage, setLastMessage] = useState(null);
  const wsRef = useRef(null);

  useEffect(() => {
    if (!projectId) return;

    const ws = new WebSocket(`${WS_BASE}/ws/simulation/${projectId}/`);
    ws.onmessage = (e) => setLastMessage(JSON.parse(e.data));
    ws.onclose = () => console.log("WebSocket closed");
    ws.onerror = (e) => console.error("WebSocket error:", e);
    wsRef.current = ws;

    return () => ws.close();
  }, [projectId]);

  const sendMessage = useCallback((data) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(data));
    }
  }, []);

  return { lastMessage, sendMessage };
}
