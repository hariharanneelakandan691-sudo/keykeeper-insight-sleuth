import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Activity, ArrowRight, Check, CircleCheck, Cpu, FlaskConical, Gauge, LoaderCircle, MemoryStick, Radio, RotateCcw, Search, ShieldCheck, Terminal, TriangleAlert, Zap } from "lucide-react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useConsoleDashboard, SourceSwitch } from "./console-dashboard";
import { isHealthy, scenarioIds, scenarios, type MetricSample } from "@/lib/sentinel-console";
import { investigationAttribution } from "@/lib/ai-providers";

import { LiveIncidentPanel } from "./live-incident";

function PageHeading({ eyebrow, title }: { eyebrow: string; title: string }) { return <div><div className="eyebrow">{eyebrow}</div><h1 className="dashboard-title">{title}</h1></div>; }
const metrics = [
  { key: "cpu", label: "CPU utilization", unit: "%", icon: Cpu },
  { key: "memory", label: "Memory usage", unit: "%", icon: MemoryStick },
  { key: "latency", label: "Response latency", unit: " ms", icon: Gauge },
  { key: "error_rate", label: "Error rate", unit: "%", icon: Activity },
] as const;
function MetricChart({ samples, metric }: { samples: MetricSample[]; metric: typeof metrics[number] }) {
  return <div className="telemetry-chart" aria-label={`${metric.label} chart`}><ResponsiveContainer width="100%" height="100%"><LineChart data={samples} margin={{ left: -25, right: 8, top: 8, bottom: 0 }}><CartesianGrid stroke="var(--border)" vertical={false} /><XAxis dataKey="created_at" stroke="var(--muted-foreground)" tick={{ fontSize: 8 }} tickFormatter={(value: string) => value.slice(11, 19)} axisLine={false} tickLine={false} minTickGap={45} /><YAxis stroke="var(--muted-foreground)" tick={{ fontSize: 8 }} domain={metric.key === "latency" ? [0, "auto"] : [0, 100]} axisLine={false} tickLine={false} /><Tooltip content={({ active, payload }) => active && payload?.[0] ? <div className="bg-popover border border-border p-3 text-xs font-mono">{metric.label}: {String(payload[0].value)}{metric.unit}</div> : null} /><Line type="monotone" dataKey={metric.key} stroke="var(--primary)" strokeWidth={2} dot={false} isAnimationActive={false} /></LineChart></ResponsiveContainer></div>;
}
export function ConsoleOverview() {
  const { samples: live, simulation, mode, runScenario, reset, fetching, incidents, aiProvider } = useConsoleDashboard();
  const samples = mode === "live" ? live : simulation?.samples ?? [];
  const latest = samples.at(-1);
  const busy = simulation?.phase === "investigating";
  const fresh = mode === "simulation" || (latest ? Date.now() - new Date(latest.created_at).getTime() < 60000 : false);
  const status = !latest ? "Awaiting signal" : !fresh ? "Telemetry stale" : isHealthy(latest) ? "System healthy" : "Attention required";
  return <><div className="dashboard-heading"><PageHeading eyebrow="OBSERVE / INVESTIGATE / RECOVER" title="System overview." /><SourceSwitch /></div>
    <div className={`health-strip ${latest && fresh && isHealthy(latest) ? "health-good" : ""}`}><span className="flex items-center gap-2 text-xs">{latest && fresh && isHealthy(latest) ? <CircleCheck size={16} /> : <Radio size={16} />}{status}</span><span className="eyebrow">{mode === "simulation" ? "SIMULATED METRICS · NO LIVE HOST CHANGED" : latest ? `LAST RECEIVED ${latest.created_at.slice(11, 19)} UTC` : fetching ? "CONNECTING…" : "NO TELEMETRY RECEIVED"}</span></div>
    <div className="metric-grid dashboard-metrics">{metrics.map(({ key, label, unit, icon: Icon }) => <article className="metric-item" key={key}><div className="flex justify-between gap-2"><span className="text-xs text-muted-foreground">{label}</span><Icon size={15} className="text-muted-foreground" /></div><p className="metric-value">{latest ? `${latest[key]}${unit}` : "—"}</p><p className="eyebrow mt-3">{latest ? mode === "simulation" ? "SIMULATED" : "REAL TELEMETRY" : "AWAITING DATA"}</p></article>)}</div>
    <section className="console-band"><div className="dashboard-heading"><h2 className="text-sm font-medium">Telemetry stream</h2><span className="eyebrow">{samples.length ? `${samples.length} SAMPLES / ${mode.toUpperCase()}` : "NO SAMPLES"}</span></div>{samples.length ? <div className="telemetry-grid">{metrics.slice(0, 3).map((metric) => <div key={metric.key} className="telemetry-panel"><h3 className="eyebrow">{metric.label} / {metric.unit.trim()}</h3><MetricChart metric={metric} samples={samples} /></div>)}</div> : <div className="empty-state"><Radio size={28} className="text-muted-foreground" /><h3 className="font-display text-3xl">Listening for the first signal.</h3><p className="text-xs text-muted-foreground">{mode === "live" ? "No measurements received from your host." : "No test scenario selected."}</p>{mode === "live" && <Button asChild variant="outline"><Link to="/console/settings">Telemetry settings <ArrowRight /></Link></Button>}</div>}</section>
    {mode === "live" && incidents.length > 0 && <section className="console-band"><LiveIncidentPanel /><Button asChild variant="outline"><Link to="/console/incidents">Review live incident <ArrowRight /></Link></Button></section>}
    <section className="console-band"><div className="dashboard-heading"><div className="flex items-center gap-2"><FlaskConical size={16} className="text-primary" /><h2 className="text-sm font-medium">Controlled test scenarios</h2></div><span className="test-badge">SIMULATION ONLY</span></div><div className="scenario-grid">{scenarioIds.map((id) => <Button key={id} variant="outline" className="scenario-button" disabled={busy} onClick={() => void runScenario(id)}><Zap /><span>Simulate: {scenarios[id].label}</span><ArrowRight /></Button>)}</div><p className="text-xs text-muted-foreground mt-4">{aiProvider === "adaption" ? "Adaption investigation uses the server-managed connection." : "Gemini investigation uses your saved key."} Recovery affects simulated metrics only.</p></section>
    {simulation && <section className="console-band"><div className="dashboard-heading"><h2 className="text-sm font-medium">Current test incident</h2><Button variant="ghost" size="icon" title="Clear simulation" aria-label="Clear simulation" onClick={reset}><RotateCcw /></Button></div><IncidentSummary /><InvestigationResult /><RecoveryControl /></section>}
  </>;
}
function IncidentSummary() {
  const { simulation } = useConsoleDashboard();
  if (!simulation) return null;
  const scenario = scenarios[simulation.id];
  return <div className="incident-row"><div><span className="test-badge">SIMULATED INCIDENT</span><h2 className="text-lg mt-4">{scenario.label}</h2><p className="eyebrow mt-3">{scenario.service}</p></div><span className={`incident-phase ${simulation.phase === "recovered" ? "text-primary" : "text-warning"}`}>{simulation.phase === "investigating" ? "Investigating" : simulation.phase === "failed" ? "Investigation blocked" : simulation.phase === "ready" ? "Awaiting human approval" : "Simulated recovery verified"}</span></div>;
}
function InvestigationResult() {
  const { simulation, runScenario } = useConsoleDashboard();
  if (!simulation) return null;
  return <div className="investigation-result"><div className="eyebrow"><Search size={13} />{investigationAttribution(simulation.model)}</div>{simulation.phase === "investigating" ? <p role="status" className="flex gap-3 items-center text-sm mt-5"><LoaderCircle className="animate-spin" size={16} />Investigating simulated metric spikes…</p> : <><p role={simulation.phase === "failed" ? "alert" : undefined} className="text-sm leading-7 mt-5 whitespace-pre-wrap break-words">{simulation.diagnosis}</p>{simulation.phase === "failed" && <div className="flex flex-wrap gap-3 mt-5"><Button variant="outline" onClick={() => void runScenario(simulation.id)}><RotateCcw />Retry investigation</Button><Button asChild variant="ghost"><Link to="/console/settings">Open Settings <ArrowRight /></Link></Button></div>}</>}</div>;
}
function RecoveryControl() {
  const { simulation, recover } = useConsoleDashboard();
  const [confirm, setConfirm] = useState(false);
  if (!simulation) return null;
  const scenario = scenarios[simulation.id];
  return <div className="recovery-control"><div className="flex items-start gap-3"><ShieldCheck size={18} className="text-primary shrink-0 mt-1" /><div><h3 className="text-sm">{simulation.phase === "recovered" ? "Simulated verification passed" : "Human approval required"}</h3><p className="text-xs text-muted-foreground leading-6 mt-2">{simulation.phase === "recovered" ? "CPU 24% · memory 38% · latency 82 ms · errors 0%. Live telemetry is unchanged." : `Allowlisted test action: ${scenario.action}. No real service or shell command will run.`}</p></div></div>{simulation.phase !== "recovered" ? <Button variant="hero" className="approval-button" disabled={simulation.phase !== "ready"} onClick={() => setConfirm(true)}><ShieldCheck />Approve & Execute Recovery</Button> : <span className="text-primary text-xs flex items-center gap-2"><Check size={16} />SIMULATED · HEALTHY</span>}
    <Dialog open={confirm} onOpenChange={setConfirm}><DialogContent><DialogHeader><DialogTitle className="font-display text-3xl">Approve test recovery?</DialogTitle><DialogDescription>{scenario.label} · {scenario.action}. This changes simulated metrics only. No real host is changed and no command is executed.</DialogDescription></DialogHeader><div className="border-y border-border py-5 text-xs leading-7"><p>Action: <code className="text-primary">{scenario.action}</code></p><p>Verification: simulated health signals</p><p className="text-muted-foreground">Real recovery requires a connected, controlled execution agent.</p></div><DialogFooter><Button variant="outline" onClick={() => setConfirm(false)}>Cancel</Button><Button variant="hero" onClick={() => { recover(); setConfirm(false); }}><ShieldCheck />Confirm simulated execution</Button></DialogFooter></DialogContent></Dialog>
  </div>;
}
export function ConsoleIncidents() {
  const { simulation, samples } = useConsoleDashboard();
  const latest = samples.at(-1);
  return <><PageHeading eyebrow="INCIDENTS & INVESTIGATION" title="Find the root cause." /><section className="console-band"><LiveIncidentPanel /><Button asChild variant="outline"><Link to="/console/recovery">Review live recovery <ArrowRight /></Link></Button></section><section className="console-band">{simulation ? <><IncidentSummary /><InvestigationResult /><Button asChild variant="outline"><Link to="/console/recovery">Review recovery <ArrowRight /></Link></Button></> : <div className="empty-state"><Search size={30} className="text-muted-foreground" /><h2 className="font-display text-3xl">No test incidents.</h2><Button asChild variant="outline"><Link to="/console">Open Overview <ArrowRight /></Link></Button></div>}</section><section className="console-band"><h2 className="text-sm">Live telemetry</h2><p className="text-xs text-muted-foreground leading-7 mt-4">{latest ? isHealthy(latest) ? "Latest received measurements are within health thresholds." : "Latest received measurements exceed a health threshold. Live incident findings appear above." : "No live measurements received."}</p></section></>;
}
export function ConsoleRecovery() {
  const { simulation } = useConsoleDashboard();
  return <><PageHeading eyebrow="RECOVERY & VERIFICATION" title="Close the loop." /><section className="console-band"><LiveIncidentPanel recovery /></section><section className="console-band">{simulation ? <><IncidentSummary /><RecoveryControl /></> : <div className="empty-state"><ShieldCheck size={30} className="text-muted-foreground" /><h2 className="font-display text-3xl">No simulated recovery pending.</h2><Button asChild variant="outline"><Link to="/console">Open Overview <ArrowRight /></Link></Button></div>}</section><section className="console-band"><div className="flex items-center gap-3"><TriangleAlert size={18} className="text-warning" /><h2 className="text-sm">Live recovery requires host confirmation</h2></div><p className="text-xs text-muted-foreground mt-4 leading-7">A human-approved live action calls only the host’s configured recovery endpoint. Recovery is verified only after the host reports execution and fresh healthy telemetry arrives. A fetched command without a report is unconfirmed and is not automatically retried.</p></section></>;
}
export function ConsoleActivity() {
  const { events } = useConsoleDashboard();
  return <><PageHeading eyebrow="ACTIVITY LOG" title="Every step, accounted for." /><p className="text-xs text-muted-foreground mt-4">Current-session test activity. Real telemetry is stored separately.</p><section className="console-band">{events.length ? events.map((event, i) => <div className="event-row" key={`${event.time}-${i}`}><time className="text-muted-foreground shrink-0">{event.time.slice(11, 19)} UTC</time><span>{event.message}</span></div>) : <div className="empty-state"><Terminal size={30} className="text-muted-foreground" /><p className="text-sm">No test activity recorded.</p></div>}</section></>;
}
