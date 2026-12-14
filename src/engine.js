// SelfPath deterministic adaptive engine.
// Rule-based and honest about it: no LLM, no API keys, same answers -> same plan.
// Different answers -> genuinely different sectors, roles, circumstances, roadmaps.
import { SECTORS, ROLES, LAYERS, LAYER_RESOURCES } from "./data.js";

export const sectorById = (id) => SECTORS.find((s) => s.id === id) || SECTORS[0];
export const roleById = (id) => ROLES.find((r) => r.id === id) || ROLES[3];

const FIELD_BONUS = {
  "computer science": ["ai-infra", "agents", "security", "fintech", "consumer-ai"],
  engineering: ["robotics", "industrial", "aerospace", "hardware", "energy"],
  mathematics: ["scientific-ai", "quantum", "fintech", "ai-infra"],
  physics: ["quantum", "scientific-ai", "hardware", "energy", "aerospace"],
  biology: ["biotech", "scientific-ai", "healthtech"],
  "other / undecided": [],
};
const SKILL_BONUS = {
  programming: ["agents", "consumer-ai", "fintech", "ai-infra"],
  mathematics: ["scientific-ai", "quantum"],
  statistics: ["biotech", "fintech", "healthtech"],
  "machine learning": ["ai-infra", "agents", "scientific-ai", "consumer-ai"],
  "systems / OS": ["ai-infra", "security", "aerospace"],
  "electronics / hardware": ["hardware", "robotics", "aerospace"],
  "wet-lab biology": ["biotech", "healthtech"],
  "writing & communication": ["consumer-ai", "agents"],
  "product sense": ["consumer-ai", "agents", "healthtech"],
};

export function scoreSectors(a = {}) {
  const curiosity = a.curiosity || [], values = a.values || [], skills = a.skills || [];
  return SECTORS.map((s) => {
    let score = 0; const reasons = [];
    const tagHits = s.tags.filter((t) => curiosity.includes(t));
    if (tagHits.length) { score += tagHits.length * 18; reasons.push(`matches your curiosity (${tagHits.join(", ")})`); }
    if (a.mode && s.modes.includes(a.mode)) { score += 14; reasons.push(`rewards ${a.mode}, your preferred way of working`); }
    if ((FIELD_BONUS[a.field] || []).includes(s.id)) { score += 10; reasons.push(`builds directly on ${a.field}`); }
    const skillHits = skills.filter((sk) => (SKILL_BONUS[sk] || []).includes(s.id));
    if (skillHits.length) { score += Math.min(12, skillHits.length * 5); reasons.push(`uses strengths you already have (${skillHits.join(", ")})`); }
    // constraints: time, risk, geography, values
    const hours = Number(a.hours || 10);
    if (hours <= 6 && s.accessibility >= 4) { score += 8; reasons.push("enterable with limited weekly hours"); }
    if (hours <= 6 && s.barrier >= 5) { score -= 10; reasons.push("hard to enter on very limited hours — a real cost, stated plainly"); }
    if (a.risk === "low" && s.barrier <= 3) { score += 6; reasons.push("lower-risk entry with faster feedback"); }
    if (a.risk === "high" && s.barrier >= 4) { score += 6; reasons.push("high barrier = high differentiation if you clear it"); }
    if (values.includes("building a company") && ["agents", "consumer-ai", "fintech", "healthtech", "other"].includes(s.id)) { score += 8; reasons.push("founder-friendly: customers reachable without a PhD or a fab"); }
    if (values.includes("intellectual depth") && s.barrier >= 4) { score += 7; reasons.push("deep intellectual frontier"); }
    if (values.includes("income") && ["ai-infra", "fintech", "security", "hardware"].includes(s.id)) { score += 6; reasons.push("scarce skills, strong compensation"); }
    if (values.includes("work-life balance") && s.barrier <= 3) { score += 5; reasons.push("more sustainable pace options"); }
    if (values.includes("serving society") && ["healthtech", "energy", "biotech", "security"].includes(s.id)) { score += 7; reasons.push("direct societal impact"); }
    if (a.geo === "stay in Israel" && ["security", "hardware", "healthtech", "fintech", "aerospace"].includes(s.id)) { score += 8; reasons.push("Israel is a genuine global hub here — no relocation required"); }
    if (a.geo === "global / relocate" && s.barrier >= 4) { score += 4; reasons.push("your geographic flexibility unlocks its main hubs"); }
    if (a.orientation === "research" && ["scientific-ai", "biotech", "quantum", "robotics"].includes(s.id)) { score += 8; reasons.push("research-first careers are the norm here"); }
    if (a.orientation === "product" && ["agents", "consumer-ai", "fintech", "healthtech"].includes(s.id)) { score += 8; reasons.push("product-building is the main path here"); }
    if (a.orientation === "entrepreneurship" && ["agents", "consumer-ai", "other", "healthtech"].includes(s.id)) { score += 8; reasons.push("company-building is accessible here"); }
    return { sector: s, score, reasons };
  }).sort((x, y) => y.score - x.score);
}

