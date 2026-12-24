const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });
const express = require("express"), mongoose = require("mongoose"), crypto = require("crypto");

const TYPES = ["leads", "books", "campaigns", "personas", "guidelines", "facts", "solutions", "competitors", "items", "content"];
const STAGES = ["Brief", "Create", "Verify"];
const WEEK = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const STRUCTURE = {
  Email: ["Subject", "Opening", "Problem", "Solution", "Proof", "Call to action"],
  WhatsApp: ["Greeting", "Message", "Call to action"],
  "Blog (SEO)": ["Title", "Introduction", "Sections", "Conclusion", "Call to action"],
  "Parent PDF": ["Cover", "Key questions", "Answers", "Proof", "Next step"],
};

const schema = new mongoose.Schema({ type: String, rid: String, data: mongoose.Schema.Types.Mixed }, { timestamps: true });
schema.index({ type: 1, rid: 1 }, { unique: true });
const Record = mongoose.model("Record", schema);

const app = express();
app.use(express.json({ limit: "6mb" }));

const T = (x) => String(x == null ? "" : x).trim();
const lines = (x) => T(x).split(/\n|;/).map(T).filter(Boolean);
const now = () => new Date().toISOString();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const fail = (message, status = 400) => Object.assign(new Error(message), { status });
const wrap = (fn) => (req, res) => fn(req, res).catch((e) => { if (!e.status) console.error(e); res.status(e.status || 500).json({ error: e.message || "Server error" }); });
const find = (type, rid) => Record.findOne({ type, rid });
const list = async (type, where = {}) => {
  const q = { type };
  Object.entries(where).forEach(([k, v]) => { q["data." + k] = v; });
  return (await Record.find(q).sort({ createdAt: -1 }).lean()).map((d) => ({ ...d.data, id: d.rid }));
};
const patch = async (rid, fn) => {
  const r = await find("content", rid);
  if (!r) return null;
  r.data = fn({ ...r.data });
  r.markModified("data");
  await r.save();
  return r.data;
};

const SECRET = process.env.ADMIN_SECRET || "change-this-secret";
const sign = (e) => crypto.createHmac("sha256", SECRET).update(String(e)).digest("hex");
const isAdmin = (req) => { const [e, g] = String(req.headers["x-admin"] || "").split("."); return !!e && Date.now() < Number(e) && g === sign(e); };
const admin = (req, res, next) => (isAdmin(req) ? next() : res.status(401).json({ error: "Admin login required" }));

app.get("/api/health", (_, res) => res.json({ ok: mongoose.connection.readyState === 1, ai: !!process.env.AI_API_KEY }));

app.post("/api/admin/login", (req, res) => {
  const { email, password } = req.body || {};
  if (email === (process.env.ADMIN_EMAIL || "admin@crm.local") && password === (process.env.ADMIN_PASSWORD || "admin123")) {
    const e = Date.now() + 864e5;
    return res.json({ token: e + "." + sign(e) });
  }
  res.status(401).json({ error: "Wrong email or password" });
});

app.get("/api/admin/overview", admin, wrap(async (req, res) => {
  const g = await Record.aggregate([{ $group: { _id: "$type", n: { $sum: 1 } } }]);
  const recent = await Record.find().sort({ updatedAt: -1 }).limit(30).lean();
  const title = (d = {}) => d.name || d.title || d.claim || d.keyword || "Untitled";
  const env = (k) => !!process.env[k];
  res.json({
    db: mongoose.connection.readyState === 1 ? "Connected" : "Disconnected",
    counts: Object.fromEntries(g.map((x) => [x._id, x.n])),
    recent: recent.map((r) => ({ type: r.type, title: title(r.data), updatedAt: r.updatedAt })),
    integrations: { "AI provider": env("AI_API_KEY"), "Email provider": env("EMAIL_API_KEY"), "WhatsApp Business API": env("WHATSAPP_TOKEN"), "Social media APIs": env("SOCIAL_API_KEY"), "Blog CMS": env("CMS_API_URL"), "Keyword research provider": env("KEYWORD_API_KEY") },
  });
}));

