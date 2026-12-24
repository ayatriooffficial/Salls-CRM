"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { RoleCtx } from "@/lib/role";
import { useFeed } from "@/lib/api";
import Search from "./Search";

const NAV = [["Home", "/"], ["Leads", "/leads"], ["Campaigns", "/campaigns"], ["Knowledge Base", "/knowledge"], ["Email", "/email"], ["WhatsApp", "/whatsapp"], ["Blog", "/blog"], ["Social Media", "/social"], ["Bot", "/bot"]];

const Sliders = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
    <path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0" /><circle cx="16" cy="6" r="2" /><circle cx="10" cy="12" r="2" /><circle cx="18" cy="18" r="2" />
  </svg>
);

export default function Shell({ children }) {
  const path = usePathname();
  const [dark, setDark] = useState(false);
  const [admin, setAdmin] = useState(false);
  const [content] = useFeed("content", 6000);
  const [facts] = useFeed("facts", 6000);

  const check = () => {
    try {
      const t = localStorage.getItem("adminToken") || "";
      setAdmin(!!t && Number(t.split(".")[0]) > Date.now());
    } catch {}
  };
  useEffect(() => {
    try { setDark(localStorage.getItem("theme") === "dark"); } catch {}
    check();
    window.addEventListener("adminchange", check);
    return () => window.removeEventListener("adminchange", check);
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    try { localStorage.setItem("theme", dark ? "dark" : "light"); } catch {}
  }, [dark]);

  const badge = { "/campaigns": content.filter((x) => !["Approved", "Rejected"].includes(x.status)).length, "/knowledge": facts.filter((f) => f.status === "Needs a decision").length };
  const current = path.startsWith("/admin") ? "Admin" : (NAV.find(([, h]) => (h === "/" ? path === "/" : path.startsWith(h))) || ["Home"])[0];

  const link = ([l, h], mobile) => {
    const active = h === "/" ? path === "/" : path.startsWith(h);
    return (
      <Link key={h} href={h} className={(mobile ? "whitespace-nowrap rounded-lg px-3 py-2 text-sm " : "flex items-center justify-between rounded-lg px-3 py-2 text-sm transition ") + (active ? "bg-raised font-medium text-ink" : "text-mute hover:bg-raised hover:text-ink")}>
        {l}{badge[h] > 0 && <span className="ml-2 rounded-full bg-ink px-2 py-0.5 text-xs text-page">{badge[h]}</span>}
      </Link>
    );
  };
  const icon = "relative flex h-10 w-10 items-center justify-center rounded-lg border border-line text-mute hover:text-ink";
  const adminLink = (
    <Link href="/admin" title="Admin" aria-label="Admin" className={icon + (path.startsWith("/admin") ? " bg-raised !text-ink" : "")}>
      <Sliders />{admin && <i className="absolute right-1 top-1 h-2 w-2 rounded-full bg-ink" />}
    </Link>
  );
  const theme = <button type="button" onClick={() => setDark(!dark)} title={dark ? "Switch to light" : "Switch to dark"} aria-label="Toggle theme" className={icon}>{dark ? "☀" : "☾"}</button>;

  return (
    <RoleCtx.Provider value={{ role: admin ? "admin" : "member" }}>
      <div className="min-h-screen bg-page font-sans text-ink md:flex">
        <aside className="hidden w-64 shrink-0 flex-col gap-1 border-r border-line bg-side p-4 md:sticky md:top-0 md:flex md:h-screen">
          <div className="mb-4 flex items-center gap-3 px-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-ink font-semibold text-page">C</span>
            <div><p className="font-semibold leading-tight">CRM</p><p className="text-[11px] uppercase tracking-widest text-mute">Content studio</p></div>
          </div>
          {NAV.map((n) => link(n))}
          <div className="mt-auto flex items-center gap-2 border-t border-line pt-3">{adminLink}{theme}<span className="ml-auto text-xs text-mute">{admin ? "Admin" : ""}</span></div>
        </aside>
        <nav className="flex items-center gap-1 overflow-x-auto border-b border-line bg-side p-2 md:hidden">{NAV.map((n) => link(n, true))}{adminLink}{theme}</nav>
        <main className="min-w-0 flex-1">
          <div className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-line bg-page/90 px-5 py-3 backdrop-blur md:px-8">
            <p className="hidden text-sm sm:block"><span className="text-mute">Workspace / </span><span className="font-medium">{current}</span></p>
            <Search />
          </div>
          <div className="p-5 md:p-8">{children}</div>
        </main>
      </div>
    </RoleCtx.Provider>
  );
}
