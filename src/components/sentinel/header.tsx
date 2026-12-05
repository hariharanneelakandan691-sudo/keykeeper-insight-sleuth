import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowUpRight, LogOut } from "lucide-react";
import { Brand } from "./brand";
import { useSentinelAuth } from "./auth-provider";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
export function Header({ simple = false }: { simple?: boolean }) {
  const { user } = useSentinelAuth();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  async function signOut() {
    await queryClient.cancelQueries(); queryClient.clear();
    await supabase.auth.signOut(); await navigate({ to: "/login", replace: true });
  }
  return <header className="site-width w-full overflow-x-hidden"><div className="site-header min-w-0"><Brand />{!simple && <nav className="desktop-nav flex items-center gap-8" aria-label="Main navigation"><Link to="/" hash="approach" className="nav-link">The approach</Link><Link to="/" hash="capabilities" className="nav-link">Capabilities</Link><Link to="/" hash="architecture" className="nav-link">Architecture</Link><span className="font-mono text-[9px] text-muted-foreground border-l border-border pl-8">TRIVORA / 2026</span></nav>}<div className="flex items-center gap-3 shrink-0">{user ? <><Button asChild variant="outline" size="sm"><Link to="/console">Console <ArrowUpRight /></Link></Button><Button variant="ghost" size="icon" title="Sign out" aria-label="Sign out" onClick={() => void signOut()}><LogOut /></Button></> : <Button asChild variant="outline" size="sm"><Link to="/login">Sign in <ArrowUpRight /></Link></Button>}</div></div></header>;
}