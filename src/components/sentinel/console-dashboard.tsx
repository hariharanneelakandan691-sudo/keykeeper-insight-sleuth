import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Link, Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Activity, ArrowUpRight, FlaskConical, LayoutDashboard, LogOut, Menu, PanelLeftClose, PanelLeftOpen, Settings, ShieldCheck, Terminal, X, Search, Sparkles, Globe } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Brand } from "./brand";
import { useSentinelAuth } from "./auth-provider";
import { supabase } from "@/integrations/supabase/client";
import { approveLiveRecovery, getConsoleData, investigateSimulation, rejectLiveIncident } from "@/lib/sentinel-console.functions";
import { approveSimulation, startSimulation, type MetricSample, type ScenarioId, type Simulation } from "@/lib/sentinel-console";

import { livePollInterval, type LiveIncident } from "@/lib/sentinel-live";
import { adaptionModel, type AiProvider } from "@/lib/ai-providers";

type ConsoleContextValue = {
  ownerTermsAccepted: boolean; setOwnerTermsAccepted: (accepted: boolean) => void; ownerConnected: boolean; setOwnerConnected: (connected: boolean) => void;
  incidents: LiveIncident[]; approveLive: (id: string) => Promise<boolean>; approvalBusy: boolean; approvalError: string;
  rejectLive: (id: string) => Promise<boolean>; rejectionBusy: boolean; rejectionError: string;
  samples: MetricSample[]; keyConfigured: boolean; adaptionConfigured: boolean; aiProvider: AiProvider; webhookConfigured: boolean; fetching: boolean; loadError: string;
  simulation: Simulation | null; mode: "live" | "simulation"; setMode: (mode: "live" | "simulation") => void;
  runScenario: (id: ScenarioId) => Promise<void>; reset: () => void; recover: () => void;
  events: { time: string; message: string }[]; refresh: () => Promise<unknown>;
};
const ConsoleContext = createContext<ConsoleContextValue | null>(null);
export function useConsoleDashboard() {
  const context = useContext(ConsoleContext);
  if (!context) throw new Error("Console view requires its workspace.");
  return context;
}
const navigation = [
  { to: "/console", label: "Overview", icon: LayoutDashboard },
  { to: "/console/incidents", label: "Incidents & Investigation", icon: Search },
  { to: "/console/recovery", label: "Recovery & Verification", icon: ShieldCheck },
  { to: "/console/activity", label: "Activity log", icon: Terminal },
  { to: "/console/monitor", label: "External URL Monitor", icon: Globe },
  { to: "/console/settings", label: "Settings", icon: Settings },
] as const;
function SessionGate({ children }: { children: ReactNode }) {
  const { user, loading } = useSentinelAuth();
  if (loading) return <div className="site-width py-12"><Brand /><p className="eyebrow mt-10">Opening private workspace…</p></div>;
  if (!user) return <div className="site-width py-10"><Brand /><div className="auth-layout"><h1 className="auth-title">Your operations.<br />Under control.</h1><p className="text-muted-foreground text-sm mb-8">Sign in to access your operations console.</p><Button asChild variant="hero" size="lg"><Link to="/login">Sign in <ArrowUpRight /></Link></Button><Button asChild variant="ghost" className="ml-3"><Link to="/demo">Simulated demo</Link></Button></div></div>;
  return children;
}
export function ConsoleDashboard() { return <SessionGate><ConsoleWorkspace /></SessionGate>; }
function ConsoleWorkspace() {
  const { user } = useSentinelAuth();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const load = useServerFn(getConsoleData);
  const investigate = useServerFn(investigateSimulation);
  const approve = useServerFn(approveLiveRecovery);
  const reject = useServerFn(rejectLiveIncident);
  const [approvalBusy, setApprovalBusy] = useState(false);
  const [approvalError, setApprovalError] = useState("");
  const [rejectionBusy, setRejectionBusy] = useState(false);
  const [rejectionError, setRejectionError] = useState("");
  const query = useQuery({ queryKey: ["sentinel-console", user?.id], queryFn: () => load(), refetchInterval: livePollInterval, refetchIntervalInBackground: true, retry: 1 });
  const [simulation, setSimulation] = useState<Simulation | null>(null);
  const [mode, setMode] = useState<"live" | "simulation">("live");
  const [events, setEvents] = useState<{ time: string; message: string }[]>([]);
  const [ownerTermsAccepted, setOwnerTermsAccepted] = useState(false);
  const [ownerConnected, setOwnerConnected] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [signOutError, setSignOutError] = useState("");
  const sequence = useRef(0);
  useEffect(() => () => { sequence.current += 1; }, []);
  const pathname = useRouterState({ select: (router) => router.location.pathname });
  useEffect(() => { setMobileOpen(false); }, [pathname]);
  function record(message: string) { setEvents((prev) => [{ time: new Date().toISOString(), message }, ...prev].slice(0, 100)); }
  async function runScenario(id: ScenarioId) {
    const version = ++sequence.current;
    setMode("simulation"); setSimulation(startSimulation(id));
    record(`SIMULATED incident: ${id}. AI investigation requested.`);
    try {
      const result = await investigate({ data: { scenario: id } });
      if (version !== sequence.current) return;
      setSimulation((prev) => prev ? { ...prev, phase: result.ok ? "ready" : "failed", diagnosis: result.diagnosis, model: result.model } : prev);
      record(result.ok ? `AI investigation complete via ${result.model}; human approval required.` : "AI investigation failed. No recovery executed.");
    } catch {
      if (version !== sequence.current) return;
      setSimulation((prev) => prev ? { ...prev, phase: "failed", diagnosis: "Investigation could not complete. Check Settings and retry." } : prev);
      record("AI request failed; recovery remains blocked.");
    }
  }
  function reset() { sequence.current += 1; setSimulation(null); setMode("live"); record("Simulation cleared. Live telemetry unchanged."); }
  function recover() {
    if (!simulation || simulation.phase !== "ready") return;
    setSimulation(approveSimulation(simulation, true));
    record("Human approved allowlisted SIMULATED recovery. Simulated health verification passed. No host command executed.");
  }
  async function signOut() {
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      await queryClient.cancelQueries(); queryClient.clear(); await navigate({ to: "/login", replace: true });
    } catch { setSignOutError("Sign out failed. Please retry."); }
  }
  async function approveLive(id: string) {
    setApprovalBusy(true); setApprovalError("");
    try { await approve({ data: { incidentId: id } }); await query.refetch(); return true; }
    catch { setApprovalError("Live recovery could not be approved. Refresh and check the incident status."); return false; }
    finally { setApprovalBusy(false); }
  }
  async function rejectLive(id: string) {
    setRejectionBusy(true); setRejectionError("");
    try { await reject({ data: { incidentId: id } }); await query.refetch(); return true; }
    catch { setRejectionError("Incident could not be rejected. Refresh and check its status."); return false; }
    finally { setRejectionBusy(false); }
  }
  const value: ConsoleContextValue = {
    ownerTermsAccepted, setOwnerTermsAccepted, ownerConnected, setOwnerConnected,
    incidents: query.data?.incidents ?? [], approveLive, approvalBusy, approvalError, rejectLive, rejectionBusy, rejectionError,
    samples: query.data?.samples ?? [], keyConfigured: query.data?.keyConfigured ?? false, adaptionConfigured: query.data?.adaptionConfigured ?? false, aiProvider: query.data?.aiProvider ?? "gemini", webhookConfigured: query.data?.webhookConfigured ?? false,
    fetching: query.isPending, loadError: query.error ? "Unable to load your workspace. Please retry." : "",
    simulation, mode, setMode, runScenario, reset, recover, events, refresh: () => query.refetch(),
  };
  return <ConsoleContext.Provider value={value}><div className={`console-shell dashboard-shell w-full overflow-x-hidden ${collapsed ? "sidebar-mini" : ""} ${mobileOpen ? "sidebar-mobile-open" : ""}`}>
    {mobileOpen && <Button variant="ghost" className="sidebar-scrim" aria-label="Close navigation" onClick={() => setMobileOpen(false)}><X /></Button>}
    <aside className="console-sidebar dashboard-sidebar" aria-label="Main navigation">
      <div className="sidebar-brand"><Brand /></div><div className="eyebrow mt-10 mb-4 sidebar-label">OPERATIONS / WORKSPACE</div>
      <nav className="flex flex-col gap-2 mt-5">{navigation.map(({ to, label, icon: Icon }) => <Button asChild key={to} variant={pathname.replace(/\/$/, "") === to ? "secondary" : "ghost"} className="dashboard-nav-item" title={collapsed ? label : undefined}><Link to={to} aria-label={label} aria-current={pathname.replace(/\/$/, "") === to ? "page" : undefined}><Icon /><span className="sidebar-label">{label}</span></Link></Button>)}</nav>
      <div className="mt-auto pt-20"><div className="border-t border-border pt-5 sidebar-label"><p className="eyebrow"><Activity size={12} />{value.samples.length ? "TELEMETRY CONNECTED" : "AWAITING TELEMETRY"}</p><p className="font-mono text-[9px] text-muted-foreground leading-6 mt-3">TRIVORA 2026<br />Human-approved operations</p></div><Button asChild variant="ghost" className="justify-start mt-5 text-xs" title="Back to showcase"><Link to="/"><ArrowUpRight /><span className="sidebar-label">Back to showcase</span></Link></Button></div>
    </aside>
    <main className="console-main w-full overflow-x-hidden"><header className="console-topbar"><div className="flex items-center gap-3 min-w-0"><Button variant="ghost" size="icon" className="desktop-sidebar-toggle" title={collapsed ? "Expand navigation" : "Collapse navigation"} aria-label={collapsed ? "Expand navigation" : "Collapse navigation"} onClick={() => setCollapsed(!collapsed)}>{collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}</Button><Button variant="ghost" size="icon" className="mobile-sidebar-toggle" title="Open navigation" aria-label="Open navigation" onClick={() => setMobileOpen(!mobileOpen)}><Menu /></Button><span className="text-sm min-w-0 truncate">Operations console</span></div><div className="flex min-w-0 items-center gap-3">{value.aiProvider === "adaption" && value.adaptionConfigured && <span className="adaption-badge" role="status"><Sparkles size={12} />Powered by Adaption · {adaptionModel}</span>}<span className="eyebrow dashboard-private">PRIVATE WORKSPACE</span><Button variant="ghost" size="icon" title="Sign out" aria-label="Sign out" onClick={() => void signOut()}><LogOut /></Button></div></header>
      <div className="console-body w-full min-w-0">{signOutError && <p className="console-alert" role="alert">{signOutError}</p>}{value.loadError && <div className="console-alert" role="alert">{value.loadError}<Button variant="outline" size="sm" className="ml-3" onClick={() => void value.refresh()}>Retry</Button></div>}<Outlet /></div>
    </main>
  </div></ConsoleContext.Provider>;
}
export function SourceSwitch() {
  const { mode, setMode, simulation } = useConsoleDashboard();
  return <div className="source-switch" aria-label="Telemetry source"><Button variant={mode === "live" ? "secondary" : "ghost"} size="sm" onClick={() => setMode("live")} aria-pressed={mode === "live"}><Activity />Live telemetry</Button><Button variant={mode === "simulation" ? "secondary" : "ghost"} size="sm" onClick={() => setMode("simulation")} aria-pressed={mode === "simulation"}><FlaskConical />Simulation{simulation ? " · 01" : ""}</Button></div>;
}
