
"use client";

import { useEffect, useMemo, useState } from "react";
import { useCollection, useFeed } from "@/lib/api";
import {
  Btn,
  Confirm,
  Empty,
  Modal,
  Status,
  Tabs,
  cx,
  inputCls,
  uid,
} from "../ui";
import { DOT } from "../pipeline/shared";

import Persona from "./Persona";
import Journey from "./Journey";
import Guidelines from "./Guidelines";
import Library from "./Library";
import Keywords from "./Keywords";
import PlanSetup from "./PlanSetup";

const OBJECTIVES = [
  "Lead generation",
  "Brand awareness",
  "Product promotion",
  "Customer engagement",
  "Website traffic",
  "Sales conversion",
];

const SECTIONS = [
  ["persona", "Persona"],
  ["journey", "Journey"],
  ["guidelines", "Guidelines"],
  ["library", "Solutions & Competitors"],
  ["keywords", "Keywords"],
];

const STATUS_DOT = {
  Draft: DOT.Pending,
  Generating: DOT.Running,
  "Needs attention": DOT.Failed,
  "In review": DOT["In review"],
  Approved: DOT.Approved,
};

const STATUSES = Object.keys(STATUS_DOT);

const day = (d) => {
  if (!d) return "";
  const date = new Date(d);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleDateString();
};

// Safely normalize API feed data into arrays.
const asArray = (value) => {
  if (Array.isArray(value)) return value;
  if (Array.isArray(value?.items)) return value.items;
  if (Array.isArray(value?.data)) return value.data;
  return [];
};

// Check whether a journey cell contains actual content.
const hasCellContent = (value) => {
  if (Array.isArray(value)) {
    return value.some(hasCellContent);
  }

  if (value && typeof value === "object") {
    return Object.values(value).some(hasCellContent);
  }

  return value !== null &&
    value !== undefined &&
    String(value).trim().length > 0;
};

// Check whether a campaign has at least one completed journey row.
const hasJourney = (campaign) => {
  const rows = campaign?.journey?.rows;

  if (!Array.isArray(rows)) return false;

  return rows.some((row) => {
    const cells = row?.cells;

    if (!cells || typeof cells !== "object") return false;

    return Object.values(cells).some(hasCellContent);
  });
};

function useData() {
  const [personas] = useFeed("personas", 3000);
  const [guidelines] = useFeed("guidelines", 3000);
  const [facts] = useFeed("facts", 3000);
  const [solutions] = useFeed("solutions", 3000);
  const [competitors] = useFeed("competitors", 3000);
  const [content] = useFeed("content", 3000);

  return {
    personas: asArray(personas),
    guidelines: asArray(guidelines),
    facts: asArray(facts),
    solutions: asArray(solutions),
    competitors: asArray(competitors),
    content: asArray(content),
  };
}

// Check campaign setup completion.
const ready = (c, d) => ({
  persona: d.personas.some(
    (p) =>
      p?.campaignId === c?.id &&
      (p?.name || "").trim() &&
      (p?.goals || p?.painPoints || p?.needs)
  ),

  journey: hasJourney(c),

  guidelines:
    d.guidelines.some((g) => g?.campaignId === c?.id) ||
    d.facts.some(
      (f) =>
        f?.status === "Approved" &&
        (!f?.campaignId || f.campaignId === c?.id)
    ),

  library:
    d.solutions.some((s) => s?.campaignId === c?.id) ||
    d.competitors.some((x) => x?.campaignId === c?.id),

  keywords:
    Array.isArray(c?.keywords?.items) &&
    c.keywords.items.length > 0,
});

const count = (c, d) =>
  Object.values(ready(c, d)).filter(Boolean).length;

