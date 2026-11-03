import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { authApi } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { ArrowUpRight, CheckCheck, Eye, EyeOff, LockKeyhole, ShieldCheck } from "lucide-react";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Sign in — Clean Match Admin" },
      { name: "description", content: "Sign in to the Clean Match administration portal." },
    ],
  }),
  component: LoginPage,
});

function Brand({ light = false }: { light?: boolean }) {
  return (
    <div className="flex items-center gap-3" aria-label="Clean Match">
      <div className={`flex size-11 shrink-0 items-center justify-center rounded-2xl shadow-lg ${light ? "bg-white text-[#173a6b]" : "bg-[#102d55] text-white"}`}>
        <CheckCheck className="size-5" strokeWidth={2.5} aria-hidden="true" />
      </div>
      <div className="leading-tight">
        <span className={`block text-xl font-bold tracking-tight ${light ? "text-white" : "text-slate-950"}`}>clean-match</span>
        <span className={`mt-1 block text-[10px] font-semibold uppercase tracking-[0.2em] ${light ? "text-blue-100/65" : "text-slate-500"}`}>Admin workspace</span>
      </div>
    </div>
  );
}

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
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#eef2f8] px-4 py-10 sm:px-6">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,rgba(59,130,246,0.12),transparent_38%),radial-gradient(ellipse_at_bottom_right,rgba(16,185,129,0.10),transparent_36%)]" />
      <div className="pointer-events-none absolute inset-0 opacity-[0.22] [background-image:radial-gradient(#64748b_0.7px,transparent_0.7px)] [background-size:22px_22px]" />
      <section className="relative z-10 w-full max-w-5xl" aria-label="Clean Match admin sign in">
        <Card className="overflow-hidden rounded-[28px] border border-white/80 bg-white p-0 shadow-[0_32px_100px_-36px_rgba(15,35,65,0.32)] ring-1 ring-slate-900/[0.04]">
          <div className="flex items-center justify-between bg-gradient-to-r from-[#102d55] via-[#1c4774] to-[#167b83] px-5 py-4 sm:px-8">
            <Brand light />
            <span className="rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-white/85">Staff access</span>
          </div>
          <div className="grid md:grid-cols-[0.95fr_1.05fr]">
            <div className="relative hidden flex-col justify-center overflow-hidden border-r border-slate-100 bg-[#f3f7fc] p-8 md:flex lg:p-10">
              <div className="absolute -left-16 -top-16 size-48 rounded-full bg-blue-200/30 blur-2xl" />
              <div className="absolute -bottom-20 -right-16 size-56 rounded-full bg-emerald-200/30 blur-2xl" />
              <div className="relative mx-auto w-full max-w-sm">
                <svg viewBox="0 0 420 320" role="img" aria-label="Secure staff sign in illustration" className="mx-auto w-full drop-shadow-sm">
                  <rect x="50" y="24" width="320" height="264" rx="28" fill="#e5eef9" />
                  <circle cx="323" cy="68" r="22" fill="#c7e9e7" />
                  <rect x="185" y="54" width="142" height="218" rx="24" fill="#173a6b" />
                  <rect x="194" y="65" width="124" height="194" rx="17" fill="#fff" />
                  <rect x="210" y="84" width="92" height="12" rx="6" fill="#dce8f5" />
                  <circle cx="256" cy="142" r="30" fill="#d9eaff" />
                  <circle cx="256" cy="134" r="10" fill="#4389cf" />
                  <path d="M237 157c4-12 34-12 38 0" fill="#4389cf" />
                  <rect x="222" y="183" width="68" height="8" rx="4" fill="#d8e2ee" />
                  <rect x="222" y="199" width="68" height="8" rx="4" fill="#d8e2ee" />
                  <rect x="222" y="218" width="68" height="24" rx="12" fill="#dff5ed" />
                  <path d="m246 230 7 7 14-16" fill="none" stroke="#15856d" strokeLinecap="round" strokeLinejoin="round" strokeWidth="5" />
                  <path d="M96 242c4-38 25-61 51-61s47 23 51 61" fill="#1d5f92" />
                  <circle cx="147" cy="143" r="25" fill="#b66d4b" />
                  <path d="M122 142c0-25 12-38 29-38 20 0 30 14 28 35-11-2-21-8-27-17-6 11-17 17-30 20Z" fill="#1d2937" />
                  <path d="m131 180 17 16 17-16 17 13-18 24h-31l-18-24Z" fill="#59a8d9" />
                  <path d="M146 197v45" stroke="#fff" strokeWidth="3" />
                  <path d="M98 253h94" stroke="#c4d4e6" strokeLinecap="round" strokeWidth="6" />
                  <circle cx="88" cy="74" r="5" fill="#39a9a0" /><circle cx="106" cy="74" r="5" fill="#39a9a0" /><circle cx="124" cy="74" r="5" fill="#39a9a0" />
                  <path d="M83 112h42" stroke="#c4d4e6" strokeLinecap="round" strokeWidth="7" />
                </svg>
                <div className="mt-5 text-center">
                  <p className="text-lg font-semibold tracking-tight text-[#102d55]">Your team’s workspace</p>
                  <p className="mt-1 text-sm leading-6 text-slate-500">Bookings, payments, and staff tools in one secure place.</p>
                </div>
              </div>
            </div>
            <div className="p-6 sm:p-10 lg:p-12">
              <div className="mb-8">
                <div className="mb-5 flex size-12 items-center justify-center rounded-2xl bg-blue-50 text-[#173a6b]">
                  {showReset ? <LockKeyhole className="size-5" /> : <ArrowUpRight className="size-5" />}
                </div>
                <p className="mb-2 text-sm font-semibold text-[#315b8f]">{showReset ? "Account recovery" : "Admin workspace"}</p>
                <h2 className="text-3xl font-semibold tracking-tight text-slate-950">{showReset ? "Reset your password" : "Welcome back"}</h2>
                <p className="mt-2 text-sm leading-6 text-slate-500">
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
                    <Input id="reset-email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required className="h-12 rounded-xl bg-slate-50/70" />
                  </div>
                  {error && <p className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive" role="alert">{error}</p>}
                  {resetMessage && <p className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800" role="status">{resetMessage}</p>}
                  <Button type="submit" className="h-12 w-full rounded-xl bg-[#12345b] font-semibold hover:bg-[#1c4774]" disabled={isSubmitting}>{isSubmitting ? "Sending…" : "Send reset instructions"}</Button>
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
                  <Button type="submit" className="h-12 w-full rounded-xl bg-[#12345b] font-semibold shadow-md shadow-blue-950/10 transition-all hover:bg-[#1c4774] hover:shadow-lg" disabled={isSubmitting}>{isSubmitting ? "Signing in…" : "Sign in"}</Button>
                  <div className="text-center pt-1">
                    <Button type="button" variant="link" className="h-auto p-0 text-sm font-medium text-[#315b8f]" onClick={() => { setShowReset(true); setError(null); }}>Forgot your password?</Button>
                  </div>
                </form>
              )}
            </div>
          </div>
          <div className="flex items-center justify-center gap-2 border-t bg-slate-50/70 px-6 py-4 text-xs text-slate-500">
              <LockKeyhole className="size-3.5" aria-hidden="true" /> Your account is protected with secure authentication
            </div>
          </Card>
          <p className="mt-5 text-center text-xs text-slate-400">© {new Date().getFullYear()} Clean Match · Administration portal</p>
      </section>
    </main>
  );
}

