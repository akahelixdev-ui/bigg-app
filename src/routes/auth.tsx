import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { z } from "zod";
import { toast } from "sonner";
import { isSupabaseConfigured, supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getWebsiteUrl } from "@/lib/websiteLinks";

const safePath = (r: unknown) =>
  typeof r === "string" && r.startsWith("/") && !r.startsWith("//") ? r : undefined;

export const Route = createFileRoute("/auth")({
  validateSearch: (
    s: Record<string, unknown>,
  ): { redirect?: string; mode?: "signin" | "signup" } => {
    const r = safePath(s["redirect"]);
    const m = s["mode"] === "signup" ? "signup" : s["mode"] === "signin" ? "signin" : undefined;
    return {
      ...(r ? { redirect: r } : {}),
      ...(m ? { mode: m } : {}),
    };
  },
  head: () => ({
    meta: [
      { title: "Sign in — BIGG Research Portal" },
      {
        name: "description",
        content: "Sign in or create a researcher account to submit and track proposals with BIGG.",
      },
      { property: "og:title", content: "Sign in — BIGG Research Portal" },
      {
        property: "og:description",
        content: "Researcher accounts for proposal submission and project tracking.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

const schema = z.object({
  email: z.string().trim().email("Enter a valid email").max(255),
  password: z.string().min(8, "Password must be at least 8 characters").max(72),
  fullName: z.string().trim().max(120).optional(),
});

function AuthPage() {
  const { redirect, mode: searchMode } = Route.useSearch();
  const navigate = useNavigate();
  const [mode, setMode] = useState<"signin" | "signup">(
    searchMode === "signup" ? "signup" : "signin",
  );
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [form, setForm] = useState({ email: "", password: "", fullName: "" });
  const dest = redirect ?? "/portal";
  const websiteHref = getWebsiteUrl("/");
  const configured = isSupabaseConfigured();

  useEffect(() => {
    if (searchMode) setMode(searchMode);
  }, [searchMode]);

  useEffect(() => {
    if (!configured) return;
    const pending = sessionStorage.getItem("bigg-after-auth");
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) {
        sessionStorage.removeItem("bigg-after-auth");
        window.location.assign(safePath(pending) ?? dest);
      }
    });
  }, [dest, configured]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!configured) {
      toast.error("Authentication is not configured yet. Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY.");
      return;
    }
    const parsed = schema.safeParse(form);
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Check the form");
      return;
    }
    if (mode === "signup" && !form.fullName.trim()) {
      toast.error("Enter your full name");
      return;
    }
    setBusy(true);
    try {
      if (mode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({
          email: parsed.data.email,
          password: parsed.data.password,
        });
        if (error) throw error;
        navigate({ to: dest as "/portal", replace: true });
      } else {
        const { data, error } = await supabase.auth.signUp({
          email: parsed.data.email,
          password: parsed.data.password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth?redirect=${encodeURIComponent(dest)}`,
            data: { full_name: form.fullName.trim() },
          },
        });
        if (error) throw error;
        if (data.session) navigate({ to: dest as "/portal", replace: true });
        else setSent(true);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Sign-in failed");
    } finally {
      setBusy(false);
    }
  }

  async function googleSignIn() {
    if (!configured) {
      toast.error("Authentication is not configured yet. Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY.");
      return;
    }
    sessionStorage.setItem("bigg-after-auth", dest);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth` },
    });
    if (error) {
      sessionStorage.removeItem("bigg-after-auth");
      toast.error("Sign-in failed. Please try again.");
    }
  }

  return (
    <div className="grid min-h-screen bg-background lg:grid-cols-2">
      <div className="flex flex-col px-6 py-8 md:px-12">
        {/^https?:\/\//i.test(websiteHref) ? (
          <a href={websiteHref} className="text-lg font-semibold tracking-[0.18em]">
            BIGG
          </a>
        ) : (
          <Link to="/portal" className="text-lg font-semibold tracking-[0.18em]">
            BIGG
          </Link>
        )}
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-12">
          <p className="eyebrow text-primary">Research Portal</p>
          <h1 className="mt-4 text-4xl font-light tracking-tight">
            {sent ? "Check your email" : mode === "signin" ? "Welcome back" : "Create your account"}
          </h1>
          {sent ? (
            <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
              We sent a confirmation link to{" "}
              <span className="font-medium text-foreground">{form.email}</span>. Open it to activate
              your account and continue.
            </p>
          ) : (
            <>
              <p className="mt-3 text-sm text-muted-foreground">
                {mode === "signin"
                  ? "Sign in to submit and track your research proposals."
                  : "Researchers need an account to submit proposals."}
              </p>
              {!configured && (
                <div role="status" className="mt-6 rounded-md border border-border bg-secondary/60 p-3 text-xs text-muted-foreground">
                  <p>Neon Auth integration is pending — all portal views are open for preview.</p>
                  <Link to="/portal" className="mt-1.5 inline-block font-medium text-primary hover:underline">
                    Open Research Portal →
                  </Link>
                </div>
              )}
              <div className="mt-8 grid gap-2">
                <button
                  type="button"
                  onClick={() => void googleSignIn()}
                  className="inline-flex h-10 items-center justify-center gap-[10px] rounded-md border border-[#747775] bg-[#FFFFFF] px-3 text-sm font-medium text-[#1F1F1F]"
                >
                  <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24">
                    <path
                      fill="#4285F4"
                      d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
                    />
                  </svg>
                  Continue with Google
                </button>
              </div>
              <div className="my-6 flex items-center gap-3 text-xs text-muted-foreground">
                <span className="h-px flex-1 bg-border" />
                or with email
                <span className="h-px flex-1 bg-border" />
              </div>
              <form onSubmit={submit} className="grid gap-4" noValidate>
                {mode === "signup" && (
                  <div className="grid gap-1.5">
                    <Label htmlFor="fullName">Full name</Label>
                    <Input
                      id="fullName"
                      autoComplete="name"
                      value={form.fullName}
                      onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                    />
                  </div>
                )}
                <div className="grid gap-1.5">
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    type="email"
                    autoComplete="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="password">Password</Label>
                  <Input
                    id="password"
                    type="password"
                    autoComplete={mode === "signin" ? "current-password" : "new-password"}
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                  />
                </div>
                <Button type="submit" disabled={busy} className="mt-2">
                  {busy ? "Please wait…" : mode === "signin" ? "Sign in" : "Create account"}
                </Button>
              </form>
              <p className="mt-6 text-sm text-muted-foreground">
                {mode === "signin" ? "New to BIGG? " : "Already have an account? "}
                <button
                  type="button"
                  className="font-medium text-primary hover:underline"
                  onClick={() => setMode(mode === "signin" ? "signup" : "signin")}
                >
                  {mode === "signin" ? "Create an account" : "Sign in"}
                </button>
              </p>
            </>
          )}
        </div>
      </div>
      <div className="relative hidden overflow-hidden lg:block">
        <img
          src="/photos/lab-wide.jpg"
          alt="BIGG genomics laboratory"
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div className="absolute inset-x-0 bottom-0 bg-linear-to-t from-ink/80 to-transparent p-12 text-ink-foreground">
          <p className="font-serif text-3xl italic">From proposal to publication-ready results.</p>
          <p className="eyebrow mt-3 opacity-70">BIGG Research Portal</p>
        </div>
      </div>
    </div>
  );
}