// Determine campaign status from its generated content.
const statusOf = (c, d) => {
  const campaignContent = d.content.filter(
    (x) => x?.campaignId === c?.id
  );

  if (!campaignContent.length) return "Draft";

  if (
    campaignContent.some((x) =>
      ["Pending", "Running"].includes(x?.status)
    )
  ) {
    return "Generating";
  }

  if (
    campaignContent.some((x) =>
      ["Failed", "Blocked by Proof", "Needs changes"].includes(
        x?.status
      )
    )
  ) {
    return "Needs attention";
  }

  if (campaignContent.some((x) => x?.status === "In review")) {
    return "In review";
  }

  return "Approved";
};

function Workspace({
  c,
  d,
  upd,
  onBack,
  onEdit,
  onPipeline,
  onReview,
}) {
  const [t, setT] = useState("persona");
  const [msg, setMsg] = useState("");
  const [sug, setSug] = useState(false);
  const [saved, setSaved] = useState(false);

  const rd = ready(c, d);
  const n = Object.values(rd).filter(Boolean).length;

  const label = (k, l) => l + (rd[k] ? " ✓" : "");

  const next = () => {
    const miss = [];

    if (!rd.persona) {
      miss.push(
        "a persona with a name and goals, pain points or needs"
      );
    }

    if (!rd.journey) {
      miss.push("at least one journey note");
    }

    if (miss.length) {
      setMsg(`Add ${miss.join(" and ")} before continuing.`);
      return;
    }

    setMsg("");
    setSug(true);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={onBack}
          className="text-sm text-mute hover:text-ink"
        >
          ← Campaigns
        </button>

        <h2 className="text-lg font-semibold">{c.name}</h2>

        <span className="text-sm text-mute">
          {[c.category, c.objective, c.location]
            .filter(Boolean)
            .join(" · ")}
        </span>

        <Btn v="ghost" className="ml-auto" onClick={onEdit}>
          Edit details
        </Btn>
      </div>

      {(c.description || c.audience) && (
        <p className="text-sm text-ink2">
          {[
            c.description,
            c.audience && `Audience: ${c.audience}`,
          ]
            .filter(Boolean)
            .join(" ")}
        </p>
      )}

      <Tabs
        tabs={SECTIONS.map(([k, l]) => label(k, l))}
        value={label(
          t,
          SECTIONS.find(([k]) => k === t)?.[1] || "Persona"
        )}
        onChange={(x) => {
          const section = SECTIONS.find(([k, l]) =>
            x.startsWith(l)
          );

          if (section) setT(section[0]);
        }}
      />

      {t === "persona" && <Persona c={c} upd={upd} />}

      {t === "journey" && <Journey c={c} upd={upd} />}

      {t === "guidelines" && <Guidelines c={c} />}

      {t === "library" && <Library c={c} />}

      {t === "keywords" && <Keywords c={c} upd={upd} />}

      <div className="flex flex-wrap items-center gap-3 border-t border-line pt-4">
        <Btn
          v="ghost"
          onClick={() => {
            upd({});
            setSaved(true);
            setTimeout(() => setSaved(false), 2000);
          }}
        >
          {saved ? "Saved" : "Save draft"}
        </Btn>

        <span className="text-sm text-mute">
          {n}/5 sections ready
        </span>

        <span className="ml-auto flex items-center gap-3">
          {msg && (
            <span className="text-sm text-danger">{msg}</span>
          )}

          <Btn onClick={next}>Next → Content pipeline</Btn>
        </span>
      </div>

      {sug && (
        <PlanSetup
          campaign={c}
          onClose={() => setSug(false)}
          onDone={(n) =>
            n > 0 ? onPipeline(c.id, true) : onReview(c.id)
          }
        />
      )}
    </div>
  );
}

