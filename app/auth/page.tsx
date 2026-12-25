"use client";
import { useState, useEffect, useSyncExternalStore } from "react";
import { LoginPage } from "./LoginPage";
import { SignupPage } from "./SignupPage";
import { CreateSalonPage } from "./CreateSalonPage";
import { ForgotPasswordPage } from "./ForgotPasswordPage";
import { useRouter } from "next/navigation";
import { Toaster } from "../../components/ui/sonner";

function subscribeToLanguage(onChange: () => void) {
  window.addEventListener("pb_lang_change", onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener("pb_lang_change", onChange);
    window.removeEventListener("storage", onChange);
  };
}

export default function AuthPage() {
  const router = useRouter();
  const isChinese = useSyncExternalStore(
    subscribeToLanguage,
    () => localStorage.getItem("pb_lang") === "zh-CN",
    () => false,
  );
  const [view, setView] = useState<
    "login" | "signup" | "create-salon" | "forgot-password"
  >("login");

  const navigateWithTranslate = (path: string) => {
    try {
      const lang = localStorage.getItem("pb_lang");
      if (lang && lang !== "en") {
        window.location.href = path;
        return;
      }
    } catch (error) {
      console.error("Failed to read language preference:", error);
    }
    router.push(path);
  };

  // Initialize theme for users on auth page
  useEffect(() => {
    try {
      const savedTheme = localStorage.getItem("theme");
      if (!savedTheme) {
        // First-time visitor: detect system preference
        const prefersDark = window.matchMedia(
          "(prefers-color-scheme: dark)",
        ).matches;
        localStorage.setItem("theme", prefersDark ? "dark" : "light");
        if (prefersDark) {
          document.documentElement.classList.add("dark");
        } else {
          document.documentElement.classList.remove("dark");
        }
      }
    } catch (error) {
      console.error("Failed to initialize theme:", error);
    }
  }, []);

  const handleLogin = async (user: any, tokens: any) => {
    try {
      sessionStorage.removeItem("pb_lang_restore");
      if (!isChinese) {
        localStorage.setItem("pb_lang", "en");
        document.cookie = "googtrans=/en/en; path=/";
        const translateWindow = window as Window & {
          setGoogleTranslateLanguage?: (lang: string) => void;
        };
        translateWindow.setGoogleTranslateLanguage?.("en");
        window.dispatchEvent(new CustomEvent("pb_lang_change", { detail: "en" }));
      }
    } catch (error) {
      console.error("Failed to adjust language preference:", error);
    }

    // Store tokens in localStorage
    if (tokens?.accessToken) {
      localStorage.setItem("accessToken", tokens.accessToken);
      // Also store in cookie for middleware
      document.cookie = `accessToken=${tokens.accessToken}; path=/; max-age=${
        3 * 60 * 60
      }`; // 3 hours
    }
    if (tokens?.refreshToken) {
      localStorage.setItem("refreshToken", tokens.refreshToken);
      document.cookie = `refreshToken=${tokens.refreshToken}; path=/; max-age=${
        15 * 24 * 60 * 60
      }`; // 15 days
    }

    // Store user data
    if (user) {
      localStorage.setItem("user", JSON.stringify(user));
    }

    // Check if user has a salon
    try {
      const response = await fetch("/api/salons/my-salons", {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${tokens.accessToken}`,
        },
      });

      if (response.ok) {
        const data = await response.json();

        // If user has no salons, prompt to create one
        if (!data.data || data.data.length === 0) {
          setView("create-salon");
          return;
        }

        // Store first salon as active salon
        if (data.data.length > 0) {
          localStorage.setItem("salon", JSON.stringify(data.data[0]));
        }
      }
    } catch (error) {
      console.error("Failed to check salons:", error);
    }

    // Redirect to dashboard
    navigateWithTranslate("/home");
  };

  const handleSignupSuccess = async (user: any, tokens: any) => {
    // Store tokens and user data (already done in SignupPage, but ensure it's set)
    if (tokens?.accessToken) {
      localStorage.setItem("accessToken", tokens.accessToken);
    }
    if (tokens?.refreshToken) {
      localStorage.setItem("refreshToken", tokens.refreshToken);
    }
    if (user) {
      localStorage.setItem("user", JSON.stringify(user));
    }

    // Always prompt to create salon after signup
    setView("create-salon");
  };

  return (
    <div>
      {view === "login" ? (
        <LoginPage
          isChinese={isChinese}
          onBack={() => navigateWithTranslate("/")}
          onLogin={handleLogin}
          onSignup={() => setView("signup")}
          onForgotPassword={() => setView("forgot-password")}
        />
      ) : view === "signup" ? (
        <SignupPage
          isChinese={isChinese}
          onBack={() => setView("login")}
          onSignupSuccess={handleSignupSuccess}
        />
      ) : view === "forgot-password" ? (
        <ForgotPasswordPage onBack={() => setView("login")} />
      ) : (
        <CreateSalonPage
          onSalonCreated={() => navigateWithTranslate("/home")}
        />
      )}
      <Toaster />
    </div>
  );
}
