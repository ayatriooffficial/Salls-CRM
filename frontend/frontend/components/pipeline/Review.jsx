"use client";
import { useContext, useState } from "react";
import { post, useFeed } from "@/lib/api";
import { RoleCtx } from "@/lib/role";
import { Btn, Status, Tabs, inputCls } from "../ui";
import Lanes from "./Lanes";
import Detail from "./Detail";
import { CHANNELS } from "./shared";

export default function Review({ campaignId = "All", channel = "Email", onPipeline }) {
  const { role } = useContext(RoleCtx);
  const [items, reload, status] = useFeed("content", 3000);
  const [camps] = useFeed("campaigns", 8000);
  const [camp, setCamp] = useState(campaignId);
  const [ch, setCh] = useState(CHANNELS.some(([k]) => k === channel) ? channel : "Email");
  const [openId, setOpenId] = useState(null);
  const [msg, setMsg] = useState("");

  const mine = items.filter((i) => camp === "All" || i.campaignId === camp);
  const tabs = CHANNELS.map(([k, l]) => `${l} (${mine.filter((i) => i.channel === k).length})`);
  const list = mine.filter((i) => i.channel === ch);
  const waiting = list.filter((i) => i.status === "In review").length;
  const open = items.find((i) => i.id === openId);
  const name = (id) => (camps.find((c) => c.id === id) || {}).name || "";
  const count = (s) => list.filter((i) => i.status === s).length;

  const approveAll = async () => {
    if (role !== "admin") return setMsg("Only an admin can approve.");
    setMsg("");
    try { await post("/pipeline/approve-all", { campaignId: camp, channel: ch }); await reload(); } catch (e) { setMsg(e.message); }
  };

  return (
    <div className="space-y-5">
      <Status status={status} />
      <div className="flex flex-wrap items-center gap-3">
        <select value={camp} onChange={(e) => setCamp(e.target.value)} aria-label="Campaign" className={inputCls + " sm:max-w-[14rem]"}><option value="All">All campaigns</option>{camps.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <Btn v="ghost" className="ml-auto" onClick={() => onPipeline(camp)}>Pipeline view</Btn>
      </div>
      <Tabs tabs={tabs} value={tabs[CHANNELS.findIndex(([k]) => k === ch)]} onChange={(t) => setCh(CHANNELS[tabs.indexOf(t)][0])} />
      <div className="flex flex-wrap items-center gap-4 text-sm text-mute">
        <span>In review {count("In review")}</span><span>Approved {count("Approved")}</span><span>Needs attention {count("Failed") + count("Blocked by Proof") + count("Needs changes")}</span>
        {msg && <span className="text-danger">{msg}</span>}
        <Btn className="ml-auto" onClick={approveAll} disabled={!waiting}>Approve all ({waiting})</Btn>
      </div>
      <Lanes items={list} onOpen={setOpenId} />
      {open && <Detail item={open} campaign={name(open.campaignId)} onClose={() => setOpenId(null)} reload={reload} />}
    </div>
  );
}
