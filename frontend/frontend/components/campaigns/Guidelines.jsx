"use client";
import { useState } from "react";
import { post, useCollection } from "@/lib/api";
import { Btn, Card, Confirm, Empty, Modal, Tabs, inputCls, uid } from "../ui";

const readFile = (f) => new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(f); });

function Sources({ c, all, setAll, facts, setFacts }) {
  const mine = all.filter((g) => g.campaignId === c.id);
  const [m, setM] = useState(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [prev, setPrev] = useState(null);
  const [del, setDel] = useState(null);
  const set = (k) => (e) => setM({ ...m, [k]: e.target.value });

  const pick = async (e) => {
    const f = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!f) return;
    if (f.type !== "application/pdf") return setErr("Choose a PDF file.");
    if (f.size > 2e6) return setErr("The PDF must be under 2 MB.");
    setBusy(true);
    setErr("");
    try {
      const fileData = await readFile(f);
      const out = await post("/extract-pdf", { dataUrl: fileData });
      setM((x) => ({ ...x, fileName: f.name, fileData, content: out.text }));
    } catch (x) {
      setErr(x.message);
    }
    setBusy(false);
  };

  const fetchUrl = async () => {
    setBusy(true);
    setErr("");
    try {
      const d = await post("/extract", { url: m.url });
      setM((x) => ({ ...x, sourceUrl: d.sourceUrl, content: [d.title, d.description, d.text].filter(Boolean).join("\n\n"), fetchedAt: new Date().toISOString() }));
    } catch (x) {
      setErr(x.message);
    }
    setBusy(false);
  };

  const save = (e) => {
    e.preventDefault();
    if (!m.content) return setErr(m.kind === "url" ? "Fetch the content first." : "Upload a PDF.");
    const g = { ...m, name: m.name.trim() };
    setAll(g.id ? all.map((x) => (x.id === g.id ? g : x)) : [{ ...g, id: uid(), campaignId: c.id }, ...all]);
    setM(null);
  };

  const sentences = (t) => (t || "").split(/(?<=[.!?])\s+/).map((s) => s.trim()).filter((s) => s.length > 30 && s.length < 300).slice(0, 12);
  const addFact = (g, claim) => setFacts([{ id: uid(), campaignId: c.id, category: g.category || "", claim, sourceId: g.id, sourceName: g.name, sourceUrl: g.sourceUrl || "", status: g.kind === "url" ? "On site, unapproved" : "Needs a decision", origin: g.kind === "url" ? "website" : "document" }, ...facts]);
  const download = (g) => { const a = document.createElement("a"); a.href = g.fileData; a.download = g.fileName || "guideline.pdf"; a.click(); };

  return (
    <div className="space-y-4">
      <Btn onClick={() => { setErr(""); setM({ name: "", category: "", description: "", kind: "pdf", url: "" }); }}>+ Add guideline</Btn>
      {!mine.length ? <Empty text="No guidelines yet." /> : (
        <div className="grid gap-3 md:grid-cols-2">
          {mine.map((g) => (
            <Card key={g.id} className="space-y-2">
              <div className="flex items-center gap-2"><p className="font-medium">{g.name}</p><span className="rounded-full bg-raised px-2 py-0.5 text-[11px]">{g.kind === "url" ? "URL" : "PDF"}</span>{g.category && <span className="text-xs text-mute">{g.category}</span>}</div>
              {g.description && <p className="text-sm text-ink2">{g.description}</p>}
              <p className="line-clamp-2 text-xs text-mute">{g.content}</p>
              <div className="flex flex-wrap gap-2">
                <Btn v="ghost" onClick={() => setPrev(g)}>Preview</Btn>
                {g.kind === "pdf" && g.fileData && <Btn v="ghost" onClick={() => download(g)}>Download</Btn>}
                <Btn v="ghost" onClick={() => { setErr(""); setM(g); }}>Edit</Btn>
                <Btn v="danger" onClick={() => setDel(g)}>Delete</Btn>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal open={!!m} wide title={m && m.id ? "Edit guideline" : "Add guideline"} onClose={() => setM(null)}>
        {m && (
          <form onSubmit={save} className="space-y-3">
            {err && <p className="text-sm text-danger">{err}</p>}
            <div className="grid gap-3 sm:grid-cols-2">
              <input required autoFocus value={m.name} onChange={set("name")} placeholder="Guideline name *" aria-label="Guideline name" className={inputCls} />
              <input value={m.category || ""} onChange={set("category")} placeholder="Category" aria-label="Category" className={inputCls} />
            </div>
            <textarea rows={2} value={m.description || ""} onChange={set("description")} placeholder="Description" aria-label="Description" className={inputCls} />
            <Tabs tabs={["PDF", "URL"]} value={m.kind === "url" ? "URL" : "PDF"} onChange={(t) => { setErr(""); setM({ ...m, kind: t === "URL" ? "url" : "pdf", content: "" }); }} />
            {m.kind === "url" ? (
              <div className="flex gap-2">
                <input value={m.url || ""} onChange={set("url")} placeholder="https://" aria-label="URL" className={inputCls} />
                <Btn type="button" onClick={fetchUrl} disabled={!m.url || busy}>{busy ? "Fetching…" : "Fetch content"}</Btn>
              </div>
            ) : (
              <div className="flex items-center gap-2 text-sm">
                <label className="inline-flex cursor-pointer rounded-lg bg-raised px-3 py-2 font-medium hover:bg-raised2">{busy ? "Reading…" : m.fileName ? "Replace PDF" : "Upload PDF"}<input type="file" accept="application/pdf" className="hidden" onChange={pick} /></label>
                {m.fileName && <span className="truncate text-mute">{m.fileName}</span>}
              </div>
            )}
            {m.content && <textarea readOnly rows={6} value={m.content.slice(0, 2000)} aria-label="Retrieved content" className={inputCls + " text-xs"} />}
            <div className="flex justify-end gap-2 pt-2"><Btn type="button" v="ghost" onClick={() => setM(null)}>Cancel</Btn><Btn type="submit">Save source</Btn></div>
          </form>
        )}
      </Modal>

      <Modal open={!!prev} wide title={prev ? prev.name : ""} onClose={() => setPrev(null)}>
        {prev && (
          <div className="space-y-4">
            {prev.sourceUrl && <p className="break-all text-xs text-mute">Source: {prev.sourceUrl}</p>}
            <p className="max-h-60 overflow-y-auto whitespace-pre-wrap rounded-lg bg-raised p-3 text-sm">{prev.content}</p>
            {sentences(prev.content).length > 0 && (
              <div>
                <p className="mb-2 text-sm font-medium">Add to Knowledge base</p>
                <div className="max-h-48 space-y-1 overflow-y-auto">
                  {sentences(prev.content).map((s) => (
                    <div key={s} className="flex items-start gap-2 rounded-md bg-raised px-3 py-2 text-sm">
                      <span className="flex-1">{s}</span>
                      <button type="button" onClick={() => addFact(prev, s)} disabled={facts.some((f) => f.claim === s && f.campaignId === c.id)} className="shrink-0 text-xs font-medium disabled:opacity-40">Add</button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>
      <Confirm open={!!del} text={`Delete guideline "${del && del.name}"?`} onNo={() => setDel(null)} onYes={() => { setAll(all.filter((x) => x.id !== del.id)); setDel(null); }} />
    </div>
  );
}

export default function Guidelines({ c }) {
  const [all, setAll] = useCollection("guidelines");
  const [facts, setFacts] = useCollection("facts");
  return <Sources c={c} all={all} setAll={setAll} facts={facts} setFacts={setFacts} />;
}
