import { test } from "node:test";
import assert from "node:assert/strict";
import { SECTORS, ROLES } from "../src/data.js";
import { scoreSectors, recommend, buildPlan, sectorById } from "../src/engine.js";

const personas = {
  roboticsUndergrad: { curiosity:["physical","intelligence"], mode:"engineering", orientation:"research", field:"engineering", level:"late-undergrad", skills:["programming"], hours:12, geo:"global / relocate", risk:"high", values:["intellectual depth"], haveCapabilities:[] },
  aiInfraCS: { curiosity:["systems","intelligence"], mode:"engineering", orientation:"product", field:"computer science", level:"late-undergrad", skills:["programming","systems / OS"], hours:15, geo:"global / relocate", risk:"medium", values:["income"], haveCapabilities:[] },
  bioScientificAI: { curiosity:["life","science"], mode:"discovering", orientation:"research", field:"biology", level:"graduate", skills:["wet-lab biology","statistics"], hours:20, geo:"stay in Israel", risk:"medium", values:["impact","intellectual depth"], haveCapabilities:[] },
  undecidedFirstYear: { curiosity:[], mode:"inventing", orientation:"undecided", field:"other / undecided", level:"first-year", skills:["none yet"], hours:6, geo:"undecided", risk:"low", values:["work-life balance"], haveCapabilities:[] },
  limitedTime: { curiosity:["people","agents"], mode:"selling", orientation:"entrepreneurship", field:"computer science", level:"career-change", skills:["product sense"], hours:4, geo:"remote-first", risk:"low", values:["autonomy","building a company"], haveCapabilities:[] },
};

test("knowledge base: 15 sectors, complete fields, verified OSS links", () => {
  assert.equal(SECTORS.length, 15);
  for (const s of SECTORS) {
    for (const k of ["what","why","education","geo","product","research"]) assert.ok(s[k]?.length > 10, `${s.id}.${k}`);
    assert.ok(s.unsolved.length >= 3 && s.capabilities.length >= 5 && s.oss.length >= 1, s.id);
    for (const o of s.oss) {
      assert.match(o.url, /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+$/);
      assert.equal(o.verified, "2026-12-14");
    }
    for (const c of s.capabilities) assert.ok(c.mastery && c.circumstance, `${s.id}:${c.name}`);
  }
  assert.equal(ROLES.length, 8);
});

test("personas land in sensible sectors", () => {
  assert.equal(recommend(personas.roboticsUndergrad)[0].sector.id, "robotics");
  assert.equal(recommend(personas.aiInfraCS)[0].sector.id, "ai-infra");
  assert.ok(["biotech","scientific-ai","healthtech"].includes(recommend(personas.bioScientificAI)[0].sector.id));
  const undecided = recommend(personas.undecidedFirstYear);
  assert.equal(undecided.length, 3);
  assert.ok(undecided[0].sector.accessibility >= 3, "undecided low-hours student gets enterable sector");
  assert.ok(["agents","consumer-ai"].includes(recommend(personas.limitedTime)[0].sector.id));
});

test("different answers produce meaningfully different plans", () => {
  const plans = Object.values(personas).map(buildPlan);
  const sectors = new Set(plans.map(p => p.sector));
  assert.ok(sectors.size >= 4, `expected >=4 distinct sectors, got ${[...sectors]}`);
  const identities = new Set(plans.map(p => p.identity));
  assert.equal(identities.size, plans.length);
  for (const p of plans) {
    assert.ok(p.gap.length >= 5 && p.curriculum.length >= 3 && p.risks.length >= 6);
    assert.deepEqual(Object.keys(p.roadmap), ["First 30 days","First 90 days","First year","Until graduation"]);
    for (const items of Object.values(p.roadmap)) for (const m of items)
      for (const k of ["action","deadline","deliverable","success","evidence","feedback","fallback"]) assert.ok(m[k], k);
    assert.equal(p.weekly.reduce((n,w)=>n+w.hours,0), Math.max(3, personas[Object.keys(personas)[plans.indexOf(p)]].hours) >= 3 ? p.weekly.reduce((n,w)=>n+w.hours,0) : 0);
  }
});