export default function Campaigns({
  openId,
  onPipeline,
  onReview,
}) {
  const [rows, setRows, status] = useCollection("campaigns");
  const d = useData();

  const [sel, setSel] = useState(openId || null);
  const [q, setQ] = useState("");
  const [fc, setFc] = useState("All");
  const [fs, setFs] = useState("All");
  const [form, setForm] = useState(null);
  const [del, setDel] = useState(null);

  useEffect(() => {
    if (openId) setSel(openId);
  }, [openId]);

  const cats = useMemo(
    () =>
      [...new Set(rows.map((r) => r.category).filter(Boolean))].sort(),
    [rows]
  );

  const sorted = useMemo(
    () =>
      [...rows].sort((a, b) =>
        (b.updated || b.created || "").localeCompare(
          a.updated || a.created || ""
        )
      ),
    [rows]
  );

  const shown = sorted.filter(
    (r) =>
      (fc === "All" || r.category === fc) &&
      (fs === "All" || statusOf(r, d) === fs) &&
      [
        r.name,
        r.category,
        r.location,
        r.objective,
      ]
        .join(" ")
        .toLowerCase()
        .includes(q.toLowerCase())
  );

  const cur = rows.find((r) => r.id === sel);

  const upd = (p) =>
    setRows(
      rows.map((r) =>
        r.id === sel
          ? {
              ...r,
              ...p,
              updated: new Date().toISOString(),
            }
          : r
      )
    );

  const set = (k) => (e) =>
    setForm({ ...form, [k]: e.target.value });

  const save = (e) => {
    e.preventDefault();

    const f = {
      ...form,
      name: form.name.trim(),
    };

    const now = new Date().toISOString();

    if (f.id) {
      setRows(
        rows.map((r) =>
          r.id === f.id
            ? { ...r, ...f, updated: now }
            : r
        )
      );
    } else {
      const n = {
        ...f,
        id: uid(),
        created: now,
        updated: now,
      };

      setRows([n, ...rows]);
      setSel(n.id);
    }

    setForm(null);
  };

  const modal = (
    <Modal
      open={!!form}
      title={
        form && form.id ? "Edit campaign" : "Create campaign"
      }
      onClose={() => setForm(null)}
    >
      {form && (
        <form onSubmit={save} className="space-y-3">
          <datalist id="camp-cats">
            {cats.map((x) => (
              <option key={x} value={x} />
            ))}
          </datalist>

          <input
            required
            autoFocus
            value={form.name}
            onChange={set("name")}
            placeholder="Campaign name *"
            aria-label="Campaign name"
            className={inputCls}
          />

          <div className="grid grid-cols-2 gap-3">
            <input
              required
              list="camp-cats"
              value={form.category}
              onChange={set("category")}
              placeholder="Business category *"
              aria-label="Business category"
              className={inputCls}
            />

            <input
              value={form.location}
              onChange={set("location")}
              placeholder="Target location"
              aria-label="Target location"
              className={inputCls}
            />
          </div>

          <select
            value={form.objective}
            onChange={set("objective")}
            aria-label="Objective"
            className={inputCls}
          >
            {OBJECTIVES.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>

          <input
            value={form.audience}
            onChange={set("audience")}
            placeholder="Target audience"
            aria-label="Target audience"
            className={inputCls}
          />

          <textarea
            rows={2}
            value={form.description}
            onChange={set("description")}
            placeholder="Description"
            aria-label="Description"
            className={inputCls}
          />

          <div className="flex justify-end gap-2 pt-2">
            <Btn
              type="button"
              v="ghost"
              onClick={() => setForm(null)}
            >
              Cancel
            </Btn>

            <Btn type="submit">
              {form.id ? "Save" : "Create"}
            </Btn>
          </div>
        </form>
      )}
    </Modal>
  );

  if (cur) {
    return (
      <>
        <Workspace
          c={cur}
          d={d}
          upd={upd}
          onBack={() => setSel(null)}
          onEdit={() => setForm(cur)}
          onPipeline={onPipeline}
          onReview={onReview}
        />
        {modal}
      </>
    );
  }

  return (
    <div className="space-y-5">
      <Status status={status} />

      <div className="flex flex-wrap items-center gap-2">
        {["All", ...STATUSES].map((x) => (
          <button
            key={x}
            type="button"
            onClick={() => setFs(x)}
            className={cx(
              "rounded-lg border px-3 py-1.5 text-sm",
              fs === x
                ? "border-ink bg-raised text-ink"
                : "border-line text-mute"
            )}
          >
            {x}{" "}
            {x === "All"
              ? rows.length
              : rows.filter((r) => statusOf(r, d) === x).length}
          </button>
        ))}

        <Btn
          className="ml-auto"
          onClick={() =>
            setForm({
              name: "",
              category: "",
              location: "",
              objective: OBJECTIVES[0],
              audience: "",
              description: "",
            })
          }
        >
          + Create campaign
        </Btn>
      </div>

      <div className="flex flex-wrap gap-3">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search campaigns"
          className={inputCls + " sm:max-w-xs"}
        />

        <select
          value={fc}
          onChange={(e) => setFc(e.target.value)}
          aria-label="Filter by category"
          className={inputCls + " sm:max-w-[12rem]"}
        >
          <option value="All">All categories</option>

          {cats.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </div>

      {!shown.length ? (
        <Empty
          text={
            status === "loading"
              ? "Loading…"
              : rows.length
                ? "No matches."
                : "No campaigns yet."
          }
        />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-line bg-card">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line text-mute">
              <tr>
                {[
                  "Name",
                  "Category",
                  "Objective",
                  "Status",
                  "Progress",
                  "Created",
                  "Updated",
                ].map((h) => (
                  <th
                    key={h}
                    className="px-4 py-3 font-medium"
                  >
                    {h}
                  </th>
                ))}
                <th />
              </tr>
            </thead>

            <tbody>
              {shown.map((r) => {
                const s = statusOf(r, d);
                const p = count(r, d) * 20;

                return (
                  <tr
                    key={r.id}
                    className="border-b border-line/60 last:border-0 hover:bg-raised/50"
                  >
                    <td className="px-4 py-3 font-medium">
                      <button
                        type="button"
                        onClick={() => setSel(r.id)}
                        className="hover:underline"
                      >
                        {r.name}
                      </button>
                    </td>

                    <td className="px-4 py-3 text-ink2">
                      {r.category}
                    </td>

                    <td className="px-4 py-3 text-ink2">
                      {r.objective}
                    </td>

                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-2 text-ink2">
                        <i
                          className={cx(
                            "h-2 w-2 rounded-full",
                            STATUS_DOT[s]
                          )}
                        />
                        {s}
                      </span>
                    </td>

                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 w-20 rounded-full bg-raised">
                          <div
                            className="h-1.5 rounded-full bg-ink"
                            style={{ width: `${p}%` }}
                          />
                        </div>

                        <span className="text-xs text-mute">
                          {p}%
                        </span>
                      </div>
                    </td>

                    <td className="px-4 py-3 text-ink2">
                      {day(r.created)}
                    </td>

                    <td className="px-4 py-3 text-ink2">
                      {day(r.updated)}
                    </td>

                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <Btn
                        v="ghost"
                        className="!px-2.5 !py-1"
                        onClick={() => setSel(r.id)}
                      >
                        Open
                      </Btn>{" "}

                      <Btn
                        v="ghost"
                        className="!px-2.5 !py-1"
                        onClick={() => setForm(r)}
                      >
                        Edit
                      </Btn>{" "}

                      <Btn
                        v="ghost"
                        className="!px-2.5 !py-1"
                        onClick={() => onPipeline(r.id, false)}
                      >
                        Pipeline
                      </Btn>{" "}

                      <Btn
                        v="danger"
                        className="!px-2.5 !py-1"
                        onClick={() => setDel(r)}
                      >
                        Delete
                      </Btn>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {modal}

      <Confirm
        open={!!del}
        text={`Delete "${del && del.name}" with its personas, guidelines, facts, solutions, competitors and content? This cannot be undone.`}
        onNo={() => setDel(null)}
        onYes={() => {
          setRows(rows.filter((r) => r.id !== del.id));
          setDel(null);
        }}
      />
    </div>
  );
}
