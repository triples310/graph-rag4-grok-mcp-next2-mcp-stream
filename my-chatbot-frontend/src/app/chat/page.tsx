"use client";

import { useState } from "react";
import ProtectedRoute from "@/components/ProtectedRoute";
import ChatArea from "@/components/ChatArea";
import Sidebar from "@/components/Sidebar";

export default function ChatPage() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  // Global state for MCP endpoint could be lifted here if needed

  return (
    <ProtectedRoute>
      <div className="flex h-screen bg-dark-bg">
        {/* Sidebar */}
        <div className={`${sidebarOpen ? "w-72" : "w-0"} transition-all duration-300 overflow-hidden border-r border-dark-border`}>
          {sidebarOpen && <Sidebar onClose={() => setSidebarOpen(false)} />}
        </div>

        {/* Main chat area */}
        <div className="flex-1 flex flex-col">
          <ChatArea sidebarOpen={sidebarOpen} toggleSidebar={() => setSidebarOpen(!sidebarOpen)} />
        </div>
      </div>
    </ProtectedRoute>
  );
}