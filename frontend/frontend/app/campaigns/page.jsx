"use client";
import { useEffect, useState } from "react";
import Shell from "@/components/Shell";
import Campaigns from "@/components/campaigns/Campaigns";
import Pipeline from "@/components/pipeline/Pipeline";
import Review from "@/components/pipeline/Review";
import { Header } from "@/components/ui";

const TITLE = { list: "Campaigns", pipeline: "Content pipeline", review: "Review" };

export default function Page() {
  const [view, setView] = useState("list");
  const [openId, setOpenId] = useState(null);
  const [camp, setCamp] = useState("All");
  const [channel, setChannel] = useState("Email");
  const [auto, setAuto] = useState(false);
  const [ver, setVer] = useState(0);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const apply = () => {
      const h = decodeURIComponent(window.location.hash.slice(1));
      if (h.startsWith("pipeline")) { setView("pipeline"); setCamp("All"); setAuto(false); }
      else if (h.startsWith("review")) { setView("review"); setCamp("All"); setChannel(h.split(":")[1] || "Email"); }
      else if (h.startsWith("campaign:")) { setView("list"); setOpenId(h.slice(9)); }
      else return;
      setVer((v) => v + 1);
    };
    apply();
    setReady(true);
    window.addEventListener("hashchange", apply);
    return () => window.removeEventListener("hashchange", apply);
  }, []);

  const go = (v, id, a = false) => { setCamp(id || "All"); setAuto(a); setView(v); setVer((x) => x + 1); };
  const back = () => { setOpenId(camp !== "All" ? camp : null); setCamp("All"); setAuto(false); setView("list"); setVer((x) => x + 1); };

  return (
    <Shell>
      <Header title={TITLE[view]} />
      {ready && view !== "list" && <button type="button" onClick={back} className="mb-4 text-sm text-mute hover:text-ink">{camp !== "All" ? "← Back to campaign" : "← Campaigns"}</button>}
      {ready && view === "list" && <Campaigns key={ver} openId={openId} onPipeline={(id, a) => go("pipeline", id, a)} onReview={(id) => go("review", id)} />}
      {ready && view === "pipeline" && <Pipeline key={ver} campaignId={camp} auto={auto} onReview={(id) => go("review", id)} />}
      {ready && view === "review" && <Review key={ver} campaignId={camp} channel={channel} onPipeline={(id) => go("pipeline", id)} />}
    </Shell>
  );
}