const blockedHost = (h) => /^(localhost|127\.|10\.|192\.168\.|169\.254\.|0\.|\[)/.test(h) || /^172\.(1[6-9]|2\d|3[01])\./.test(h);
app.post("/api/extract", wrap(async (req, res) => {
  let u;
  try { u = new URL(req.body.url); } catch { throw fail("Enter a full URL, for example https://example.com"); }
  if (!/^https?:$/.test(u.protocol) || blockedHost(u.hostname)) throw fail("This URL is not allowed");
  const r = await fetch(u, { signal: AbortSignal.timeout(15000), headers: { "User-Agent": "CRM-Fetcher" } }).catch(() => null);
  if (!r || !r.ok) throw fail("Could not open that website");
  const h = (await r.text()).slice(0, 500000);
  const strip = (x) => x.replace(/<[^>]+>/g, " ").replace(/&nbsp;|&amp;/g, " ").replace(/\s+/g, " ").trim();
  const m = (re) => ((h.match(re) || [])[1] || "").trim();
  const clean = h.replace(/<(script|style|noscript)[\s\S]*?<\/\1>/gi, "");
  const sections = clean.split(/<h[1-3][^>]*>/i).slice(1).map((part) => {
    const [head, ...rest] = part.split(/<\/h[1-3]>/i);
    return { heading: strip(head), text: strip(rest.join(" ")).slice(0, 600) };
  }).filter((x) => x.heading && x.text.length > 30).slice(0, 15);
  res.json({
    sections,
    sourceUrl: u.href,
    title: strip(m(/<title[^>]*>([\s\S]*?)<\/title>/i)),
    description: m(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)/i),
    headings: [...h.matchAll(/<h[12][^>]*>([\s\S]*?)<\/h[12]>/gi)].map((x) => strip(x[1])).filter(Boolean).slice(0, 15),
    text: strip(h.replace(/<(script|style|noscript)[\s\S]*?<\/\1>/gi, "")).slice(0, 6000),
  });
}));

app.post("/api/extract-pdf", wrap(async (req, res) => {
  const m = String(req.body.dataUrl || "").match(/^data:application\/pdf;base64,(.+)$/);
  if (!m) throw fail("Upload a PDF file");
  try {
    const out = await require("pdf-parse/lib/pdf-parse.js")(Buffer.from(m[1], "base64"));
    const text = T(out.text).replace(/\s+/g, " ");
    if (!text) throw new Error("empty");
    res.json({ text: text.slice(0, 20000) });
  } catch {
    throw fail("Could not read text from this PDF. It may be a scan.");
  }
}));

app.get("/api/keywords/suggest", wrap(async (req, res) => {
  const q = T(req.query.q);
  if (!q) throw fail("Enter a keyword");
  const hl = encodeURIComponent(req.query.hl || "en"), gl = req.query.gl ? `&gl=${encodeURIComponent(req.query.gl)}` : "";
  const variants = [q, `how to ${q}`, `best ${q}`, `${q} for`, `${q} near me`];
  const got = await Promise.all(variants.map(async (v) => {
    const r = await fetch(`https://suggestqueries.google.com/complete/search?client=firefox&q=${encodeURIComponent(v)}&hl=${hl}${gl}`, { signal: AbortSignal.timeout(10000) }).catch(() => null);
    if (!r || !r.ok) return null;
    return (await r.json().catch(() => []))[1] || [];
  }));
  if (got.every((x) => x === null)) throw fail("Keyword suggestions are not available right now");
  res.json({ suggestions: [...new Set(got.flat().filter(Boolean))].slice(0, 40) });
}));

const ai = async (prompt, max = 1500) => {
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    signal: AbortSignal.timeout(60000),
    headers: { "x-api-key": process.env.AI_API_KEY, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({ model: process.env.AI_MODEL || "claude-sonnet-4-6", max_tokens: max, messages: [{ role: "user", content: prompt }] }),
  });
  const j = await r.json();
  if (!r.ok) throw new Error((j.error && j.error.message) || "AI request failed");
  return (j.content || []).map((x) => x.text || "").join("");
};
const parseJson = (t) => JSON.parse(t.match(/\{[\s\S]*\}|\[[\s\S]*\]/)[0]);

const context = async (campaignId) => {
  const c = await find("campaigns", campaignId);
  if (!c) throw fail("Campaign not found");
  const [personas, guidelines, solutions, competitors] = await Promise.all(["personas", "guidelines", "solutions", "competitors"].map((t) => list(t, { campaignId })));
  const facts = (await list("facts")).filter((f) => !f.campaignId || f.campaignId === campaignId);
  return { campaign: { id: campaignId, ...c.data }, personas, guidelines, facts, solutions, competitors };
};

