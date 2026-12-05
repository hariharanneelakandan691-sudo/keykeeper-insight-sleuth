import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Check, Copy, Download, KeyRound, LoaderCircle, Radio, RotateCcw, Save, ShieldCheck, Sparkles, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useConsoleDashboard } from "./console-dashboard";
import { geminiModels } from "@/lib/sentinel-console";
import { removeAdaptionKey, removeGeminiKey, rotateWebhookToken, saveAdaptionKey, saveGeminiKey } from "@/lib/sentinel-console.functions";

import { pythonScript } from "@/lib/sentinel-python";
export function ConsoleSettings({ telemetryOnly = false }: { telemetryOnly?: boolean }) {
  const { keyConfigured, adaptionConfigured, webhookConfigured, refresh } = useConsoleDashboard();
  const saveKey = useServerFn(saveGeminiKey);
  const removeKey = useServerFn(removeGeminiKey);
  const saveAdaption = useServerFn(saveAdaptionKey);
  const removeAdaption = useServerFn(removeAdaptionKey);
  const [adaptionKey, setAdaptionKey] = useState("");
  const rotateToken = useServerFn(rotateWebhookToken);
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [token, setToken] = useState("");
  const [origin, setOrigin] = useState("");
  const [copied, setCopied] = useState("");
  const [confirmRotate, setConfirmRotate] = useState(false);
  useEffect(() => { setOrigin(window.location.origin); }, []);
  const url = origin ? `${origin}/api/public/telemetry` : "";
  async function perform(name: string, task: () => Promise<void>) {
    setBusy(name); setError(""); setMessage("");
    try { await task(); await refresh(); } catch { setError("Settings could not be updated. Please retry."); } finally { setBusy(""); }
  }
  async function copy(value: string, name: string) {
    try { await navigator.clipboard.writeText(value); setCopied(name); } catch { setError("Clipboard access is unavailable. Copy the URL manually."); }
  }
  function downloadScript() {
    const blob = new Blob([pythonScript], { type: "text/x-python" });
    const href = URL.createObjectURL(blob); const link = document.createElement("a"); link.href = href; link.download = "sentinel_telemetry.py"; link.click(); URL.revokeObjectURL(href);
  }
  function createToken() {
    setConfirmRotate(false);
    void perform("token", async () => { const result = await rotateToken(); setToken(result.token); setMessage("Webhook token created. Copy it now; it is shown only this time."); });
  }
  return <>{!telemetryOnly && <><div className="eyebrow">WORKSPACE / SETTINGS</div><h1 className="dashboard-title">Connections, under control.</h1>

    <section className="console-band settings-band"><div className="settings-heading"><Sparkles size={20} className="text-primary" /><div><h2 className="text-base">Adaption Labs · primary AI</h2><p className="text-xs text-muted-foreground mt-2">{adaptionConfigured ? "API key saved securely for your account" : "No API key saved"}</p></div><span className="eyebrow ml-auto">{adaptionConfigured ? <Check size={14} /> : null}{adaptionConfigured ? "PRIMARY" : "NOT CONFIGURED"}</span></div>
      <form className="settings-form" onSubmit={(event) => { event.preventDefault(); void perform("adaption", async () => { await saveAdaption({ data: { key: adaptionKey } }); setAdaptionKey(""); setMessage("Adaption key saved securely. Investigations now use Adaption AI first."); }); }}>
        <label className="form-label" htmlFor="adaption-api-key">{adaptionConfigured ? "Replace Adaption Labs API key" : "Adaption Labs API key"}</label><div className="settings-input-row"><input id="adaption-api-key" className="form-input" type="password" autoComplete="off" spellCheck={false} placeholder="pt_live_..." value={adaptionKey} onChange={(event) => setAdaptionKey(event.target.value)} maxLength={256} required /><Button variant="hero" type="submit" disabled={Boolean(busy) || !/^pt_live_.{8,}$/.test(adaptionKey.trim())}>{busy === "adaption" ? <LoaderCircle className="animate-spin" /> : <Save />}Save key</Button>{adaptionConfigured && <Button type="button" variant="ghost" size="icon" title="Remove saved Adaption key" aria-label="Remove saved Adaption key" disabled={Boolean(busy)} onClick={() => void perform("remove-adaption", async () => { await removeAdaption(); setMessage("Saved Adaption key removed."); })}><Trash2 /></Button>}</div>
        <p className="text-xs text-muted-foreground leading-6 mt-3"><ShieldCheck size={12} className="inline mr-2" />Encrypted account storage. Model <code>gemma-4-31b-it</code>. If Adaption fails, Gemini below is used as fallback.</p>
      </form>
    </section>
    <section className="console-band settings-band"><div className="settings-heading"><KeyRound size={20} className="text-primary" /><div><h2 className="text-base">Google Gemini · fallback</h2><p className="text-xs text-muted-foreground mt-2">{keyConfigured ? "API key saved securely for your account" : "No API key saved"}</p></div><span className="eyebrow ml-auto">{keyConfigured ? <Check size={14} /> : null}{keyConfigured ? "CONNECTED" : "NOT CONFIGURED"}</span></div>
      <form className="settings-form" onSubmit={(event) => { event.preventDefault(); void perform("key", async () => { await saveKey({ data: { key } }); setKey(""); setMessage("Gemini key saved securely. You can now run a test investigation."); }); }}>
        <label className="form-label" htmlFor="gemini-api-key">{keyConfigured ? "Replace Google Gemini API key" : "Google Gemini API key"}</label><div className="settings-input-row"><input id="gemini-api-key" className="form-input" type="password" autoComplete="off" spellCheck={false} placeholder="Paste your Gemini API key" value={key} onChange={(event) => setKey(event.target.value)} minLength={20} maxLength={256} required /><Button variant="hero" type="submit" disabled={Boolean(busy) || key.trim().length < 20}>{busy === "key" ? <LoaderCircle className="animate-spin" /> : <Save />}Save key</Button>{keyConfigured && <Button type="button" variant="ghost" size="icon" title="Remove saved Gemini key" aria-label="Remove saved Gemini key" disabled={Boolean(busy)} onClick={() => void perform("remove", async () => { await removeKey(); setMessage("Saved Gemini key removed."); })}><Trash2 /></Button>}</div>
        <p className="text-xs text-muted-foreground leading-6 mt-3"><ShieldCheck size={12} className="inline mr-2" />Encrypted account storage. Your key is never saved in localStorage or sent back to your browser.</p>
      </form><div className="model-list"><div><p className="eyebrow mb-2">PRIMARY MODEL</p><code>{geminiModels[0]}</code></div><div><p className="eyebrow mb-2">FALLBACK MODEL</p><code>{geminiModels[1]}</code></div></div><p className="text-xs text-muted-foreground leading-6 mt-4">Requests use your Google account quota. Model availability is checked when an investigation runs; unavailable models produce an explicit error.</p>
    </section>
    </>}<section className="console-band settings-band"><div className="settings-heading"><Radio size={20} className="text-primary" /><div><h2 className="text-base">Telemetry webhook</h2><p className="text-xs text-muted-foreground mt-2">CPU · memory · latency · error rate</p></div><span className="eyebrow ml-auto">{webhookConfigured ? "TOKEN ACTIVE" : "TOKEN REQUIRED"}</span></div>
      <div className="settings-form"><label htmlFor="telemetry-url" className="form-label">Telemetry Webhook URL</label><div className="settings-input-row"><input id="telemetry-url" className="form-input font-mono text-xs" readOnly value={url} /><Button variant="outline" size="icon" title="Copy webhook URL" aria-label="Copy webhook URL" disabled={!url} onClick={() => void copy(url, "url")}>{copied === "url" ? <Check /> : <Copy />}</Button></div><p className="text-xs text-muted-foreground mt-3 leading-6">POST application/json · Bearer token required. Use the published app’s URL for unattended delivery.</p>
      <div className="flex flex-wrap items-center gap-3 mt-5"><Button variant="outline" disabled={Boolean(busy)} onClick={() => webhookConfigured ? setConfirmRotate(true) : createToken()}>{busy === "token" ? <LoaderCircle className="animate-spin" /> : <RotateCcw />}{webhookConfigured ? "Rotate webhook token" : "Create webhook token"}</Button>{webhookConfigured && <span className="text-xs text-muted-foreground">Existing senders require the current token.</span>}</div>
      {token && <div className="mt-5"><label htmlFor="webhook-token" className="form-label">New token · copy now</label><div className="settings-input-row"><input id="webhook-token" className="form-input" type="password" value={token} readOnly autoComplete="off" /><Button variant="outline" size="icon" title="Copy webhook token" aria-label="Copy webhook token" onClick={() => void copy(token, "token")}>{copied === "token" ? <Check /> : <Copy />}</Button></div></div>}
      </div><div className="mt-8"><div className="dashboard-heading"><h3 className="text-sm">Python sender</h3><Button variant="outline" size="sm" onClick={downloadScript}><Download />Download script</Button></div><pre className="telemetry-code"><code>{`pip install psutil requests\n\n# Set environment variables on your own machine:\n# SENTINEL_WEBHOOK_URL = the URL above\n# SENTINEL_WEBHOOK_TOKEN = your webhook token\n# SENTINEL_HEALTH_URL = your controlled app's health URL\n# SENTINEL_RECOVER_URL = http://localhost:8000/recover (default; optional override)\n\npython sentinel_telemetry.py\n\n# Payload (units: %, %, ms, %):\n{ "cpu": 24.0, "memory": 38.0, "latency": 82.0, "error_rate": 0.0 }`}</code></pre></div>
    </section>{error && <p className="console-alert mt-6" role="alert">{error}</p>}{message && <p className="text-primary text-xs mt-6" role="status">{message}</p>}<Dialog open={confirmRotate} onOpenChange={setConfirmRotate}><DialogContent><DialogHeader><DialogTitle>Rotate webhook token?</DialogTitle><DialogDescription>The current token will stop working immediately. Update every Python sender with the new token.</DialogDescription></DialogHeader><DialogFooter><Button variant="outline" onClick={() => setConfirmRotate(false)}>Cancel</Button><Button variant="hero" onClick={createToken}><RotateCcw />Rotate token</Button></DialogFooter></DialogContent></Dialog>
  </>;
}
