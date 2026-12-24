"use client";
import { useState } from "react";
import { post, useCollection } from "@/lib/api";
import { Btn, Modal, cx, inputCls } from "../ui";
import { CHANNELS, WEEK } from "../pipeline/shared";

const TYPES = ["None", "Blog", "Instagram", "LinkedIn", "Facebook", "X"];
const DEFAULT = { Sunday: "Instagram", Monday: "Blog", Tuesday: "LinkedIn", Wednesday: "Facebook", Thursday: "Blog", Friday: "Instagram", Saturday: "None" };
const FALLBACK = ["Awareness", "Consideration", "Decision", "Retention", "Advocacy"];

export default function PlanSetup({ campaign, onClose, onDone }) {
  const [all] = useCollection("personas");
  const people = all.filter((p) => p.campaignId === campaign.id && (p.name || "").trim());
  const stages = (campaign.journey ? campaign.journey.stages.map((s) => s.name) : FALLBACK).filter(Boolean);
  const [offP, setOffP] = useState({});
  const [offC, setOffC] = useState({});
  const [offS, setOffS] = useState({});
  const [weeks, setWeeks] = useState(1);
  const [days, setDays] = useState(DEFAULT);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const pick = (list, off) => list.filter((x) => !off[x]);
  const personas = pick(people.map((p) => p.name), offP);
  const channels = pick(CHANNELS.map(([k]) => k), offC);
  const chosenStages = pick(stages, offS);
  const journeyCount = chosenStages.length * personas.length * ["Email", "WhatsApp"].filter((c) => channels.includes(c)).length;
  const weekCount = Number(weeks) * WEEK.filter((d) => days[d] !== "None" && channels.includes(days[d] === "Blog" ? "Blog" : "Social")).length;
  const total = journeyCount + weekCount;
  const toggle = (set, off) => (k) => set({ ...off, [k]: !off[k] });

  const Check = ({ on, text, onClick }) => (
    <button type="button" onClick={onClick} className={cx("rounded-full border px-4 py-1.5 text-sm", on ? "border-ink bg-ink text-page" : "border-line text-mute")}>{text}</button>
  );

  const go = async () => {
    setBusy(true);
    setErr("");
    try {
      const r = await post("/pipeline/plan", { campaignId: campaign.id, personas, channels, stages: chosenStages, weeks, days });
      onDone(r.created);
    } catch (e) {
      setErr(e.message);
      setBusy(false);
    }
  };

  return (
    <Modal open wide title="Plan the content" onClose={onClose}>
      {err && <p className="mb-3 text-sm text-danger">{err}</p>}
      <div className="space-y-5">
        <div><p className="mb-2 text-sm font-medium">Personas</p><div className="flex flex-wrap gap-2">{people.map((p) => <Check key={p.id} on={!offP[p.name]} text={p.name} onClick={() => toggle(setOffP, offP)(p.name)} />)}</div></div>
        <div><p className="mb-2 text-sm font-medium">Channels</p><div className="flex flex-wrap gap-2">{CHANNELS.map(([k, l]) => <Check key={k} on={!offC[k]} text={l} onClick={() => toggle(setOffC, offC)(k)} />)}</div></div>
        <div><p className="mb-2 text-sm font-medium">Journey stages for Email and WhatsApp</p><div className="flex flex-wrap gap-2">{stages.map((s) => <Check key={s} on={!offS[s]} text={s} onClick={() => toggle(setOffS, offS)(s)} />)}</div></div>
        <div>
          <div className="mb-2 flex items-center gap-3"><p className="text-sm font-medium">Weekly plan for Blog and Social Media</p>
            <select value={weeks} onChange={(e) => setWeeks(e.target.value)} aria-label="Weeks" className={inputCls + " !w-auto"}>{[1, 2, 3, 4].map((n) => <option key={n} value={n}>{n} week{n > 1 ? "s" : ""}</option>)}</select></div>
          <div className="grid gap-2 sm:grid-cols-4">
            {WEEK.map((d) => (
              <label key={d} className="block text-xs text-mute">{d}
                <select value={days[d]} onChange={(e) => setDays({ ...days, [d]: e.target.value })} className={inputCls + " mt-1"}>{TYPES.map((t) => <option key={t}>{t}</option>)}</select>
              </label>
            ))}
          </div>
        </div>
      </div>
      <div className="mt-6 flex justify-end gap-2"><Btn v="ghost" onClick={onClose}>Cancel</Btn><Btn onClick={go} disabled={!total || busy}>{busy ? "Starting…" : `Generate ${total} piece${total === 1 ? "" : "s"}`}</Btn></div>
    </Modal>
  );
}
