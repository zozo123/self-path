// Local mentor inference worker — Transformers.js, 100% on-device.
// The browser WASM/WebGPU sandbox is the isolation boundary: no server,
// no API key, nothing leaves the device after the one-time model download
// (cached by the browser). See docs/LOCAL-LLM.md for the options analysis.
import { pipeline, TextStreamer, env } from "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/+esm";

env.allowLocalModels = false;
env.useBrowserCache = true;

let generator = null;
let loadedRepo = null;

async function pickDevice() {
  try {
    if (self.navigator?.gpu) {
      const adapter = await self.navigator.gpu.requestAdapter();
      if (adapter) return "webgpu";
    }
  } catch { /* fall through to wasm */ }
  return "wasm";
}

self.onmessage = async (e) => {
  const msg = e.data || {};
  try {
    if (msg.type === "load") {
      const device = msg.forceDevice || await pickDevice();
      if (msg.webgpuOnly && device !== "webgpu") {
        self.postMessage({ type: "error", error: "This model needs WebGPU, which this browser/device does not expose. Pick the Default model (WASM fallback) instead." });
        return;
      }
      const dtype = device === "webgpu" ? "q4f16" : "q4";
      self.postMessage({ type: "status", status: `Loading ${msg.repo} on ${device} (${dtype})…` });
      generator = await pipeline("text-generation", msg.repo, {
        device, dtype,
        progress_callback: (p) => {
          if (p.status === "progress" && p.total) {
            self.postMessage({ type: "progress", file: p.file, loaded: p.loaded, total: p.total,
              pct: Math.round(p.loaded / p.total * 100) });
          }
        },
      });
      loadedRepo = msg.repo;
      self.postMessage({ type: "ready", repo: loadedRepo, device, dtype });
    } else if (msg.type === "generate") {
      if (!generator) { self.postMessage({ type: "error", error: "Model not loaded yet." }); return; }
      const streamer = new TextStreamer(generator.tokenizer, {
        skip_prompt: true, skip_special_tokens: true,
        callback_function: (text) => self.postMessage({ type: "token", text }),
      });
      const out = await generator(msg.messages, {
        max_new_tokens: msg.maxTokens || 320,
        temperature: 0.7, top_p: 0.9, do_sample: true,
        streamer,
      });
      const full = out?.[0]?.generated_text;
      const text = Array.isArray(full) ? (full[full.length - 1]?.content || "") : String(full || "");
      self.postMessage({ type: "done", text });
    }
  } catch (err) {
    self.postMessage({ type: "error", error: String(err?.message || err) });
  }
};
