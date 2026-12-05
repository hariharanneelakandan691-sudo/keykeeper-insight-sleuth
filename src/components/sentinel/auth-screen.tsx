import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowRight, ArrowUpRight, Eye, EyeOff, LoaderCircle, MailCheck, ShieldCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Header } from "./header";
import { useSentinelAuth } from "./auth-provider";
export function AuthScreen({ register = false }: { register?: boolean }) {
  const navigate = useNavigate();
  const { user } = useSentinelAuth();
  const [email, setEmail] = useState(""); const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false); const [busy, setBusy] = useState(false);
  const [error, setError] = useState(""); const [confirm, setConfirm] = useState(false);
  useEffect(() => { if (user) void navigate({ to: "/console", replace: true }); }, [user, navigate]);
  async function submit(event: FormEvent) {
    event.preventDefault(); setError(""); setBusy(true);
    try {
      if (register) {
        const result = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin } });
        if (result.error) throw result.error;
        if (!result.data.session) setConfirm(true);
      } else {
        const result = await supabase.auth.signInWithPassword({ email, password });
        if (result.error) throw result.error;
        await navigate({ to: "/console", replace: true });
      }
    } catch (err) { setError(err instanceof Error ? err.message : "Unable to connect. Please try again."); }
    finally { setBusy(false); }
  }
  return <><Header simple /><main className="auth-layout"><div className="eyebrow"><ShieldCheck size={14} /> HEALSTACK CORE / OPERATIONS</div>{confirm ? <><MailCheck size={32} className="text-primary mt-10" /><h1 className="auth-title">Check your inbox.</h1><p className="text-sm text-muted-foreground leading-7">We sent a confirmation link to <span className="text-foreground break-all">{email}</span>. Confirm your email before signing in.</p><Button asChild variant="outline" className="w-full mt-8"><Link to="/login">Back to sign in <ArrowRight /></Link></Button></> : <><h1 className="auth-title">{register ? "Build your resilience." : "Welcome back."}</h1><p className="text-xs text-muted-foreground leading-6">{register ? "Create your HEALSTACK CORE operations account." : "Sign in to your operations console."}</p><form onSubmit={(event) => void submit(event)} className="mt-9 space-y-6"><div><label htmlFor="email" className="form-label">Email address</label><input id="email" className="form-input" type="email" autoComplete="email" placeholder="you@company.com" value={email} onChange={(e) => setEmail(e.target.value)} required /></div><div><label htmlFor="password" className="form-label">Password</label><div className="relative"><input id="password" className="form-input pr-12" type={showPassword ? "text" : "password"} autoComplete={register ? "new-password" : "current-password"} placeholder={register ? "At least 8 characters" : "Enter your password"} minLength={register ? 8 : 1} value={password} onChange={(e) => setPassword(e.target.value)} required /><Button type="button" variant="ghost" size="icon" className="absolute right-1 top-0.5" aria-label={showPassword ? "Hide password" : "Show password"} onClick={() => setShowPassword(!showPassword)}>{showPassword ? <EyeOff /> : <Eye />}</Button></div></div>{error && <p role="alert" className="text-destructive text-xs leading-6">{error}</p>}<Button type="submit" variant="hero" size="lg" className="w-full" disabled={busy}>{busy ? <LoaderCircle className="animate-spin" /> : <>{register ? "Create account" : "Sign in"}<ArrowRight /></>}</Button></form><p className="text-xs text-muted-foreground text-center mt-6">{register ? "Already have an account?" : "New to HEALSTACK CORE?"} <Link className="text-foreground hover:text-primary" to={register ? "/login" : "/register"}>{register ? "Sign in" : "Create an account"}</Link></p></>}<div className="border-t border-border mt-9 pt-7 text-center"><Button asChild variant="outline" size="lg" className="w-full"><Link to="/demo">Demo Console Access <ArrowUpRight /></Link></Button><p className="font-mono text-[9px] text-muted-foreground mt-4">SIMULATED ENVIRONMENT · NO ACCOUNT REQUIRED</p></div></main></>;
}