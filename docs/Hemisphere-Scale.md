---
layout: gui-doc
title: Hemisphere Scale
description: "100,000 districts, one sensor flips, six derivations cascade across geo, grid, traffic and services, everything else stays cold. A 6-step walkthrough of Hemisphere_1M.ts, runnable on this page on this.me 5.0.0, with a live figure."
image: https://neurons-me.github.io/.me/docs/assets/og-hemisphere.jpg
mepath:
  - text: Docs
    url: https://neurons-me.github.io/.me/docs/
crumb: Hemisphere Scale
scripts:
  - /assets/me-kernel/me-kernel.js?v=2
  - /assets/me-run/me-run.js?v=4
  - /assets/hemisphere-viz/hemisphere-viz.js?v=3
view_content_name: "Doc - Hemisphere Scale"
view_content_category: "Docs"
---

# Hemisphere Scale

> One sensor flips. Six derivations cascade across four domains. Every other district stays cold.

A hemisphere of districts. One district loses power. The graph propagates through geo → grid → traffic → services, touching exactly the values that depend on that one change, and nothing else.

NPM: [**.me 5.0.0**](https://www.npmjs.com/package/this.me/v/5.0.0)
{: .doc-kernel}

Every ▶ Run below executes the code shown on **one shared `new ME()`** on this page (this.me 5.0.0 from jsDelivr, sha256-checked); the figure reads that kernel after each run. Running a step first runs any earlier step that has not run yet. Source: [Hemisphere_1M.ts](https://github.com/neurons-me/.me/blob/main/Typescript/tests/Demos/Hemisphere_1M.ts).
{: .doc-kernel-more}

<div class="doc-sidebar" markdown="0"><div data-live="HemisphereViz"></div></div>

## The idea: O(k)

**k** is the number of derived values a write recomputes. `.me` knows which values depend on which paths, so a write recomputes its own lineage and nothing else: the cost follows k, not the size of the graph.

The test file runs 1,000,000 districts (target `geo[777777]`, zone `grid[78]`). This page runs the same steps at **100,000** (target `geo[77777]`, zone `grid[8]`) so the kernel fits in a browser tab. The cascade is the same: k = 6.

## What geo, grid, traffic and services are

They are not part of `.me`. They are path names this demo chose, four branches of one tree:

- `geo[i]`: one district of the hemisphere. Writing `me.geo[77777].powerUp(true)` creates the path; nothing declares "geo" first.
- `grid[z]`: one zone of the power grid. The demo gives each zone 10,000 districts (zone = `Math.ceil(district / 10000)`, so district 77777 is in zone 8). That rule lives in the test, not in the kernel.
- `traffic` and `services`: one city-wide value each.

The only thing that connects them is a formula. In the chain below, each value **reads** the one above it:

```text
geo[77777].powerUp          written by you (the sensor)
geo[77777].blackout         reads powerUp
geo[77777].gridlock         reads blackout and trafficLoad
geo[77777].hospitalAlert    reads hospital and blackout
grid[8].zoneDown            reads geo[77777].gridlock and geo[77777].hospitalAlert
traffic.emergencyReroute    reads grid[8].zoneDown
services.generatorMode      reads traffic.emergencyReroute
```

**Why it flows this way.** A change travels from a value to the values that read it. geo → grid → traffic → services is not built into `.me`: it is the order in which these six formulas read each other. If `services.generatorMode` read `geo[77777].blackout` directly, the change would reach services without passing through grid or traffic.

**How it fires.** When you write `powerUp`, the kernel recomputes the formulas that read it (`blackout`), then the ones that read those (`gridlock`, `hospitalAlert`), and so on until nothing else depends on the change. That walk is the wave, and its length is k. The 99,999 other districts are read by no formula, so the wave never reaches them.

## Step 1: Allocate the hemisphere

```ts
for (let i = 1; i <= 100000; i++) me.geo[i].powerUp(true)
me("geo[1].powerUp")       // true
me("geo[100000].powerUp")  // true
```
{: .me-run}

100,000 facts, one per district, all powered. No derivations yet: these are cold values that nothing reads. This step takes a second or two in the browser; every later step is instant.

## Step 2: Seed one hot district

```ts
me.geo[77777].trafficLoad(95)
me.geo[77777].hospital(true)
me("geo[77777].trafficLoad")  // 95
me("geo[77777].hospital")     // true
```
{: .me-run}

Only `geo[77777]` carries traffic and a hospital. The other 99,999 districts hold just `powerUp`.

## Step 3: Wire the chain

```ts
me.geo[77777]["="]("blackout", "!powerUp")
me.geo[77777]["="]("gridlock", "blackout && trafficLoad > 80")
me.geo[77777]["="]("hospitalAlert", "hospital && blackout")
me.grid[8]["="]("zoneDown", "geo[77777].gridlock || geo[77777].hospitalAlert")
me.traffic["="]("emergencyReroute", "grid[8].zoneDown")
me.services["="]("generatorMode", "traffic.emergencyReroute")
me("services.generatorMode")  // false
```
{: .me-run}

Six derivations across four domains, each reading the one before it. `["="]` declares a formula once; the kernel records what it reads.

| Domain | Path | Formula |
|---|---|---|
| Geo | `geo[77777].blackout` | `!powerUp` |
| Geo | `geo[77777].gridlock` | `blackout && trafficLoad > 80` |
| Geo | `geo[77777].hospitalAlert` | `hospital && blackout` |
| Grid | `grid[8].zoneDown` | `geo[77777].gridlock \|\| geo[77777].hospitalAlert` |
| Traffic | `traffic.emergencyReroute` | `grid[8].zoneDown` |
| Services | `services.generatorMode` | `traffic.emergencyReroute` |

In the figure, the band is zone 8: districts 70,001 to 80,000 under the demo's 10,000-per-zone rule. The kernel itself only knows that `grid[8].zoneDown` reads district 77777.

## Step 4: Flip one sensor

```ts
me.geo[77777].powerUp(false)
me("geo[77777].blackout")       // true
me("geo[77777].gridlock")       // true
me("geo[77777].hospitalAlert")  // true
me("grid[8].zoneDown")          // true
me("traffic.emergencyReroute")  // true
me("services.generatorMode")    // true
```
{: .me-run}

One write. The six derived values recompute, in order, and all turn true. No district other than 77777 was read or written.

## Step 5: Ask the kernel what it did

```ts
me.explain("services.generatorMode").meta.k
me.explain("services.generatorMode").meta.recomputed
```
{: .me-run}

`meta.k` is 6: the whole cost of the write. `recomputed` lists the six paths in the order the kernel ran them, the order the figure follows. See [me.explain()](Explain.html).

## Step 6: Restore power

```ts
me.geo[77777].powerUp(true)
me("services.generatorMode")                     // false
me.explain("services.generatorMode").meta.k
```
{: .me-run}

`generatorMode` is false again and `meta.k` is 6 again: the way back costs the same six values, nothing else.

## Run it in Node (1,000,000 districts)

```bash
cd Typescript && npm install
node tests/Demos/Hemisphere_1M.ts
npm run test:demos:run-all
```

The test allocates 1,000,000 districts, wires the same chain on `geo[777777]` and `grid[78]`, flips the sensor, and asserts the six values, `k === 6` and the `recomputed` order.

`1 sensor write → k = 6 recomputed → every other district untouched`
