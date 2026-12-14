// Local mentor: pure prompt construction (unit-testable, no inference here).
// Inference runs in src/llm-worker.js (Transformers.js, on-device).
// Prompts are compact and grounded: small models get facts, not full JSON.

export const MENTOR_MODELS = [
  { id: "tiny", label: "Tiny — SmolLM2 135M", repo: "HuggingFaceTB/SmolLM2-135M-Instruct",
    sizeMB: 112, webgpuOnly: false, note: "Fastest download. Drafts only." },
  { id: "default", label: "Default — SmolLM2 360M", repo: "HuggingFaceTB/SmolLM2-360M-Instruct",
    sizeMB: 260, sizeWasmMB: 370, webgpuOnly: false, note: "Best balance. ~260MB on WebGPU, ~370MB on WASM." },
  { id: "quality", label: "Quality — Qwen2.5 1.5B", repo: "onnx-community/Qwen2.5-1.5B-Instruct",
    sizeMB: 1160, webgpuOnly: true, note: "WebGPU only. Noticeably better writing." },
];

export const MENTOR_TASKS = [
  { id: "sharpen", label: "Sharpen my identity statement" },
  { id: "challenge", label: "Challenge my plan" },
  { id: "review", label: "Draft my weekly review" },
  { id: "outreach", label: "Draft outreach to a practitioner" },
];

function context(a, plan, sector, role) {
  const gaps = plan.gap.filter(c => c.status === "missing").slice(0, 3).map(c => c.name);
  const habits = (plan.habits?.keystone || []).map(k => k.capability);
  return [
    `Future identity: ${plan.identity}`,
    `Sector: ${sector.name}. Role: ${role.name}. Alternative sector kept warm: ${plan.alternative}.`,
    `Protected time: ${a.hours || 10} hours/week. Mode: ${a.mode || "—"}. Field: ${a.field || "—"}. Geography: ${a.geo || "—"}.`,
    a.problem ? `Problem they would think about for years: ${a.problem}` : "",
    a.build ? `Would build if they could: ${a.build}` : "",
    `Top capability gaps: ${gaps.join("; ") || "none marked"}.`,
    `Keystone habits: ${habits.join("; ")}.`,
    `First open-source target: ${sector.oss[0].handle}. Flagship: ${sector.product}`,
  ].filter(Boolean).join("\n");
}

const INSTRUCTIONS = {
  sharpen: "Rewrite the future identity statement above into ONE precise sentence (max 35 words): role, specialization, capability, public proof. No hype words. Output only the sentence.",
  challenge: "Challenge this plan like a tough mentor. Name the three weakest assumptions, the most likely failure mode in the first 90 days, and one concrete fix for each. Be specific to the facts given. Max 180 words.",
  review: "Draft a weekly review template filled with this person's specifics: identity votes cast, evidence shipped, one friction to remove, one cue to add, next week's single most important circumstance. Use short headings. Max 160 words.",
  outreach: "Draft a short outreach message (max 110 words) to a practitioner in this sector. Lead with a specific artifact or reproduced result, ask one precise question, no flattery, no 'pick your brain'. Use [brackets] for names/links to fill in.",
};

export function buildMentorPrompt(taskId, a, plan, sector, role) {
  const instruction = INSTRUCTIONS[taskId] || INSTRUCTIONS.challenge;
  return [
    { role: "system", content: "You are a precise, honest career mentor. Use only the facts given. Never invent companies, people, statistics, or achievements. Plain language, no motivational clichés." },
    { role: "user", content: `${context(a, plan, sector, role)}\n\nTask: ${instruction}` },
  ];
}
