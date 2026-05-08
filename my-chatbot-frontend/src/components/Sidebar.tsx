"use client";

import { useAuth } from "@/contexts/AuthContext";
import { X, LogOut, Activity } from "lucide-react";
import { useState, useEffect } from "react";
import toast from "react-hot-toast";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export default function Sidebar({ onClose }: { onClose: () => void }) {
  const { username, logout, token } = useAuth();
  const [status, setStatus] = useState<any>(null);
  const [mcpEndpoint, setMcpEndpoint] = useState("");
  const [showMcpInput, setShowMcpInput] = useState(false);
  const [useMcp, setUseMcp] = useState(false);

  useEffect(() => {
    fetchStatus();
  }, [token]);

  useEffect(() => {
    const savedUseMcp = localStorage.getItem("use-mcp") === "true";
    setUseMcp(savedUseMcp);
  }, []);

  const fetchStatus = async () => {
    try {
      const res = await fetch(`${API_URL}/status`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      setStatus(data);
      const savedMcp = localStorage.getItem("mcp-endpoint");
      if (savedMcp) setMcpEndpoint(savedMcp);
    } catch (e) {
      console.error(e);
    }
  };

  const handleSaveMcp = () => {
    if (mcpEndpoint.trim()) {
      localStorage.setItem("mcp-endpoint", mcpEndpoint.trim());
      window.dispatchEvent(new Event('mcp-settings-changed')); 
      setShowMcpInput(false);
      toast.success("MCP endpoint saved");
    }
  };

  const handleToggleMcp = () => {
    const newValue = !useMcp;
    setUseMcp(newValue);
    localStorage.setItem("use-mcp", String(newValue));
    window.dispatchEvent(new Event('mcp-settings-changed'));
    toast.success(newValue ? "MCP mode enabled" : "MCP mode disabled");
  };

  return (
    <div className="h-full bg-white border-r border-gray-200 p-4 flex flex-col text-black">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-lg font-semibold">Menu</h2>
        <button onClick={onClose} className="p-1 rounded hover:bg-gray-100">
          <X size={18} />
        </button>
      </div>

      <div className="mb-4">
        <p className="text-sm text-gray-500">Logged in as</p>
        <p className="font-medium">{username}</p>
      </div>

      {status && (
        <div className="mb-4 bg-gray-50 p-3 rounded-lg text-sm space-y-1">
          <div className="flex items-center gap-2">
            <Activity size={16} className="text-green-500" />
            <span className={status.has_graph ? "text-green-700" : "text-red-600"}>
              {status.has_graph ? "Graph ready" : "No graph uploaded"}
            </span>
          </div>
          {status.pdf_name && (
            <p className="text-gray-500 text-xs">PDF: {status.pdf_name}</p>
          )}
        </div>
      )}

      <div className="mb-4">
        <button
          onClick={() => setShowMcpInput(!showMcpInput)}
          className="w-full text-left text-sm px-3 py-2 bg-gray-50 rounded-md hover:bg-gray-100 flex items-center gap-2"
        >
          <Activity size={14} />
          MCP Server
        </button>
        {showMcpInput && (
          <div className="mt-2 space-y-2">
            <input
              type="text"
              placeholder="http://localhost:8001/mcp"
              value={mcpEndpoint}
              onChange={(e) => setMcpEndpoint(e.target.value)}
              className="w-full px-3 py-1.5 border border-gray-300 rounded text-sm text-black placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-black"
            />
            <div className="flex gap-2">
              <button
                onClick={handleSaveMcp}
                className="flex-1 px-2 py-1 bg-black text-white text-xs font-semibold rounded"
              >
                Save
              </button>
              <button
                onClick={() => {
                  localStorage.removeItem("mcp-endpoint");
                  window.dispatchEvent(new Event('mcp-settings-changed')); 
                  setMcpEndpoint("");
                  setShowMcpInput(false);
                }}
                className="px-2 py-1 border border-gray-300 rounded text-xs text-gray-600"
              >
                Clear
              </button>
            </div>
          </div>
        )}
        {mcpEndpoint && !showMcpInput && (
          <p className="text-xs text-gray-500 mt-1 truncate">{mcpEndpoint}</p>
        )}
      </div>

      <div className="mt-2 flex items-center gap-2">
        <label className="text-sm text-gray-600">Use MCP Server</label>
        <button
          onClick={handleToggleMcp}
          className={`px-3 py-1 text-xs rounded ${
            useMcp ? "bg-black text-white" : "bg-gray-100 text-black"
          }`}
        >
          {useMcp ? "ON" : "OFF"}
        </button>
      </div>

      <button
        onClick={logout}
        className="mt-auto w-full flex items-center justify-center gap-2 px-4 py-2 bg-red-50 hover:bg-red-100 text-red-600 rounded-md transition"
      >
        <LogOut size={16} />
        Logout
      </button>
    </div>
  );
}