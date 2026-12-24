"use client";
import { useContext, useEffect, useState } from "react";
import { post, remove } from "@/lib/api";
import { RoleCtx } from "@/lib/role";
import { Btn, Confirm, Empty, Modal, Tabs, cx, inputCls } from "../ui";
import { AGENT, Chip, DOT, PROGRESS, label, stageState, tone, working } from "./shared";

const time = (t) => (t ? new Date(t).toLocaleString() : "");

export default function Detail({ item, campaign, onClose, reload }) {
  const { role } = useContext(RoleCtx);
  const [t, setT] = useState("Progress");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [del, setDel] = useState(false);
  const d = item.draft || {};
  const [f, setF] = useState({ title: d.title || "", body: d.body || "" });
  useEffect(() => { setF({ title: d.title || "", body: d.body || "" }); }, [d.title, d.body]);

  const act = async (fn) => {
    setBusy(true);
    setErr("");
    try { await fn(); await reload(); } catch (e) { setErr(e.message); }
    setBusy(false);
  };
  const retry = () => act(() => post(`/pipeline/${item.id}/run`, { from: item.stage }));
  const save = (again) => act(async () => { await post(`/pipeline/${item.id}/edit`, f); if (again) await post(`/pipeline/${item.id}/run`, { from: "Verify" }); });
  const decide = (action) => {
    if (role !== "admin") return setErr("Only an admin can do this.");
    act(() => post(`/pipeline/${item.id}/decision`, { action }));
  };
  const editable = ["In review", "Needs changes", "Blocked by Proof"].includes(item.status);
  const b = item.brief;

  return (
    <Modal open wide title={item.title} onClose={onClose}>
      <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
        <Chip tone={tone(item)}>{label(item)}</Chip>
        {item.risk && <Chip tone={item.risk}>{item.risk} risk</Chip>}
        <span className="text-mute">{[item.format, item.persona, item.slot, campaign].filter(Boolean).join(" · ")}</span>
      </div>
      {item.objection && <p className="mb-3 text-sm italic text-mute">“{item.objection}”</p>}
      {(item.reason || item.error) && <p className="mb-3 rounded-lg bg-raised px-3 py-2 text-sm">{item.reason || item.error}</p>}
      {err && <p className="mb-3 text-sm text-danger">{err}</p>}
      <Tabs tabs={["Progress", "Brief", "Draft", "Checks"]} value={t} onChange={setT} />

      {t === "Progress" && (
        <div className="space-y-3">
          {PROGRESS.map((s) => {
            const st = stageState(item, s);
            const h = [...(item.history || [])].reverse().find((x) => x.stage === s);
            return (
              <div key={s} className="flex items-start gap-3">
                <i className={cx("mt-1 h-3 w-3 shrink-0 rounded-full", DOT[st])} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2"><p className="font-medium">{s}</p><Chip>{st}</Chip><span className="text-xs text-mute">{AGENT[s]}</span></div>
                  {h && h.summary && <p className="text-sm text-ink2">{h.summary}</p>}
                  {h && h.startedAt && <p className="text-xs text-mute">{time(h.startedAt)}</p>}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {t === "Brief" && (!b ? <Empty text="The brief has not been created yet." /> : (
        <dl className="space-y-3 text-sm">
          {[["Audience", b.audience], ["Objective", b.objective], ["Customer problem", b.problem], ["Key message", b.keyMessage], ["Tone", b.tone], ["Call to action", b.cta], ["Channel", b.channel]].map(([k, v]) => v ? <div key={k}><dt className="text-xs text-mute">{k}</dt><dd>{v}</dd></div> : null)}
          {b.persona && (
            <div><dt className="text-xs text-mute">Persona</dt><dd>
              <p className="font-medium">{b.persona.name}{b.persona.role ? ` · ${b.persona.role}` : ""}</p>
              {[["Goals", b.persona.goals], ["Pain points", b.persona.painPoints], ["Needs", b.persona.needs]].map(([k, v]) => v && v.length ? <p key={k} className="text-ink2"><span className="text-mute">{k}: </span>{v.join("; ")}</p> : null)}
            </dd></div>
          )}
          {b.journey && Object.keys(b.journey.notes).length > 0 && (
            <div><dt className="text-xs text-mute">Journey stage: {b.journey.stage}</dt><dd>{Object.entries(b.journey.notes).map(([k, v]) => <p key={k} className="text-ink2"><span className="text-mute">{k}: </span>{v.join("; ")}</p>)}</dd></div>
          )}
          {b.solution && <div><dt className="text-xs text-mute">Solution</dt><dd>{[b.solution.name, b.solution.description].filter(Boolean).join(": ")}{b.solution.features.length > 0 && <span className="block text-ink2">{b.solution.features.join("; ")}</span>}</dd></div>}
          <div><dt className="text-xs text-mute">Supporting proof</dt><dd>{b.proof.length ? <ul className="list-disc pl-5">{b.proof.map((p) => <li key={p}>{p}</li>)}</ul> : "No approved facts"}</dd></div>
          {b.keywords.length > 0 && <div><dt className="text-xs text-mute">Keywords</dt><dd>{b.keywords.join(", ")}</dd></div>}
          {b.guidelines.length > 0 && <div><dt className="text-xs text-mute">Guidelines used</dt><dd>{b.guidelines.map((g) => g.title).join(", ")}</dd></div>}
          <div><dt className="text-xs text-mute">Structure</dt><dd>{b.structure.join(" → ")}</dd></div>
        </dl>
      ))}

      {t === "Draft" && (!item.draft ? <Empty text="The draft has not been created yet." /> : (
        <div className="space-y-3">
          <input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} aria-label="Title" className={inputCls} />
          <textarea rows={10} value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} aria-label="Content" className={inputCls} />
        </div>
      ))}

      {t === "Checks" && (!item.checks ? <Empty text="No checks yet." /> : (
        <ul className="space-y-2 text-sm">{item.checks.map((c) => <li key={c.name} className="flex items-center gap-2"><span className={c.ok ? "text-emerald-600" : "text-danger"}>{c.ok ? "✓" : "✗"}</span>{c.name}</li>)}</ul>
      ))}

      <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-line pt-4">
        <Btn v="danger" onClick={() => setDel(true)}>Delete</Btn>
        <span className="ml-auto flex flex-wrap gap-2">
          {working(item) && <span className="text-sm text-mute">Working…</span>}
          {item.status === "Failed" && <Btn onClick={retry} disabled={busy}>Retry</Btn>}
          {item.status === "Blocked by Proof" && <Btn onClick={() => act(() => post(`/pipeline/${item.id}/run`, { from: "Verify" }))} disabled={busy}>Check again</Btn>}
          {editable && item.draft && <Btn v="ghost" onClick={() => save(false)} disabled={busy}>Save changes</Btn>}
          {editable && item.draft && <Btn onClick={() => save(true)} disabled={busy}>Save and verify again</Btn>}
          {item.status === "In review" && <><Btn v="ghost" onClick={() => decide("reject")} disabled={busy}>Reject</Btn><Btn v="ghost" onClick={() => decide("changes")} disabled={busy}>Request changes</Btn><Btn onClick={() => decide("approve")} disabled={busy}>Approve</Btn></>}
        </span>
      </div>
      <Confirm open={del} text={`Delete "${item.title}"?`} onNo={() => setDel(false)} onYes={() => act(async () => { await remove(`/content/${item.id}`); onClose(); })} />
    </Modal>
  );
}
