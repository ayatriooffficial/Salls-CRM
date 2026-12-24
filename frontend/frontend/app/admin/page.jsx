"use client";
import { useEffect, useState } from "react";
import Shell from "@/components/Shell";
import { Btn, Card, Empty, Header, Stat, inputCls } from "@/components/ui";
import { API } from "@/lib/api";
const tok = () => { try { return localStorage.getItem("adminToken") || ""; } catch { return ""; } };
const notify = () => window.dispatchEvent(new Event("adminchange"));
export default function Page() {
  const [authed, setAuthed] = useState(false); const [d, setD] = useState(null); const [err, setErr] = useState("");
  const [f, setF] = useState({ email: "", password: "" });
  const load = async () => {
    const t = tok(); if (!t) { setAuthed(false); return; }
    try { const r = await fetch(`${API}/admin/overview`, { headers: { "x-admin": t } }); if (!r.ok) throw 0; setD(await r.json()); setAuthed(true); }
    catch { try { localStorage.removeItem("adminToken"); } catch {} notify(); setAuthed(false); }
  };
  useEffect(() => { load(); }, []);
  const login = async (e) => {
    e.preventDefault(); setErr("");
    try { const r = await fetch(`${API}/admin/login`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(f) }); const j = await r.json(); if (!r.ok) throw new Error(j.error);
      localStorage.setItem("adminToken", j.token); notify(); load(); } catch (x) { setErr(x.message || "Can't reach the server"); }
  };
  const out = () => { try { localStorage.removeItem("adminToken"); } catch {} notify(); setAuthed(false); setD(null); };
  return (
    <Shell>
      <Header title="Admin" />
      {!authed ? (
        <form onSubmit={login} className="max-w-sm space-y-3 rounded-xl border border-line bg-card p-5">
          {err && <p className="text-sm text-danger">{err}</p>}
          <input required type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} placeholder="Admin email" className={inputCls} />
          <input required type="password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} placeholder="Password" className={inputCls} />
          <Btn type="submit">Log in</Btn>
          
        </form>
      ) : d && (
        <div className="space-y-4">
          <div className="flex items-center justify-between"><p className="text-sm text-mute">Database: <span className="text-ink">{d.db}</span></p><Btn v="ghost" onClick={out}>Log out</Btn></div>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">{["leads", "campaigns", "content", "items", "personas", "facts", "competitors", "solutions"].map((k) => <Stat key={k} label={k} value={d.counts[k] || 0} />)}</div>
          <div className="grid gap-4 lg:grid-cols-2">
            <Card><h2 className="mb-3 text-sm font-medium">Integrations</h2>
              <ul className="divide-y divide-line text-sm">{Object.entries(d.integrations).map(([k, v]) => <li key={k} className="flex justify-between py-2"><span>{k}</span><span className="text-mute">{v ? "Key found" : "Not connected"}</span></li>)}</ul></Card>
            <Card><h2 className="mb-3 text-sm font-medium">Recent changes</h2>
              {!d.recent.length ? <Empty text="Nothing yet." /> : <ul className="divide-y divide-line text-sm">{d.recent.map((r, i) => <li key={i} className="flex justify-between gap-3 py-2"><span className="truncate">{r.title}</span><span className="shrink-0 text-xs text-mute">{r.type} · {new Date(r.updatedAt).toLocaleString()}</span></li>)}</ul>}</Card>
          </div>
        </div>)}
    </Shell>
  );
}
