import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { authApi } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { Eye, EyeOff, LockKeyhole } from "lucide-react";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Sign in — Clean Match Admin" },
      { name: "description", content: "Sign in to the Clean Match administration portal." },
    ],
  }),
  component: LoginPage,
});

function LoginPage() {
  const { login, user, isRestoring } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showReset, setShowReset] = useState(false);
  const [resetMessage, setResetMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!isRestoring && user && !showReset) {
      void navigate({ to: "/dashboard", replace: true });
    }
  }, [isRestoring, user, showReset, navigate]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f2f8fb] px-4 py-8 sm:px-6">
      <section className="w-full max-w-md" aria-label="Clean Match admin sign in">
        <Card className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-[0_20px_60px_-36px_rgba(15,35,65,0.28)] sm:p-9">
          <div className="mb-7 flex flex-col items-center text-center">
            <img src="/images/clean-match-logo.png" alt="Clean Match — Book. Relax. We’ll do the cleaning." className="mb-4 size-28 object-contain" />
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-emerald-800">Staff portal</p>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-950">{showReset ? "Reset your password" : "Welcome back"}</h1>
            <p className="mt-2 text-sm leading-6 text-slate-500">
              {showReset ? "Enter your staff email and we’ll send reset instructions." : "Sign in to your Clean Match account."}
            </p>
          </div>

          {showReset ? (
                <form className="space-y-5" onSubmit={async (event) => {
                  event.preventDefault();
                  setError(null);
                  setResetMessage(null);
                  setIsSubmitting(true);
                  try {
                    await authApi.requestPasswordReset(email);
                    setResetMessage("If this email is registered, password-reset instructions have been sent.");
                  } catch (cause) {
                    setError(cause instanceof Error ? cause.message : "Unable to request a reset.");
                  } finally {
                    setIsSubmitting(false);
                  }
                }}>
                  <div className="space-y-2">
                    <Label htmlFor="reset-email">Staff email</Label>
                    <Input id="reset-email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required className="h-12 rounded-xl bg-slate-50/70" />
                  </div>
                  {error && <p className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive" role="alert">{error}</p>}
                  {resetMessage && <p className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800" role="status">{resetMessage}</p>}
                  <Button type="submit" className="h-12 w-full rounded-xl bg-[#087b58] font-semibold hover:bg-[#066747]" disabled={isSubmitting}>{isSubmitting ? "Sending…" : "Send reset instructions"}</Button>
                  <Button type="button" variant="ghost" className="w-full text-slate-600" onClick={() => { setShowReset(false); setError(null); setResetMessage(null); }}>Back to sign in</Button>
                </form>
              ) : (
                <form className="space-y-5" onSubmit={async (event) => {
                  event.preventDefault();
                  setError(null);
                  setIsSubmitting(true);
                  try {
                    await login(email, password);
                    navigate({ to: "/dashboard" });
                  } catch (cause) {
                    setError(cause instanceof Error ? cause.message : "Unable to sign in.");
                  } finally {
                    setIsSubmitting(false);
                  }
                }}>
                  <div className="space-y-2">
                    <Label htmlFor="email">Email or username</Label>
                    <Input id="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} required placeholder="you@clean-match.co.ke" className="h-12 rounded-xl bg-slate-50/70" />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="password">Password</Label>
                    <div className="relative">
                      <Input id="password" type={showPassword ? "text" : "password"} autoComplete="current-password" className="h-12 rounded-xl bg-slate-50/70 pr-11" value={password} onChange={(event) => setPassword(event.target.value)} required />
                      <button type="button" className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-xl text-slate-400 transition-colors hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword}>
                        {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                      </button>
                    </div>
                  </div>
                  {error && <p className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive" role="alert">{error}</p>}
                  <Button type="submit" className="h-12 w-full rounded-xl bg-[#087b58] font-semibold shadow-sm transition-colors hover:bg-[#066747]" disabled={isSubmitting}>{isSubmitting ? "Signing in…" : "Sign in"}</Button>
                  <div className="text-center pt-1">
                    <Button type="button" variant="link" className="h-auto p-0 text-sm font-medium text-[#315b8f]" onClick={() => { setShowReset(true); setError(null); }}>Forgot your password?</Button>
                  </div>
                </form>
          )}
          <p className="mt-6 flex items-center justify-center gap-2 text-xs text-slate-500"><LockKeyhole className="size-3.5" aria-hidden="true" />Secure staff sign in</p>
        </Card>
      </section>
    </main>
  );
}

