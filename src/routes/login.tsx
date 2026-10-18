import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useAuth } from "@/lib/auth";
import { authApi } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { CheckCheck, Eye, EyeOff, ShieldCheck } from "lucide-react";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Sign in — Clean Match Admin" },
      { name: "description", content: "Sign in to the Clean Match administration portal." },
    ],
  }),
  component: LoginPage,
});

function CleanMatchLogo() {
  return (
    <div className="flex items-center gap-3" aria-label="Clean Match">
      <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-white text-[#173a6b]">
        <CheckCheck className="size-5" strokeWidth={2.5} aria-hidden="true" />
      </div>
      <div className="leading-tight">
        <span className="block text-xl font-bold tracking-tight">clean-match</span>
        <span className="mt-1 block text-[11px] font-medium uppercase tracking-[0.16em] text-white/65">Admin portal</span>
      </div>
    </div>
  );
}

function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showReset, setShowReset] = useState(false);
  const [resetMessage, setResetMessage] = useState<string | null>(null);

  return (
    <main className="grid min-h-screen bg-slate-50 lg:grid-cols-2">
      <aside className="flex min-h-[230px] flex-col justify-between bg-gradient-to-br from-[#102d55] to-[#1c4774] px-7 py-7 text-white sm:px-10 sm:py-9 lg:min-h-screen lg:px-14 lg:py-12">
        <CleanMatchLogo />
        <div className="my-8 max-w-lg lg:my-0">
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-blue-200">Clean Match operations</p>
          <h1 className="text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">A simpler way to run your service.</h1>
          <p className="mt-4 hidden max-w-md text-base leading-7 text-white/70 sm:block">Manage bookings, teams, payments, and support from one clear workspace.</p>
        </div>
        <p className="hidden items-center gap-2 text-xs text-white/60 lg:flex">
          <ShieldCheck className="size-4 text-emerald-300" aria-hidden="true" /> Secure access for authorized staff
        </p>
      </aside>

      <section className="flex items-center justify-center px-5 py-10 sm:px-8 lg:px-12">
        <div className="w-full max-w-[420px]">
          <Card className="space-y-7 border-slate-200 bg-white p-6 shadow-lg shadow-slate-900/[0.04] sm:p-9">
            <div>
              <p className="mb-2 text-sm font-semibold text-primary">{showReset ? "Account recovery" : "Admin portal"}</p>
              <h2 className="text-2xl font-semibold tracking-tight">{showReset ? "Reset your password" : "Welcome back"}</h2>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                {showReset ? "Enter your staff email to request password reset instructions." : "Sign in with your Clean Match staff account."}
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
                  <Input id="reset-email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
                </div>
                {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
                {resetMessage && <p className="rounded-md bg-emerald-50 p-3 text-sm text-emerald-800" role="status">{resetMessage}</p>}
                <Button type="submit" className="w-full" disabled={isSubmitting}>{isSubmitting ? "Sending…" : "Send reset instructions"}</Button>
                <Button type="button" variant="ghost" className="w-full" onClick={() => { setShowReset(false); setError(null); setResetMessage(null); }}>Back to sign in</Button>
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
                  <Input id="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} required placeholder="you@clean-match.co.ke" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="password">Password</Label>
                  <div className="relative">
                    <Input id="password" type={showPassword ? "text" : "password"} autoComplete="current-password" className="pr-10" value={password} onChange={(event) => setPassword(event.target.value)} required />
                    <button type="button" className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword}>
                      {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                    </button>
                  </div>
                </div>
                {error && <p className="rounded-md bg-destructive/10 p-3 text-sm text-destructive" role="alert">{error}</p>}
                <Button type="submit" className="w-full" disabled={isSubmitting}>{isSubmitting ? "Signing in…" : "Sign in"}</Button>
                <div className="text-center">
                  <Button type="button" variant="link" className="h-auto p-0 text-sm" onClick={() => { setShowReset(true); setError(null); }}>Forgot your password?</Button>
                </div>
              </form>
            )}
          </Card>
          <p className="mt-5 flex items-center justify-center gap-2 text-xs text-muted-foreground lg:hidden">
            <ShieldCheck className="size-4" aria-hidden="true" /> Secure access for Clean Match staff
          </p>
        </div>
      </section>
    </main>
  );
}
