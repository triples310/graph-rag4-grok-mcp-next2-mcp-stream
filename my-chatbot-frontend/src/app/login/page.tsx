"use client";
import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import Link from "next/link";
import { Loader2 } from "lucide-react";

export default function LoginPage() {
  const { login, isLoading } = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    try {
      await login(username, password);
    } catch (err: any) {
      setError(err.message);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-100">
      {/* Card — fixed width, never stretches full screen */}
      <div className="w-[400px] bg-white rounded-2xl shadow-md px-10 py-10">
        {/* Header */}
        <h1 className="text-3xl font-bold text-center text-gray-900 mb-1">
          Sign in
        </h1>
        <p className="text-sm text-gray-500 text-center mb-8">
          Sign in below to access your account
        </p>

        {/* Form — no labels, underline-only inputs */}
        <form onSubmit={handleSubmit} className="space-y-6">
          <input
            type="text"
            placeholder="Username"
            required
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className="w-full bg-transparent border-0 border-b border-gray-300 py-2 text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:border-gray-700 transition-colors"
          />

          <input
            type="password"
            placeholder="Password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full bg-transparent border-0 border-b border-gray-300 py-2 text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:border-gray-700 transition-colors"
          />

          <button
            type="submit"
            disabled={isLoading}
            className="w-full py-3 mt-2 bg-gray-900 text-white text-sm font-semibold rounded-lg hover:bg-black transition-colors disabled:opacity-50 flex items-center justify-center"
          >
            {isLoading ? <Loader2 className="animate-spin w-4 h-4" /> : "Sign in"}
          </button>

          {error && (
            <p className="text-red-500 text-xs text-center">{error}</p>
          )}
        </form>

        {/* Footer */}
        <p className="mt-6 text-center text-sm text-gray-500">
          Don&apos;t have an account yet?{" "}
          <Link href="/register" className="text-gray-900 font-semibold hover:underline">
            Sign up
          </Link>{" "}
          .
        </p>
      </div>
    </div>
  );
}