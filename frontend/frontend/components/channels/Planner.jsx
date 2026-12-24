"use client";
import { useMemo, useState } from "react";
import { useCollection, useFeed } from "@/lib/api";
import { Btn, Card, Confirm, Empty, Modal, Stat, Status, cx, inputCls, uid } from "../ui";

const CONFIG = {
  Email: {
    noun: "email",
    fields: [["title", "Email title *", "text"], ["subject", "Subject", "text"], ["preview", "Preview text", "text"], ["segment", "Recipients", "segment"], ["body", "Email body", "area"]],
  },
  WhatsApp: {
    noun: "message",
    fields: [["title", "Message name *", "text"], ["segment", "Recipients", "segment"], ["body", "Message content", "area"], ["cta", "Call to action", "text"]],
  },
  Blog: {
    noun: "blog",
    fields: [["title", "Blog title *", "text"], ["category", "Category", "text"], ["keywords", "Keywords", "text"], ["slug", "URL slug", "text"], ["summary", "Short description", "text"], ["author", "Author", "text"], ["metaTitle", "Meta title", "text"], ["metaDescription", "Meta description", "text"], ["body", "Full article", "area"]],
  },
  Social: {
    noun: "post",
    fields: [["platform", "Platform", ["Instagram", "Facebook", "LinkedIn", "X", "YouTube"]], ["title", "Post title *", "text"], ["body", "Caption", "area"], ["hashtags", "Hashtags", "text"], ["cta", "Call to action", "text"]],
  },
};
const DURATIONS = [7, 15, 30, 45, 60, 90];
const STATUSES = ["Draft", "Scheduled", "Paused", "Published"];
const TONES = { Draft: "bg-raised text-mute", Scheduled: "bg-sky-500/15 text-sky-600", Paused: "bg-amber-500/15 text-amber-600", Published: "bg-emerald-600 text-white" };
const platformOf = (format) => ["Instagram", "Facebook", "LinkedIn", "X"].find((p) => format.startsWith(p)) || "Instagram";

