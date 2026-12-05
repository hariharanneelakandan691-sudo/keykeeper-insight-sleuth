import { Link } from "@tanstack/react-router";
export function Brand() {
  return <Link to="/" className="wordmark" aria-label="Sentinel home"><svg className="brand-symbol" viewBox="0 0 30 34" fill="none" aria-hidden="true"><path d="M15 2 27 7v10c0 7-7 12-12 15C10 29 3 24 3 17V7L15 2Z" stroke="currentColor" /><path d="m9 16 4 4 8-9" stroke="currentColor" /></svg>sentinel<span className="text-primary text-xs self-start mt-1">®</span></Link>;
}