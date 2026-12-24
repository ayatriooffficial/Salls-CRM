import { cx } from "../ui";

export const STEPS = ["Brief", "Create", "Verify"];
export const PROGRESS = [...STEPS, "Approval"];
export const WEEK = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
export const CHANNELS = [["Email", "Email"], ["WhatsApp", "WhatsApp"], ["Social", "Social Media"], ["Blog", "Blog"]];
export const AGENT = { Brief: "Research agent", Create: "Writer agent", Verify: "Quality agent", Approval: "Admin" };

export const TONE = {
  Pending: "bg-raised text-mute",
  Running: "bg-sky-500/15 text-sky-600",
  Completed: "bg-emerald-500/15 text-emerald-600",
  "In review": "bg-amber-500/15 text-amber-600",
  "Blocked by Proof": "bg-red-500/15 text-danger",
  "Needs changes": "bg-amber-500/15 text-amber-600",
  Failed: "bg-red-500/15 text-danger",
  Rejected: "bg-red-500/15 text-danger",
  Approved: "bg-emerald-600 text-white",
  Low: "bg-emerald-500/15 text-emerald-600",
  Medium: "bg-amber-500/15 text-amber-600",
  High: "bg-red-500/15 text-danger",
};

export const DOT = {
  Pending: "bg-raised2",
  Running: "animate-pulse bg-sky-500",
  Completed: "bg-emerald-500",
  Approved: "bg-emerald-500",
  "In review": "bg-amber-500",
  "Needs changes": "bg-amber-500",
  "Blocked by Proof": "bg-red-500",
  Failed: "bg-red-500",
  Rejected: "bg-red-500",
};

const WORKING = { Brief: "Briefing", Create: "Drafting", Verify: "Verifying" };
export const label = (item) => (item.status === "Pending" ? "Queued" : item.status === "Running" ? WORKING[item.stage] || "Working" : item.status);
export const tone = (item) => (item.status === "Pending" ? "Pending" : item.status);
export const working = (item) => item.status === "Pending" || item.status === "Running";

export const Chip = ({ children, tone: t, className }) => (
  <span className={cx("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium", TONE[t || children] || "bg-raised text-mute", className)}>
    <i className="h-1.5 w-1.5 rounded-full bg-current" />{children}
  </span>
);

export const stageState = (item, step) => {
  if (step === "Approval") return item.status === "Approved" ? "Approved" : item.status === "Rejected" ? "Rejected" : item.status === "In review" ? "In review" : "Pending";
  if (step === "Verify" && item.status === "Approved") return "Completed";
  const h = [...(item.history || [])].reverse().find((x) => x.stage === step);
  return h ? h.status : "Pending";
};
