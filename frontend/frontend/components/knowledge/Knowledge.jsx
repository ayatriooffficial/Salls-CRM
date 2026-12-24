"use client";
import { useState } from "react";
import { post, useCollection } from "@/lib/api";
import { Btn, Confirm, Empty, Modal, Status, cx, inputCls, uid } from "../ui";

const TONE = {
  "On site, unapproved": "bg-amber-500/15 text-amber-600",
  "Needs a decision": "bg-red-500/15 text-danger",
  Approved: "bg-emerald-500/15 text-emerald-600",
  Rejected: "bg-raised text-mute",
};
const sentences = (t) => (t.match(/[^.!?]+[.!?]/g) || [t]).map((s) => s.trim()).filter(Boolean);

export default function Knowledge() {
  const [all, setAll, status] = useCollection("facts");
  const [camps] = useCollection("campaigns");
  const [fs, setFs] = useState("All");
  const [m, setM] = useState(null);
  const [imp, setImp] = useState(null);
  const [del, setDel] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const pills = [
    ["All", () => true],
    ["Needs a decision", (f) => f.status === "Needs a decision"],
    ["On site", (f) => f.status === "On site, unapproved"],
    ["Approved", (f) => f.status === "Approved"],
    ...(all.some((f) => f.status === "Rejected") ? [["Rejected", (f) => f.status === "Rejected"]] : []),
  ];
  const test = (pills.find(([n]) => n === fs) || pills[0])[1];
  const shown = all.filter(test);
  const decide = (f, s) => setAll(all.map((x) => (x.id === f.id ? { ...x, status: s, reviewedAt: new Date().toISOString() } : x)));
  const set = (k) => (e) => setM({ ...m, [k]: e.target.value });

  const save = (e) => {
    e.preventDefault();
    const f = { ...m, claim: m.claim.trim() };
    setAll(f.id ? all.map((x) => (x.id === f.id ? f : x)) : [{ ...f, id: uid(), status: "Needs a decision", origin: "manual" }, ...all]);
    setM(null);
  };

  const fetchSite = async () => {
    setBusy(true);
    setErr("");
    try {
      const d = await post("/extract", { url: imp.url });
      const found = d.sections.map((s) => ({ id: uid(), on: true, category: s.heading, claim: sentences(s.text).slice(0, 2).join(" ").slice(0, 280), sourceName: d.title, sourceUrl: d.sourceUrl }));
      if (!found.length) throw new Error("No facts found on that page.");
      setImp({ ...imp, found });
    } catch (e) {
      setErr(e.message);
    }
    setBusy(false);
  };
  const addFound = () => {
    const add = imp.found.filter((x) => x.on && x.claim).map((x) => ({ id: uid(), category: x.category, claim: x.claim, sourceName: x.sourceName, sourceUrl: x.sourceUrl, campaignId: imp.campaignId || "", status: "On site, unapproved", origin: "website" }));
    setAll([...add, ...all]);
    setImp(null);
  };

  return (
    <div className="space-y-5">
      <Status status={status} />
      <div className="flex flex-wrap items-center gap-2">
        {pills.map(([n, f]) => (
          <button key={n} type="button" onClick={() => setFs(n)} className={cx("rounded-full border px-4 py-1.5 text-sm", fs === n ? "border-ink bg-ink text-page" : "border-line text-ink")}>{n} ({all.filter(f).length})</button>
        ))}
        <span className="ml-auto flex gap-2">
          <Btn v="ghost" onClick={() => { setErr(""); setImp({ url: "", campaignId: "", found: null }); }}>Import from website</Btn>
          <Btn onClick={() => setM({ category: "", claim: "", sourceName: "", sourceUrl: "", evidence: "", campaignId: "" })}>+ Add fact</Btn>
        </span>
      </div>

      {!shown.length ? <Empty text={status === "loading" ? "Loading…" : "No facts here."} /> : (
        <div className="divide-y divide-line rounded-xl border border-line bg-card">
          {shown.map((f) => (
            <div key={f.id} className="flex flex-wrap items-start gap-4 p-5">
              <div className="min-w-0 flex-1">
                {f.category && <p className="font-semibold">{f.category}</p>}
                <p className="text-ink2">{f.claim}</p>
                <p className="mt-1 text-sm text-mute">Source: {f.sourceUrl ? <a href={f.sourceUrl} target="_blank" rel="noreferrer" className="underline">{f.sourceName || f.sourceUrl}</a> : f.sourceName || "Not set"}{f.campaignId && ` · ${(camps.find((c) => c.id === f.campaignId) || {}).name || ""}`}</p>
                {f.evidence && <p className="mt-1 text-xs text-ink2">Evidence: {f.evidence}</p>}
                <div className="mt-3 flex flex-wrap gap-2">
                  {f.status !== "Approved" && <Btn onClick={() => decide(f, "Approved")}>Approve</Btn>}
                  {f.status === "On site, unapproved" && <Btn v="ghost" onClick={() => decide(f, "Needs a decision")}>Needs a decision</Btn>}
                  {f.status !== "Rejected" && <Btn v="ghost" onClick={() => decide(f, "Rejected")}>Reject</Btn>}
                  <Btn v="ghost" onClick={() => setM(f)}>Edit</Btn>
                  <Btn v="danger" onClick={() => setDel(f)}>Delete</Btn>
                </div>
              </div>
              <span className={cx("inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-sm font-medium", TONE[f.status])}><i className="h-1.5 w-1.5 rounded-full bg-current" />{f.status}</span>
            </div>
          ))}
        </div>
      )}

      <Modal open={!!m} wide title={m && m.id ? "Edit fact" : "Add fact"} onClose={() => setM(null)}>
        {m && (
          <form onSubmit={save} className="space-y-3">
            <input value={m.category || ""} onChange={set("category")} placeholder="Topic, for example Duration" aria-label="Topic" className={inputCls} />
            <textarea required autoFocus rows={2} value={m.claim} onChange={set("claim")} placeholder="Fact *" aria-label="Fact" className={inputCls} />
            <div className="grid gap-3 sm:grid-cols-2">
              <input value={m.sourceName || ""} onChange={set("sourceName")} placeholder="Source name" aria-label="Source name" className={inputCls} />
              <input value={m.sourceUrl || ""} onChange={set("sourceUrl")} placeholder="Source URL" aria-label="Source URL" className={inputCls} />
            </div>
            <textarea rows={2} value={m.evidence || ""} onChange={set("evidence")} placeholder="Supporting evidence" aria-label="Supporting evidence" className={inputCls} />
            <select value={m.campaignId || ""} onChange={set("campaignId")} aria-label="Campaign" className={inputCls}><option value="">All campaigns</option>{camps.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
            <div className="flex justify-end gap-2 pt-2"><Btn type="button" v="ghost" onClick={() => setM(null)}>Cancel</Btn><Btn type="submit">Save fact</Btn></div>
          </form>
        )}
      </Modal>

      <Modal open={!!imp} wide title="Import from website" onClose={() => setImp(null)}>
        {imp && (
          <div className="space-y-3">
            {err && <p className="text-sm text-danger">{err}</p>}
            <div className="flex gap-2">
              <input value={imp.url} onChange={(e) => setImp({ ...imp, url: e.target.value })} placeholder="https://" aria-label="Website URL" className={inputCls} />
              <Btn onClick={fetchSite} disabled={!imp.url || busy}>{busy ? "Fetching…" : "Fetch"}</Btn>
            </div>
            {imp.found && (
              <>
                <select value={imp.campaignId} onChange={(e) => setImp({ ...imp, campaignId: e.target.value })} aria-label="Campaign" className={inputCls}><option value="">All campaigns</option>{camps.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
                <div className="max-h-72 space-y-2 overflow-y-auto">
                  {imp.found.map((x) => (
                    <label key={x.id} className="flex items-start gap-3 rounded-lg border border-line p-3 text-sm">
                      <input type="checkbox" checked={x.on} onChange={(e) => setImp({ ...imp, found: imp.found.map((y) => (y.id === x.id ? { ...y, on: e.target.checked } : y)) })} className="mt-1 h-4 w-4" />
                      <span><b>{x.category}</b><span className="block text-ink2">{x.claim}</span></span>
                    </label>
                  ))}
                </div>
                <div className="flex justify-end gap-2"><Btn v="ghost" onClick={() => setImp(null)}>Cancel</Btn><Btn onClick={addFound}>Add {imp.found.filter((x) => x.on).length} facts</Btn></div>
              </>
            )}
          </div>
        )}
      </Modal>
      <Confirm open={!!del} text="Delete this fact?" onNo={() => setDel(null)} onYes={() => { setAll(all.filter((x) => x.id !== del.id)); setDel(null); }} />
    </div>
  );
}
