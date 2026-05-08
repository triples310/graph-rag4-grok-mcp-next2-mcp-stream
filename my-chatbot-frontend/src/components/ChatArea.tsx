"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { Send, Plus, Menu } from "lucide-react";
import UploadMenu from "./UploadMenu";
import toast from "react-hot-toast";

interface Message {
  role: "user" | "bot";
  content: string;
}

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

// ✅ SSE response parser (because MCP returns text/event-stream, not plain JSON)
async function parseMcpResponse(res: Response): Promise<any> {
  const text = await res.text();
  const dataMatch = text.match(/^data: (.*)$/m);
  if (!dataMatch) throw new Error("No data in SSE response");
  return JSON.parse(dataMatch[1]);
}

// Helper: Initialize MCP session and return session ID
const initializeMcpSession = async (mcpUrl: string): Promise<string> => {
  const initPayload = {
    jsonrpc: "2.0",
    id: 1,
    method: "initialize",
    params: {
      protocolVersion: "2025-03-26",
      capabilities: {},
      clientInfo: { name: "graphrag-web", version: "1.0.0" },
    },
  };

  const res = await fetch(mcpUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
    },
    body: JSON.stringify(initPayload),
  });

  if (!res.ok) {
    const errorText = await res.text();
    throw new Error(`MCP initialize failed (${res.status}): ${errorText}`);
  }

  const sessionId = res.headers.get("mcp-session-id");
  if (!sessionId) {
    console.warn("MCP server did not return mcp-session-id header");
    return "";
  }
  return sessionId;
};

/**
 * Parses user input to decide which MCP tool to call.
 * Returns { toolName, arguments }.
 * Defaults to "chat" with the original question.
 */
function parseMcpCommand(userInput: string, loggedInUsername: string): { toolName: string; args: any } {
  const lowerInput = userInput.toLowerCase();

  // Example: "check my database with get_status tool and username alice"
  // We'll detect "get_status" and try to extract a username.
  if (lowerInput.includes("get_status")) {
    // Try to extract username after "username"
    const usernameMatch = userInput.match(/username\s+(\w+)/i);
    const targetUsername = usernameMatch ? usernameMatch[1] : loggedInUsername;
    return {
      toolName: "get_status",
      args: { username: targetUsername },
    };
  }

  // Default: chat tool
  return {
    toolName: "chat",
    args: {
      username: loggedInUsername,
      question: userInput,
    },
  };
}

