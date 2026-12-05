import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Activity, ArrowRight, Clock3, Globe, LoaderCircle, LockKeyhole, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { inspectPublicUrl } from "@/lib/external-monitor.functions";
import { canConnectOwner, monitorInputSchema, type MonitorResult } from "@/lib/external-monitor";
import { ConsoleSettings } from "./console-settings";
import { useConsoleDashboard } from "./console-dashboard";

export function ExternalUrlMonitor() {
  const inspect = useServerFn(inspectPublicUrl);
  const { ownerTermsAccepted, setOwnerTermsAccepted, ownerConnected, setOwnerConnected } = useConsoleDashboard();
  const [url, setUrl] = useState("");
  const [result, setResult] = useState<MonitorResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [termsOpen, setTermsOpen] = useState(false);
  async function check() {
    const input = monitorInputSchema.safeParse({ url });
    setError(""); setResult(null);
    if (!input.success) { setError("Enter a public https:// URL without credentials or a custom port."); return; }
    setBusy(true);
    try { setResult(await inspect({ data: input.data })); }
    catch { setError("The URL check could not complete. Please retry."); }
    finally { setBusy(false); }
  }
  return <>
    <div className="eyebrow">WORKSPACE / EXTERNAL MONITOR</div>
    <div className="dashboard-heading"><h1 className="dashboard-title">External URL Monitor</h1><Globe className="text-primary shrink-0" size={28} /></div>
    <section className="console-band">
      <form onSubmit={(event) => { event.preventDefault(); void check(); }}>
        <label className="form-label" htmlFor="external-url">Public HTTPS URL</label>
        <div className="flex flex-col md:flex-row gap-3 w-full min-w-0">
          <input id="external-url" className="form-input min-w-0 shrink-0 md:flex-1" type="url" placeholder="https://your-site.com" value={url} onChange={(event) => setUrl(event.target.value)} maxLength={2048} required />
          <Button variant="hero" type="submit" disabled={busy} className="shrink-0">{busy ? <LoaderCircle className="animate-spin" /> : <Activity />}{busy ? "Checking…" : "Inspect URL"}</Button>
        </div>
      </form>
      {error && <p className="console-alert mt-5" role="alert">{error}</p>}
      {result && <div aria-live="polite">
        <div className="monitor-metrics">
          {[{ label: "HTTP status", value: result.status === null ? "Unavailable" : String(result.status), icon: Activity },
            { label: "Response latency", value: result.latency === null ? "Unavailable" : `${result.latency} ms`, icon: Clock3 },
            { label: "HTTPS availability", value: result.httpsAvailable ? "Available" : "Not confirmed", icon: LockKeyhole }].map(({ label, value, icon: Icon }) =>
              <article className="metric-item min-w-0" key={label}><div className="grid grid-cols-[minmax(0,1fr)_auto] gap-3"><h2 className="text-xs text-muted-foreground min-w-0">{label}</h2><Icon size={16} className="text-primary shrink-0" /></div><p className="monitor-value">{value}</p></article>)}
        </div>
        <p className="text-xs text-muted-foreground mt-4 break-all">{result.url}</p>
        <p className="eyebrow mt-2">Checked {new Date(result.checkedAt).toLocaleTimeString()}</p>
        {result.status !== null && result.status >= 300 && result.status < 400 && <p className="text-xs text-muted-foreground mt-3">Redirect returned; status and latency are for the entered URL.</p>}
        {result.error && <p className="console-alert mt-5" role="alert">{result.error}</p>}
      </div>}
    </section>
    <article className="owner-access-card">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-4 items-start"><div className="min-w-0"><div className="eyebrow text-primary mb-3">OWNER CONNECTION</div><h2 className="text-lg">Enable Owner Access &amp; Connect</h2></div><ShieldCheck className="text-primary shrink-0" size={24} /></div>
      <p className="text-xs text-muted-foreground leading-6 mt-4">Connect telemetry only from systems you own or are authorized to manage. A public URL check does not grant control of a website.</p>
      <div className="flex items-start gap-3 mt-5"><Checkbox id="owner-terms" className="self-start" checked={ownerTermsAccepted} onCheckedChange={(checked) => { setOwnerTermsAccepted(checked === true); if (checked !== true) setOwnerConnected(false); }} /><label htmlFor="owner-terms" className="text-xs leading-5 min-w-0">I confirm my authorization and accept the Terms &amp; Conditions.</label></div>
      <div className="flex flex-col md:flex-row items-start md:items-center gap-3 mt-5"><Button variant="hero" disabled={!canConnectOwner(ownerTermsAccepted)} onClick={() => setOwnerConnected(true)}><ShieldCheck />{ownerConnected ? "Owner onboarding enabled" : "Enable Owner Access & Connect"}<ArrowRight /></Button><Button variant="ghost" size="sm" onClick={() => setTermsOpen(true)}>Terms &amp; Conditions</Button></div>
    </article>
    {ownerConnected && ownerTermsAccepted && <div className="w-full min-w-0" aria-label="Owner telemetry onboarding"><ConsoleSettings telemetryOnly /></div>}
    <Dialog open={termsOpen} onOpenChange={setTermsOpen}><DialogContent><DialogHeader><DialogTitle>Owner connection Terms &amp; Conditions</DialogTitle><DialogDescription>Operational consent for HEALSTACK CORE telemetry onboarding.</DialogDescription></DialogHeader><ul className="text-sm text-muted-foreground leading-7 list-disc pl-5 space-y-3"><li>You own the connected system or have its owner's permission to send telemetry and approve recovery.</li><li>You consent to sending CPU, memory, latency, and error metrics to your private workspace and configured AI providers for investigation.</li><li>You must keep webhook tokens and provider credentials private.</li><li>Recovery remains human-approved and limited to your configured host action. URL inspection never authorizes recovery.</li><li>This acknowledgment enables onboarding; it is not independent proof of domain ownership.</li></ul></DialogContent></Dialog>
  </>;
}