const words = (x) => T(x).toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 3);
const overlap = (a, b) => { const set = new Set(words(b)); return words(a).filter((w) => set.has(w)).length; };

const stageNotes = (c, stageName) => {
  const J = c.journey;
  if (!J) return {};
  const st = J.stages.find((x) => x.name.toLowerCase() === T(stageName).toLowerCase());
  if (!st) return {};
  const out = {};
  J.rows.forEach((r) => {
    const notes = ((r.cells || {})[st.id] || []).map((n) => T(n.text)).filter(Boolean);
    if (notes.length) out[r.name] = notes;
  });
  return out;
};

const pickFacts = (item, facts) => {
  const approved = facts.filter((f) => f.status === "Approved");
  const q = `${item.title} ${item.objection}`;
  const ranked = approved.map((f) => ({ f, n: overlap(`${f.category} ${f.claim}`, q) })).sort((a, b) => b.n - a.n);
  const related = ranked.filter((x) => x.n > 0).map((x) => x.f);
  return (related.length ? related : approved).slice(0, 5);
};

const makeBrief = (item, ctx) => {
  const { campaign: c, personas, guidelines, facts, solutions, competitors } = ctx;
  const persona = personas.find((p) => T(p.name).toLowerCase() === T(item.persona).toLowerCase())
    || personas.find((p) => p.channelPref && item.format.toLowerCase().includes(T(p.channelPref).toLowerCase()))
    || personas[0] || null;
  const solution = solutions.map((x) => { try { return JSON.parse(x.json); } catch { return null; } }).find(Boolean) || null;
  const kw = (c.keywords && c.keywords.items) || [];
  return {
    campaignName: c.name,
    title: item.title,
    format: item.format,
    channel: item.channel,
    audience: persona ? persona.name : c.audience || "",
    persona: persona ? {
      name: persona.name,
      role: [persona.jobTitle, persona.businessType].filter(Boolean).join(", "),
      location: T(persona.location),
      goals: lines(persona.goals),
      painPoints: lines(persona.painPoints),
      needs: lines(persona.needs),
      challenges: lines(persona.challenges),
      motivation: T(persona.motivation),
      behavior: T(persona.behavior),
      channel: T(persona.channelPref),
    } : null,
    objective: c.objective || "",
    topic: item.title,
    problem: item.objection,
    objection: item.objection,
    journey: { stage: item.jstage, notes: stageNotes(c, item.jstage) },
    keyMessage: (solution && solution.description) || c.description || "",
    solution: solution ? { name: solution.solutionName || "", description: solution.description || "", features: (solution.features || []).slice(0, 6) } : null,
    proof: pickFacts(item, facts).map((f) => f.claim),
    keywords: kw.filter((k) => k.group === "Primary").map((k) => k.keyword).slice(0, 5),
    relatedKeywords: kw.filter((k) => k.group !== "Primary").map((k) => k.keyword).slice(0, 8),
    tone: "Clear and helpful",
    structure: STRUCTURE[item.format] || ["Hook", "Body", "Call to action"],
    cta: item.cta || "Reply to learn more",
    location: c.location || "",
    guidelines: guidelines.map((g) => ({ title: g.title, summary: T(g.content).slice(0, 800) })),
    competitors: competitors.map((x) => ({ name: x.name, strengths: x.strengths, weaknesses: x.weaknesses })),
  };
};

const templateDraft = (b) => {
  const p = b.persona || {};
  const email = b.format === "Email", chat = b.format === "WhatsApp";
  const out = [];
  if (email) out.push("Hello,");
  if (chat) out.push("Hi!");
  out.push(b.objection ? `A common concern we hear: "${b.objection}".` : `Here is something useful about ${b.topic}.`);
  if (b.format === "Blog (SEO)" && b.keywords.length) out.push(`This guide covers ${b.keywords[0]}.`);
  const need = (p.needs && p.needs[0]) || (p.goals && p.goals[0]);
  if (need) out.push(`If you are looking for ${need.toLowerCase()}, this is for you.`);
  const sol = b.solution;
  if (sol && sol.description) out.push(sol.description);
  else if (b.keyMessage) out.push(b.keyMessage);
  const opp = (b.journey.notes && (b.journey.notes.Opportunities || b.journey.notes["Opportunities"])) || [];
  if (opp.length) out.push(`How we can help: ${opp.slice(0, 2).join(", ")}.`);
  if (sol && sol.features.length) out.push(`What you get: ${sol.features.slice(0, 3).join(", ")}.`);
  if (b.proof.length) out.push(b.proof.slice(0, 3).map((x) => "- " + x).join("\n"));
  if (b.channel === "Social" && b.keywords.length) out.push(b.keywords.slice(0, 3).map((k) => "#" + k.replace(/\s+/g, "")).join(" "));
  out.push(b.cta + ".");
  if (email) out.push(`Thank you,\n${b.campaignName}`);
  return { title: b.title, body: out.join("\n\n") };
};

