// Precomputed FullTrailer yard steps: validated, then applied on a real kernel. The links are pointer ops, not a drawing.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { applyOps, newME } from "../src/kernel.ts";
import { refErrors, validateOps } from "../src/validate.ts";
import type { Op } from "../src/types.ts";

const thread = JSON.parse(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "../../Grok/thread.json"), "utf8"));

function run(lang: "en" | "es") {
  const me = newME();
  const known: string[] = [];
  for (const step of thread.threads[lang]) {
    const v = validateOps({ ops: step.ops });
    assert.deepEqual(v.errors, [], step.id + " " + v.errors.join("; "));
    const refs = refErrors(v.ops as Op[], known);
    assert.deepEqual(refs, [], step.id + " " + refs.join("; "));
    applyOps(me, v.ops as Op[], { confirm: true });
    for (const o of step.ops as Op[]) {
      if (o.op === "set" || o.op === "pointer") known.push(o.path);
      if (o.op === "define") known.push(o.path + "." + o.name);
      if (o.op === "pointer") known.push(o.target);
    }
  }
  return me;
}

test("English yard thread: kernel links the unit, faults, warehouse, work order and technicians", () => {
  const me = run("en");
  assert.equal(me("unit.id"), "FT-1842");
  assert.equal(me("geofence.event"), "entry");
  assert.deepEqual(me("geofence.unit"), { __ptr: "unit" });
  assert.equal(me("checklist.by"), "gate guard");
  assert.deepEqual(me("checklist.unit"), { __ptr: "unit" });
  assert.equal(me("fault.tire.item"), "damaged tire");
  assert.equal(me("fault.light.item"), "broken light");
  assert.equal(me("fault.leak.item"), "leak");
  assert.equal(me("fault.open"), 3);
  assert.deepEqual(me("fault.checklist"), { __ptr: "checklist" });
  assert.equal(me("alert.maintenance.to"), "Maintenance");
  assert.deepEqual(me("alert.maintenance.fault"), { __ptr: "fault" });
  assert.equal(me("warehouse.request.part.tire"), "tire");
  assert.deepEqual(me("warehouse.request.alert"), { __ptr: "alert.maintenance" });
  assert.equal(me("workorder.id"), "OT-441");
  assert.deepEqual(me("workorder.unit"), { __ptr: "unit" });
  assert.deepEqual(me("workorder.parts"), { __ptr: "warehouse.request" });
  assert.equal(me("technician.mechanic.trade"), "mechanic");
  assert.equal(me("technician.electrician.trade"), "electrician");
  assert.deepEqual(me("fault.tire.assignee"), { __ptr: "technician.mechanic" });
  assert.deepEqual(me("fault.leak.assignee"), { __ptr: "technician.mechanic" });
  assert.deepEqual(me("fault.light.assignee"), { __ptr: "technician.electrician" });
  assert.deepEqual(me("workorder.light"), { __ptr: "fault.light" });
  const ex = me.explain("fault.open");
  assert.equal(ex.expr, "tire.open + light.open + leak.open");
  assert.deepEqual(ex.meta.dependsOn.slice().sort(), ["fault.leak.open", "fault.light.open", "fault.tire.open"].sort());
});

test("Spanish yard thread: same links, Spanish values", () => {
  const me = run("es");
  assert.equal(me("unit.place"), "patio");
  assert.equal(me("fault.tire.item"), "llanta dañada");
  assert.equal(me("fault.open"), 3);
  assert.equal(me("alert.maintenance.to"), "Mantenimiento");
  assert.equal(me("warehouse.request.to"), "almacén");
  assert.equal(me("technician.mechanic.trade"), "mecánico");
  assert.equal(me("technician.electrician.trade"), "electricista");
  assert.deepEqual(me("fault.light.assignee"), { __ptr: "technician.electrician" });
});
