import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Check, LoaderCircle, Radio, RotateCcw, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { canApproveLiveRecovery } from "@/lib/sentinel-live";
import { useConsoleDashboard } from "./console-dashboard";
import { retryLiveInvestigation } from "@/lib/sentinel-console.functions";

const statusLabels: Record<string, string> = {
  investigating: "AI investigation running", ready: "Awaiting human approval", failed: "Investigation blocked",
  recovery_pending: "Approved · waiting for host", dispatched: "Command fetched · awaiting execution report",
  verifying: "Host reported execution · verifying health", recovery_failed: "Local recovery failed", resolved: "Fresh host telemetry verified healthy",
};
export function LiveIncidentPanel({ recovery = false }: { recovery?: boolean }) {
  const { incidents, approveLive, approvalBusy, approvalError, refresh } = useConsoleDashboard();
  const retry = useServerFn(retryLiveInvestigation);
  const [retrying, setRetrying] = useState(false);
  const [retryError, setRetryError] = useState("");
  const [confirm, setConfirm] = useState(false);
  const incident = incidents.find((item) => item.status !== "resolved") ?? incidents[0];
  if (!incident) return <div className="empty-state"><Radio size={28} /><h2 className="font-display text-3xl">No live incidents.</h2></div>;
  async function retryInvestigation(id: string) {
    setRetrying(true); setRetryError("");
    try { await retry({ data: { incidentId: id } }); await refresh(); }
    catch { setRetryError("Investigation could not restart. Check Settings and refresh."); }
    finally { setRetrying(false); }
  }
  return <><div className="incident-row"><div><span className="test-badge text-warning"><Radio size={12} /> LIVE HOST</span><h2 className="text-lg mt-4">Connected host incident</h2><p className="eyebrow mt-3">{new Date(incident.created_at).toLocaleString()}</p></div><span className="incident-phase">{statusLabels[incident.status]}</span></div>
    <div className="investigation-result"><div className="eyebrow">{incident.model || "ROOT-CAUSE INVESTIGATION"}</div>{incident.status === "investigating" ? <p role="status" className="text-sm mt-5 flex gap-3 items-center"><LoaderCircle size={16} className="animate-spin" />Investigating real host telemetry…</p> : <p className="text-sm leading-7 mt-5 whitespace-pre-wrap break-words" role={incident.status === "failed" ? "alert" : undefined}>{incident.diagnosis}</p>}<pre className="telemetry-code text-xs">{JSON.stringify(incident.evidence, null, 2)}</pre></div>
    {incident.status === "failed" && <><Button variant="outline" disabled={retrying} onClick={() => void retryInvestigation(incident.id)}>{retrying ? <LoaderCircle className="animate-spin" /> : <RotateCcw />}Retry live investigation</Button>{retryError && <p className="console-alert" role="alert">{retryError}</p>}</>}
    {recovery && <div className="recovery-control"><div><h3 className="text-sm flex gap-2 items-center"><ShieldCheck size={16} />{statusLabels[incident.status]}</h3><p className="text-xs text-muted-foreground mt-3 leading-6">{incident.status === "resolved" ? "Host execution reported and subsequent healthy telemetry verified." : incident.execution_message || "Recovery calls the Python host’s preconfigured local endpoint. AI findings are advisory; no AI-generated command is executed."}</p>{approvalError && <p className="console-alert" role="alert">{approvalError}</p>}</div>{canApproveLiveRecovery(incident) && <Button variant="hero" disabled={approvalBusy} onClick={() => setConfirm(true)}><Check />Approve & Execute Recovery</Button>}</div>}
    <Dialog open={confirm} onOpenChange={setConfirm}><DialogContent><DialogHeader><DialogTitle>Approve LIVE host recovery?</DialogTitle><DialogDescription>This queues one real recovery request to the connected Python host’s configured local endpoint. This is not a simulation. Successful command delivery alone does not prove recovery.</DialogDescription></DialogHeader><DialogFooter><Button variant="outline" disabled={approvalBusy} onClick={() => setConfirm(false)}>Cancel</Button><Button variant="hero" disabled={approvalBusy} onClick={() => void approveLive(incident.id).then((approved) => { if (approved) setConfirm(false); })}><ShieldCheck />Confirm live execution</Button></DialogFooter></DialogContent></Dialog>
  </>;
}