const execute = {
  Brief: async (item, ctx) => {
    const brief = makeBrief(item, ctx);
    const pending = ctx.facts.some((f) => f.status === "Needs a decision");
    return { summary: `Brief saved with ${brief.proof.length} approved facts`, brief, risk: pending ? "High" : brief.proof.length ? "Low" : "Medium" };
  },
  Create: async (item) => {
    if (!process.env.AI_API_KEY) return { summary: "Draft assembled from the brief (no AI key set)", draft: templateDraft(item.brief) };
    const prompt = `Write one ${item.format} for a marketing campaign. Write for the persona and speak to the customer objection at the given journey stage, using the journey notes. Use only the facts listed under "proof", the solution and the key message. Do not invent prices, offers, statistics or claims. Follow the structure, the keywords and the guidelines. Do not mention competitors by name. Reply with JSON only: {"title":"<subject or title>","body":"<content>"}.\n\nBRIEF:\n${JSON.stringify(item.brief)}`;
    let d;
    const text = await ai(prompt);
    try { d = parseJson(text); } catch { d = { title: item.title, body: text }; }
    return { summary: "Draft written by the Writer Agent", draft: { title: T(d.title) || item.title, body: T(d.body) } };
  },
  Verify: async (item, ctx) => {
    const d = item.draft || {}, body = T(d.body), b = item.brief || {};
    const pending = ctx.facts.filter((f) => f.status === "Needs a decision").length;
    const limit = item.format === "WhatsApp" ? 1000 : item.format === "X" ? 280 : 0;
    const core = [
      { name: "Draft is not empty", ok: !!body },
      { name: "Title is present", ok: !!T(d.title) },
      { name: limit ? `Under ${limit} characters` : "Length is suitable", ok: limit ? body.length <= limit : body.length >= 40 },
    ];
    const extra = [
      { name: "Approved proof is available", ok: (b.proof || []).length > 0 },
      { name: "Guidelines are attached", ok: (b.guidelines || []).length > 0 },
    ];
    if (T(item.objection)) extra.push({ name: "Addresses the customer objection", ok: overlap(body, item.objection) >= Math.max(1, Math.floor(words(item.objection).length / 2)) });
    if (item.format === "Blog (SEO)" && (b.keywords || []).length) extra.push({ name: "Uses a primary keyword", ok: b.keywords.some((k) => body.toLowerCase().includes(k.toLowerCase())) });
    const checks = [...core, ...extra];
    if (pending) return { summary: `${pending} facts need a decision`, checks, status: "Blocked by Proof", reason: `${pending} fact${pending > 1 ? "s" : ""} for this campaign need a decision. Review them in the Knowledge Base, then check again.` };
    if (core.some((x) => !x.ok)) return { summary: "Some checks failed", checks, status: "Needs changes", reason: "Fix the failed checks and verify again." };
    return { summary: `${checks.filter((x) => x.ok).length}/${checks.length} checks passed. A person must approve.`, checks, status: "In review" };
  },
};

const begin = (d, stage) => ({ ...d, stage, status: "Running", error: "", history: [...(d.history || []), { stage, status: "Running", startedAt: now() }] });
const close = (d, stage, status, summary) => {
  const h = [...(d.history || [])];
  for (let i = h.length - 1; i >= 0; i--) {
    if (h[i].stage === stage && h[i].endedAt === undefined) { h[i] = { ...h[i], status, summary, endedAt: now() }; break; }
  }
  return { ...d, history: h };
};
const apply = {
  Brief: (d, o) => ({ ...close(d, "Brief", "Completed", o.summary), status: "Completed", brief: o.brief, risk: o.risk }),
  Create: (d, o) => ({ ...close(d, "Create", "Completed", o.summary), status: "Completed", draft: o.draft }),
  Verify: (d, o) => ({ ...close(d, "Verify", o.status, o.summary), status: o.status, checks: o.checks, reason: o.reason || "" }),
};

const running = new Set();
const queue = [];
let draining = false;

