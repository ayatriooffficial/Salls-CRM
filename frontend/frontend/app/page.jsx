"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import Shell from "@/components/Shell";
import { Card, Empty, Stat, cx } from "@/components/ui";
import { CHANNELS, Chip, label, tone, working } from "@/components/pipeline/shared";
import { API, useCollection, useFeed } from "@/lib/api";

const AGENTS = [
  { name: "Research agent", letter: "R", step: "Brief", busy: "Building the brief", idle: "Waiting for new content", state: "Working" },
  { name: "Writer agent", letter: "W", step: "Create", busy: "Drafting from the brief", idle: "Waiting for a brief", state: "Working" },
  { name: "Quality agent", letter: "Q", step: "Verify", busy: "Running the fact gate", idle: "Waiting for a draft", state: "Checking" },
];
const ICON = { red: "bg-red-500/15 text-danger", amber: "bg-amber-500/15 text-amber-600", blue: "bg-sky-500/15 text-sky-600", green: "bg-emerald-500/15 text-emerald-600" };
const btn = "rounded-lg px-4 py-2 text-sm font-medium";

export default function Home() {
  const [leads] = useCollection("leads");
  const [camps] = useFeed("campaigns", 6000);
  const [personas] = useFeed("personas", 6000);
  const [facts] = useFeed("facts", 6000);
  const [content] = useFeed("content", 3000);
  const [ai, setAi] = useState(true);
  const [hello, setHello] = useState("Welcome back");

  useEffect(() => {
    fetch(`${API}/health`).then((r) => r.json()).then((d) => setAi(!!d.ai)).catch(() => {});
    const h = new Date().getHours();
    setHello(h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening");
  }, []);

  const n = (fn) => content.filter(fn).length;
  const pending = facts.filter((f) => f.status === "Needs a decision").length;
  const active = camps.filter((c) => { const k = content.filter((x) => x.campaignId === c.id); return !k.length || k.some((x) => x.status !== "Approved"); }).length;
  const campName = (id) => (camps.find((c) => c.id === id) || {}).name || "";
  const rank = (x) => (x.status === "Blocked by Proof" ? 0 : x.status === "Failed" ? 1 : 2);
  const motion = [...content].sort((a, b) => rank(a) - rank(b) || (b.created || "").localeCompare(a.created || "")).slice(0, 6);

  const attention = [
    ...content.filter((x) => x.status === "Blocked by Proof").map((x) => ({ icon: "!", title: x.title, sub: x.reason, link: "Fix in Knowledge base", href: "/knowledge" })),
    ...content.filter((x) => x.status === "Failed").map((x) => ({ icon: "!", title: x.title, sub: x.error, link: "Retry", href: "/campaigns#pipeline" })),
    ...content.filter((x) => x.status === "Needs changes").map((x) => ({ icon: "!", title: x.title, sub: x.reason, link: "Open piece", href: `/campaigns#review:${x.channel}` })),
    ...content.filter((x) => x.status === "In review").map((x) => ({ icon: "?", title: x.title, link: "Review", href: `/campaigns#review:${x.channel}` })),
    ...(pending ? [{ icon: "?", title: `${pending} fact${pending > 1 ? "s" : ""} need a decision`, link: "Open Knowledge base", href: "/knowledge" }] : []),
    ...camps.filter((c) => !personas.some((p) => p.campaignId === c.id && (p.goals || p.painPoints || p.needs))).map((c) => ({ icon: "!", title: `${c.name}: persona details missing`, link: "Open campaign", href: `/campaigns#campaign:${c.id}` })),
  ];

  const cards = [
    ["Blocked by proof", n((x) => x.status === "Blocked by Proof"), "!", "red"],
    ["Awaiting approval", n((x) => x.status === "In review"), "✓", "amber"],
    ["In progress", n(working), "✎", "blue"],
    ["Approved", n((x) => x.status === "Approved"), "↗", "green"],
  ];

  const agent = (a) => {
    const own = content.filter((x) => x.stage === a.step);
    if (own.some((x) => x.status === "Running")) return [a.state, a.busy];
    if (own.some((x) => x.status === "Failed")) return ["Failed", "A piece failed at this step"];
    return ["Idle", a.idle];
  };

  return (
    <Shell>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-4xl font-semibold tracking-tight">{hello}</h1>
        <div className="flex gap-2">
          <Link href="/campaigns#pipeline" className={cx(btn, "border border-line bg-card hover:bg-raised")}>View pipeline</Link>
          <Link href="/campaigns#review" className={cx(btn, "bg-ink text-page hover:opacity-90")}>Review content</Link>
        </div>
      </div>

      <div className="mb-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {cards.map(([t, v, icon, c]) => (
          <Card key={t}>
            <div className="flex items-start justify-between"><p className="text-ink2">{t}</p><span className={cx("flex h-9 w-9 items-center justify-center rounded-lg text-base font-semibold", ICON[c])}>{icon}</span></div>
            <p className="mt-4 text-4xl font-semibold">{v}</p>
          </Card>
        ))}
      </div>
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Total leads" value={leads.length} /><Stat label="Active campaigns" value={active} />
        <Stat label="Needs changes" value={n((x) => x.status === "Needs changes")} /><Stat label="Failed" value={n((x) => x.status === "Failed")} />
      </div>

      <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
        <Card>
          <div className="flex items-start justify-between"><h2 className="text-xl font-semibold">Content production</h2><Link href="/campaigns#pipeline" className="text-sm font-medium hover:underline">Open pipeline</Link></div>
          <div className="relative mt-8 grid grid-cols-4">
            <div className="absolute left-[12.5%] right-[12.5%] top-6 h-px bg-line" />
            {CHANNELS.map(([k, l]) => { const c = n((x) => x.channel === k); const r = n((x) => x.channel === k && x.status === "In review"); return (
              <Link key={k} href={`/campaigns#review:${k}`} className="relative flex flex-col items-center gap-2 text-center">
                <span className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-ink bg-card text-lg font-semibold">{c}</span>
                <span className="text-sm font-semibold">{l}</span>
                <span className="text-xs text-mute">{r} in review</span>
              </Link>); })}
          </div>
        </Card>

        <Card>
          <div className="flex items-center justify-between"><h2 className="text-xl font-semibold">AI team</h2><span className="rounded-full bg-raised px-3 py-1 text-xs font-medium text-mute">{ai ? "Connected" : "Demo"}</span></div>
          <div className="mt-3 divide-y divide-line">
            {AGENTS.map((a) => { const [s, text] = agent(a); return (
              <div key={a.name} className="flex items-center gap-3 py-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-raised text-sm font-semibold">{a.letter}</span>
                <div className="min-w-0 flex-1"><p className="font-semibold">{a.name}</p><p className="truncate text-sm text-mute">{text}</p></div>
                <span className={cx("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium", s === "Idle" ? "bg-raised text-mute" : s === "Failed" ? "bg-red-500/15 text-danger" : "bg-emerald-500/15 text-emerald-600")}><i className="h-1.5 w-1.5 rounded-full bg-current" />{s}</span>
              </div>); })}
          </div>
        </Card>

        <Card>
          <div className="flex items-start justify-between"><h2 className="text-xl font-semibold">Content in motion</h2><Link href="/campaigns#pipeline" className="text-sm font-medium hover:underline">See all</Link></div>
          {!motion.length ? <div className="mt-4"><Empty text="No content yet." /></div> : (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="text-xs uppercase tracking-wider text-mute"><tr>{["Content", "Channel", "Slot", "Status"].map((h) => <th key={h} className="py-3 pr-4 font-medium">{h}</th>)}</tr></thead>
                <tbody>
                  {motion.map((x) => (
                    <tr key={x.id} className="border-t border-line align-top">
                      <td className="max-w-[18rem] py-3 pr-4"><p className="font-semibold">{x.title}</p><p className="text-xs text-mute">{[x.persona, campName(x.campaignId)].filter(Boolean).join(" · ")}</p></td>
                      <td className="py-3 pr-4 text-ink2">{x.format}</td>
                      <td className="py-3 pr-4 text-ink2">{x.slot}{x.week > 1 ? ` · Week ${x.week}` : ""}</td>
                      <td className="py-3"><Chip tone={tone(x)}>{label(x)}</Chip></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card>
          <div className="flex items-start justify-between"><h2 className="text-xl font-semibold">Needs your attention</h2>{attention.length > 0 && <span className="rounded-full bg-amber-500/15 px-3 py-1 text-xs font-medium text-amber-600">{attention.length} item{attention.length > 1 ? "s" : ""}</span>}</div>
          {!attention.length ? <div className="mt-4"><Empty text="Nothing needs attention." /></div> : (
            <div className="mt-3 max-h-96 divide-y divide-line overflow-y-auto">
              {attention.map((a, i) => (
                <div key={i} className="flex gap-3 py-3">
                  <span className={cx("flex h-9 w-9 shrink-0 items-center justify-center rounded-lg font-semibold", a.icon === "!" ? ICON.red : ICON.blue)}>{a.icon}</span>
                  <div className="min-w-0"><p className="font-semibold">{a.title}</p>{a.sub && <p className="text-sm text-mute">{a.sub}</p>}<Link href={a.href} className="mt-1 inline-block text-sm font-medium underline">{a.link}</Link></div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </Shell>
  );
}
