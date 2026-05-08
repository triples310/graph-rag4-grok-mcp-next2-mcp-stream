"use client";

import { useState, useRef } from "react";
import { Upload, Server, X } from "lucide-react";
import toast from "react-hot-toast";

interface UploadMenuProps {
  token: string;
  onClose: () => void;
  onUploadSuccess: (message: string) => void;
}

export default function UploadMenu({ token, onClose, onUploadSuccess }: UploadMenuProps) {
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleUploadPDF = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".pdf")) {
      toast.error("Only PDF files allowed");
      return;
    }
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
      const res = await fetch(`${API_URL}/upload-pdf`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Upload failed");
      onUploadSuccess(
        `PDF "${data.pdf_name}" uploaded. Graph built with ${data.nodes_created} nodes.`
      );
    } catch (error: any) {
      toast.error(error.message || "Upload error");
    } finally {
      setUploading(false);
    }
  };

  const handleMCPSelect = () => {
    onClose();
    toast.success("MCP server settings are in the sidebar (left menu).");
  };

  return (
    <div className="absolute bottom-full left-0 mb-2 bg-white border border-gray-200 rounded-lg shadow-lg z-50 p-2 min-w-[180px]">
      <div className="flex justify-between items-center mb-2 px-2">
        <span className="text-xs text-gray-400 font-medium">Add...</span>
        <button onClick={onClose} className="p-0.5 rounded hover:bg-gray-100">
          <X size={14} className="text-gray-500" />
        </button>
      </div>
      <button
        onClick={() => fileInputRef.current?.click()}
        disabled={uploading}
        className="w-full flex items-center gap-2 px-3 py-2 text-sm text-left rounded hover:bg-gray-50 transition text-black"
      >
        <Upload size={16} />
        {uploading ? "Uploading..." : "Upload PDF"}
      </button>
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleUploadPDF}
        accept=".pdf"
        className="hidden"
      />
      <button
        onClick={handleMCPSelect}
        className="w-full flex items-center gap-2 px-3 py-2 text-sm text-left rounded hover:bg-gray-50 transition mt-1 text-black"
      >
        <Server size={16} />
        Connect MCP Server
      </button>
    </div>
  );
}