"use client";
import { Empty, cx } from "../ui";
import { AGENT, Chip, DOT, PROGRESS, WEEK, label, stageState, tone } from "./shared";

export function ItemCard({ item, onOpen }) {
  const who = item.status === "In review" ? "Admin" : AGENT[item.stage];
  return (
    <button type="button" onClick={() => onOpen(item.id)} className="mb-3 block w-full rounded-xl border border-line bg-card p-4 text-left text-sm hover:border-mute">
      <div className="flex flex-wrap items-center gap-1.5"><Chip tone={tone(item)}>{label(item)}</Chip><span className="rounded-full bg-raised px-2.5 py-0.5 text-xs">{item.format}</span></div>
      <p className="mt-3 font-semibold leading-snug">{item.title}</p>
      <p className="mt-1 text-xs text-mute">{[item.persona, item.lane === "week" && item.week > 1 ? `Week ${item.week}` : ""].filter(Boolean).join(" · ")}</p>
      <div className="mt-3 flex gap-1">{PROGRESS.map((s) => <i key={s} className={cx("h-1.5 flex-1 rounded-full", DOT[stageState(item, s)])} />)}</div>
      <p className="mt-2 text-xs text-mute">{who}</p>
    </button>
  );
}

const Column = ({ title, index, items, onOpen }) => (
  <div className="min-h-[200px] rounded-2xl border border-line bg-side p-4">
    <div className="mb-3 flex items-center gap-2">
      {index != null && <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-ink text-xs font-medium text-page">{index}</span>}
      <h3 className="font-semibold">{title}</h3>
      <span className="ml-auto rounded-full bg-card px-2.5 py-0.5 text-xs font-medium">{items.length}</span>
    </div>
    {!items.length && <p className="text-sm text-mute">No pieces</p>}
    {items.map((i) => <ItemCard key={i.id} item={i} onOpen={onOpen} />)}
  </div>
);

export default function Lanes({ items, onOpen }) {
  const journey = items.filter((i) => i.lane === "journey").sort((a, b) => (a.day || 0) - (b.day || 0));
  const stages = [...new Set(journey.map((i) => i.slot))];
  const week = items.filter((i) => i.lane === "week");
  if (!journey.length && !week.length) return <Empty text="No content yet." />;
  return (
    <div className="space-y-8">
      {journey.length > 0 && (
        <section>
          <h2 className="mb-3 text-lg font-semibold">Journey stages</h2>
          <div className="grid auto-cols-[270px] grid-flow-col gap-4 overflow-x-auto pb-3">
            {stages.map((s, i) => <Column key={s} title={s} index={i + 1} items={journey.filter((x) => x.slot === s)} onOpen={onOpen} />)}
          </div>
        </section>
      )}
      {week.length > 0 && (
        <section>
          <h2 className="mb-3 text-lg font-semibold">Weekly plan</h2>
          <div className="grid auto-cols-[240px] grid-flow-col gap-4 overflow-x-auto pb-3">
            {WEEK.map((d) => <Column key={d} title={d} items={week.filter((x) => x.slot === d).sort((a, b) => a.week - b.week)} onOpen={onOpen} />)}
          </div>
        </section>
      )}
    </div>
  );
}
