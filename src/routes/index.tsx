import { createFileRoute, Link } from "@tanstack/react-router";
import { motion, useReducedMotion } from "framer-motion";
import { Activity, ArrowRight, ArrowUpRight, Check, CircleCheck, Cpu, Database, Eye, GitBranch, LockKeyhole, Play, Search, Server, ShieldCheck, Terminal, Workflow, X, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Header } from "@/components/sentinel/header";
import { Brand } from "@/components/sentinel/brand";
import { SystemScene } from "@/components/sentinel/system-scene";

export const Route = createFileRoute("/")({
  head: () => ({ meta: [
    { title: "HEALSTACK CORE — Make systems resilient" },
    { name: "description", content: "HEALSTACK CORE brings telemetry, anomaly detection, Adaption or Gemini investigation, and human-approved recovery into one controlled operations workflow. TRIVORA 2026." },
    { property: "og:title", content: "HEALSTACK CORE — Make systems resilient" },
    { property: "og:description", content: "Don't just monitor systems. Make them resilient with controlled, human-approved operations." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
  ] }), component: Index,
});
const capabilities = [
  { icon: Activity, title: "A signal, not more noise.", text: "A single telemetry pipeline for your controlled app. CPU, memory, latency, and errors in one place.", label: "01 / OBSERVABILITY" },
  { icon: Search, title: "Find the why. Not just the what.", text: "Your choice of Adaption or Gemini connects anomalies with context to surface an evidence-backed root cause.", label: "02 / INTELLIGENCE" },
  { icon: ShieldCheck, title: "Autonomy, with boundaries.", text: "Every recovery requires your approval. Only predefined, allowlisted actions can run. You're in control.", label: "03 / CONTROL" },
  { icon: GitBranch, title: "Close the loop.", text: "An independent health check verifies the outcome. An executed action is not a recovered system.", label: "04 / VERIFICATION" },
  { icon: LockKeyhole, title: "Trust is built in.", text: "Authenticated access, isolated data, and an auditable trail from the first signal to the final check.", label: "05 / SECURITY" },
  { icon: Terminal, title: "Real systems. Honest signals.", text: "Public URL availability checks stay separate from authorized host telemetry. Simulations are always identified. No invented metrics.", label: "06 / TRANSPARENCY" },
];
const steps = [
  { icon: Eye, title: "Observe", text: "Collect telemetry from the controlled sample app." },
  { icon: Zap, title: "Detect", text: "Flag anomalies with explicit, rule-based thresholds." },
  { icon: Search, title: "Investigate", text: "Use your selected Adaption or Gemini provider to investigate the evidence." },
  { icon: ShieldCheck, title: "Approve & recover", text: "A human approves an allowlisted action." },
  { icon: CircleCheck, title: "Verify", text: "Independently confirm the system's health." },
];
function Index() {
  const reduced = useReducedMotion();
  return <><Header /><main className="w-full overflow-x-hidden">
    <section className="hero site-width">
      <motion.div initial={reduced ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .3, ease: "easeOut" }}>
        <div className="version-badge"><span className="status-dot" /> HEALSTACK CORE <span className="text-foreground/30">/</span> TRIVORA 2026 · PART 01 <ArrowUpRight size={11} /></div>
        <h1 className="hero-title">Don’t just monitor systems.<br />Make them <em>resilient.</em></h1>
        <p className="hero-description">From the first anomaly to a verified recovery.<br />An intelligent operations loop. With you in control.</p>
        <div className="hero-actions"><Button asChild variant="hero" size="lg"><Link to="/login">Open Operations Console <ArrowUpRight /></Link></Button><Button asChild variant="ghost" size="lg"><Link to="/demo"><Play size={14} /> Explore the demo <ArrowRight /></Link></Button></div>
        <p className="hero-note">CONTROLLED ENVIRONMENT. HUMAN-APPROVED RECOVERY.</p>
      </motion.div>
      <SystemScene />
    </section>
    <div className="site-width"><div className="trust-strip"><span className="trust-label">A PURPOSE-BUILT STACK. NO BLACK BOXES.</span><span className="stack-mark"><Cpu size={18} />React</span><span className="stack-mark"><Zap size={18} />Vite</span><span className="stack-mark"><Database size={18} />Postgres</span><span className="stack-mark"><Search size={18} />Adaption / Gemini</span><span className="stack-mark"><Workflow size={18} />TypeScript</span></div></div>
    <section id="approach" className="section site-width"><div className="eyebrow"><span className="text-primary">01</span> / A BETTER OPERATING MODEL</div><div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6"><h2 className="section-title">Monitoring tells you what broke.<br /><em>HEALSTACK CORE helps you fix it.</em></h2><p className="section-lede">Dashboards don’t resolve incidents. A complete, accountable operations loop does.</p></div><div className="comparison"><div className="comparison-side"><div className="eyebrow">THE OLD WAY</div><h3 className="text-xl mt-5 mb-6">More alerts. More guesswork.</h3>{["Disconnected metrics and noisy alerts", "Manual investigation across scattered logs", "A restart, with no proof it actually worked"].map((text) => <p key={text} className="flex gap-3 text-xs text-muted-foreground my-5"><X size={14} className="shrink-0" />{text}</p>)}</div><div className="comparison-side solution"><div className="eyebrow text-primary">THE HEALSTACK CORE WAY</div><h3 className="text-xl mt-5 mb-6">One loop. A verified outcome.</h3>{["Clear signals from your controlled environment", "Evidence-led investigation with your choice of Adaption or Gemini", "Your approval. A safe action. An independent check."].map((text) => <p key={text} className="flex gap-3 text-xs text-muted-foreground my-5"><Check size={14} className="text-primary shrink-0" />{text}</p>)}</div></div></section>
    <section id="capabilities" className="section site-width border-t border-border"><div className="eyebrow"><span className="text-primary">02</span> / BUILT FOR THE MOMENTS THAT MATTER</div><h2 className="section-title">Less firefighting.<br /><em>More confidence.</em></h2><div className="feature-grid">{capabilities.map(({ icon: Icon, title, text, label }) => <motion.article key={title} className="feature-item" initial={reduced ? false : { opacity: 0, y: 12 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: .3 }}><div className="flex items-center justify-between"><Icon size={22} /><span className="font-mono text-[8px] text-muted-foreground">{label}</span></div><h3>{title}</h3><p>{text}</p></motion.article>)}</div></section>
    <section id="architecture" className="section site-width border-t border-border"><div className="eyebrow"><span className="text-primary">03</span> / THE ARCHITECTURE</div><div className="flex flex-col md:flex-row items-start md:items-end justify-between gap-6"><h2 className="section-title">From signal to resolution.<br /><em>Nothing left to chance.</em></h2><div className="eyebrow"><Server size={14} /> CONTROLLED SAMPLE APP / HOST</div></div><div className="workflow">{steps.map(({ icon: Icon, title, text }, i) => <div key={title} className="workflow-step"><div className="flex justify-between"><Icon size={20} className={i === 3 ? "text-primary" : "text-muted-foreground"} /><span className="font-mono text-[9px] text-muted-foreground">0{i + 1}</span></div><h3>{title}</h3><p>{text}</p></div>)}</div><p className="font-mono text-[9px] text-muted-foreground mt-5 flex items-center gap-2"><LockKeyhole size={12} /> Public URL checks are read-only. No unrestricted commands. No recovery without approval.</p></section>
    <section className="bottom-cta site-width"><div className="eyebrow justify-center">HEALSTACK CORE / TRIVORA 2026</div><h2 className="section-title mb-7">Your systems deserve<br /><em className="text-primary">more than a dashboard.</em></h2><Button asChild variant="hero" size="lg"><Link to="/login">Open Operations Console <ArrowUpRight /></Link></Button></section>
  </main><footer className="footer site-width"><div><Brand /><p className="mt-3">© 2026 HEALSTACK CORE. Built for resilience.</p></div><div className="font-mono text-[9px] text-right"><p>PART 01 / CONTROLLED OPERATIONS</p><Link to="/demo" className="inline-flex items-center gap-2 mt-4 hover:text-primary">SIMULATED DEMO <ArrowUpRight size={12} /></Link></div></footer></>;
}