const run = async (rid, from) => {
  if (running.has(rid)) return;
  running.add(rid);
  try {
    const rec = await find("content", rid);
    if (!rec) return;
    const ctx = await context(rec.data.campaignId);
    for (let i = STAGES.indexOf(from); i < STAGES.length; i++) {
      const stage = STAGES[i];
      await patch(rid, (d) => begin(d, stage));
      await sleep(500);
      try {
        const cur = (await find("content", rid)).data;
        const out = await execute[stage](cur, ctx);
        await patch(rid, (d) => apply[stage](d, out));
      } catch (e) {
        await patch(rid, (d) => ({ ...close(d, stage, "Failed", e.message), status: "Failed", error: e.message }));
        return;
      }
    }
  } catch (e) {
    await patch(rid, (d) => ({ ...d, status: "Failed", error: e.message }));
  } finally {
    running.delete(rid);
  }
};

const drain = async () => {
  if (draining) return;
  draining = true;
  while (queue.length) {
    const [rid, from] = queue.shift();
    await run(rid, from);
  }
  draining = false;
};
const enqueue = (rid, from) => { queue.push([rid, from]); drain(); };

const pains = (c) => {
  const J = c.journey, out = [];
  if (J) J.rows.filter((r) => /pain|thought/i.test(r.name)).forEach((r) => J.stages.forEach((st) => ((r.cells || {})[st.id] || []).forEach((n) => T(n.text) && out.push({ text: T(n.text), jstage: st.name }))));
  return out;
};

app.post("/api/pipeline/plan", wrap(async (req, res) => {
  const { campaignId, personas = [], channels = [], stages = [], weeks = 1, days = {} } = req.body || {};
  const ctx = await context(campaignId);
  const c = ctx.campaign;
  const chosen = ctx.personas.filter((p) => personas.includes(p.name));
  const people = chosen.length ? chosen : ctx.personas.slice(0, 1);
  const jp = pains(c);
  const topics = [];
  const seenT = new Set();
  [...jp, ...people.flatMap((p) => [...lines(p.painPoints), ...lines(p.challenges)].map((t) => ({ text: t, jstage: "Awareness" })))].forEach((x) => {
    const k = x.text.toLowerCase();
    if (!seenT.has(k)) { seenT.add(k); topics.push(x); }
  });
  const primary = ((c.keywords && c.keywords.items) || []).filter((k) => k.group === "Primary").map((k) => k.keyword);
  const keyOf = (o) => [o.channel, o.format, o.slot, o.week || 0, o.persona || ""].join("|");
  const have = new Set((await list("content", { campaignId })).map(keyOf));
  const plan = [];

  stages.filter(Boolean).forEach((stage, si) => {
    people.forEach((p, pi) => {
      const own = jp.filter((x) => x.jstage.toLowerCase() === stage.toLowerCase()).map((x) => x.text);
      const pool = own.length ? own : [...lines(p.painPoints), ...lines(p.challenges)];
      const objection = pool.length ? pool[(own.length ? pi : si + pi) % pool.length] : "";
      ["Email", "WhatsApp"].forEach((ch) => {
        if (!channels.includes(ch)) return;
        plan.push({ lane: "journey", channel: ch, format: ch, slot: stage, jstage: stage, persona: p.name, objection, title: `${stage}: ${objection || c.name}`.slice(0, 140), day: 1 + si * 3 + (ch === "WhatsApp" ? 1 : 0) });
      });
    });
  });

  let n = 0;
  for (let w = 1; w <= Math.min(Math.max(Number(weeks) || 1, 1), 4); w++) {
    WEEK.forEach((d, di) => {
      const type = days[d];
      if (!type || type === "None") return;
      const blog = type === "Blog";
      if (!channels.includes(blog ? "Blog" : "Social")) return;
      const t = topics.length ? topics[n % topics.length] : null;
      const p = people.length ? people[n % people.length] : null;
      const kw = primary.length ? primary[n % primary.length] : "";
      n++;
      plan.push({ lane: "week", channel: blog ? "Blog" : "Social", format: blog ? "Blog (SEO)" : type, slot: d, week: w, day: (w - 1) * 7 + di + 1, jstage: (t && t.jstage) || "Awareness", persona: p ? p.name : "", objection: t ? t.text : "", title: t ? `${blog && kw ? kw + ": " : "Answering: "}${t.text}`.slice(0, 140) : `${c.name}: ${d}` });
    });
  }

  const rids = [];
  for (const o of plan) {
    if (have.has(keyOf(o))) continue;
    have.add(keyOf(o));
    const rid = crypto.randomBytes(6).toString("hex");
    await Record.create({ type: "content", rid, data: { campaignId, ...o, cta: "Reply to learn more", stage: "Brief", status: "Pending", risk: "", created: now(), history: [] } });
    rids.push(rid);
  }
  rids.forEach((rid) => enqueue(rid, "Brief"));
  res.json({ created: rids.length, skipped: plan.length - rids.length });
}));

