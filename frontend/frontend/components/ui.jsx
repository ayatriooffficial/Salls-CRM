"use client";
export const uid = () => Math.random().toString(36).slice(2, 9);
export const cx = (...a) => a.filter(Boolean).join(" ");
export const inputCls = "w-full rounded-lg border border-line bg-side px-3 py-2 text-sm text-ink placeholder:text-mute outline-none focus:border-ink/70";
export const Btn = ({ v = "primary", className, ...p }) => (
  <button {...p} className={cx("inline-flex items-center justify-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-ink",
    v === "primary" && "bg-ink text-page hover:opacity-85",
    v === "ghost" && "bg-raised text-ink hover:bg-raised2",
    v === "danger" && "bg-red-500/15 text-danger hover:bg-red-500/25", className)} />
);
export const Card = ({ className, ...p }) => <div {...p} className={cx("rounded-xl border border-line bg-card p-5", className)} />;
export const Badge = ({ children }) => <span className="rounded-full border border-line bg-raised px-2.5 py-0.5 text-xs text-ink">{children}</span>;
export const Stat = ({ label, value }) => (
  <Card className="!p-4"><p className="text-sm text-mute">{label}</p><p className="mt-1 text-2xl font-semibold text-ink">{value}</p></Card>
);
export const Header = ({ title, sub, children }) => (
  <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
    <div><h1 className="text-3xl font-semibold tracking-tight text-ink">{title}</h1>{sub && <p className="mt-2 max-w-xl text-sm text-mute">{sub}</p>}</div>
    {children}
  </div>
);
export function Tabs({ tabs, value, onChange }) {
  return (
    <div className="mb-6 flex gap-1 overflow-x-auto rounded-xl border border-line bg-side p-1" role="tablist">
      {tabs.map((t) => (
        <button key={t} role="tab" aria-selected={value === t} onClick={() => onChange(t)}
          className={cx("whitespace-nowrap rounded-lg px-4 py-2 text-sm transition", value === t ? "bg-raised text-ink" : "text-mute hover:text-ink")}>{t}</button>
      ))}
    </div>
  );
}
export const Empty = ({ text }) => <div className="rounded-xl border border-dashed border-line p-10 text-center text-sm text-mute">{text}</div>;
export function Modal({ open, title, onClose, children, wide }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()} className={cx("max-h-[90vh] w-full overflow-y-auto rounded-xl border border-line bg-card p-6", wide ? "max-w-3xl" : "max-w-lg")}>
        <div className="mb-4 flex items-center justify-between"><h2 className="text-lg font-semibold text-ink">{title}</h2>
          <button aria-label="Close" onClick={onClose} className="text-xl text-mute hover:text-ink">×</button></div>
        {children}
      </div>
    </div>
  );
}
export const Confirm = ({ open, text, onYes, onNo }) => (
  <Modal open={open} title="Confirm delete" onClose={onNo}>
    <p className="mb-5 text-sm text-mute">{text}</p>
    <div className="flex justify-end gap-2"><Btn v="ghost" onClick={onNo}>Cancel</Btn><Btn v="danger" onClick={onYes}>Delete</Btn></div>
  </Modal>
);
export const Status = ({ status }) => status === "error" ? (
  <p className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-danger">Can't reach the server. Changes are not saved.</p>) : null;