export default function ChatArea({
  sidebarOpen,
  toggleSidebar,
}: {
  sidebarOpen: boolean;
  toggleSidebar: () => void;
}) {
  const { token, username } = useAuth();
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [showUploadMenu, setShowUploadMenu] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const [mcpEndpoint, setMcpEndpoint] = useState("");
  const [useMcp, setUseMcp] = useState(false);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    const savedEndpoint = localStorage.getItem("mcp-endpoint") || "";
    const savedUseMcp = localStorage.getItem("use-mcp") === "true";
    setMcpEndpoint(savedEndpoint);
    setUseMcp(savedUseMcp);

    const storageHandler = () => {
      setMcpEndpoint(localStorage.getItem("mcp-endpoint") || "");
      setUseMcp(localStorage.getItem("use-mcp") === "true");
    };
    window.addEventListener("storage", storageHandler);
    return () => window.removeEventListener("storage", storageHandler);
  }, []);

  useEffect(() => {
    const updateFromStorage = () => {
      setMcpEndpoint(localStorage.getItem("mcp-endpoint") || "");
      setUseMcp(localStorage.getItem("use-mcp") === "true");
    };
    updateFromStorage();

    window.addEventListener("mcp-settings-changed", updateFromStorage);
    return () => window.removeEventListener("mcp-settings-changed", updateFromStorage);
  }, []);

  // Helper: Get or create MCP session ID for current user
  const getMcpSessionId = useCallback(
    async (mcpUrl: string, user: string): Promise<string> => {
      const storageKey = `mcp-session-${user}`;
      let sessionId = sessionStorage.getItem(storageKey);

      if (!sessionId) {
        sessionId = await initializeMcpSession(mcpUrl);
        if (sessionId) {
          sessionStorage.setItem(storageKey, sessionId);
        }
      }
      return sessionId;
    },
    []
  );

  // Helper: Extract answer from MCP response
  const processMcpResponse = (data: any, setAnswer: (text: string) => void) => {
    console.log("MCP response:", data);

    if (data.result?.content?.[0]?.text) {
      setAnswer(data.result.content[0].text);
    } else if (data.result?.content?.[0]?.data) {
      setAnswer(JSON.stringify(data.result.content[0].data));
    } else if (data.error) {
      setAnswer(`MCP error: ${data.error.message || JSON.stringify(data.error)}`);
    } else {
      setAnswer("MCP server did not return a valid response.");
    }
  };

  const handleSend = async () => {
    if (!input.trim()) return;
    const userMsg: Message = { role: "user", content: input.trim() };
    setMessages((prev) => [...prev, userMsg]);
    const currentInput = input.trim();
    setInput("");
    setIsLoading(true);

    try {
      let answer = "";

      if (useMcp && mcpEndpoint) {
        if (!username) {
          answer = "User not logged in. Please refresh the page.";
        } else {
          const mcpUrl = mcpEndpoint.replace(/\/$/, "");

          // 🧠 Decide which tool to call based on user input
          const { toolName, args } = parseMcpCommand(currentInput, username);

          const payload = {
            jsonrpc: "2.0",
            method: "tools/call",
            params: {
              name: toolName,
              arguments: args,
            },
            id: Date.now(),
          };

          try {
            // Get session ID (initialize if needed)
            const sessionId = await getMcpSessionId(mcpUrl, username);

            const headers: Record<string, string> = {
              "Content-Type": "application/json",
              Accept: "application/json, text/event-stream",
            };
            if (sessionId) {
              headers["mcp-session-id"] = sessionId;
            }

            let res = await fetch(mcpUrl, {
              method: "POST",
              headers,
              body: JSON.stringify(payload),
            });

            // Handle potential session expiration / invalid session
            if (res.status === 400 || res.status === 404) {
              sessionStorage.removeItem(`mcp-session-${username}`);
              const newSessionId = await initializeMcpSession(mcpUrl);

              const retryHeaders: Record<string, string> = {
                "Content-Type": "application/json",
                Accept: "application/json, text/event-stream",
              };
              if (newSessionId) {
                retryHeaders["mcp-session-id"] = newSessionId;
                sessionStorage.setItem(`mcp-session-${username}`, newSessionId);
              }

              const retryRes = await fetch(mcpUrl, {
                method: "POST",
                headers: retryHeaders,
                body: JSON.stringify(payload),
              });

              const retryData = await parseMcpResponse(retryRes);
              processMcpResponse(retryData, (text) => {
                answer = text;
              });
            } else {
              const data = await parseMcpResponse(res);
              processMcpResponse(data, (text) => {
                answer = text;
              });
            }
          } catch (fetchError: any) {
            console.error("MCP fetch error:", fetchError);
            answer = `Connection error: ${fetchError.message || "Could not reach MCP server"}`;
          }
        }
      } else {
        // Fallback to FastAPI /chat endpoint (only supports chat, not get_status)
        const res = await fetch(`${API_URL}/chat`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ question: currentInput }),
        });
        const data = await res.json();
        answer = data.answer || "No response";
      }

      setMessages((prev) => [...prev, { role: "bot", content: answer }]);
    } catch (error) {
      console.error(error);
      toast.error("Failed to get response");
      setMessages((prev) => [
        ...prev,
        { role: "bot", content: "Error: Could not reach the server." },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const onUploadSuccess = (message: string) => {
    setMessages((prev) => [...prev, { role: "bot", content: message }]);
    setShowUploadMenu(false);
  };

  return (
    <div className="flex flex-col h-full bg-white">
      {/* Top bar */}
      <div className="h-14 border-b border-gray-200 flex items-center px-4 bg-white">
        <button
          onClick={toggleSidebar}
          className="mr-4 p-1 rounded hover:bg-gray-100"
        >
          <Menu size={20} className="text-black" />
        </button>
        <h1 className="text-lg font-semibold text-black">GraphRAG Chat</h1>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4 bg-gray-50">
        {messages.length === 0 && (
          <div className="text-center text-gray-400 mt-20">
            <p className="text-xl font-medium text-black">No messages yet</p>
            <p className="text-sm mt-2">Upload a PDF and ask a question!</p>
          </div>
        )}
        {messages.map((msg, idx) => (
          <div
            key={idx}
            className={`flex ${
              msg.role === "user" ? "justify-end" : "justify-start"
            }`}
          >
            <div
              className={`max-w-[80%] px-4 py-2 rounded-lg text-sm ${
                msg.role === "user"
                  ? "bg-black text-white"
                  : "bg-white text-black border border-gray-200"
              }`}
            >
              <p className="whitespace-pre-wrap">{msg.content}</p>
            </div>
          </div>
        ))}
        {isLoading && (
          <div className="flex justify-start">
            <div className="bg-white border border-gray-200 text-black px-4 py-2 rounded-lg text-sm">
              Thinking...
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input area */}
      <div className="border-t border-gray-200 p-4 bg-white">
        <div className="flex items-end gap-2 max-w-4xl mx-auto">
          {/* Plus button */}
          <div className="relative">
            <button
              onClick={() => setShowUploadMenu(!showUploadMenu)}
              className="p-2 rounded-full hover:bg-gray-100 transition"
            >
              <Plus size={20} className="text-black" />
            </button>
            {showUploadMenu && (
              <UploadMenu
                token={token!}
                onClose={() => setShowUploadMenu(false)}
                onUploadSuccess={onUploadSuccess}
              />
            )}
          </div>

          {/* Text input */}
          <textarea
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask something about your PDF... (or use 'get_status username alice')"
            rows={1}
            className="flex-1 resize-none border border-gray-300 rounded-lg px-4 py-2 text-black placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-black focus:border-transparent bg-white"
            style={{ maxHeight: "120px" }}
          />

          {/* Send button */}
          <button
            onClick={handleSend}
            disabled={!input.trim() || isLoading}
            className="p-2 rounded-full bg-black text-white hover:bg-gray-800 disabled:opacity-40 disabled:cursor-not-allowed transition"
          >
            <Send size={18} />
          </button>
        </div>
      </div>
    </div>
  );
}