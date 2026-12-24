"use client";
import { useEffect, useRef, useState } from "react";
import { useCollection } from "@/lib/api";
import { Btn, Confirm, Modal, inputCls, uid } from "../ui";

const SHORT = [["name", "Persona name *"], ["ageRange", "Age range"], ["gender", "Gender (optional)"], ["jobTitle", "Job title"], ["businessType", "Business type"], ["location", "Location"], ["incomeRange", "Income range (optional)"]];
const LONG = [["goals", "Goals"], ["painPoints", "Pain points"], ["needs", "Needs"], ["challenges", "Challenges"], ["motivation", "Buying motivation"], ["behavior", "Behavior"], ["description", "Description"]];
const CHANNELS = ["", "Email", "WhatsApp", "Blog", "Instagram", "LinkedIn", "Facebook", "X"];

export default function Persona({ c, upd }) {
  const [all, setAll, status] = useCollection("personas");
  const mine = all.filter((p) => p.campaignId === c.id);
  const [m, setM] = useState(null);
  const [view, setView] = useState(false);
  const [del, setDel] = useState(null);
  const seeded = useRef(false);

  useEffect(() => {
    if (status !== "ready" || c.personasSeeded || mine.length || seeded.current) return;
    seeded.current = true;
    setAll([{ id: uid(), campaignId: c.id, name: "Persona 1" }, { id: uid(), campaignId: c.id, name: "Persona 2" }, ...all]);
    upd({ personasSeeded: true });
  }, [status]);

  const open = (p, ro) => { setView(ro); setM(p); };
  const set = (k) => (e) => setM({ ...m, [k]: e.target.value });
  const save = (e) => {
    e.preventDefault();
    const p = { ...m, name: m.name.trim() };
    setAll(p.id ? all.map((x) => (x.id === p.id ? p : x)) : [{ ...p, id: uid(), campaignId: c.id }, ...all]);
    setM(null);
  };

  return (
    <div className="space-y-3">
      <div className="flex gap-3 overflow-x-auto pb-3">
        {mine.map((p) => (
          <div key={p.id} className="flex w-72 shrink-0 flex-col rounded-xl border border-line bg-card p-4">
            <p className="font-medium">{p.name || "Untitled persona"}</p>
            <p className="text-xs text-mute">{[p.jobTitle, p.businessType, p.location].filter(Boolean).join(" · ") || "No details yet"}</p>
            <div className="mt-3 flex-1 space-y-2 text-sm">
              {[["Goals", p.goals], ["Pain points", p.painPoints], ["Needs", p.needs]].map(([l, v]) => v ? (
                <div key={l}><p className="text-xs text-mute">{l}</p><p className="line-clamp-2 whitespace-pre-line text-ink2">{v}</p></div>
              ) : null)}
            </div>
            <div className="mt-4 flex gap-2">
              <Btn v="ghost" onClick={() => open(p, true)}>View</Btn>
              <Btn v="ghost" onClick={() => open(p, false)}>Edit</Btn>
              <Btn v="danger" onClick={() => setDel(p)}>Delete</Btn>
            </div>
          </div>
        ))}
        <button type="button" onClick={() => open({ name: "" }, false)} className="flex w-56 shrink-0 items-center justify-center rounded-xl border border-dashed border-line text-sm text-mute hover:text-ink">+ Add persona</button>
      </div>

      <Modal open={!!m} wide title={view ? "Persona" : m?.id ? "Edit persona" : "Add persona"} onClose={() => setM(null)}>
        {m && (
          <form onSubmit={save} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              {SHORT.map(([k, l]) => (
                <label key={k} className="block text-xs text-mute">{l}
                  <input required={k === "name"} disabled={view} value={m[k] || ""} onChange={set(k)} className={inputCls + " mt-1"} />
                </label>
              ))}
              <label className="block text-xs text-mute">Preferred channel
                <select disabled={view} value={m.channelPref || ""} onChange={set("channelPref")} className={inputCls + " mt-1"}>{CHANNELS.map((x) => <option key={x} value={x}>{x || "Not set"}</option>)}</select>
              </label>
            </div>
            {LONG.map(([k, l]) => (
              <label key={k} className="block text-xs text-mute">{l}
                <textarea rows={2} disabled={view} value={m[k] || ""} onChange={set(k)} className={inputCls + " mt-1"} />
              </label>
            ))}
            <div className="flex justify-end gap-2 pt-2">
              <Btn type="button" v="ghost" onClick={() => setM(null)}>{view ? "Close" : "Cancel"}</Btn>
              {!view && <Btn type="submit">Save persona</Btn>}
            </div>
          </form>
        )}
      </Modal>
      <Confirm open={!!del} text={`Delete persona "${del?.name}"?`} onNo={() => setDel(null)} onYes={() => { setAll(all.filter((x) => x.id !== del.id)); setDel(null); }} />
    </div>
  );
}