export function recommend(a) { return scoreSectors(a).slice(0, 3); }

export function experimentsFor(sector) {
  return [
    { title: `Reproduce something real in ${sector.name}`, detail: `Pick the smallest artifact in ${sector.oss[0]?.handle || "a leading repo"} and get it running. Timebox: two weekends. Signal: did debugging it feel like play or punishment?`, deliverable: "A public write-up: what you ran, what broke, what you learned." },
    { title: "Talk to three practitioners", detail: `Find three people doing ${sector.careers[0].toLowerCase()} work. Ask what their worst week looks like. Signal: does the bad week still sound acceptable?`, deliverable: "Three one-paragraph summaries, in your own words." },
    { title: "Ship one tiny thing for one real person", detail: sector.product, deliverable: "One user, one piece of honest feedback, recorded verbatim." },
  ];
}

export function identityStatement(a, sector, role) {
  if (a.identityOverride) return a.identityOverride;
  const spec = sector.unsolved[0].toLowerCase();
  return `In three years I will be a ${role.name.toLowerCase()} in ${sector.name.toLowerCase()} who can ${role.identity.replace("{sector}", sector.name.toLowerCase())} — with public proof, starting with work on ${spec}.`;
}

export function capabilityGap(a, sector) {
  const have = new Set(a.haveCapabilities || []);
  return sector.capabilities.map((c) => ({ ...c, status: have.has(c.name) ? "existing" : "missing",
    demonstrable: c.layer >= 3, kind: c.layer <= 2 ? "foundational" : c.layer === 5 ? "advanced specialization" : "industry-specific" }));
}

export function curriculum(a, sector) {
  return LAYERS.map((name, i) => ({
    layer: i + 1, name,
    items: capabilityGap(a, sector).filter((c) => c.layer === i + 1).map((c) => ({
      capability: c.name, status: c.status, why: `Required to ${roleById(a.role).identity.replace("{sector}", sector.name.toLowerCase())}; without it, later layers are memorization, not capability.`,
      prereq: c.prereq || "none", resources: LAYER_RESOURCES[i + 1],
      exercise: c.circumstance, mastery: c.mastery,
    })),
  })).filter((l) => l.items.length);
}

const scale = (hours) => hours <= 6 ? " (scoped for limited hours: one artifact at a time, no parallel tracks)" : hours >= 20 ? " (your hours allow two parallel tracks: build + contribute)" : "";

export function roadmap(a, sector, role) {
  const hours = Number(a.hours || 10), repo = sector.oss[0];
  const alt = a.alternativeSector ? sectorById(a.alternativeSector) : null;
  const M = (action, deadline, caps, dep, deliverable, success, evidence, feedback, fallback) =>
    ({ action, deadline, caps, dep, deliverable, success, evidence, feedback, fallback });
  return {
    "First 30 days": [
      M(`Set up your environment and reproduce a real system from ${repo.handle}`, "Day 14", [sector.capabilities[1].name], "None — public code", "Running system + notes on what broke", "It runs; you can explain its architecture in 5 minutes", "Public write-up / repo", "One practitioner or community review", "Shrink scope: reproduce one module, not the whole system"),
      M(`Choose your circumstance: ${sector.capabilities[3].circumstance}`, "Day 21", [sector.capabilities[3].name], "One person/community who agrees to depend on you", "A written commitment with a date", "Someone external expects a deliverable from you", "The commitment, stated publicly or to a named person", "Weekly check-in with that person", "Downgrade to a public demo date you announce yourself"),
      M(`First contact: join ${sector.communities[0]} and ask one good question`, "Day 30", ["Professional relationships"], "Community norms — read first", "One substantive interaction", "A reply from a practitioner", "Link to the thread", "The reply itself", "Write the question as a blog post instead"),
    ],
    "First 90 days": [
      M(`Attempt a meaningful contribution to ${repo.handle}: ${repo.start}`, "Day 75", sector.capabilities.slice(2, 4).map(c=>c.name), "Maintainer review", "An open PR with tests", "Merged, or a review that taught you the codebase's standards", "PR link", "Maintainer review comments", "Contribute tests/docs; or ship the fix in your own fork with a write-up"),
      M(`Ship v1 of your flagship: ${sector.product}`, "Day 90", [sector.capabilities[2].name], "One real user", "Deployed product, one user", "Used weekly by someone who isn't you", "Link + usage/feedback log", "User interview, recorded", "Narrow to one feature for one person"),
      M("Publish your first evidence post: claimed vs measured", "Day 90", ["Scientific communication"], "None", "Public post with numbers", "A stranger could reproduce your claim", "Post URL", "Comments / corrections", "Publish the failure log instead — equally valuable"),
    ],
    "First year": [
      M(`Become a trusted contributor or known builder in ${sector.name}`, "Month 9", sector.capabilities.slice(3,5).map(c=>c.name), "Sustained weekly cadence", "3+ merged contributions or a product with retained users", "Maintainers/users recognize your name", "Contribution history", "Reviews and user retention", `Pivot the same skills to ${alt ? alt.name : "your alternative sector"} — they transfer`),
      M(`Research step: ${sector.research}`, "Month 12", [sector.capabilities[4].name], "A mentor/lab or public data", "Reproducible result + write-up", "Result survives someone else's rerun", "Repo + report", "Workshop submission or lab feedback", "Publish as a technical report; the rigor is the point"),
      M("Pursue one internship / research collaboration / pilot customer", "Month 12", ["Professional relationships"], "Your public evidence", "Applications with proof attached, not just a CV", "Interviews where they cite your work", "Offer / collaboration agreement", "Interview feedback", "Freelance/contract project in the sector"),
    ],
    "Until graduation": [
      M(`Differentiated expertise: own one problem — ${sector.unsolved[0]}`, "Graduation", [sector.capabilities[5].name], "A team/lab/company context", "A body of work: code, results, references", "You are a credible ${role.name.toLowerCase()} by evidence, not assertion".replace("${role.name.toLowerCase()}", role.name.toLowerCase()), "Portfolio + references", "Offers / admissions / customers", "Graduate study or adjacent sector with the same capabilities"),
      M("Multiple options, deliberately: keep the alternative sector warm with one artifact per year", "Graduation", ["Transferable capabilities"], "None", "Optionality without drift", "Two sectors would take you seriously", "Artifacts in both", "Market response", "Commit fully to the primary — focus beats hedging late"),
    ],
  };
}

