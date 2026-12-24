"use client";
import { useState } from "react";
import Link from "next/link";
import { API } from "@/lib/api";

const hit = (v, q) => (v || "").toLowerCase().includes(q);

export default function Search() {
  const [q, setQ] = useState("");
  const [data, setData] = useState(null);
  const [open, setOpen] = useState(false);

  const load = async () => {
    setOpen(true);
    if (data) return;
    const get = (t) => fetch(`${API}/${t}`).then((r) => r.json()).catch(() => []);
    const [content, campaigns, leads, facts] = await Promise.all(["content", "campaigns", "leads", "facts"].map(get));
    setData({ content, campaigns, leads, facts });
  };

  const k = q.trim().toLowerCase();
  const groups = data && k ? [
    ["Content", data.content.filter((x) => hit(x.title, k)).map((x) => ({ id: x.id, text: x.title, sub: x.format, href: "/campaigns#review" }))],
    ["Campaigns", data.campaigns.filter((x) => hit(x.name, k)).map((x) => ({ id: x.id, text: x.name, sub: x.category, href: `/campaigns#campaign:${x.id}` }))],
    ["Leads", data.leads.filter((x) => hit(x.name, k) || hit(x.email, k) || hit(x.phone, k)).map((x) => ({ id: x.id, text: x.name, sub: x.email || x.phone, href: "/leads" }))],
    ["Facts", data.facts.filter((x) => hit(x.claim, k)).map((x) => ({ id: x.id, text: x.claim, sub: x.category, href: "/knowledge" }))],
  ].map(([t, l]) => [t, l.slice(0, 5)]).filter(([, l]) => l.length) : [];

  return (
    <div className="relative w-full max-w-md">
      <input value={q} onChange={(e) => setQ(e.target.value)} onFocus={load} onBlur={() => setOpen(false)} onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
        placeholder="Search content, campaigns, leads…" aria-label="Search" className="w-full rounded-lg border border-line bg-card px-3 py-2 text-sm text-ink outline-none placeholder:text-mute focus:border-ink/70" />
      {open && k && (
        <div onMouseDown={(e) => e.preventDefault()} className="absolute left-0 right-0 top-full z-50 mt-1 max-h-80 overflow-y-auto rounded-xl border border-line bg-card p-2 shadow-lg">
          {!data ? <p className="p-2 text-sm text-mute">Searching…</p> : !groups.length ? <p className="p-2 text-sm text-mute">No results.</p> : groups.map(([t, list]) => (
            <div key={t} className="mb-1">
              <p className="px-2 py-1 text-xs text-mute">{t}</p>
              {list.map((x) => {
                const inner = <><span className="block truncate text-sm text-ink">{x.text}</span>{x.sub && <span className="block truncate text-xs text-mute">{x.sub}</span>}</>;
                const cls = "block rounded-lg px-2 py-1.5 hover:bg-raised";
                return x.href.includes("#") ? <a key={x.id} href={x.href} onClick={() => setOpen(false)} className={cls}>{inner}</a> : <Link key={x.id} href={x.href} onClick={() => setOpen(false)} className={cls}>{inner}</Link>;
              })}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
