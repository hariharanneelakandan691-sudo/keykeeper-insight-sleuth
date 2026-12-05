import { Link } from "@tanstack/react-router";
export function Brand() {
  return <Link to="/" className="wordmark min-w-0" aria-label="HEALSTACK CORE home"><svg className="brand-symbol shrink-0" viewBox="0 0 30 34" fill="none" aria-hidden="true"><path d="M3 7 15 2l12 5v20l-12 5-12-5V7Z" stroke="currentColor" /><path d="M9 11v12m12-12v12M9 17h12" stroke="currentColor" /></svg><span className="brand-name">HEALSTACK<span className="brand-core">CORE</span></span></Link>;
}
