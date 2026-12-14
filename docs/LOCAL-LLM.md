# Local LLM — a writing mentor inside the browser

SelfPath's plan comes from a deterministic engine. Writing help — sharpening an
identity statement, challenging the plan, drafting a review or outreach — is
where a language model genuinely helps. It runs **100% on your device**.

## Why not a unikernel?

| Option | Verdict |
|---|---|
| Unikernel (single-purpose VM image) | Needs a VM host. GitHub Pages is static-only, so this means adding a server, cost, ops, and sending personal answers off-device. Rejected. |
| **Browser WASM/WebGPU sandbox** | The unikernel-equivalent: single-purpose, isolated, local, zero backend. **Chosen.** |
| WebLLM (MLC) | Excellent, but WebGPU-only — no WASM fallback, so many devices are excluded. Rejected for reach. |
| **Transformers.js** | WebGPU *and* WASM fallback, ONNX models, streaming. **Chosen.** |
| wllama (llama.cpp WASM) | Strong CPU inference, but GGUF model choice/quantization is more manual; Transformers.js has the maintained ONNX catalog. Runner-up. |
| Chrome built-in AI (Gemini Nano) | Zero download where available, but Chrome-only and availability-gated. Possible future fast path, not a foundation. |

## Implementation

- `src/llm-worker.js` — module Web Worker; imports Transformers.js **3.8.1**
  pinned from jsDelivr (`@huggingface/transformers@3.8.1/+esm`, verified
  resolving 2026-12-14). `env.allowLocalModels=false`, browser cache on.
- `src/mentor.js` — pure, unit-tested prompt builder. Prompts are compact and
  grounded (identity, sector, role, top gaps, keystone habits, hours) because
  small models need facts, not a JSON dump. The builder forbids inventing
  companies, people, or statistics.
- Device: WebGPU if `navigator.gpu` adapter succeeds, else WASM.
  dtype `q4f16` on WebGPU, `q4` on WASM. Tokens stream into an editable
  textarea; load failures surface honestly and never break the plan.

## Models (lazy-loaded only on explicit click, with size warning)

Verified against the Hugging Face API + file sizes, 2026-12-14:

| Tier | Model | Download | Notes |
|---|---|---|---|
| Tiny | `HuggingFaceTB/SmolLM2-135M-Instruct` | ~112 MB (q4f16) | Fastest; drafts only |
| Default | `HuggingFaceTB/SmolLM2-360M-Instruct` | ~260 MB WebGPU / ~370 MB WASM | Best balance |
| Quality | `onnx-community/Qwen2.5-1.5B-Instruct` | ~1.16 GB (q4f16) | WebGPU only; better writing |

First load downloads the model once; the browser caches it for later visits.
To delete it, clear site data for this origin in your browser settings.

## Privacy & honesty

- Nothing leaves the browser: answers, prompts, and outputs stay on-device.
  The only network traffic is the one-time model + library download from
  Hugging Face / jsDelivr CDNs.
- These are **small** models. Output is a draft to edit, not truth. The
  deterministic engine remains the source of the plan; the mentor only helps
  you write about it.
- No model is downloaded until you click load and accept the size.
