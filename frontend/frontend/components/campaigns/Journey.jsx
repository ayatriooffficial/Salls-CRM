"use client";
import { Fragment, useMemo, useState } from "react";
import { Btn, Confirm, inputCls, uid } from "../ui";

const STAGES = [["Awareness", "How do they find us?"], ["Consideration", "How do they compare us?"], ["Decision", "What makes them choose?"], ["Retention", "What keeps them with us?"], ["Advocacy", "Why would they recommend us?"]];
const ROWS = [["Actions", "What are they doing?"], ["Touchpoints", "Where do they meet us?"], ["Feelings", "How do they feel?"], ["Pain Points", "What frustrates them?"], ["Opportunities", "How can we help?"], ["Goals", "What do they want?"], ["Channels", "Which channels do they use?"], ["Thoughts", "What are they thinking?"]];
const ghost = "w-full bg-transparent outline-none";

const Cross = ({ label, onClick }) => <button type="button" aria-label={label} onClick={onClick} className="shrink-0 px-1 text-mute hover:text-ink">×</button>;

export default function Journey({ c, upd }) {
  const dflt = useMemo(() => ({
    stages: STAGES.map(([name, hint]) => ({ id: uid(), name, hint })),
    rows: ROWS.map(([name, hint]) => ({ id: uid(), name, hint, cells: {} })),
  }), [c.id]);
  const J = c.journey || dflt;
  const [ed, setEd] = useState(null);
  const [del, setDel] = useState(null);

  const set = (p) => upd({ journey: { ...J, ...p } });
  const stage = (id, p) => set({ stages: J.stages.map((s) => (s.id === id ? { ...s, ...p } : s)) });
  const row = (id, p) => set({ rows: J.rows.map((r) => (r.id === id ? { ...r, ...p } : r)) });
  const items = (r, s) => (r.cells && r.cells[s.id]) || [];
  const setItems = (r, s, L) => row(r.id, { cells: { ...r.cells, [s.id]: L } });
  const add = (r, s, after) => {
    const L = items(r, s);
    const it = { id: uid(), text: "" };
    const i = after ? L.findIndex((x) => x.id === after) + 1 : L.length;
    setItems(r, s, [...L.slice(0, i), it, ...L.slice(i)]);
    setEd(it.id);
  };
  const finish = (r, s, it) => {
    setEd(null);
    if (!it.text.trim()) setItems(r, s, items(r, s).filter((x) => x.id !== it.id));
  };
  const addRow = () => set({ rows: [...J.rows, { id: uid(), name: "New row", hint: "", cells: {} }] });

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap justify-end gap-2">
        <Btn v="ghost" onClick={() => set({ stages: [...J.stages, { id: uid(), name: "New stage", hint: "" }] })}>+ Add stage</Btn>
        <Btn onClick={addRow}>+ Add row</Btn>
      </div>
      <div className="max-h-[70vh] overflow-auto rounded-xl border border-line bg-card">
        <div className="grid min-w-max" style={{ gridTemplateColumns: `170px repeat(${J.stages.length}, 260px)` }}>
          <div className="sticky left-0 top-0 z-30 border-b border-r border-line bg-card" />
          {J.stages.map((s, i) => (
            <div key={s.id} className="sticky top-0 z-20 border-b border-r border-line bg-card p-3">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-ink text-xs font-medium text-page">{i + 1}</span>
                <input value={s.name} onChange={(e) => stage(s.id, { name: e.target.value })} aria-label="Stage name" className={ghost + " font-semibold"} />
                <Cross label="Delete stage" onClick={() => setDel({ kind: "stage", id: s.id, name: s.name })} />
              </div>
              <input value={s.hint} onChange={(e) => stage(s.id, { hint: e.target.value })} placeholder="Question" aria-label="Stage question" className={ghost + " mt-1 text-xs text-mute"} />
            </div>
          ))}
          {J.rows.map((r) => (
            <Fragment key={r.id}>
              <div className="sticky left-0 z-10 border-b border-r border-line bg-card p-3">
                <div className="flex items-center gap-1">
                  <input value={r.name} onChange={(e) => row(r.id, { name: e.target.value })} aria-label="Row name" className={ghost + " font-semibold"} />
                  <Cross label="Delete row" onClick={() => setDel({ kind: "row", id: r.id, name: r.name })} />
                </div>
                <input value={r.hint} onChange={(e) => row(r.id, { hint: e.target.value })} placeholder="Question" aria-label="Row question" className={ghost + " mt-1 text-xs text-mute"} />
              </div>
              {J.stages.map((s) => (
                <div key={s.id} className="space-y-2 border-b border-r border-line p-3">
                  {items(r, s).map((it) => ed === it.id ? (
                    <input key={it.id} autoFocus value={it.text} aria-label="Note" className={inputCls}
                      onChange={(e) => setItems(r, s, items(r, s).map((x) => (x.id === it.id ? { ...x, text: e.target.value } : x)))}
                      onBlur={() => finish(r, s, it)} onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} />
                  ) : (
                    <div key={it.id} tabIndex={0} className="group relative rounded-lg bg-raised px-3 py-2 text-sm outline-none">
                      {it.text}
                      <span className="absolute right-1 top-1 hidden gap-2 rounded-md border border-line bg-card px-2 py-0.5 text-xs group-focus-within:flex group-hover:flex">
                        <button type="button" onClick={() => setEd(it.id)}>Edit</button>
                        <button type="button" onClick={() => add(r, s, it.id)}>Insert</button>
                        <button type="button" className="text-danger" onClick={() => setItems(r, s, items(r, s).filter((x) => x.id !== it.id))}>Delete</button>
                      </span>
                    </div>
                  ))}
                  <button type="button" aria-label="Add note" onClick={() => add(r, s)} className="w-full rounded-lg border border-dashed border-line py-2 text-mute hover:text-ink">+</button>
                </div>
              ))}
            </Fragment>
          ))}
        </div>
      </div>
      <Confirm open={!!del} text={`Delete ${del && del.kind} "${del && del.name}" and everything in it?`} onNo={() => setDel(null)}
        onYes={() => { if (del.kind === "stage") set({ stages: J.stages.filter((s) => s.id !== del.id) }); else set({ rows: J.rows.filter((r) => r.id !== del.id) }); setDel(null); }} />
    </div>
  );
}