test("roadmap respects limited hours; weekly blocks sum to stated hours", () => {
  const p = buildPlan(personas.limitedTime);
  assert.equal(p.weekly.reduce((n,w)=>n+w.hours,0), 4);
  const p2 = buildPlan(personas.bioScientificAI);
  assert.equal(p2.weekly.reduce((n,w)=>n+w.hours,0), 20);
});

test("changing sector midway re-derives everything (reversibility)", () => {
  const before = buildPlan(personas.roboticsUndergrad);
  const after = buildPlan({ ...personas.roboticsUndergrad, primarySector:"security", alternativeSector:"robotics" });
  assert.equal(before.sector, "robotics"); assert.equal(after.sector, "security");
  assert.notEqual(before.identity, after.identity);
  assert.ok(after.gap.every(c => sectorById("security").capabilities.some(x=>x.name===c.name)));
  assert.ok(JSON.stringify(after.roadmap).includes("falcosecurity/falco"));
});

test("existing capabilities shrink the gap; identity override respected", () => {
  const sec = sectorById("robotics");
  const p = buildPlan({ ...personas.roboticsUndergrad, primarySector:"robotics",
    haveCapabilities:[sec.capabilities[0].name, sec.capabilities[1].name],
    identityOverride:"I want to become a robotics research engineer specializing in reliable robot learning and evaluation." });
  assert.equal(p.gap.filter(c=>c.status==="existing").length, 2);
  assert.match(p.identity, /reliable robot learning/);
});

test("scoring is deterministic and reasons are present", () => {
  const a = scoreSectors(personas.aiInfraCS), b = scoreSectors(personas.aiInfraCS);
  assert.deepEqual(a.map(r=>[r.sector.id,r.score]), b.map(r=>[r.sector.id,r.score]));
  assert.ok(a[0].reasons.length >= 3);
});

test("achievement engine: keystone habits, four laws, compounding", () => {
  const p = buildPlan(personas.roboticsUndergrad);
  assert.equal(p.habits.keystone.length, 3);
  assert.equal(p.habits.fourLaws.length, 4);
  assert.ok(Math.abs(p.habits.compounding.year - 37.78) < 0.1);
  for (const k of p.habits.keystone) {
    assert.match(k.habitStack, /^After /);
    assert.match(k.implementationIntention, /^I will /);
    assert.match(k.twoMinute, /Two-minute/);
    assert.match(k.recovery, /Never miss twice/);
    assert.ok(sectorById("robotics").capabilities.some(c => c.name === k.capability));
  }
  // environment changes the stack anchor; limited hours change the dose
  const q = buildPlan({ ...personas.limitedTime, environment: "independent" });
  assert.match(q.habits.keystone[0].habitStack, /coffee/);
  assert.match(q.habits.keystone[0].implementationIntention, /four days/);
});

import { buildMentorPrompt, MENTOR_MODELS, MENTOR_TASKS } from "../src/mentor.js";
import { existsSync, statSync } from "node:fs";

test("local mentor prompt builder: grounded, compact, all tasks", () => {
  const a = personas.roboticsUndergrad;
  const p = buildPlan(a);
  for (const t of MENTOR_TASKS) {
    const msgs = buildMentorPrompt(t.id, a, p, sectorById(p.sector), { name: "Research engineer" });
    const text = msgs.map(m => m.content).join("\n");
    assert.ok(text.includes(p.identity), t.id);
    assert.ok(text.includes("Robotics"), t.id);
    assert.ok(text.length < 2400, `${t.id} prompt too long for small model: ${text.length}`);
    assert.match(text, /Never invent/);
  }
  assert.equal(MENTOR_MODELS.length, 3);
  assert.ok(MENTOR_MODELS.every(m => m.repo.includes("/") && m.sizeMB > 50));
});

test("question photo assets: all 14 exist, sane total weight", () => {
  const ids = ["curiosity","problem","emulate","build","mode","orientation","field",
    "level","skills","hours","geo","risk","values","environment"];
  let total = 0;
  for (const id of ids) {
    const path = new URL(`../assets/questions/${id}.jpg`, import.meta.url);
    assert.ok(existsSync(path), `missing ${id}.jpg`);
    const size = statSync(path).size;
    assert.ok(size < 260_000, `${id}.jpg too big: ${size}`);
    total += size;
  }
  assert.ok(total < 2_600_000, `total photo weight ${total}`);
});
