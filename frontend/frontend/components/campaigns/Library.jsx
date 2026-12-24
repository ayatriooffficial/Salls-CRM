"use client";
import { useState } from "react";
import { post, useCollection } from "@/lib/api";
import { Btn, Card, Confirm, Empty, Modal, Tabs, inputCls, uid } from "../ui";

const download = (name, text) => {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  a.download = `${name.replace(/\W+/g, "-") || "solution"}.json`;
  a.click();
};

function Solutions({ c }) {
  const [all, setAll, status] = useCollection("solutions");
  const mine = all.filter((s) => s.campaignId === c.id);
  const [m, setM] = useState(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [del, setDel] = useState(null);
  const valid = (() => { if (!m || !m.json) return false; try { JSON.parse(m.json); return true; } catch { return false; } })();

  const fetchJson = async () => {
    setBusy(true);
    setErr("");
    try {
      const d = await post("/extract", { url: m.url });
      setM((x) => ({ ...x, name: x.name || d.title, json: JSON.stringify({ solutionName: d.title, description: d.description, features: d.headings, sourceUrl: d.sourceUrl, textSample: d.text.slice(0, 1500) }, null, 2) }));
    } catch (e) {
      setErr(e.message);
    }
    setBusy(false);
  };
  const save = (e) => {
    e.preventDefault();
    if (!valid) return setErr("Fetch the JSON or enter valid JSON first.");
    const s = { ...m, name: m.name.trim() };
    setAll(s.id ? all.map((x) => (x.id === s.id ? s : x)) : [{ ...s, id: uid(), campaignId: c.id }, ...all]);
    setM(null);
  };

  return (
    <div className="space-y-4">
      <Btn onClick={() => { setErr(""); setM({ name: "", url: "", json: "" }); }}>+ Add solution</Btn>
      {!mine.length ? <Empty text={status === "loading" ? "Loading…" : "No solutions yet."} /> : (
        <div className="grid gap-3 md:grid-cols-2">
          {mine.map((s) => (
            <Card key={s.id} className="space-y-2">
              <p className="font-medium">{s.name}</p>
              <p className="truncate text-xs text-mute">{s.url}</p>
              <details className="text-xs"><summary className="cursor-pointer text-mute">View JSON</summary><pre className="mt-1 max-h-56 overflow-auto whitespace-pre-wrap rounded-lg bg-raised p-2">{s.json}</pre></details>
              <div className="flex gap-2">
                <Btn v="ghost" onClick={() => download(s.name, s.json)}>Download JSON</Btn>
                <Btn v="ghost" onClick={() => { setErr(""); setM(s); }}>Edit</Btn>
                <Btn v="danger" onClick={() => setDel(s)}>Delete</Btn>
              </div>
            </Card>
          ))}
        </div>
      )}
      <Modal open={!!m} wide title={m && m.id ? "Edit solution" : "Add solution"} onClose={() => setM(null)}>
        {m && (
          <form onSubmit={save} className="space-y-3">
            {err && <p className="text-sm text-danger">{err}</p>}
            <input required autoFocus value={m.name} onChange={(e) => setM({ ...m, name: e.target.value })} placeholder="Solution name *" aria-label="Solution name" className={inputCls} />
            <div className="flex gap-2">
              <input value={m.url} onChange={(e) => setM({ ...m, url: e.target.value })} placeholder="Solution URL" aria-label="Solution URL" className={inputCls} />
              <Btn type="button" onClick={fetchJson} disabled={!m.url || busy}>{busy ? "Fetching…" : "Fetch JSON"}</Btn>
            </div>
            <textarea rows={10} value={m.json} onChange={(e) => setM({ ...m, json: e.target.value })} placeholder="JSON" aria-label="JSON" className={inputCls + " font-mono text-xs"} />
            {m.json && <p className={"text-xs " + (valid ? "text-emerald-600" : "text-danger")}>{valid ? "Valid JSON" : "Invalid JSON"}</p>}
            <div className="flex justify-end gap-2 pt-2"><Btn type="button" v="ghost" onClick={() => setM(null)}>Cancel</Btn><Btn type="submit">Save solution</Btn></div>
          </form>
        )}
      </Modal>
      <Confirm open={!!del} text={`Delete solution "${del && del.name}"?`} onNo={() => setDel(null)} onYes={() => { setAll(all.filter((x) => x.id !== del.id)); setDel(null); }} />
    </div>
  );
}

const COMP_LONG = [["description", "Description"], ["products", "Products / services"], ["pricing", "Pricing"], ["audience", "Target audience"], ["strengths", "Strengths"], ["weaknesses", "Weaknesses"], ["strategy", "Marketing strategy"], ["notes", "Notes"]];

function Competitors({ c }) {
  const [all, setAll, status] = useCollection("competitors");
  const mine = all.filter((x) => x.campaignId === c.id);
  const [m, setM] = useState(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [del, setDel] = useState(null);
  const set = (k) => (e) => setM({ ...m, [k]: e.target.value });

  const fetchInfo = async () => {
    setBusy(true);
    setErr("");
    try {
      const d = await post("/extract", { url: m.url });
      setM((x) => ({ ...x, name: x.name || d.title, description: x.description || d.description || d.text.slice(0, 400), products: x.products || d.headings.join("\n") }));
    } catch (e) {
      setErr(e.message);
    }
    setBusy(false);
  };
  const save = (e) => {
    e.preventDefault();
    const x = { ...m, name: m.name.trim() };
    setAll(x.id ? all.map((y) => (y.id === x.id ? x : y)) : [{ ...x, id: uid(), campaignId: c.id }, ...all]);
    setM(null);
  };

  return (
    <div className="space-y-4">
      <Btn onClick={() => { setErr(""); setM({ name: "", url: "" }); }}>+ Add competitor</Btn>
      {!mine.length ? <Empty text={status === "loading" ? "Loading…" : "No competitors yet."} /> : (
        <div className="grid gap-3 md:grid-cols-2">
          {mine.map((x) => (
            <Card key={x.id} className="space-y-2">
              <p className="font-medium">{x.name}</p>
              <p className="truncate text-xs text-mute">{[x.url, x.category].filter(Boolean).join(" · ")}</p>
              {x.description && <p className="line-clamp-2 text-sm text-ink2">{x.description}</p>}
              {x.strengths && <p className="text-xs"><span className="text-mute">Strengths: </span>{x.strengths}</p>}
              {x.weaknesses && <p className="text-xs"><span className="text-mute">Weaknesses: </span>{x.weaknesses}</p>}
              <div className="flex gap-2"><Btn v="ghost" onClick={() => { setErr(""); setM(x); }}>Edit</Btn><Btn v="danger" onClick={() => setDel(x)}>Delete</Btn></div>
            </Card>
          ))}
        </div>
      )}
      <Modal open={!!m} wide title={m && m.id ? "Edit competitor" : "Add competitor"} onClose={() => setM(null)}>
        {m && (
          <form onSubmit={save} className="space-y-3">
            {err && <p className="text-sm text-danger">{err}</p>}
            <div className="flex gap-2">
              <input value={m.url || ""} onChange={set("url")} placeholder="Website URL" aria-label="Website URL" className={inputCls} />
              <Btn type="button" onClick={fetchInfo} disabled={!m.url || busy}>{busy ? "Fetching…" : "Fetch"}</Btn>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <input required value={m.name} onChange={set("name")} placeholder="Competitor name *" aria-label="Competitor name" className={inputCls} />
              <input value={m.category || ""} onChange={set("category")} placeholder="Business category" aria-label="Business category" className={inputCls} />
            </div>
            {COMP_LONG.map(([k, l]) => <textarea key={k} rows={2} value={m[k] || ""} onChange={set(k)} placeholder={l} aria-label={l} className={inputCls} />)}
            <div className="flex justify-end gap-2 pt-2"><Btn type="button" v="ghost" onClick={() => setM(null)}>Cancel</Btn><Btn type="submit">Save competitor</Btn></div>
          </form>
        )}
      </Modal>
      <Confirm open={!!del} text={`Delete competitor "${del && del.name}"?`} onNo={() => setDel(null)} onYes={() => { setAll(all.filter((x) => x.id !== del.id)); setDel(null); }} />
    </div>
  );
}

export default function Library({ c }) {
  const [t, setT] = useState("Solutions");
  return (
    <div className="space-y-4">
      <Tabs tabs={["Solutions", "Competitors"]} value={t} onChange={setT} />
      {t === "Solutions" ? <Solutions c={c} /> : <Competitors c={c} />}
    </div>
  );
}
