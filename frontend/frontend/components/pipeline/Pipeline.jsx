"use client";
import { useEffect, useRef, useState } from "react";
import { useFeed } from "@/lib/api";
import { Btn, Status, inputCls } from "../ui";
import Lanes from "./Lanes";
import Detail from "./Detail";
import { working } from "./shared";

export default function Pipeline({ campaignId = "All", auto = false, onReview }) {
  const [items, reload, status] = useFeed("content", 1500);
  const [camps] = useFeed("campaigns", 8000);
  const [camp, setCamp] = useState(campaignId);
  const [openId, setOpenId] = useState(null);
  const seen = useRef(false);

  const mine = items.filter((i) => camp === "All" || i.campaignId === camp);
  const busy = mine.some(working);
  const done = mine.filter((i) => !working(i)).length;
  const open = items.find((i) => i.id === openId);
  const name = (id) => (camps.find((c) => c.id === id) || {}).name || "";

  useEffect(() => {
    if (busy) seen.current = true;
    if (auto && seen.current && !busy && mine.length && status === "ready") {
      const t = setTimeout(() => onReview(camp), 1500);
      return () => clearTimeout(t);
    }
  }, [busy, mine.length, status]);

  return (
    <div className="space-y-5">
      <Status status={status} />
      <div className="flex flex-wrap items-center gap-3">
        <select value={camp} onChange={(e) => setCamp(e.target.value)} aria-label="Campaign" className={inputCls + " sm:max-w-[14rem]"}><option value="All">All campaigns</option>{camps.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        {mine.length > 0 && (
          <div className="flex items-center gap-3 text-sm text-mute">
            <div className="h-2 w-40 rounded-full bg-raised"><div className="h-2 rounded-full bg-emerald-500 transition-all" style={{ width: `${(done / mine.length) * 100}%` }} /></div>
            {done} of {mine.length} generated
          </div>
        )}
        <Btn className="ml-auto" onClick={() => onReview(camp)}>Go to review</Btn>
      </div>
      <Lanes items={mine} onOpen={setOpenId} />
      {open && <Detail item={open} campaign={name(open.campaignId)} onClose={() => setOpenId(null)} reload={reload} />}
    </div>
  );
}
