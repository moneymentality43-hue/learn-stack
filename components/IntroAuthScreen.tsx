"use client";

import React, { useState } from "react";
import { BookOpen, Sparkles, Eye, EyeOff, ArrowRight } from "lucide-react";
import type { PublicUser } from "@/lib/auth-service";

interface IntroAuthScreenProps {
  onAuthenticated: (user: PublicUser) => void;
}

export function IntroAuthScreen({ onAuthenticated }: IntroAuthScreenProps) {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [identifier, setIdentifier] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const endpoint =
        mode === "login" ? "/api/auth/login" : "/api/auth/signup";
      const payload =
        mode === "login"
          ? { identifier, password }
          : { username, email: email.trim() || undefined, password };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await res.json().catch(() => ({}))) as {
        user?: PublicUser;
        error?: string;
      };

      if (!res.ok || !data.user) {
        setError(data.error || "Authentication failed. Please check your inputs.");
        setSubmitting(false);
        return;
      }

      onAuthenticated(data.user);
    } catch {
      setError("Network error. Please check your connection and try again.");
      setSubmitting(false);
    }
  }

  return (
    <main className="min-h-dvh flex flex-col justify-center px-5 py-10">
      <div className="w-full max-w-md mx-auto">
        {/* Branded Intro Header */}
        <div className="flex flex-col items-center text-center mb-8">
          <div
            className="w-16 h-16 rounded-2xl flex items-center justify-center shadow-sm mb-4 border"
            style={{
              backgroundColor: "var(--bg-card)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <BookOpen
              className="w-8 h-8"
              style={{ color: "var(--accent-curiosity)" }}
            />
          </div>

          <div
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium mb-3 border"
            style={{
              backgroundColor: "var(--bg-card)",
              borderColor: "var(--border-subtle)",
              color: "var(--text-muted)",
              fontFamily: "var(--font-heading), sans-serif",
            }}
          >
            <Sparkles
              className="w-3.5 h-3.5"
              style={{ color: "var(--accent-curiosity)" }}
            />
            Light-Novel Flow Learning
          </div>

          <h1
            className="text-3xl font-extrabold tracking-tight mb-2"
            style={{ fontFamily: "var(--font-heading), sans-serif" }}
          >
            ScrollNovel
          </h1>
          <p
            className="text-sm leading-relaxed max-w-xs"
            style={{ color: "var(--text-muted)" }}
          >
            Replace fragmented 30-second doomscrolling with unbroken 5-minute
            curiosity chapters powered by your own Web LLM.
          </p>
        </div>

        {/* Auth Card */}
        <div
          className="rounded-2xl p-6 border shadow-sm"
          style={{
            backgroundColor: "var(--bg-card)",
            borderColor: "var(--border-subtle)",
          }}
        >
          {/* Mode Switcher */}
          <div
            className="grid grid-cols-2 p-1 rounded-xl mb-6 border"
            style={{
              backgroundColor: "var(--bg-canvas)",
              borderColor: "var(--border-subtle)",
              fontFamily: "var(--font-heading), sans-serif",
            }}
          >
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setError(null);
              }}
              className="py-2 text-sm font-bold rounded-lg transition-all cursor-pointer"
              style={{
                backgroundColor:
                  mode === "login" ? "var(--bg-card)" : "transparent",
                color:
                  mode === "login" ? "var(--text-body)" : "var(--text-muted)",
              }}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("signup");
                setError(null);
              }}
              className="py-2 text-sm font-bold rounded-lg transition-all cursor-pointer"
              style={{
                backgroundColor:
                  mode === "signup" ? "var(--bg-card)" : "transparent",
                color:
                  mode === "signup" ? "var(--text-body)" : "var(--text-muted)",
              }}
            >
              Create Account
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === "login" ? (
              <div>
                <label
                  htmlFor="auth-identifier"
                  className="block text-xs font-bold uppercase tracking-wider mb-1.5"
                  style={{
                    color: "var(--text-muted)",
                    fontFamily: "var(--font-heading), sans-serif",
                  }}
                >
                  Username or Email
                </label>
                <input
                  id="auth-identifier"
                  type="text"
                  autoComplete="username"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="e.g. jaideep or you@example.com"
                  className="w-full px-3.5 py-2.5 rounded-xl border text-base outline-none focus:ring-2"
                  style={{
                    backgroundColor: "var(--bg-canvas)",
                    borderColor: "var(--border-subtle)",
                    color: "var(--text-body)",
                  }}
                />
              </div>
            ) : (
              <>
                <div>
                  <label
                    htmlFor="auth-username"
                    className="block text-xs font-bold uppercase tracking-wider mb-1.5"
                    style={{
                      color: "var(--text-muted)",
                      fontFamily: "var(--font-heading), sans-serif",
                    }}
                  >
                    Username
                  </label>
                  <input
                    id="auth-username"
                    type="text"
                    autoComplete="username"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="3–30 letters, numbers, or _"
                    className="w-full px-3.5 py-2.5 rounded-xl border text-base outline-none focus:ring-2"
                    style={{
                      backgroundColor: "var(--bg-canvas)",
                      borderColor: "var(--border-subtle)",
                      color: "var(--text-body)",
                    }}
                  />
                </div>

                <div>
                  <label
                    htmlFor="auth-email"
                    className="block text-xs font-bold uppercase tracking-wider mb-1.5"
                    style={{
                      color: "var(--text-muted)",
                      fontFamily: "var(--font-heading), sans-serif",
                    }}
                  >
                    Email{" "}
                    <span className="font-normal lowercase">(optional)</span>
                  </label>
                  <input
                    id="auth-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full px-3.5 py-2.5 rounded-xl border text-base outline-none focus:ring-2"
                    style={{
                      backgroundColor: "var(--bg-canvas)",
                      borderColor: "var(--border-subtle)",
                      color: "var(--text-body)",
                    }}
                  />
                </div>
              </>
            )}

            <div>
              <label
                htmlFor="auth-password"
                className="block text-xs font-bold uppercase tracking-wider mb-1.5"
                style={{
                  color: "var(--text-muted)",
                  fontFamily: "var(--font-heading), sans-serif",
                }}
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="auth-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete={
                    mode === "login" ? "current-password" : "new-password"
                  }
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                  className="w-full pl-3.5 pr-11 py-2.5 rounded-xl border text-base outline-none focus:ring-2"
                  style={{
                    backgroundColor: "var(--bg-canvas)",
                    borderColor: "var(--border-subtle)",
                    color: "var(--text-body)",
                  }}
                />
                <button
                  type="button"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 cursor-pointer"
                  style={{ color: "var(--text-muted)" }}
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="px-3.5 py-2.5 rounded-xl text-sm font-medium border"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--accent-curiosity)",
                  color: "var(--accent-curiosity)",
                }}
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 px-4 rounded-xl font-bold text-white flex items-center justify-center gap-2 transition-opacity disabled:opacity-60 cursor-pointer"
              style={{
                backgroundColor: "var(--accent-curiosity)",
                fontFamily: "var(--font-heading), sans-serif",
              }}
            >
              {submitting
                ? mode === "login"
                  ? "Signing In..."
                  : "Creating Account..."
                : mode === "login"
                  ? "Enter Your Library"
                  : "Start Learning"}
              {!submitting && <ArrowRight className="w-4 h-4" />}
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}