export default function Planner({ channel }) {
  const cfg = CONFIG[channel];
  const [all, setAll, status] = useCollection("items");
  const [books] = useCollection("books");
  const [camps] = useCollection("campaigns");
  const [content] = useFeed("content", 5000);
  const mine = useMemo(() => all.filter((x) => x.channel === channel), [all, channel]);
  const [fc, setFc] = useState("All");
  const [fs, setFs] = useState("All");
  const [dur, setDur] = useState("All");
  const [view, setView] = useState("List");
  const [m, setM] = useState(null);
  const [prev, setPrev] = useState(null);
  const [imp, setImp] = useState(false);
  const [del, setDel] = useState(null);
  const campName = (id) => (camps.find((c) => c.id === id) || {}).name || "";
  const shown = mine.filter((x) => (fc === "All" || x.campaignId === fc) && (fs === "All" || x.status === fs) && (dur === "All" || Number(x.day || 1) <= Number(dur)))
    .sort((a, b) => Number(a.day || 1) - Number(b.day || 1));
  const set = (k) => (e) => setM({ ...m, [k]: e.target.value });
  const setStatus = (x, s) => setAll(all.map((y) => (y.id === x.id ? { ...y, status: s, ...(s === "Published" ? { publishedAt: new Date().toISOString() } : {}) } : y)));
  const blank = () => ({ channel, title: "", campaignId: "", segment: "", day: 1, time: "09:00", status: "Draft", ...(channel === "Social" ? { platform: "Instagram" } : {}) });
  const ready = content.filter((c) => c.channel === channel && c.status === "Approved" && !all.some((x) => x.contentId === c.id));

  const save = (e) => {
    e.preventDefault();
    const x = { ...m, title: m.title.trim(), day: Number(m.day) || 1 };
    setAll(x.id ? all.map((y) => (y.id === x.id ? x : y)) : [{ ...x, id: uid() }, ...all]);
    setM(null);
  };
  const fromPipeline = (c) => {
    const d = c.draft || {};
    setAll([{ id: uid(), channel, contentId: c.id, campaignId: c.campaignId, title: d.title || c.title, ...(channel === "Email" ? { subject: d.title || c.title } : {}), ...(channel === "Social" ? { platform: platformOf(c.format) } : {}), body: d.body || "", cta: c.cta || "", day: c.day || 1, time: "09:00", status: "Draft" }, ...all]);
  };

  const actions = (x) => (
    <div className="flex flex-wrap justify-end gap-1">
      <Btn v="ghost" className="!px-2.5 !py-1" onClick={() => setPrev(x)}>Preview</Btn>
      <Btn v="ghost" className="!px-2.5 !py-1" onClick={() => setM(x)}>Edit</Btn>
      <Btn v="ghost" className="!px-2.5 !py-1" onClick={() => setAll([{ ...x, id: uid(), title: x.title + " (copy)", status: "Draft", contentId: undefined }, ...all])}>Duplicate</Btn>
      {x.status === "Draft" && <Btn v="ghost" className="!px-2.5 !py-1" onClick={() => setStatus(x, "Scheduled")}>Schedule</Btn>}
      {x.status === "Scheduled" && <Btn v="ghost" className="!px-2.5 !py-1" onClick={() => setStatus(x, "Paused")}>Pause</Btn>}
      {x.status === "Paused" && <Btn v="ghost" className="!px-2.5 !py-1" onClick={() => setStatus(x, "Scheduled")}>Resume</Btn>}
      {x.status !== "Published" && <Btn v="ghost" className="!px-2.5 !py-1" onClick={() => setStatus(x, "Published")}>Mark published</Btn>}
      <Btn v="danger" className="!px-2.5 !py-1" onClick={() => setDel(x)}>Delete</Btn>
    </div>
  );
  const chip = (s) => <span className={cx("rounded-full px-2.5 py-0.5 text-xs font-medium", TONES[s])}>{s}</span>;

  return (
    <div className="space-y-5">
      <Status status={status} />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">{STATUSES.map((s) => <Stat key={s} label={s} value={mine.filter((x) => x.status === s).length} />)}</div>
      <div className="flex flex-wrap items-center gap-3">
        <select value={fc} onChange={(e) => setFc(e.target.value)} aria-label="Campaign" className={inputCls + " sm:max-w-[13rem]"}><option value="All">All campaigns</option>{camps.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <select value={fs} onChange={(e) => setFs(e.target.value)} aria-label="Status" className={inputCls + " sm:max-w-[10rem]"}><option value="All">All statuses</option>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select>
        <select value={dur} onChange={(e) => setDur(e.target.value)} aria-label="Duration" className={inputCls + " sm:max-w-[10rem]"}><option value="All">All days</option>{DURATIONS.map((d) => <option key={d} value={d}>{d} days</option>)}</select>
        <div className="flex rounded-lg border border-line p-0.5">{["List", "Day plan"].map((v) => <button key={v} type="button" onClick={() => setView(v)} className={cx("rounded-md px-3 py-1.5 text-sm", view === v ? "bg-raised text-ink" : "text-mute")}>{v}</button>)}</div>
        <span className="ml-auto flex gap-2">
          <Btn v="ghost" onClick={() => setImp(true)}>Add from pipeline{ready.length ? ` (${ready.length})` : ""}</Btn>
          <Btn onClick={() => setM(blank())}>+ Create {cfg.noun}</Btn>
        </span>
      </div>

      {!shown.length ? <Empty text={status === "loading" ? "Loading…" : "Nothing planned yet."} /> : view === "List" ? (
        <div className="overflow-x-auto rounded-xl border border-line bg-card">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line text-mute"><tr>{["Title", "Campaign", "Day", "Status"].map((h) => <th key={h} className="px-4 py-3 font-medium">{h}</th>)}<th /></tr></thead>
            <tbody>
              {shown.map((x) => (
                <tr key={x.id} className="border-b border-line/60 last:border-0 hover:bg-raised/50">
                  <td className="px-4 py-3 font-medium">{x.title}</td>
                  <td className="px-4 py-3 text-ink2">{campName(x.campaignId)}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-ink2">Day {x.day || 1}{x.time ? ` · ${x.time}` : ""}</td>
                  <td className="px-4 py-3">{chip(x.status)}</td>
                  <td className="px-4 py-3">{actions(x)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="space-y-4">
          {[...new Set(shown.map((x) => Number(x.day || 1)))].map((d) => (
            <div key={d}>
              <h3 className="mb-2 text-sm font-medium text-mute">Day {d}</h3>
              <div className="grid gap-3 md:grid-cols-2">
                {shown.filter((x) => Number(x.day || 1) === d).map((x) => (
                  <Card key={x.id} className="space-y-2 !p-4">
                    <div className="flex items-center gap-2"><p className="font-medium">{x.title}</p>{chip(x.status)}</div>
                    <p className="text-xs text-mute">{[x.time, campName(x.campaignId), x.platform].filter(Boolean).join(" · ")}</p>
                    {actions(x)}
                  </Card>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={!!m} wide title={m && m.id ? `Edit ${cfg.noun}` : `Create ${cfg.noun}`} onClose={() => setM(null)}>
        {m && (
          <form onSubmit={save} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-xs text-mute">Campaign
                <select value={m.campaignId || ""} onChange={set("campaignId")} className={inputCls + " mt-1"}><option value="">None</option>{camps.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
              </label>
              {cfg.fields.map(([k, l, t]) => t === "area" ? null : (
                <label key={k} className="block text-xs text-mute">{l}
                  {t === "segment" ? (
                    <select value={m[k] || ""} onChange={set(k)} className={inputCls + " mt-1"}><option value="">All leads</option>{books.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select>
                  ) : Array.isArray(t) ? (
                    <select value={m[k] || t[0]} onChange={set(k)} className={inputCls + " mt-1"}>{t.map((o) => <option key={o}>{o}</option>)}</select>
                  ) : (
                    <input required={l.endsWith("*")} value={m[k] || ""} onChange={set(k)} className={inputCls + " mt-1"} />
                  )}
                </label>
              ))}
              <label className="block text-xs text-mute">Day<input type="number" min="1" value={m.day} onChange={set("day")} className={inputCls + " mt-1"} /></label>
              <label className="block text-xs text-mute">Time<input type="time" value={m.time || ""} onChange={set("time")} className={inputCls + " mt-1"} /></label>
            </div>
            {cfg.fields.filter((f) => f[2] === "area").map(([k, l]) => (
              <label key={k} className="block text-xs text-mute">{l}<textarea rows={8} value={m[k] || ""} onChange={set(k)} className={inputCls + " mt-1"} /></label>
            ))}
            <div className="flex justify-end gap-2 pt-2"><Btn type="button" v="ghost" onClick={() => setM(null)}>Cancel</Btn><Btn type="submit">Save</Btn></div>
          </form>
        )}
      </Modal>

      <Modal open={!!prev} wide title={prev ? prev.title : ""} onClose={() => setPrev(null)}>
        {prev && (
          <div className="space-y-3 text-sm">
            {cfg.fields.filter((f) => f[2] !== "segment" && prev[f[0]]).map(([k, l]) => (
              <div key={k}><p className="text-xs text-mute">{l.replace(" *", "")}</p><p className="whitespace-pre-wrap">{prev[k]}</p></div>
            ))}
          </div>
        )}
      </Modal>

      <Modal open={imp} title="Approved content" onClose={() => setImp(false)}>
        {!ready.length ? <Empty text="Nothing is ready for this channel." /> : (
          <div className="space-y-2">
            {ready.map((c) => (
              <div key={c.id} className="flex items-center gap-2 rounded-lg border border-line p-3 text-sm">
                <span className="flex-1">{c.title}<span className="block text-xs text-mute">{campName(c.campaignId)}</span></span>
                <Btn onClick={() => fromPipeline(c)}>Add</Btn>
              </div>
            ))}
          </div>
        )}
      </Modal>
      <Confirm open={!!del} text={`Delete "${del && del.title}"?`} onNo={() => setDel(null)} onYes={() => { setAll(all.filter((y) => y.id !== del.id)); setDel(null); }} />
    </div>
  );
}
