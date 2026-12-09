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

test("English yard thread: entry, diagnosis, stock, work order, exit and history", () => {
  const me = run("en");
  assert.equal(me("unit.id"), "TRG-001");
  assert.equal(me("geofence.entry.event"), "entry");
  assert.deepEqual(me("geofence.entry.unit"), { __ptr: "unit" });
  assert.equal(me("checklist.entry.by"), "gate guard");
  assert.equal(me("fault.tire.item"), "damaged tire");
  assert.equal(me("fault.open"), 0);
  assert.equal(me("report.operator.by"), "driver");
  assert.deepEqual(me("report.operator.fault.tire"), { __ptr: "fault.tire" });
  assert.equal(me("alert.maintenance.to"), "Maintenance");
  assert.deepEqual(me("alert.maintenance.report"), { __ptr: "report.operator" });
  assert.equal(me("diagnosis.leak.by"), "mechanic");
  assert.equal(me("diagnosis.light.by"), "electrician");
  assert.deepEqual(me("diagnosis.leak.fault"), { __ptr: "fault.leak" });
  assert.equal(me("llantas.area"), "Llantas");
  assert.deepEqual(me("fault.tire.area"), { __ptr: "llantas" });
  assert.equal(me("part.lamp.stock"), 1);
  assert.equal(me("part.seal.stock"), 0);
  assert.equal(me("part.lamp.missing"), 0);
  assert.equal(me("part.seal.missing"), 1);
  assert.equal(me("warehouse.missing"), 1);
  assert.equal(me("warehouse.shortage.part"), "seal");
  assert.equal(me("warehouse.purchase.part"), "seal");
  assert.equal(me("workorder.id"), "OT-441");
  assert.equal(me("workorder.status"), "closed");
  assert.deepEqual(me("workorder.diagnosis.tire"), { __ptr: "diagnosis.tire" });
  assert.deepEqual(me("workorder.assignee.tire"), { __ptr: "technician.tire" });
  assert.equal(me("technician.tire.trade"), "tire tech");
  assert.equal(me("checklist.exit.kind"), "exit");
  assert.equal(me("geofence.exit.event"), "exit");
  assert.equal(me("history.visit.unit_id"), "TRG-001");
  assert.deepEqual(me("history.visit.entry"), { __ptr: "geofence.entry" });
  assert.deepEqual(me("history.visit.workorder"), { __ptr: "workorder" });
  assert.deepEqual(me("history.visit.exit"), { __ptr: "geofence.exit" });
  const open = me.explain("fault.open");
  assert.equal(open.value, 0);
  assert.deepEqual(open.meta.dependsOn.slice().sort(), ["fault.leak.open", "fault.light.open", "fault.tire.open"].sort());
  const missing = me.explain("warehouse.missing");
  assert.equal(missing.value, 1);
  assert.equal(missing.expr, "part.lamp.missing + part.seal.missing");
});

test("Spanish yard thread: same links, Spanish values", () => {
  const me = run("es");
  assert.equal(me("unit.id"), "TRG-001");
  assert.equal(me("unit.place"), "patio");
  assert.equal(me("fault.tire.item"), "llanta dañada");
  assert.equal(me("fault.open"), 0);
  assert.equal(me("report.operator.by"), "operador");
  assert.equal(me("alert.maintenance.to"), "Mantenimiento");
  assert.equal(me("diagnosis.tire.by"), "técnico de llantas");
  assert.equal(me("warehouse.shortage.part"), "sello");
  assert.equal(me("part.seal.missing"), 1);
  assert.equal(me("part.lamp.missing"), 0);
  assert.equal(me("workorder.status"), "cerrada");
  assert.equal(me("technician.tire.trade"), "técnico de llantas");
  assert.equal(me("checklist.exit.kind"), "salida");
  assert.equal(me("geofence.exit.event"), "salida");
  assert.deepEqual(me("history.visit.diagnosis"), { __ptr: "diagnosis" });
});