app.post("/api/pipeline/:rid/run", wrap(async (req, res) => {
  const rid = req.params.rid, from = req.body.from;
  if (!STAGES.includes(from)) throw fail("Unknown stage");
  if (running.has(rid) || queue.some((q) => q[0] === rid)) throw fail("This item is already queued", 409);
  const item = await find("content", rid);
  if (!item) throw fail("Content not found", 404);
  if (from === "Verify" && !item.data.draft) throw fail("Create a draft first");
  await patch(rid, (d) => ({ ...d, stage: from, status: "Pending", error: "", reason: "" }));
  enqueue(rid, from);
  res.json({ ok: true });
}));

app.post("/api/pipeline/:rid/edit", wrap(async (req, res) => {
  const { title, body } = req.body || {};
  const d = await patch(req.params.rid, (x) => ({ ...x, draft: { title: T(title) || (x.draft || {}).title || x.title, body: body == null ? (x.draft || {}).body : String(body) } }));
  if (!d) throw fail("Content not found", 404);
  res.json(d);
}));

const approve = (x) => ({ ...x, status: "Approved", approvedAt: now(), history: [...(x.history || []), { stage: "Approval", status: "Approved", summary: "Approved by an admin", startedAt: now(), endedAt: now() }] });

app.post("/api/pipeline/approve-all", admin, wrap(async (req, res) => {
  const { campaignId, channel } = req.body || {};
  const where = { channel, status: "In review" };
  if (campaignId && campaignId !== "All") where.campaignId = campaignId;
  const items = await list("content", where);
  for (const it of items) await patch(it.id, approve);
  res.json({ approved: items.length });
}));

app.post("/api/pipeline/:rid/decision", admin, wrap(async (req, res) => {
  const { action } = req.body || {};
  const d = await patch(req.params.rid, (x) => {
    if (action === "approve" && x.status === "In review") return approve(x);
    if (action === "changes" && x.status === "In review") return { ...x, status: "Needs changes", reason: "A reviewer asked for changes." };
    if (action === "reject" && ["In review", "Needs changes"].includes(x.status)) return { ...x, status: "Rejected" };
    throw fail("That action is not available for this item");
  });
  if (!d) throw fail("Content not found", 404);
  res.json(d);
}));

app.param("type", (req, res, next, t) => (TYPES.includes(t) ? next() : res.status(404).json({ error: "Unknown type" })));
app.get("/api/:type", wrap(async (req, res) => res.json(await list(req.params.type))));
app.put("/api/:type/:rid", wrap(async (req, res) => {
  if (req.params.type === "content") throw fail("Use the pipeline actions to change content", 405);
  if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) throw fail("Body must be an object");
  const { id, ...data } = req.body;
  await Record.findOneAndUpdate({ type: req.params.type, rid: req.params.rid }, { data }, { upsert: true, new: true });
  res.json({ ...data, id: req.params.rid });
}));
app.delete("/api/:type/:rid", wrap(async (req, res) => {
  await Record.deleteOne({ type: req.params.type, rid: req.params.rid });
  if (req.params.type === "campaigns") await Record.deleteMany({ type: { $in: ["personas", "guidelines", "facts", "solutions", "competitors", "items", "content"] }, "data.campaignId": req.params.rid });
  res.json({ ok: true });
}));

mongoose.connect(process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/crm").then(async () => {
  const stale = await Record.find({ type: "content", "data.status": { $in: ["Running", "Pending"] } });
  for (const r of stale) await patch(r.rid, (d) => ({ ...close(d, d.stage, "Failed", "Interrupted by a server restart"), status: "Failed", error: "Interrupted by a server restart. Retry to continue." }));
  const port = process.env.API_PORT || 5000;
  app.listen(port, () => console.log(`API running on http://localhost:${port}`));
}).catch((e) => { console.error("Could not connect to MongoDB:", e.message); process.exit(1); });
