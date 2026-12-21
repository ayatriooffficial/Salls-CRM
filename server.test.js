const test = require("node:test");
const assert = require("node:assert/strict");
const app = require("./server");

test("list leads and update a status", async t => {
  const server = app.listen(0, "127.0.0.1");
  t.after(() => server.close());
  await new Promise(resolve => server.once("listening", resolve));
  const url = "http://127.0.0.1:" + server.address().port + "/api/leads";
  const list = async () => (await fetch(url)).json();
  const patch = status => fetch(url + "/1", {
    method: "PATCH", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status }),
  });
  assert.equal((await list()).length, 3);
  assert.equal((await patch("Won")).status, 200);
  assert.equal((await patch("Invalid")).status, 400);
  assert.equal((await list())[0].status, "Won");
});
