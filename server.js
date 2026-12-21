const express = require("express");
const app = express();
const leads = [
  { id: 1, name: "Maple Studio", status: "New" },
  { id: 2, name: "Lakeview Works", status: "Contacted" },
  { id: 3, name: "Orchard House", status: "Won" },
];

app.use(express.static("public"));
app.use(express.json());
app.get("/api/leads", (req, res) => res.json(leads));
app.patch("/api/leads/:id", (req, res) => {
  const lead = leads.find(item => item.id === Number(req.params.id));
  if (!lead) return res.sendStatus(404);
  if (!["New", "Contacted", "Won"].includes(req.body?.status)) return res.sendStatus(400);
  lead.status = req.body.status;
  res.json(lead);
});

if (require.main === module) {
  app.listen(3000, "127.0.0.1", () => console.log("Open http://127.0.0.1:3000"));
}
module.exports = app;
