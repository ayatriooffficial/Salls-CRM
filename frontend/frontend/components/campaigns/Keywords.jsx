"use client";
import { useState } from "react";
import { API } from "@/lib/api";
import { Btn, Empty, cx, inputCls, uid } from "../ui";

const GROUPS = ["Primary", "Secondary", "Long-tail", "Related", "Competitor", "Question"];
const QUESTION = /^(how|what|why|when|where|who|which|can|does|is|are|should)\b/i;

const intent = (k) => {
  if (/\b(buy|price|cost|cheap|discount|order|near me|hire|book|quote)\b/i.test(k)) return "Transactional";
  if (/\b(best|top|vs|review|reviews|compare|alternative|alternatives)\b/i.test(k)) return "Commercial";
  return "Informational";
};

const groupOf = (k, seeds) => {
  if (seeds.some((s) => s.toLowerCase() === k.toLowerCase())) return "Primary";
  if (QUESTION.test(k)) return "Question";
  if (k.split(/\s+/).length >= 4) return "Long-tail";
  return seeds.some((s) => k.toLowerCase().includes(s.toLowerCase())) ? "Secondary" : "Related";
};

const save = (name, text, type) => {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  a.click();
};

export default function Keywords({ c, upd }) {
  const K = c.keywords || { seeds: [], location: "", language: "en", items: [] };
  const [seed, setSeed] = useState("");
  const [manual, setManual] = useState("");
  const [fg, setFg] = useState("All");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const set = (p) => upd({ keywords: { ...K, ...p } });

  const addSeed = () => {
    const s = seed.trim();
    if (!s || K.seeds.includes(s)) return;
    set({ seeds: [...K.seeds, s] });
    setSeed("");
  };

  const suggest = async () => {
    setBusy(true);
    setMsg("");
    try {
      const have = new Set(K.items.map((i) => i.keyword.toLowerCase()));
      const add = [];
      for (const s of K.seeds) {
        const r = await fetch(`${API}/keywords/suggest?q=${encodeURIComponent(s)}&hl=${K.language}&gl=${encodeURIComponent(K.location)}`);
        const d = await r.json();
        if (!r.ok) throw new Error(d.error);
        [s, ...d.suggestions].forEach((k) => {
          if (have.has(k.toLowerCase())) return;
          have.add(k.toLowerCase());
          add.push({ id: uid(), keyword: k, group: groupOf(k, K.seeds) });
        });
      }
      set({ items: [...K.items, ...add] });
      setMsg(`Added ${add.length} keywords.`);
    } catch (e) {
      setMsg(e.message);
    }
    setBusy(false);
  };

  const shown = K.items.filter((i) => fg === "All" || i.group === fg);
  const csv = () => save(`${c.name}-keywords.csv`, ["keyword,group,intent", ...K.items.map((i) => `"${i.keyword.replace(/"/g, '""')}",${i.group},${intent(i.keyword)}`)].join("\n"), "text/csv");
  const json = () => save(`${c.name}-keywords.json`, JSON.stringify(K.items.map((i) => ({ keyword: i.keyword, group: i.group, intent: intent(i.keyword) })), null, 2), "application/json");

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-line bg-card p-4">
        <div className="flex flex-wrap gap-2">
          <input value={seed} onChange={(e) => setSeed(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addSeed()} placeholder="Seed keyword" aria-label="Seed keyword" className={inputCls + " sm:max-w-xs"} />
          <Btn v="ghost" onClick={addSeed}>Add seed</Btn>
          <input value={K.location} onChange={(e) => set({ location: e.target.value })} placeholder="Country code (IN, US)" aria-label="Location" className={inputCls + " sm:max-w-[11rem]"} />
          <select value={K.language} onChange={(e) => set({ language: e.target.value })} aria-label="Language" className={inputCls + " sm:max-w-[9rem]"}>
            {[["en", "English"], ["hi", "Hindi"], ["mr", "Marathi"]].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
          <Btn onClick={suggest} disabled={!K.seeds.length || busy}>{busy ? "Searching…" : "Get suggestions"}</Btn>
        </div>
        {K.seeds.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {K.seeds.map((s) => (
              <span key={s} className="inline-flex items-center gap-1 rounded-full bg-raised px-3 py-1 text-sm">{s}
                <button type="button" aria-label={`Remove ${s}`} onClick={() => set({ seeds: K.seeds.filter((x) => x !== s) })} className="text-mute hover:text-ink">×</button></span>
            ))}
          </div>
        )}
      </div>
      {msg && <p className="rounded-lg bg-raised px-3 py-2 text-sm">{msg}</p>}
      <div className="flex flex-wrap items-center gap-2">
        {["All", ...GROUPS].map((g) => (
          <button key={g} type="button" onClick={() => setFg(g)} className={cx("rounded-lg border px-3 py-1.5 text-sm", fg === g ? "border-ink bg-raised text-ink" : "border-line text-mute")}>
            {g} {g === "All" ? K.items.length : K.items.filter((i) => i.group === g).length}
          </button>
        ))}
        <div className="ml-auto flex gap-2"><Btn v="ghost" onClick={csv} disabled={!K.items.length}>Export CSV</Btn><Btn v="ghost" onClick={json} disabled={!K.items.length}>Export JSON</Btn></div>
      </div>
      <div className="flex gap-2">
        <input value={manual} onChange={(e) => setManual(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && manual.trim()) { set({ items: [...K.items, { id: uid(), keyword: manual.trim(), group: groupOf(manual.trim(), K.seeds) }] }); setManual(""); } }} placeholder="Add a keyword by hand" aria-label="Add keyword" className={inputCls + " sm:max-w-xs"} />
      </div>
      {!shown.length ? <Empty text="No keywords yet." /> : (
        <div className="overflow-x-auto rounded-xl border border-line bg-card">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line text-mute"><tr>{["Keyword", "Group", "Search intent"].map((h) => <th key={h} className="px-4 py-3 font-medium">{h}</th>)}<th /></tr></thead>
            <tbody>
              {shown.map((i) => (
                <tr key={i.id} className="border-b border-line/60 last:border-0">
                  <td className="px-4 py-2 font-medium">{i.keyword}</td>
                  <td className="px-4 py-2"><select value={i.group} aria-label="Group" onChange={(e) => set({ items: K.items.map((x) => (x.id === i.id ? { ...x, group: e.target.value } : x)) })} className="rounded-md border border-line bg-side px-2 py-1 text-xs">{GROUPS.map((g) => <option key={g}>{g}</option>)}</select></td>
                  <td className="px-4 py-2 text-ink2">{intent(i.keyword)}</td>
                  <td className="px-4 py-2 text-right"><Btn v="danger" className="!px-2.5 !py-1" onClick={() => set({ items: K.items.filter((x) => x.id !== i.id) })}>Delete</Btn></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
