import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";

function App() {
  const [leads, setLeads] = useState([]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch("/api/leads").then(res => res.json()).then(setLeads)
      .catch(() => setError("Could not load leads. Refresh to retry."));
  }, []);

  async function update(id, status) {
    setSaving(true);
    setError("");
    try {
      const res = await fetch("/api/leads/" + id, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) throw new Error();
      const saved = await res.json();
      setLeads(items => items.map(item => item.id === id ? saved : item));
    } catch {
      setError("Could not save the change. Try again.");
    } finally {
      setSaving(false);
    }
  }

  return <>
    <h1>Leads</h1>
    <p>Demo data · Changes reset when the server restarts.</p>
    {error && <p role="alert">{error}</p>}
    {leads.map(lead => <label key={lead.id}>
      {lead.name}
      <select disabled={saving} value={lead.status} onChange={e => update(lead.id, e.target.value)}>
        <option>New</option><option>Contacted</option><option>Won</option>
      </select>
    </label>)}
  </>;
}

createRoot(document.getElementById("root")).render(<App />);
