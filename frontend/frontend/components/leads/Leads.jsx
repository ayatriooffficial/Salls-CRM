"use client";
import { useMemo, useState } from "react";
import { useCollection } from "@/lib/api";
import { Btn, Confirm, Empty, Modal, Stat, Status, Tabs, inputCls, uid } from "../ui";
const KEYS = ["name", "phone", "email", "category", "location"];
const LABEL = { name: "Name", phone: "Phone", email: "Email", category: "Category", location: "Location" };
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const dkey = (r) => (r.email || r.phone || r.name || "").trim().toLowerCase();
const day = (d) => (d ? new Date(d).toLocaleDateString() : "");
function parseCsv(t) {
  const first = t.split(/\r?\n/)[0] || ""; const D = first.split(";").length > first.split(",").length ? ";" : ",";
  const out = []; let row = [], cell = "", q = false;
  for (let i = 0; i < t.length; i++) { const ch = t[i];
    if (q) { if (ch === '"') { if (t[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; }
    else if (ch === '"') q = true; else if (ch === D) { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") { if (ch === "\r" && t[i + 1] === "\n") i++; row.push(cell); cell = ""; if (row.some((x) => x.trim())) out.push(row); row = []; }
    else cell += ch; }
  row.push(cell); if (row.some((x) => x.trim())) out.push(row); return out;
}
function Book({ book, all, setAll, onBack }) {
  const none = book.id === "__none";
  const mine = all.filter((l) => (none ? !l.bookId : l.bookId === book.id));
  const [q, setQ] = useState(""); const [fc, setFc] = useState("All"); const [msg, setMsg] = useState("");
  const [modal, setModal] = useState(null); const [tab, setTab] = useState("Individual entry");
  const [f, setF] = useState({}); const [err, setErr] = useState(""); const [paste, setPaste] = useState(""); const [del, setDel] = useState(null);
  const cats = useMemo(() => [...new Set(mine.map((r) => r.category).filter(Boolean))].sort(), [mine]);
  const shown = mine.filter((r) => (fc === "All" || r.category === fc) && KEYS.map((k) => r[k]).join(" ").toLowerCase().includes(q.toLowerCase()));
  const clean = (it) => { const o = {}; KEYS.forEach((k) => { o[k] = String(it[k] || "").trim(); }); return o; };
  const problem = (o, skipId) => {
    if (o.email && !EMAIL.test(o.email)) return "Enter a valid email address.";
    if (!o.email && !o.phone) return "Enter an email or a phone number.";
    if (mine.some((r) => r.id !== skipId && dkey(r) === dkey({ ...o, name: o.name }))) return "This contact is already in the address book.";
    return "";
  };
  const addMany = (items) => {
    const seen = new Set(mine.map(dkey)); let dup = 0, bad = 0; const add = [];
    for (const it of items) { const o = clean(it);
      if ((o.email && !EMAIL.test(o.email)) || (!o.email && !o.phone)) { bad++; continue; }
      o.name = o.name || o.email || o.phone; const k = dkey(o);
      if (seen.has(k)) { dup++; continue; } seen.add(k); add.push({ ...o, id: uid(), ...(none ? {} : { bookId: book.id }) }); }
    setAll([...add, ...all]); setMsg(`Added ${add.length}. Duplicates skipped ${dup}. Errors ${bad}.`);
  };
  const close = () => { setModal(null); setErr(""); setPaste(""); };
  const submitOne = (e) => {
    e.preventDefault(); const o = clean(f); const p = problem(o, modal.row?.id); if (p) return setErr(p);
    if (modal.row) setAll(all.map((x) => (x.id === modal.row.id ? { ...x, ...o } : x))); else { o.name = o.name || o.email || o.phone; setAll([{ ...o, id: uid(), ...(none ? {} : { bookId: book.id }) }, ...all]); }
    close();
  };
  const submitPaste = (e) => { e.preventDefault(); addMany(paste.split(/\r?\n/).filter((x) => x.trim()).map((l) => { const p = l.split(",").map((x) => x.trim()); return Object.fromEntries(KEYS.map((k, i) => [k, p[i] || ""])); })); close(); };
  const upload = async (e) => {
    const file = e.target.files?.[0]; e.target.value = ""; if (!file) return;
    const t = parseCsv(await file.text()); const head = (t.shift() || []).map((h) => h.trim().toLowerCase());
    const col = Object.fromEntries(KEYS.map((k) => [k, head.indexOf(k)]));
    if (KEYS.every((k) => col[k] < 0)) { setErr("No matching columns found. Use these headers: name, phone, email, category, location."); return; }
    addMany(t.slice(0, 5000).map((r) => Object.fromEntries(KEYS.map((k) => [k, col[k] >= 0 ? r[col[k]] : ""])))); close();
  };
  const exportCsv = () => { const c = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([[KEYS.join(","), ...shown.map((r) => KEYS.map((k) => c(r[k])).join(","))].join("\n")], { type: "text/csv" })); a.download = `${book.name}.csv`; a.click(); };
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={onBack} className="text-sm text-mute hover:text-ink">← Address books</button>
        <h2 className="text-lg font-semibold">{book.name}</h2>
        <div className="ml-auto flex gap-2"><Btn v="ghost" onClick={exportCsv} disabled={!shown.length}>Export CSV</Btn><Btn onClick={() => { setF({}); setErr(""); setTab("Individual entry"); setModal({}); }}>+ Add contacts</Btn></div>
      </div>
      {msg && <p className="rounded-lg bg-raised px-3 py-2 text-sm">{msg}</p>}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Contacts" value={mine.length} /><Stat label="With email" value={mine.filter((r) => r.email).length} />
        <Stat label="With phone" value={mine.filter((r) => r.phone).length} /><Stat label="Categories" value={cats.length} />
      </div>
      <div className="flex flex-wrap gap-3">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search contacts" className={inputCls + " sm:max-w-xs"} />
        <select value={fc} onChange={(e) => setFc(e.target.value)} aria-label="Filter by category" className={inputCls + " sm:max-w-[11rem]"}><option value="All">All categories</option>{cats.map((c) => <option key={c}>{c}</option>)}</select>
      </div>
      {!shown.length ? <Empty text={mine.length ? "No matches." : "No contacts yet."} /> : (
        <div className="overflow-x-auto rounded-xl border border-line bg-card">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line text-mute"><tr>{KEYS.map((k) => <th key={k} className="px-4 py-3 font-medium">{LABEL[k]}</th>)}<th /></tr></thead>
            <tbody>{shown.map((r) => (
              <tr key={r.id} className="border-b border-line/60 last:border-0 hover:bg-raised/50">
                {KEYS.map((k, i) => <td key={k} className={"px-4 py-3 " + (i === 0 ? "font-medium" : "text-ink2")}>{r[k]}</td>)}
                <td className="whitespace-nowrap px-4 py-3 text-right"><Btn v="ghost" className="!px-2.5 !py-1" onClick={() => { setF(r); setErr(""); setModal({ row: r }); }}>Edit</Btn>{" "}<Btn v="danger" className="!px-2.5 !py-1" onClick={() => setDel(r)}>Delete</Btn></td>
              </tr>))}</tbody>
          </table>
        </div>)}
      <Modal open={!!modal} title={modal?.row ? "Edit contact" : "Add contacts"} onClose={close}>
        {modal && <div className="space-y-3">
          {!modal.row && <Tabs tabs={["Individual entry", "Copy & paste", "Upload file"]} value={tab} onChange={(t) => { setTab(t); setErr(""); }} />}
          {err && <p className="text-sm text-danger">{err}</p>}
          {(modal.row || tab === "Individual entry") && (
            <form onSubmit={submitOne} className="space-y-3">
              <input required autoFocus value={f.name || ""} onChange={set("name")} placeholder="Name *" aria-label="Name" className={inputCls} />
              <div className="grid grid-cols-2 gap-3">
                <input value={f.phone || ""} onChange={set("phone")} placeholder="Phone" aria-label="Phone" className={inputCls} />
                <input value={f.email || ""} onChange={set("email")} placeholder="Email" aria-label="Email" className={inputCls} />
                <input value={f.category || ""} onChange={set("category")} placeholder="Category" aria-label="Category" className={inputCls} />
                <input value={f.location || ""} onChange={set("location")} placeholder="Location" aria-label="Location" className={inputCls} />
              </div>
              <div className="flex justify-end gap-2 pt-2"><Btn type="button" v="ghost" onClick={close}>Cancel</Btn><Btn type="submit">{modal.row ? "Save" : "Add"}</Btn></div>
            </form>)}
          {!modal.row && tab === "Copy & paste" && (
            <form onSubmit={submitPaste} className="space-y-3">
              <textarea rows={7} value={paste} onChange={(e) => setPaste(e.target.value)} placeholder={"Name, Phone, Email, Category, Location\none contact per line"} className={inputCls + " font-mono text-xs"} />
              <div className="flex justify-end gap-2"><Btn type="button" v="ghost" onClick={close}>Cancel</Btn><Btn type="submit" disabled={!paste.trim()}>Upload</Btn></div>
            </form>)}
          {!modal.row && tab === "Upload file" && (
            <div className="space-y-3">
              <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-line p-8 text-sm text-mute hover:border-mute hover:text-ink">Choose a CSV file<input type="file" accept=".csv,text/csv" className="hidden" onChange={upload} /></label>
              <div className="flex justify-end"><Btn type="button" v="ghost" onClick={close}>Cancel</Btn></div>
            </div>)}
        </div>}
      </Modal>
      <Confirm open={!!del} text={`Delete "${del?.name}"? This cannot be undone.`} onNo={() => setDel(null)} onYes={() => { setAll(all.filter((r) => r.id !== del.id)); setDel(null); }} />
    </div>
  );
}
export default function Leads() {
  const [books, setBooks, sb] = useCollection("books");
  const [all, setAll, sl] = useCollection("leads");
  const [sel, setSel] = useState(null); const [q, setQ] = useState(""); const [m, setM] = useState(null); const [del, setDel] = useState(null);
  const status = sb === "error" || sl === "error" ? "error" : sl;
  const unsorted = all.filter((l) => !l.bookId);
  const list = [...books, ...(unsorted.length ? [{ id: "__none", name: "Unsorted contacts" }] : [])];
  const count = (b) => all.filter((l) => (b.id === "__none" ? !l.bookId : l.bookId === b.id));
  const cur = list.find((b) => b.id === sel);
  if (cur) return <Book book={cur} all={all} setAll={setAll} onBack={() => setSel(null)} />;
  const shown = list.filter((b) => b.name.toLowerCase().includes(q.toLowerCase()));
  const save = (e) => { e.preventDefault(); const name = m.name.trim(); if (!name) return;
    if (m.id) setBooks(books.map((b) => (b.id === m.id ? { ...b, name } : b))); else setBooks([{ id: uid(), name, created: new Date().toISOString() }, ...books]); setM(null); };
  return (
    <div className="space-y-5">
      <Status status={status} />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Address books" value={list.length} /><Stat label="Total contacts" value={all.length} />
        <Stat label="With email" value={all.filter((l) => l.email).length} /><Stat label="With phone" value={all.filter((l) => l.phone).length} />
      </div>
      <div className="flex flex-wrap gap-3">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search address books" className={inputCls + " sm:max-w-xs"} />
        <Btn className="sm:ml-auto" onClick={() => setM({ name: "" })}>+ Create address book</Btn>
      </div>
      {!shown.length ? <Empty text={status === "loading" ? "Loading…" : list.length ? "No matches." : "No address books yet."} /> : (
        <div className="overflow-x-auto rounded-xl border border-line bg-card">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line text-mute"><tr>{["Name", "Contacts", "With email", "Created"].map((h) => <th key={h} className="px-4 py-3 font-medium">{h}</th>)}<th /></tr></thead>
            <tbody>{shown.map((b) => { const c = count(b); return (
              <tr key={b.id} className="border-b border-line/60 last:border-0 hover:bg-raised/50">
                <td className="px-4 py-3 font-medium"><button type="button" onClick={() => setSel(b.id)} className="hover:underline">{b.name}</button></td>
                <td className="px-4 py-3 text-ink2">{c.length}</td><td className="px-4 py-3 text-ink2">{c.filter((l) => l.email).length}</td><td className="px-4 py-3 text-ink2">{day(b.created)}</td>
                <td className="whitespace-nowrap px-4 py-3 text-right"><Btn v="ghost" className="!px-2.5 !py-1" onClick={() => setSel(b.id)}>Open</Btn>{" "}
                  {b.id !== "__none" && <><Btn v="ghost" className="!px-2.5 !py-1" onClick={() => setM(b)}>Rename</Btn>{" "}<Btn v="danger" className="!px-2.5 !py-1" onClick={() => setDel(b)}>Delete</Btn></>}</td>
              </tr>); })}</tbody>
          </table>
        </div>)}
      <Modal open={!!m} title={m?.id ? "Rename address book" : "Create address book"} onClose={() => setM(null)}>
        {m && <form onSubmit={save} className="space-y-3">
          <input required autoFocus value={m.name} onChange={(e) => setM({ ...m, name: e.target.value })} placeholder="Name" aria-label="Name" className={inputCls} />
          <div className="flex justify-end gap-2"><Btn type="button" v="ghost" onClick={() => setM(null)}>Cancel</Btn><Btn type="submit">{m.id ? "Save" : "Create"}</Btn></div>
        </form>}
      </Modal>
      <Confirm open={!!del} text={`Delete address book "${del?.name}" and its ${del ? count(del).length : 0} contacts? This cannot be undone.`} onNo={() => setDel(null)}
        onYes={() => { setAll(all.filter((l) => l.bookId !== del.id)); setBooks(books.filter((b) => b.id !== del.id)); setDel(null); }} />
    </div>
  );
}
