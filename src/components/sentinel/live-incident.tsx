import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Check, LoaderCircle, Radio, RotateCcw, ShieldCheck, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { canApproveLiveRecovery, liveRecoveryAction, type LiveIncident } from "@/lib/sentinel-live";
import { useConsoleDashboard } from "./console-dashboard";
import { retryLiveInvestigation } from "@/lib/sentinel-console.functions";
import { investigationAttribution } from "@/lib/ai-providers";

function statusLabel(incident: LiveIncident) {
  if (incident.status === "rejected") return "Rejected · closed with no action";
  if (incident.status === "ready" || (incident.status === "failed" && incident.severity !== "MINOR")) return "Awaiting approval";
  if (incident.status === "failed") return "Investigation blocked · automatic recovery not queued";
  if (incident.status === "investigating") return "AI investigation running";
  if (incident.status === "recovery_pending") return incident.severity === "MINOR" ? "Auto-healed (low risk) · waiting for host" : "Approved · waiting for host";
  if (incident.status === "dispatched") return incident.severity === "MINOR" ? "Auto-healed (low risk) · command fetched" : "Command fetched · awaiting execution report";
  if (incident.status === "verifying") return "Host reported execution · verifying health";
  if (incident.status === "recovery_failed") return "Local recovery failed";
  if (incident.status === "resolved") return incident.severity === "MINOR" ? "Auto-healed (low risk) · healthy telemetry verified" : "Fresh host telemetry verified healthy";
  return incident.status;
}

export function LiveIncidentPanel({ recovery = false }: { recovery?: boolean }) {
  const { incidents, approveLive, rejectLive, approvalBusy, approvalError, rejectionBusy, rejectionError, refresh } = useConsoleDashboard();
  const retry = useServerFn(retryLiveInvestigation);
  const [retrying, setRetrying] = useState(false);
  const [retryError, setRetryError] = useState("");
  const [confirm, setConfirm] = useState(false);
  const incident = incidents.find((item) => !["resolved", "rejected"].includes(item.status)) ?? incidents[0];
  if (!incident) return <div className="empty-state"><Radio size={28} /><h2 className="font-display text-3xl">No live incidents.</h2></div>;
  const canApprove = canApproveLiveRecovery(incident);
  const severity = incident.severity ?? "MAJOR";

  async function retryInvestigation(id: string) {
    setRetrying(true); setRetryError("");
    try { await retry({ data: { incidentId: id } }); await refresh(); }
    catch { setRetryError("Investigation could not restart. Check Settings and refresh."); }
    finally { setRetrying(false); }
  }

  return <><div className="incident-row"><div><span className="test-badge text-warning"><Radio size={12} /> {severity} SEVERITY · LIVE HOST</span><h2 className="text-lg mt-4">Connected host incident</h2><p className="eyebrow mt-3">{new Date(incident.created_at).toLocaleString()}</p></div><span className="incident-phase">{statusLabel(incident)}</span></div>
    <div className="investigation-result"><div className="eyebrow">{investigationAttribution(incident.model)}</div>{incident.status === "investigating" ? <p role="status" className="text-sm mt-5 flex gap-3 items-center"><LoaderCircle size={16} className="animate-spin" />Investigating real host telemetry…</p> : <p className="text-sm leading-7 mt-5 whitespace-pre-wrap break-words" role={incident.status === "failed" ? "alert" : undefined}>{incident.diagnosis}</p>}<pre className="telemetry-code text-xs">{JSON.stringify(incident.evidence, null, 2)}</pre></div>
    {incident.status === "failed" && incident.severity === "MINOR" && <><Button variant="outline" disabled={retrying} onClick={() => void retryInvestigation(incident.id)}>{retrying ? <LoaderCircle className="animate-spin" /> : <RotateCcw />}Retry minor investigation</Button>{retryError && <p className="console-alert" role="alert">{retryError}</p>}</>}
    <div className="recovery-control"><div><h3 className="text-sm flex gap-2 items-center"><ShieldCheck size={16} />{statusLabel(incident)}</h3>{canApprove && <p className="text-xs mt-3"><strong>Proposed action:</strong> {liveRecoveryAction}.</p>}<p className="text-xs text-muted-foreground mt-3 leading-6">{incident.status === "resolved" ? "Host execution reported and subsequent healthy telemetry verified." : incident.execution_message || (incident.severity === "MINOR" ? "Automatic recovery is available only after a successful minor investigation. AI findings are advisory; no AI-generated command is executed." : "Major recovery is queued only after signed-in approval. AI findings are advisory; no AI-generated command is executed.")}{recovery ? " Delivery alone does not prove recovery; fresh healthy telemetry is required." : ""}</p>{approvalError && <p className="console-alert" role="alert">{approvalError}</p>}{rejectionError && <p className="console-alert" role="alert">{rejectionError}</p>}{incident.approved_at && <p className="text-xs text-muted-foreground mt-3">Approval logged: {incident.approved_via === "automatic_minor" ? "automatic MINOR policy" : `signed-in user ${incident.approved_by ?? "unknown"}`} · {new Date(incident.approved_at).toLocaleString()}</p>}{incident.rejected_at && <p className="text-xs text-muted-foreground mt-3">Rejection logged: signed-in user {incident.rejected_by ?? "unknown"} · {new Date(incident.rejected_at).toLocaleString()}</p>}</div>{canApprove && <div className="flex flex-col md:flex-row gap-3"><Button variant="outline" disabled={rejectionBusy || approvalBusy} onClick={() => void rejectLive(incident.id)}><X />Reject</Button><Button variant="hero" disabled={approvalBusy || rejectionBusy} onClick={() => setConfirm(true)}><Check />Approve</Button></div>}</div>
    <Dialog open={confirm} onOpenChange={setConfirm}><DialogContent><DialogHeader><DialogTitle>Approve LIVE major recovery?</DialogTitle><DialogDescription>This queues one real recovery request to the connected Python host’s configured local endpoint. This is not a simulation. Successful command delivery alone does not prove recovery.</DialogDescription></DialogHeader><DialogFooter><Button variant="outline" disabled={approvalBusy} onClick={() => setConfirm(false)}>Cancel</Button><Button variant="hero" disabled={approvalBusy} onClick={() => void approveLive(incident.id).then((approved) => { if (approved) setConfirm(false); })}><ShieldCheck />Confirm live execution</Button></DialogFooter></DialogContent></Dialog>
  </>;
}
