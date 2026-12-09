---
layout: gui-doc
title: ".me — LLMS · Grok adapter"
description: "The xAI adapter on the LLMS page: grok-4.7, the visitor's own key, and the FullTrailer yard run."
image: https://neurons-me.github.io/.me/LLMS/assets/llms-og.png
canonical: https://neurons-me.github.io/.me/LLMS/Grok/docs.html
mepath:
  - text: LLMS
    url: /.me/LLMS/
  - text: Grok
    url: /.me/LLMS/Grok/
crumb: docs
github_url: https://github.com/neurons-me/.me/tree/main/LLMS/typescript/src/adapters
---

# Grok adapter

Try it first: [the yard demo](./).

`grokModel()` turns the xAI API into a `ChatModel`. You pass it to `parse()`, which turns a sentence into .me ops, validates them and dry-runs them on a throwaway kernel. The adapter only talks to the API.

## Key and settings

| variable | used for | default |
|---|---|---|
| `XAI_API_KEY` | API key, required for Node | none |
| `XAI_BASE_URL` | API base URL | `https://api.x.ai/v1` |
| `XAI_MODEL` | model id | `grok-4.7` |

The key only goes into the `Authorization` header. The adapter does not log, throw or return it. On the demo page the visitor's key is stored in this browser under `llms-xai-key`, the same way the Meta demo stores `llms-meta-key`.

## What the page runs

The recorded steps are **precomputed**. They are not a live Grok call. The unit is TRG-001. The steps run entry, the pre-checklist, the operator report, the diagnosis, Llantas, warehouse stock, the work order, the exit checklist, the geofence exit, and the visit saved on the unit. Confirm applies the ops to the kernel. The graph is that state. Wheel, pinch and the graph buttons zoom it. Expand opens it large.

Live mode calls `https://api.x.ai/v1/chat/completions` with the visitor's key and `grok-4.7`.

Source: [adapters/grok.ts](https://github.com/neurons-me/.me/blob/main/LLMS/typescript/src/adapters/grok.ts)