export function risks(a, sector) {
  const alt = a.alternativeSector ? sectorById(a.alternativeSector) : null;
  return [
    { risk: `${sector.name} grows more slowly than expected`, mitigation: `Your capabilities (${sector.transferable.join(", ")}) transfer. ${alt ? `Your alternative, ${alt.name}, shares ${sector.transferable.filter(t=>alt.transferable.includes(t)).join(", ") || "foundational skills"}.` : "Keep one alternative sector warm."}`, severity: "medium" },
    { risk: "AI automates parts of the desired role", mitigation: "Aim at the judgment layer: evaluation, reliability, domain responsibility, customer trust. Those get more valuable as generation gets cheaper.", severity: "medium" },
    { risk: `The open-source project (${sector.oss[0].handle}) stalls or dies`, mitigation: "You own the skills and the write-ups, not the repo. Migrate to the sector's next project; your contribution history still proves capability.", severity: "low" },
    { risk: "No internship materializes", mitigation: "Your circumstance design already produces proof without permission: users, contributions, published results. Internships become one route, not the route.", severity: "medium" },
    { risk: "You discover you dislike the actual daily work", mitigation: "The 30/90-day experiments are designed to surface this cheaply. Switching sectors in year one costs weeks; in year four it costs years. Reversibility is a feature.", severity: "high if ignored" },
    { risk: "Circumstances become artificial pressure, not healthy accountability", mitigation: "Every commitment must pass three tests: achievable with your stated hours, ethical (no fake users/metrics), reversible if life changes. Review monthly; renegotiate openly rather than silently failing.", severity: "medium" },
    { risk: "No genuine external demand for the intended capabilities", mitigation: `Demand check before deep investment: ${sector.customers.join(", ")} pay for this. Validate with three practitioner conversations in the first 30 days.`, severity: "medium" },
  ];
}

export function weeklySchedule(a) {
  const h = Number(a.hours || 10);
  const build = Math.max(2, Math.round(h * 0.5)), learn = Math.max(1, Math.round(h * 0.25));
  const rest = Math.max(1, h - build - learn);
  return [
    { block: "Build / contribute (your circumstance)", hours: build, note: "The responsibility that makes learning necessary. Protect this first." },
    { block: "Deliberate learning (current capability gap)", hours: learn, note: "Only what the build currently demands. No course-collecting." },
    { block: "Publish / feedback / relationships", hours: rest, note: "Write-up, community, user conversations. Evidence compounds." },
  ];
}

export function buildPlan(a) {
  const recs = recommend(a);
  const sector = sectorById(a.primarySector || recs[0].sector.id);
  const role = roleById(a.role || (ROLES.find(r => r.modes.includes(a.mode)) || ROLES[3]).id);
  return {
    version: 1, generatedFrom: "user answers (deterministic rule-based engine, no LLM)",
    recommendations: recs.map(r => ({ sector: r.sector.id, score: r.score, reasons: r.reasons })),
    sector: sector.id, alternative: a.alternativeSector || recs.find(r => r.sector.id !== sector.id)?.sector.id,
    role: role.id, identity: identityStatement(a, sector, role),
    gap: capabilityGap(a, sector), curriculum: curriculum(a, sector),
    roadmap: roadmap(a, sector, role), risks: risks(a, sector), weekly: weeklySchedule(a),
    experiments: experimentsFor(sector),
  };
}
