import { SECTORS, ROLES, CURIOSITY_TAGS, VALUES, MODES, FIELDS, SKILLS, SOURCES, DATA_VERSION } from "./data.js";
import { scoreSectors, recommend, experimentsFor, buildPlan, sectorById, roleById, identityStatement, capabilityGap } from "./engine.js";

const KEY = "selfpath.v1";
const STAGES = ["Discover yourself","Discover the future","Choose your playing field","Map the industry","Choose your future identity","Invert the problem","Engineer the circumstances","Personal go-to-market","Your curriculum","Execution roadmap","Challenge the plan","Your SelfPath document"];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const $ = (s, el=document) => el.querySelector(s);

let state = load();
function load(){ try { return JSON.parse(localStorage.getItem(KEY)) || fresh(); } catch { return fresh(); } }
function fresh(){ return { view:"home", stage:1, maxStage:1, q:0, answers:{curiosity:[],values:[],skills:[],hours:10,haveCapabilities:[]}, commitments:[], log:[], snapshots:[] }; }
function save(){ localStorage.setItem(KEY, JSON.stringify(state)); }
const A = () => state.answers;
const plan = () => buildPlan(A());
const sector = () => sectorById(plan().sector);
const role = () => roleById(plan().role);

const QUESTIONS = [
  { id:"curiosity", type:"multi", q:"What would you learn if there were no exams?", sub:"Pick everything that genuinely pulls you. This drives sector matching more than your degree does.", options:CURIOSITY_TAGS.map(([v,l])=>[v,l]) },
  { id:"problem", type:"text", q:"What problem would you enjoy thinking about for years?", sub:"One or two sentences. Vague is fine — direction matters more than precision.", ph:"e.g. Why do robots fail outside the lab? How do we prove an AI agent is safe?" },
  { id:"emulate", type:"text", q:"Whose professional life would you like to emulate — and why?", sub:"A person, a role, or a way of working. The 'why' is the data.", ph:"e.g. A research engineer who ships open-source systems people depend on, because…" },
  { id:"build", type:"text", q:"What would you build if you had exceptional technical capabilities?", sub:"No feasibility filter. We'll reverse-engineer the capabilities later.", ph:"e.g. A robot that helps in hospitals; an agent that runs a small business…" },
  { id:"mode", type:"single", q:"Which verb fits you best?", sub:"Discovering, inventing, engineering, operating, or selling. Be honest, not aspirational.", options:MODES.map(m=>[m,m[0].toUpperCase()+m.slice(1)]) },
  { id:"orientation", type:"single", q:"Where do you lean today?", sub:"You can change this. It weights the recommendations, it doesn't lock you.", options:[["research","Research — generate knowledge"],["product","Product — build things people use"],["entrepreneurship","Entrepreneurship — build a company"],["undecided","Undecided — show me options"]] },
  { id:"field", type:"single", q:"What are you studying (or did you study)?", sub:"Starting assumption: possibly in Israel, thinking globally. Career changers welcome.", options:FIELDS.map(f=>[f,f[0].toUpperCase()+f.slice(1)]) },
  { id:"level", type:"single", q:"Where are you in the journey?", sub:"", options:[["first-year","First / second year undergraduate"],["late-undergrad","Later undergraduate"],["graduate","Graduate student"],["career-change","Changing careers"],["working","Working, leveling up"]] },
  { id:"skills", type:"multi", q:"What can you already do, honestly?", sub:"Existing capabilities are starting capital. 'None yet' is a valid, respected answer.", options:SKILLS.map(s=>[s,s]) },
  { id:"hours", type:"range", q:"How many hours a week can you truly protect for this?", sub:"Outside coursework/work. The roadmap scales to this number — lying here breaks the plan, not the system." },
  { id:"geo", type:"single", q:"Geographic flexibility?", sub:"Ambition is not geographically limited. Logistics are.", options:[["stay in Israel","Stay in Israel"],["global / relocate","Relocate globally for the right opportunity"],["remote-first","Remote-first, anywhere"],["undecided","Undecided"]] },
  { id:"risk", type:"single", q:"Tolerance for risk and uncertainty?", sub:"High-barrier fields differentiate more and pay off later. Low-risk paths give faster feedback.", options:[["low","Low — steady, legible progress"],["medium","Medium — calculated bets"],["high","High — swing at hard, scarce things"]] },
  { id:"values", type:"multi", q:"What must your future life contain?", sub:"Pick up to four. These are constraints the plan must respect.", options:VALUES.map(v=>[v,v]), max:4 },
  { id:"environment", type:"single", q:"Your best working environment?", sub:"", options:[["lab","A research lab, deep focus"],["startup","A small startup, high ownership"],["big-tech","A large company, big systems"],["independent","Independent / open source"],["mixed","Mixed — portfolio of contexts"]] },
];

function header(){
  return `<header class="top"><div class="wrap">
    <a class="logo" href="#" data-act="home">Self<span>Path</span></a>
    <nav>
      <button data-act="home" class="${state.view==="home"?"on":""}">Home</button>
      <button data-act="journey" class="${state.view==="journey"?"on":""}">Journey</button>
      <button data-act="os" class="${state.view==="os"?"on":""}">Operating system</button>
      <button data-act="data">Your data</button>
    </nav></div></header>`;
}
function footer(){
  return `<div class="footer"><div class="wrap">
    <p><strong>SelfPath — Engineer Your Future Self.</strong> Don't predict your future. Engineer the circumstances that create it.</p>
    <p>Deterministic rule-based engine (not an LLM) · Knowledge base v${DATA_VERSION} · Your answers stay on this device · <a href="https://github.com/zozo123/self-path">Source on GitHub</a></p>
  </div></div>`;
}

function render(){
  save();
  const app = $("#app");
  app.innerHTML = header() + (state.view==="home" ? home() : state.view==="os" ? osView() : journey()) + footer();
  bind();
  window.scrollTo({top:0});
}

function home(){
  const started = state.maxStage > 1 || (A().curiosity||[]).length;
  const sectors = SECTORS.map(x=>x.name);
  return `<main class="wrap"><section class="hero">
    <div class="kicker rise">SelfPath — Engineer Your Future Self</div>
    <h1 class="rise2">Decide who you<br>want to <em>become.</em><br>Then make it necessary.</h1>
    <svg class="pathline" viewBox="0 0 1000 90" aria-hidden="true">
      <path d="M10 78 C 260 78, 330 18, 560 34 S 880 12, 968 16" fill="none" stroke="#c7ff9f" stroke-width="3" stroke-linecap="round"/>
      <circle cx="10" cy="78" r="6" fill="#555"/><circle cx="972" cy="16" r="9" fill="#c7ff9f"/>
    </svg>
    <p class="lede rise3">Not another career recommendation platform. Discover who you want to become, reverse-engineer that identity, and design the circumstances — environment, commitments, relationships, responsibilities — that make growing into that person unavoidable.</p>
    <div class="row rise3" style="margin-top:30px">
      <button class="btn acc" data-act="start" style="font-size:18px;padding:18px 34px">${started ? "Continue your SelfPath →" : "Begin →"}</button>
      <button class="btn ghost" data-act="demo" style="font-size:18px;padding:18px 30px">See a worked example</button>
    </div>
    <p class="mut small">One question at a time · ~15 minutes · No account · Answers never leave this device</p>

    <div class="ba" aria-label="Before and after: drag to transform">
      <div class="side before"><div class="lbl">Today</div>
        <div class="big">A student.<br>Courses. Hope.</div>
        <ul><li>Education → degree → job search</li><li>Skills collected, proof missing</li><li>Motivation doing the heavy lifting</li></ul></div>
      <div class="side after" id="ba-after"><div class="lbl">In three years</div>
        <div class="big">A person with<br>an <em style="font-family:'Instrument Serif',serif;color:#c7ff9f">identity.</em></div>
        <ul><li>Desired identity → industry → valuable problems</li><li>Circumstances that make capability necessary</li><li>Public proof: users, contributions, results</li></ul></div>
      <input type="range" id="ba-range" min="4" max="96" value="45" aria-label="Drag: today to future self">
    </div>
    <p class="mut small" style="text-align:center">Drag. That's the whole product: engineer the circumstances between those two people.</p>
  </section>

  <div class="marquee" aria-hidden="true"><div>${[...sectors,...sectors].map(n=>`<span><b>·</b>&nbsp; ${esc(n)}</span>`).join("")}</div></div>

  <div class="phases">
    ${[["01","Discover","Who am I? Who do I want to become?"],["02","Choose","Industry, ecosystem, professional identity"],["03","Invert","Reverse-engineer capabilities and proof"],["04","Engineer","Circumstances that make growth necessary"],["05","Execute","Open source, product, research, relationships"],["06","Evolve","Measure, learn, adapt, strengthen identity"]]
      .map(p=>`<div class="phase"><b>${p[0]}</b><strong>${p[1]}</strong><p>${p[2]}</p></div>`).join("")}
  </div>

  <div class="kicker">The achievement engine</div>
  <h2>Systems beat goals.<br>Identity beats <em>both.</em></h2>
  <p class="lede">Built on the mechanism from James Clear's <em>Atomic Habits</em>: every action is a vote for who you're becoming. SelfPath designs the identity and the circumstances; the four laws make showing up automatic.</p>
  <div class="grid2">
    ${[["1 · Make it obvious","A cue, a time, a place, a habit stack. Never a mood."],["2 · Make it attractive","Join the room where your future identity is ordinary."],["3 · Make it easy","Two-minute starters. Master showing up before scaling up."],["4 · Make it satisfying","Identity votes, tracked. Never miss twice."]]
      .map(l=>`<div class="card"><strong>${l[0]}</strong><p class="small mut" style="margin:6px 0 0">${l[1]}</p></div>`).join("")}
  </div>
  <p class="mut small">1% better per day compounds to ~37.8\u00d7 in a year. The plan exists so you survive the valley where effort hasn't paid off yet.</p>
  <div class="kicker" style="margin-top:48px">The differentiation</div>
  <h2>Career planning asks<br>what to <em>learn.</em><br>SelfPath asks who to <em>become.</em></h2>
  <table><tr><th>Conventional career platform</th><th>SelfPath</th></tr>
  ${[["Recommends professions","Helps construct a professional identity"],["Recommends courses","Derives learning from necessary capabilities"],["Matches people with jobs","Helps people become valuable to an industry"],["Sets goals","Engineers circumstances"],["Measures activity","Measures demonstrated achievements"],["Produces recommendations","Produces an executable personal strategy"]]
    .map(r=>`<tr><td class="mut">${r[0]}</td><td><strong>${r[1]}</strong></td></tr>`).join("")}</table>
  <p class="mut">For undergraduates in CS, engineering, math, physics, biology — starting possibly in Israel, thinking globally — and for career changers. Fifteen sectors read as market signals from Y Combinator and Sequoia, Accel, a16z, Khosla, Bessemer, Lightspeed. Every factual claim sourced and dated; nothing fabricated.</p>
  <div class="row" style="margin:34px 0 10px"><button class="btn acc" data-act="start" style="font-size:18px;padding:18px 34px">Engineer your future self →</button></div>
  </main>`;
}

function journey(){
  const s = state.stage, p = plan(), sec = sector();
  const menu = `<details class="chaptermenu"><summary>Chapters ☰</summary><div class="menu">
    ${STAGES.map((t,i)=>`<button data-stage="${i+1}" class="${s===i+1?"on":i+1<state.maxStage?"done":""}" ${i+1>state.maxStage?"disabled":""}><span class="n">${String(i+1).padStart(2,"0")}</span>${t}</button>`).join("")}
  </div></details>`;
  const identity = (A().curiosity||[]).length
    ? `<div class="identitybanner"><div class="small">Identity forming · ${esc(sec.name)} · ${esc(role().name)} · ${A().hours||10}h/week</div>
       <div style="margin-top:5px">${esc(identityStatement(A(), sec, role()))}</div></div>` : "";
  let action;
  if (s===1) {
    action = state.q < QUESTIONS.length-1
      ? `${state.q>0?`<button class="btn ghost back" data-act="qprev">←</button>`:""}<button class="btn acc next" data-act="qnext">Next question →</button>`
      : `<button class="btn ghost back" data-act="qprev">←</button><button class="btn acc next" data-act="next">See the future you're choosing among →</button>`;
  } else if (s<12) {
    action = `<button class="btn ghost back" data-act="prev">← Back</button><button class="btn acc next" data-act="next">Next: ${STAGES[s]} →</button>`;
  } else {
    action = `<button class="btn ghost back" data-act="prev">← Back</button><button class="btn acc next" data-act="os">Open your operating system →</button>`;
  }
  return `<main>
    <div class="progresswrap"><div class="narrow">
      <div class="progressmeta">
        <div><span class="kicker">Stage ${s} of 12</span> <strong style="margin-left:8px">${STAGES[s-1]}</strong></div>
        ${menu}
      </div>
      <div class="progress"><i style="width:${s/12*100}%"></i></div>
      ${identity}
    </div></div>
    <section class="narrow stagebody rise">${stageBody(s,p,sec)}</section>
    <div class="actionbar"><div class="narrow">${action}</div></div>
  </main>`;
}

function stageBody(s,p,sec){
  return [null,stage1,stage2,stage3,stage4,stage5,stage6,stage7,stage8,stage9,stage10,stage11,stage12][s](p,sec);
}

/* ---------- Stage 1 ---------- */
function stage1(){
  const q = QUESTIONS[state.q] || QUESTIONS[0], a = A(), val = a[q.id];
  let input = "";
  if (q.type==="multi"||q.type==="single"){
    input = `<div class="chips">${q.options.map(([v,l])=>{
      const on = q.type==="multi" ? (val||[]).includes(v) : val===v;
      return `<button class="chip ${on?"on":""}" data-q="${q.id}" data-v="${esc(v)}" data-type="${q.type}" ${q.max?`data-max="${q.max}"`:""} aria-pressed="${on}">${esc(l)}</button>`;
    }).join("")}</div>`;
  } else if (q.type==="text"){
    input = `<textarea id="qtext" placeholder="${esc(q.ph||"")}" aria-label="${esc(q.q)}">${esc(val||"")}</textarea>`;
  } else if (q.type==="range"){
    input = `<div style="font-size:44px;font-weight:750">${val||10}<span class="mut" style="font-size:18px"> hours / week</span></div>
      <input type="range" id="qrange" min="2" max="40" step="1" value="${val||10}" aria-label="Hours per week">`;
  }
  const adaptive = adaptiveNote();
  return `<div class="kicker">Stage 1 · Discover yourself · Question ${state.q+1} of ${QUESTIONS.length}</div>
    <div class="q">${q.q}</div><p class="mut">${q.sub}</p>${adaptive}${input}
    <p class="mut small" style="margin-top:16px">You don't need to know what you want yet. Uncertainty is data — the system designs experiments for it in Stage 3. Every answer changes what comes next; go back and change anything, anytime.</p>`;
}
function adaptiveNote(){
  const a=A();
  if (state.q===4 && a.problem) return `<div class="note">You said you'd think for years about: “${esc(a.problem)}”. Now — how do you want to work on it?</div>`;
  if (state.q===8 && a.field==="biology") return `<div class="note">Biology + computation is one of the scarcest combinations in the market right now. Your existing skills decide how fast you can enter scientific AI and biotech.</div>`;
  if (state.q===9 && a.level==="first-year") return `<div class="note">Early is an advantage: small weekly hours, compounded over years, beat late intensity. Be realistic, not heroic.</div>`;
  return "";
}

/* ---------- Stage 2 ---------- */
function stage2(){
  const scored = scoreSectors(A());
  const top = new Set(scored.slice(0,3).map(r=>r.sector.id));
  return `<div class="kicker">Stage 2 · Discover the future</div>
  <h2>Where the world is being rebuilt</h2>
  <p class="lede">Fifteen sectors, read as market signals — Y Combinator batches and early-stage activity at Sequoia, Accel, a16z, Khosla, Bessemer, Lightspeed — not as hype. Your top matches are marked. Open any sector.</p>
  ${SECTORS.map(s=>`<div class="card ${top.has(s.id)?"sel":""}">
    <div class="row"><strong style="font-size:18px">${s.name}</strong>${top.has(s.id)?`<span class="tag">matches you</span>`:""}
    <span class="mut small">barrier ${"●".repeat(s.barrier)}${"○".repeat(5-s.barrier)} · undergraduate access ${"●".repeat(s.accessibility)}${"○".repeat(5-s.accessibility)}</span></div>
    <p style="margin:6px 0">${s.tagline}</p>
    <details><summary style="cursor:pointer;color:var(--acc);font-weight:600">What it is, why it matters, what's unsolved</summary>
      <p><strong>What:</strong> ${s.what}</p><p><strong>Why it matters:</strong> ${s.why}</p>
      <p><strong>Unsolved:</strong></p><ul>${s.unsolved.map(u=>`<li>${u}</li>`).join("")}</ul>
      <p><strong>Enablers:</strong> ${s.enablers.join(" · ")}</p>
      <p><strong>Representative companies:</strong> ${s.companies.join(", ")} · <strong>Startups:</strong> ${s.startups.join(", ")}</p>
      <p><strong>Investors active here:</strong> ${s.investors.join(", ")} · <strong>Careers:</strong> ${s.careers.join(", ")}</p>
      <p><strong>Education:</strong> ${s.education}</p><p><strong>Geography:</strong> ${s.geo}</p>
      <p class="mut small">Representative examples, not funding claims. Sources & verification dates in Stage 12.</p>
    </details></div>`).join("")}`;
}

/* ---------- Stage 3 ---------- */
function stage3(p){
  const recs = recommend(A()), a=A();
  const rows = scoreSectors(A());
  const max = Math.max(...rows.map(r=>r.score),1);
  return `<div class="kicker">Stage 3 · Choose your playing field</div>
  <h2>Three candidate industries, with reasons</h2>
  <p class="mut">Scored from your answers: curiosity, working mode, field, strengths, hours, risk, values, geography, orientation. Change an answer in Stage 1 and this re-ranks. The decision is explicitly reversible — you are choosing a first playing field, not a life sentence.</p>
  <div class="grid3">${recs.map((r,i)=>`<div class="card ${a.primarySector===r.sector.id||(!a.primarySector&&i===0)?"sel":""}">
    <div class="small mut">#${i+1} · score ${r.score}</div><h3 style="margin:4px 0">${r.sector.name}</h3>
    <p class="small">${r.sector.tagline}</p>
    <ul class="small">${r.reasons.slice(0,4).map(x=>`<li>${esc(x)}</li>`).join("")}</ul>
    <div class="row"><button class="btn ${a.primarySector===r.sector.id?"acc":"ghost"}" data-pick-primary="${r.sector.id}">Primary</button>
    <button class="btn ghost" data-pick-alt="${r.sector.id}">Alternative</button></div></div>`).join("")}</div>
  <h3>Comparison matrix — all fifteen</h3>
  <div style="overflow-x:auto"><table><tr><th>Sector</th><th>Fit for you</th><th>Barrier</th><th>Undergrad access</th><th>Transferable skills</th><th></th></tr>
  ${rows.map(r=>`<tr><td><strong>${r.sector.name}</strong></td>
    <td><div class="bar"><i style="width:${Math.max(4,r.score/max*100)}%"></i></div><span class="small mut">${r.score}</span></td>
    <td>${r.sector.barrier}/5</td><td>${r.sector.accessibility}/5</td>
    <td class="small">${r.sector.transferable.join(", ")}</td>
    <td><button class="chip" data-pick-primary="${r.sector.id}">Choose</button></td></tr>`).join("")}</table></div>
  <h3>Uncertain? Run experiments before choosing</h3>
  <p class="mut">Three small, practical tests of the actual work in <strong>${esc(sector().name)}</strong> — cheaper than a semester of guessing:</p>
  ${experimentsFor(sector()).map((e,i)=>`<div class="card"><strong>Experiment ${i+1} — ${esc(e.title)}</strong><p>${esc(e.detail)}</p><p class="small mut">Deliverable: ${esc(e.deliverable)}</p></div>`).join("")}
  <div class="note">Primary: <strong>${esc(sector().name)}</strong> · Alternative: <strong>${esc(sectorById(p.alternative).name)}</strong>. Reversible at any time — Stage 11 stress-tests both.</div>`;
}

/* ---------- Stage 4 ---------- */
function ecosystemGraph(sec){
  const groups = [
    ["Companies", sec.companies.slice(0,3)], ["Startups", sec.startups.slice(0,3)],
    ["Investors", sec.investors.slice(0,2)], ["Labs / universities", sec.labs.slice(0,2)],
    ["Open source", sec.oss.map(o=>o.handle)], ["Communities", sec.communities.slice(0,2)],
    ["Conferences", sec.conferences.slice(0,2)], ["Customers", sec.customers.slice(0,2)],
  ];
  const W=760,H=520,cx=W/2,cy=H/2;
  let nodes="",edges="";
  groups.forEach(([g,items],gi)=>{
    const ang = gi/groups.length*Math.PI*2 - Math.PI/2;
    const gx = cx+Math.cos(ang)*250, gy = cy+Math.sin(ang)*185;
    edges += `<line x1="${cx}" y1="${cy}" x2="${gx}" y2="${gy}" stroke="#333"/>`;
    nodes += `<g class="node" data-eco="${esc(g)}"><circle cx="${gx}" cy="${gy}" r="34" fill="#161616" stroke="#444"/>
      <text x="${gx}" y="${gy+4}" text-anchor="middle" font-size="10.5" font-weight="700">${esc(g==="Open source"?"Open source":g==="Labs / universities"?"Labs":g.split(" ")[0])}</text></g>`;
    items.forEach((it,ii)=>{
      const a2 = ang + (ii-(items.length-1)/2)*0.34;
      const x = cx+Math.cos(a2)*318, y = cy+Math.sin(a2)*238;
      edges += `<line x1="${gx}" y1="${gy}" x2="${x}" y2="${y}" stroke="#2a2a2a"/>`;
      nodes += `<g class="node" data-eco="${esc(g)}: ${esc(it)}"><circle cx="${x}" cy="${y}" r="5" fill="#c7ff9f"/>
        <text x="${x}" y="${y-10}" text-anchor="middle" font-size="10">${esc(it.length>26?it.slice(0,25)+"…":it)}</text></g>`;
    });
  });
  return `<svg class="graph" viewBox="0 0 ${W} ${H}" role="img" aria-label="Ecosystem map for ${esc(sec.name)}">${edges}
    <circle cx="${cx}" cy="${cy}" r="52" fill="#c7ff9f"/><text x="${cx}" y="${cy-2}" text-anchor="middle" fill="#0c1a05" font-size="12" font-weight="700">${esc(sec.name.split(" ")[0])}</text>
    <text x="${cx}" y="${cy+14}" text-anchor="middle" fill="#33511f" font-size="10">you enter here</text>${nodes}</svg>
    <p class="mut small" id="eco-detail">Tap any node: why it matters to you, specifically.</p>`;
}
function stage4(p,sec){
  return `<div class="kicker">Stage 4 · Map the industry</div>
  <h2>The ${esc(sec.name)} ecosystem, around you</h2>
  <p class="mut">Every entity below is relevant for a reason: companies define the bar, startups define the frontier, investors signal where capital believes, labs produce the knowledge, open source is your entry ticket, customers are who ultimately pays.</p>
  ${ecosystemGraph(sec)}
  <div class="grid2">
    <div class="card"><h3 style="margin-top:0">Foundational technologies & papers</h3><ul>${sec.papers.map(x=>`<li>${esc(x)}</li>`).join("")}</ul>
    <p class="small mut">Read these to speak the field's language. Reproduce one in your first year.</p></div>
    <div class="card"><h3 style="margin-top:0">Unsolved problems = your opportunity</h3><ul>${sec.unsolved.map(x=>`<li>${esc(x)}</li>`).join("")}</ul>
    <p class="small mut">Careers are made on unsolved problems, not on saturated ones.</p></div>
  </div>
  <table><tr><th>Entity type</th><th>Who</th><th>Why it matters to you</th></tr>
  ${[["Established companies",sec.companies,"They set the quality bar and hire at scale; their engineering blogs are free curriculum."],
     ["Early-stage startups",sec.startups,"Frontier problems, small teams, real ownership for juniors who prove capability."],
     ["Investors",sec.investors,"Market signal: where informed capital expects value. Read their theses."],
     ["Labs / universities",sec.labs,"Where the knowledge is produced; collaboration and grad-school routes."],
     ["Open-source projects",sec.oss.map(o=>o.handle),"Your permissionless entry: public proof of capability."],
     ["Communities",sec.communities,"Relationships through useful work, not networking theater."],
     ["Conferences",sec.conferences,"Deadlines that force finished work; rooms where the field gathers."],
     ["Customers",sec.customers,"Who pays. Every career strategy ends at someone's budget."]]
    .map(r=>`<tr><td><strong>${r[0]}</strong></td><td>${esc(r[1].join(", "))}</td><td>${r[2]}</td></tr>`).join("")}</table>`;
}

/* ---------- Stage 5 ---------- */
function stage5(p,sec){
  const a=A();
  return `<div class="kicker">Stage 5 · Choose your future identity</div>
  <h2>An industry is not a profession.<br>Who do you want to become in three years?</h2>
  <div class="grid2">${ROLES.map(r=>`<div class="card ${(a.role||p.role)===r.id?"sel":""}">
    <strong>${r.name}</strong>${r.modes.includes(a.mode)?` <span class="tag">fits “${esc(a.mode)}”</span>`:""}
    <p class="small">In ${esc(sec.name)}: to ${esc(r.identity.replace("{sector}",sec.name.toLowerCase()))}.</p>
    <p class="small mut">Proof that convinces: ${r.proof.join(" · ")}</p>
    <button class="btn ${(a.role||p.role)===r.id?"acc":"ghost"}" data-pick-role="${r.id}">Become this</button></div>`).join("")}</div>
  <h3>Your identity statement</h3>
  <div class="note" style="font-size:18px">${esc(p.identity)}</div>
  <label class="small mut">Make it yours (optional override — precise beats poetic):</label>
  <textarea id="identity-override" placeholder="I want to become a… specializing in…, capable of…">${esc(a.identityOverride||"")}</textarea>
  <p class="mut small">Explore multiple identities freely — switching role re-derives capabilities, circumstances, and roadmap everywhere downstream.</p>`;
}

/* ---------- Stage 6 ---------- */
function stage6(p,sec){
  const gap = capabilityGap(A(),sec);
  const layers=[1,2,3,4,5];
  const W=760,colW=W/5; let nodes="",edges="";
  const pos={};
  layers.forEach(L=>{
    const items=gap.filter(c=>c.layer===L);
    items.forEach((c,i)=>{ pos[c.name]=[colW*(L-0.5), 70+i*86]; });
  });
  gap.forEach(c=>{
    if(c.prereq&&pos[c.prereq]){const [x1,y1]=pos[c.prereq],[x2,y2]=pos[c.name];
      edges+=`<path d="M${x1+58},${y1} C ${x1+95},${y1} ${x2-95},${y2} ${x2-58},${y2}" fill="none" stroke="#444" marker-end="url(#arr)"/>`;}
  });
  gap.forEach(c=>{const [x,y]=pos[c.name];
    nodes+=`<g><rect x="${x-58}" y="${y-26}" width="116" height="52" rx="10" fill="${c.status==="existing"?"#1d2f13":"#161616"}" stroke="${c.status==="existing"?"#c7ff9f":"#3a3a3a"}"/>
    <foreignObject x="${x-54}" y="${y-23}" width="108" height="46"><div xmlns="http://www.w3.org/1999/xhtml" style="font-size:10px;line-height:1.25;text-align:center;color:#e8e8e2">${esc(c.name)}</div></foreignObject></g>`;});
  const H=Math.max(220,...layers.map(L=>70+gap.filter(c=>c.layer===L).length*86));
  return `<div class="kicker">Stage 6 · Invert the problem</div>
  <h2>Reason backward from the person</h2>
  <ol>
    <li><strong>What convinces an exceptional company or lab?</strong> ${role().proof.join("; ")}.</li>
    <li><strong>What achievements demonstrate it?</strong> Public, measured, reproducible work — not course certificates.</li>
    <li><strong>What capabilities produce those?</strong> The graph below.</li>
    <li><strong>What foundations support them?</strong> Layers 1–2. Skipping them is borrowing against your future.</li>
    <li><strong>What responsibilities force them?</strong> Stage 7 — the heart of SelfPath.</li>
    <li><strong>What circumstances can you create today?</strong> Also Stage 7, with dates.</li>
  </ol>
  <p class="mut">Mark what you already have. Honest marking makes the gap — and therefore the plan — real. Completing a course is not acquiring a capability; the mastery test is.</p>
  <svg class="graph" viewBox="0 0 ${W} ${H}" role="img" aria-label="Capability dependency graph">
    <defs><marker id="arr" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto"><path d="M0,0 L7,3.5 L0,7" fill="#666"/></marker></defs>
    ${layers.map(L=>`<text x="${colW*(L-0.5)}" y="26" text-anchor="middle" font-size="11" font-weight="700" fill="#a3a3a3">LAYER ${L}</text>`).join("")}
    ${edges}${nodes}</svg>
  ${gap.map(c=>`<div class="check"><input type="checkbox" data-cap="${esc(c.name)}" ${c.status==="existing"?"checked":""} aria-label="I already have: ${esc(c.name)}">
    <div><strong>${esc(c.name)}</strong> <span class="tag ${c.status==="existing"?"":"grey"}">${c.status}</span>
    <span class="tag grey">${c.kind}</span>${c.demonstrable?`<span class="tag grey">publicly demonstrable</span>`:""}
    <div class="small mut">Prerequisite: ${esc(c.prereq||"none")} · Mastery test: ${esc(c.mastery)}</div></div></div>`).join("")}`;
}

/* ---------- Stage 7 ---------- */
function stage7(p,sec){
  const missing = p.gap.filter(c=>c.status==="missing");
  const chain=["Future identity","Designed circumstances","Real responsibilities","Necessary capabilities","Demonstrable achievements","Actual identity"];
  return `<div class="kicker">Stage 7 · Engineer the circumstances</div>
  <h2>The most important stage in SelfPath</h2>
  <p class="lede">Willpower is a bad operating system. Circumstances are a good one. For every capability you need, design a real-world situation where developing it becomes <em>necessary</em> — because someone depends on you, a date is public, or feedback is unavoidable.</p>
  <svg class="graph" viewBox="0 0 760 120" role="img" aria-label="Circumstance chain">
    ${chain.map((c,i)=>{const x=18+i*124;return `${i?`<path d="M${x-14},60 L${x-2},60" stroke="#c7ff9f" stroke-width="2" marker-end="url(#a2)"/>`:""}
      <rect x="${x}" y="32" width="112" height="56" rx="11" fill="${i===0||i===5?"#c7ff9f":"#161616"}" stroke="#3a3a3a"/>
      <foreignObject x="${x+5}" y="38" width="102" height="44"><div xmlns="http://www.w3.org/1999/xhtml" style="font-size:10.5px;line-height:1.25;text-align:center;color:${i===0||i===5?"#0c1a05":"#e8e8e2"}">${c}</div></foreignObject>`;}).join("")}
    <defs><marker id="a2" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto"><path d="M0,0 L7,3.5 L0,7" fill="#c7ff9f"/></marker></defs></svg>
  <h3>Circumstance Designer — one per missing capability</h3>
  ${missing.length?missing.map(c=>`<div class="card">
    <div class="small mut">DESIRED CAPABILITY</div><strong>${esc(c.name)}</strong>
    <div class="small mut" style="margin-top:8px">CIRCUMSTANCE THAT MAKES IT NECESSARY</div>
    <p style="margin:4px 0">${esc(c.circumstance)}</p>
    <p class="small mut">Mastery evidence: ${esc(c.mastery)}</p>
    <button class="btn ghost" data-commit="${esc(c.name)}" data-circ="${esc(c.circumstance)}">Commit to this circumstance</button></div>`).join("")
    :`<div class="note">You marked every capability as existing. Either you're ready — go prove it in Stage 8 — or revisit Stage 6 with more honesty.</div>`}
  ${achievementEngine(p,sec)}
  <h3>Design your own commitment</h3>
  <div class="card">
    <label class="small mut">Circumstance (environment, people, community)</label><input type="text" id="cm-circ" placeholder="e.g. Join the lab's weekly meeting; own their data pipeline">
    <label class="small mut">Responsibility (what others depend on)</label><input type="text" id="cm-resp" placeholder="e.g. The pipeline runs every Monday; failures page me">
    <label class="small mut">Deadline</label><input type="date" id="cm-date">
    <label class="small mut">Accountability & feedback (who tells you the truth, how often)</label><input type="text" id="cm-acc" placeholder="e.g. Lab PI reviews output weekly; users file issues">
    <div class="check"><input type="checkbox" id="cm-healthy"><div class="small"><strong>Healthy accountability check:</strong> achievable within my ${A().hours||10}h/week, ethical (no fake users or metrics), and reversible if circumstances change. Pressure that fails these tests is artificial — redesign it.</div></div>
    <button class="btn acc" data-act="add-commitment">Add commitment</button>
  </div>
  ${state.commitments.length?`<h3>Your commitments</h3>${state.commitments.map((c,i)=>`<div class="check">
    <input type="checkbox" data-commit-done="${i}" ${c.done?"checked":""} aria-label="Mark commitment done">
    <div><strong>${esc(c.circumstance)}</strong>${c.capability?` <span class="tag">${esc(c.capability)}</span>`:""}
    <div class="small mut">${esc(c.responsibility||"")}${c.deadline?` · by ${esc(c.deadline)}`:""}${c.accountability?` · feedback: ${esc(c.accountability)}`:""}</div></div></div>`).join("")}`:""}`;
}

/* ---------- Achievement engine (Atomic Habits mechanism) ---------- */
function compoundingChart(){
  const W=760,H=240,pts=[];
  for(let d=0;d<=365;d+=5){ const x=50+d/365*(W-90), y=H-36-Math.pow(1.01,d)/37.8*(H-70); pts.push(`${x.toFixed(0)},${y.toFixed(0)}`); }
  return `<svg class="graph" viewBox="0 0 ${W} ${H}" role="img" aria-label="1 percent better every day compounds to about 37.8 times in a year">
    <line x1="50" y1="${H-36}" x2="${W-40}" y2="${H-36}" stroke="#333"/>
    <line x1="50" y1="${H-36}" x2="${W-40}" y2="46" stroke="#555" stroke-dasharray="5 6"/>
    <text x="${W-46}" y="40" text-anchor="end" font-size="12" fill="#a3a3a3">what you expect (linear)</text>
    <polyline points="${pts.join(" ")}" fill="none" stroke="#c7ff9f" stroke-width="3" stroke-linecap="round"/>
    <text x="58" y="${H-58}" font-size="12" fill="#a3a3a3">the valley: effort in, results lag</text>
    <text x="${W-46}" y="${H-120}" text-anchor="end" font-size="13" font-weight="700" fill="#c7ff9f">1.01^365 \u2248 37.8\u00d7</text>
    <text x="50" y="${H-12}" font-size="11" fill="#777">day 0</text>
    <text x="${W-40}" y="${H-12}" text-anchor="end" font-size="11" fill="#777">day 365</text></svg>`;
}
function achievementEngine(p,sec){
  const h=p.habits;
  return `<h3 style="font-size:30px;letter-spacing:-.02em;margin-top:52px">The achievement engine</h3>
  <p class="lede">Circumstances decide <em>what</em> becomes necessary. Habits decide whether you show up daily until it compounds. This is the mechanism from James Clear's <em>Atomic Habits</em> — identity-based habits — wired into your plan.</p>
  <div class="note">${esc(h.principle)}</div>
  ${compoundingChart()}
  <p class="mut small">${esc(h.compounding.note)}</p>
  <div class="grid2">${h.fourLaws.map((l,i)=>`<div class="card">
    <div class="small" style="color:var(--lime);font-weight:700;letter-spacing:.12em">LAW ${i+1} · ${esc(l.stage.toUpperCase())}</div>
    <h3 style="margin:6px 0">${esc(l.law)}</h3><p class="small" style="margin:0">${esc(l.selfpath)}</p></div>`).join("")}</div>
  <p class="mut small">${esc(h.inverse)}</p>
  <h3>Your three keystone habits</h3>
  <p class="mut">One per missing capability that matters most. Each is a daily vote for the identity — small, obvious, easy, satisfying.</p>
  ${h.keystone.map((k,i)=>`<div class="card">
    <div class="row"><strong style="font-size:18px">${i+1}. ${esc(k.capability)}</strong><span class="tag">identity vote</span></div>
    <p class="small" style="margin:10px 0 4px"><strong>Vote:</strong> ${esc(k.identityVote)}</p>
    <p class="small" style="margin:4px 0"><strong>Implementation intention:</strong> ${esc(k.implementationIntention)}</p>
    <p class="small" style="margin:4px 0"><strong>Habit stack:</strong> ${esc(k.habitStack)}</p>
    <p class="small" style="margin:4px 0"><strong>Make it easy:</strong> ${esc(k.twoMinute)}</p>
    <p class="small" style="margin:4px 0"><strong>Environment:</strong> ${esc(k.environment)}</p>
    <p class="small" style="margin:4px 0"><strong>Reward:</strong> ${esc(k.reward)} <strong>Recovery:</strong> ${esc(k.recovery)}</p>
  </div>`).join("")}
  <div class="note">${esc(h.weeklyReview)}</div>
  <p class="mut small">Sources, paraphrased with attribution — read the originals: ${h.sources.map(esc).join(" · ")}</p>`;
}

/* ---------- Stage 8 ---------- */
function stage8(p,sec){
  const tab = state.routeTab||"oss";
  const tabs=[["oss","A · Open source"],["product","B · Build a product"],["research","C · Research"],["ecosystem","D · Ecosystem"]];
  let body="";
  if(tab==="oss") body = `<p class="mut">Verified repositories (identity + activity checked ${"2026-12-14"} against the GitHub API). Meaningful contributions over star counts. No invented issues, no guaranteed acceptance — maintainers owe you nothing; earn review with small, tested, well-described changes.</p>
    ${sec.oss.map(o=>`<div class="card"><div class="row"><a href="${o.url}" target="_blank" rel="noopener"><strong>${o.handle}</strong></a>
      <span class="tag grey">difficulty: ${o.difficulty}</span><span class="tag grey">verified ${o.verified}</span></div>
      <p>${o.purpose}. Required knowledge: ${sec.capabilities.slice(1,4).map(c=>c.name.toLowerCase()).join(", ")}.</p>
      <p class="small"><strong>Start:</strong> ${o.start} · <a href="${o.contributing}" target="_blank" rel="noopener">Contribution guidelines</a> (read before your first PR; if the link 404s, check the repo root — guidelines move).</p>
      <p class="small mut"><strong>Progression:</strong> user → reproducer of issues → small tested fix → regular reviewer of others' PRs → trusted contributor. The last step is reputation, and reputation is the asset.</p></div>`).join("")}`;
  if(tab==="product") body = `<div class="card"><h3 style="margin-top:0">Flagship project</h3>
    <p><strong>Problem:</strong> ${esc(sec.unsolved[0])} — for ${esc(sec.customers[0].toLowerCase())}.</p>
    <p><strong>Build:</strong> ${esc(sec.product)}</p>
    <p><strong>Your unfair input:</strong> ${A().build?`you said you'd build “${esc(A().build)}” — bend the flagship toward that.`:"your curiosity and constraints, from Stage 1."}</p>
    <table><tr><th>Element</th><th>Design</th></tr>
    ${[["Target users",sec.customers.join("; ")+" — start with exactly one team/person"],
       ["MVP","The smallest version one real user depends on weekly. No accounts, no settings page, no admin panel."],
       ["Architecture","Boring technology you can operate alone; the novelty budget goes to the core problem."],
       ["Required capabilities",sec.capabilities.slice(2,5).map(c=>c.name).join("; ")],
       ["Milestones","Week 2: ugly working core · Week 6: one external user · Week 12: retention/feedback evidence"],
       ["Deployment","Public URL from day one; uptime is part of the curriculum."],
       ["User acquisition","Direct outreach to ten named people; community posts with measured results, not announcements."],
       ["Evaluation metrics","Weekly active real users, task success rate, one quality number you publish."]]
      .map(r=>`<tr><td><strong>${r[0]}</strong></td><td>${esc(r[1])}</td></tr>`).join("")}</table>
    <p class="mut small">The product's real function: it creates a situation where you are responsible for delivering real value. That responsibility is the teacher.</p></div>`;
  if(tab==="research") body = `<div class="card"><h3 style="margin-top:0">Research direction</h3>
    <p><strong>Question:</strong> ${esc(sec.research)}</p>
    <table><tr><th>Element</th><th>Design</th></tr>
    ${[["Foundational papers",sec.papers.join("; ")],
       ["Hypothesis","State it so it can be wrong. Write it down before running anything."],
       ["Baseline","The strongest simple method. Beating a weak baseline proves nothing."],
       ["Methodology","Reproduce first, vary one thing, measure with uncertainty."],
       ["Data","Public datasets / open benchmarks wherever possible — reproducibility is credibility."],
       ["Evaluation","Pre-registered metric + subgroup/failure analysis."],
       ["Reproducibility","One command reruns everything; seeds, versions, and data provenance recorded."],
       ["Collaborators",sec.labs.join("; ")+" — approach with a reproduced result, not a request."],
       ["Venues",sec.conferences.join("; ")+" — workshops first; deadlines force finished work."]]
      .map(r=>`<tr><td><strong>${r[0]}</strong></td><td>${esc(r[1])}</td></tr>`).join("")}</table>
    <p class="mut small">Goal: generate knowledge, not merely consume it.</p></div>`;
  if(tab==="ecosystem") body = `<div class="card"><h3 style="margin-top:0">Become a participant, not a spectator</h3>
    <table><tr><th>Route</th><th>Where</th><th>How (useful work first)</th></tr>
    ${[["Research labs",sec.labs.join("; "),"Reproduce a lab's paper, send the artifact with one good question."],
       ["Startups to follow",sec.startups.join("; "),"Follow their engineering output; build the thing adjacent to their roadmap."],
       ["Communities",sec.communities.join("; "),"Answer questions, review PRs, write the missing tutorial."],
       ["Working groups / OSS",sec.oss.map(o=>o.handle).join("; "),"Small tested contributions, consistently, for months."],
       ["Mentorship","International programs (e.g. Google Summer of Code, Outreachy, lab internships)","Apply with public evidence attached."],
       ["Hackathons & conferences",sec.conferences.join("; "),"Submit work; a deadline with reviewers beats a private goal."],
       ["Internships",sec.companies.join("; ")+" and startups above","Your portfolio links go in the application, above the CV."],
       ["Outreach","Named practitioners in "+sec.name,"One specific, evidence-backed message. Never 'pick your brain'."]]
      .map(r=>`<tr><td><strong>${r[0]}</strong></td><td>${esc(r[1])}</td><td>${esc(r[2])}</td></tr>`).join("")}</table>
    <p class="mut small">Relationships through useful work rather than generic networking. All four routes unify around one specialization: ${esc(p.identity)}</p></div>`;
  return `<div class="kicker">Stage 8 · Personal go-to-market</div>
  <h2>Enter the industry, don't just study it</h2>
  <p class="mut">Four complementary routes, one coherent specialization. Run them in parallel at low intensity rather than sequentially at high intensity.</p>
  <div class="tabs">${tabs.map(([id,l])=>`<button data-route="${id}" class="${tab===id?"on":""}">${l}</button>`).join("")}</div>${body}`;
}

/* ---------- Stage 9 ---------- */
function stage9(p,sec){
  return `<div class="kicker">Stage 9 · Your curriculum</div>
  <h2>Learning, derived from necessity</h2>
  <p class="mut">Reverse-engineered from your identity, in five layers. Every item connects to a responsibility or objective — if a course doesn't serve a circumstance, it waits.</p>
  ${p.curriculum.map(l=>`<h3>Layer ${l.layer} — ${l.name}</h3>
    ${l.items.map(it=>`<div class="card"><strong>${esc(it.capability)}</strong> <span class="tag ${it.status==="existing"?"":"grey"}">${it.status}</span>
      <p class="small"><strong>Why:</strong> ${esc(it.why)}<br>
      <strong>Prerequisite:</strong> ${esc(it.prereq)} · <strong>Resources:</strong> ${esc(it.resources.join(" · "))}<br>
      <strong>Exercise / circumstance:</strong> ${esc(it.exercise)}<br>
      <strong>Mastery, measurably:</strong> ${esc(it.mastery)}</p></div>`).join("")}`).join("")}`;
}

/* ---------- Stage 10 ---------- */
function stage10(p,sec){
  return `<div class="kicker">Stage 10 · Execution roadmap</div>
  <h2>Four nested plans, scaled to ${A().hours||10}h/week</h2>
  <p class="mut">Workload adapts to your stated hours${A().level?`, your stage (${esc(A().level)})`:""} and constraints. Every milestone carries its own evidence and fallback.</p>
  ${Object.entries(p.roadmap).map(([horizon,items])=>`<h3>${horizon}</h3>
    <div style="overflow-x:auto"><table><tr><th>Action</th><th>Deadline</th><th>Deliverable</th><th>Success =</th><th>Evidence</th><th>Feedback</th><th>If it fails</th></tr>
    ${items.map(m=>`<tr><td><strong>${esc(m.action)}</strong><div class="small mut">Capabilities: ${esc(m.caps.join(", "))} · Depends on: ${esc(m.dep)}</div></td>
      <td>${esc(m.deadline)}</td><td>${esc(m.deliverable)}</td><td>${esc(m.success)}</td><td>${esc(m.evidence)}</td><td>${esc(m.feedback)}</td><td>${esc(m.fallback)}</td></tr>`).join("")}
    </table></div>`).join("")}
  <h3>Weekly operating schedule</h3>
  <table><tr><th>Block</th><th>Hours</th><th>Why</th></tr>
  ${p.weekly.map(w=>`<tr><td><strong>${w.block}</strong></td><td>${w.hours}h</td><td>${w.note}</td></tr>`).join("")}</table>`;
}

/* ---------- Stage 11 ---------- */
function stage11(p,sec){
  return `<div class="kicker">Stage 11 · Challenge the plan</div>
  <h2>Stress test before you commit</h2>
  <p class="mut">A plan that only works if everything goes right is a wish. Each risk below gets a mitigation that preserves optionality without eliminating focus.</p>
  ${p.risks.map(r=>`<div class="card"><div class="row"><strong>${esc(r.risk)}</strong><span class="tag grey">severity: ${esc(r.severity)}</span></div>
    <p class="small" style="margin:6px 0 0"><strong>Mitigation:</strong> ${esc(r.mitigation)}</p></div>`).join("")}
  <h3>Transferable core — valuable in every future</h3>
  <p>${sec.transferable.map(t=>`<span class="tag">${esc(t)}</span>`).join("")}
  <span class="tag">${esc(sectorById(p.alternative).name)} (alternative)</span></p>
  <div class="note">Focus with a fallback: primary <strong>${esc(sec.name)}</strong>, alternative <strong>${esc(sectorById(p.alternative).name)}</strong>, shared transferable core above. Review quarterly (operating system); switch on evidence, not on mood.</div>`;
}

/* ---------- Stage 12 ---------- */
function stage12(p,sec){
  return `<div class="kicker">Stage 12 · Your SelfPath document</div>
  <h2>My SelfPath — Engineering My Future Self</h2>
  <p class="lede">${esc(p.identity)}</p>
  <div class="grid3">
    <div class="card"><div class="small mut">PRIMARY SECTOR</div><strong>${esc(sec.name)}</strong><p class="small">${esc(sec.tagline)}</p></div>
    <div class="card"><div class="small mut">ALTERNATIVE</div><strong>${esc(sectorById(p.alternative).name)}</strong><p class="small">Kept warm, explicitly reversible.</p></div>
    <div class="card"><div class="small mut">IDENTITY</div><strong>${esc(role().name)}</strong><p class="small">${A().hours||10}h/week · ${esc(A().geo||"global")} · risk: ${esc(A().risk||"medium")}</p></div>
  </div>
  <p>The full document — executive summary, profile, ecosystem map, capability gaps, circumstance strategy, all four routes, curriculum, 30/90-day/year/graduation plans, weekly schedule, metrics, risks, sources, and your commitment statement — is generated from <em>your</em> answers, not a template with names swapped.</p>
  <div class="row">
    <button class="btn acc" data-act="pdf-full">Download full PDF</button>
    <button class="btn ghost" data-act="pdf-one">One-page action plan (PDF)</button>
    <button class="btn ghost" data-act="export">Export profile (JSON)</button>
    <button class="btn ghost" data-act="mentor">Copy mentor prompt</button>
  </div>
  <p class="mut small">PDFs are generated on-device via your browser's print engine: selectable text, clickable references, page numbers. Optional AI refinement: the mentor prompt lets you paste your plan into any LLM you choose — SelfPath itself needs no API key and pretends to be nothing it isn't.</p>
  <h3>Personal commitment statement</h3>
  <div class="note">I will become a ${esc(role().name.toLowerCase())} in ${esc(sec.name.toLowerCase())} by engineering my circumstances, not by waiting for motivation. My first commitment starts this week, my evidence is public, and I review and adapt quarterly. — ${new Date().toISOString().slice(0,10)}</div>
  <h3>Sources & references</h3>
  <ul class="small">${SOURCES.map(s=>`<li><a href="${s.url}" target="_blank" rel="noopener">${esc(s.label)}</a> — verified ${s.date}</li>`).join("")}
  <li>Open-source catalog: each repository's identity/activity verified against the GitHub API on 2026-12-14 (one rename caught: NREL/OpenStudio → NatLabRockies/OpenStudio).</li></ul>
  <p class="mut small">Facts, recommendations, predictions, and subjective assessments are distinguished throughout. Company/investor names are representative ecosystem examples, not funding claims. No job openings, statistics, or contribution opportunities are fabricated.</p>`;
}

/* ---------- Operating system ---------- */
function osView(){
  const p=plan(), sec=sector();
  const kinds=["weekly commitment","achievement","github contribution","research progress","product milestone","relationship","capability assessment","monthly reflection","quarterly review"];
  return `<main class="wrap" style="padding:40px 0 80px">
  <div class="kicker">Personal career operating system</div>
  <h2>Learn → Build → Contribute → Publish → Feedback → Adapt</h2>
  <p class="mut">Focus on verifiable outcomes, not activity. ${esc(p.identity)}</p>
  <div class="grid2">
    <div class="card"><h3 style="margin-top:0">Commitments</h3>
      ${state.commitments.length?state.commitments.map((c,i)=>`<div class="check"><input type="checkbox" data-commit-done="${i}" ${c.done?"checked":""}>
        <div><strong>${esc(c.circumstance)}</strong><div class="small mut">${esc(c.responsibility||"")}${c.deadline?` · by ${esc(c.deadline)}`:""}</div></div></div>`).join("")
        :`<p class="mut">None yet — design one in Stage 7.</p>`}
      <button class="btn ghost" data-goto="7">Design circumstances</button></div>
    <div class="card"><h3 style="margin-top:0">This week's shape (${A().hours||10}h)</h3>
      ${p.weekly.map(w=>`<p class="small"><strong>${w.hours}h</strong> — ${w.block}</p>`).join("")}
      <p class="small mut">Monthly: reflection entry below. Quarterly: re-run Stage 11, revise identity if evidence says so, regenerate the PDF.</p></div>
  </div>
  ${votesView(p)}
  <h3>Log an outcome</h3>
  <div class="card">
    <select id="log-kind" aria-label="Entry type">${kinds.map(k=>`<option>${k}</option>`).join("")}</select>
    <input type="text" id="log-text" placeholder="What happened? Link the evidence (PR, post, user, result)…">
    <button class="btn acc" data-act="add-log">Log it</button>
  </div>
  ${state.log.length?`<h3>Evidence log</h3>${[...state.log].reverse().map(e=>`<div class="check"><div>
    <span class="tag">${esc(e.kind)}</span> <span class="small mut">${esc(e.date)}</span><div>${esc(e.text)}</div></div></div>`).join("")}`:""}
  <h3>Alternative paths</h3>
  <p class="mut">Snapshot this plan, explore a different sector/identity, and restore anytime — exploring never destroys your existing plan.</p>
  <div class="row"><button class="btn ghost" data-act="snapshot">Snapshot current plan</button>
  <button class="btn ghost" data-act="pdf-full">Regenerate PDF</button>
  <button class="btn ghost" data-goto="5">Revise identity</button></div>
  ${state.snapshots.length?state.snapshots.map((s,i)=>`<div class="check"><div><strong>${esc(s.label)}</strong>
    <span class="small mut">${esc(s.date)}</span> <button class="chip" data-restore="${i}">Restore</button></div></div>`).join(""):""}
  </main>`;
}


function votesView(p){
  const today = new Date().toISOString().slice(0,10);
  const votes = state.votes || {};
  const cast = votes[today] || [];
  // streak: consecutive days ending today or yesterday with >=1 vote
  let streak = 0; const d = new Date();
  if(!(votes[today]||[]).length) d.setDate(d.getDate()-1);
  while((votes[d.toISOString().slice(0,10)]||[]).length){ streak++; d.setDate(d.getDate()-1); }
  const yesterday = new Date(Date.now()-864e5).toISOString().slice(0,10);
  const missedYesterday = !(votes[yesterday]||[]).length && Object.keys(votes).length>0;
  const total = Object.values(votes).reduce((n,v)=>n+v.length,0);
  return `<h3>Identity votes</h3>
  <p class="mut">Every action is a vote for the person you want to become. Cast today's votes — the two-minute version counts. Streak: <strong style="color:var(--lime)">${streak} day${streak===1?"":"s"}</strong> · total votes: <strong style="color:var(--lime)">${total}</strong></p>
  ${missedYesterday && !cast.length ? `<div class="note warn"><strong>Never miss twice.</strong> Yesterday was the accident. Today's two-minute vote is the recovery — not a heroic catch-up.</div>` : ""}
  ${p.habits.keystone.map((k,i)=>`<div class="check">
    <input type="checkbox" data-vote="${i}" ${cast.includes(i)?"checked":""} aria-label="Cast vote: ${esc(k.capability)}">
    <div><strong>${esc(k.capability)}</strong><div class="small mut">${esc(k.habitStack)}</div></div></div>`).join("")}`;
}

/* ---------- Data view ---------- */
function dataView(){
  return `<main class="wrap" style="padding:40px 0 80px;max-width:760px">
  <div class="kicker">Data integrity & privacy</div><h2>Your answers stay on this device</h2>
  <p>No backend, no account, no analytics, no API secrets in frontend code. Personal profiles are never committed to the public repository.</p>
  <div class="row">
    <button class="btn" data-act="export">Export complete profile (JSON)</button>
    <label class="btn ghost" style="cursor:pointer">Import profile<input type="file" id="import-file" accept="application/json" hidden></label>
    <button class="btn ghost" data-act="delete" style="color:#b00020;border-color:#e5c4c4">Delete all stored data</button>
  </div>
  <p class="mut small" id="data-msg"></p>
  <h3>How recommendations work</h3>
  <p class="mut">A deterministic rule-based engine scores fifteen sectors against your curiosity, mode, field, strengths, hours, risk, values, geography, and orientation, then derives capabilities, circumstances, routes, curriculum, and roadmaps from the chosen sector and role. Same answers, same plan. It is not an LLM and does not pretend to be one. Knowledge base v${DATA_VERSION}; maintenance guide in the repo's docs/DATA.md.</p>
  </main>`;
}

/* ---------- PDF ---------- */
function documentHTML(onePage){
  const p=plan(), sec=sector(), a=A(), alt=sectorById(p.alternative);
  const date=new Date().toISOString().slice(0,10);
  const table=(heads,rows)=>`<table><tr>${heads.map(h=>`<th>${h}</th>`).join("")}</tr>${rows.map(r=>`<tr>${r.map(c=>`<td>${c}</td>`).join("")}</tr>`).join("")}</table>`;
  if(onePage) return `<h1 style="font-size:22pt">My SelfPath — one-page action plan</h1>
    <p><strong>${esc(p.identity)}</strong></p>
    <p>Primary: <strong>${esc(sec.name)}</strong> · Alternative: ${esc(alt.name)} · ${a.hours||10}h/week · ${date}</p>
    <h3>First 30 days</h3><ul>${p.roadmap["First 30 days"].map(m=>`<li><strong>${esc(m.deadline)}:</strong> ${esc(m.action)} — evidence: ${esc(m.evidence)}</li>`).join("")}</ul>
    <h3>First 90 days</h3><ul>${p.roadmap["First 90 days"].map(m=>`<li><strong>${esc(m.deadline)}:</strong> ${esc(m.action)}</li>`).join("")}</ul>
    <h3>Weekly shape</h3><ul>${p.weekly.map(w=>`<li><strong>${w.hours}h</strong> ${w.block}</li>`).join("")}</ul>
    <h3>Circumstance to create this week</h3><p>${esc((p.gap.find(c=>c.status==="missing")||{}).circumstance||"Prove an existing capability in public.")}</p>
    <p><em>Don't predict your future. Engineer the circumstances that create it.</em></p>`;
  const secHtml=(n,title,body,first)=>`<h2 class="${first?"first":""}">${n}. ${title}</h2>${body}`;
  return `<h1>My SelfPath — Engineering My Future Self</h1>
  <p>Generated ${date} from the user's own answers · Knowledge base v${DATA_VERSION} · Deterministic engine (not an LLM)</p>
  ${secHtml(1,"Executive summary",`<p><strong>${esc(p.identity)}</strong></p><p>Playing field: <strong>${esc(sec.name)}</strong> (${esc(sec.tagline)}), alternative <strong>${esc(alt.name)}</strong>, ${a.hours||10} protected hours/week. Strategy: engineer circumstances that make the required capabilities necessary, prove them in public across open source, product, research, and ecosystem routes, and review quarterly.</p>`,true)}
  ${secHtml(2,"Personal profile",table(["Dimension","Answer"],[
    ["Curiosity",esc((a.curiosity||[]).join(", ")||"—")],["Problem for years",esc(a.problem||"—")],
    ["Would emulate",esc(a.emulate||"—")],["Would build",esc(a.build||"—")],
    ["Mode / orientation",esc(`${a.mode||"—"} / ${a.orientation||"—"}`)],["Field / stage",esc(`${a.field||"—"} / ${a.level||"—"}`)],
    ["Existing skills",esc((a.skills||[]).join(", ")||"—")],["Hours/week",String(a.hours||10)],
    ["Geography / risk",esc(`${a.geo||"—"} / ${a.risk||"—"}`)],["Values",esc((a.values||[]).join(", ")||"—")],
    ["Environment",esc(a.environment||"—")]]))}
  ${secHtml(3,"Selected industry and rationale",`<p><strong>${esc(sec.name)}.</strong> ${esc(sec.what)}</p><p>${esc(sec.why)}</p>
    <p>Recommendation ranking from your answers:</p>${table(["Sector","Score","Why"],p.recommendations.map(r=>[esc(sectorById(r.sector).name),String(r.score),esc(r.reasons.join("; "))]))}
    <p>Education: ${esc(sec.education)} Geography: ${esc(sec.geo)}</p>`)}
  ${secHtml(4,"Desired future identity",`<p><strong>${esc(p.identity)}</strong></p><p>Proof that convinces: ${role().proof.join("; ")}.</p>`)}
  ${secHtml(5,"Industry ecosystem map",table(["Entity","Who","Relevance"],[
    ["Companies",esc(sec.companies.join(", ")),"Quality bar, scale hiring"],["Startups",esc(sec.startups.join(", ")),"Frontier, ownership"],
    ["Investors",esc(sec.investors.join(", ")),"Market signal"],["Labs",esc(sec.labs.join(", ")),"Knowledge production"],
    ["Open source",esc(sec.oss.map(o=>o.handle).join(", ")),"Permissionless entry"],["Communities",esc(sec.communities.join(", ")),"Relationships via work"],
    ["Conferences",esc(sec.conferences.join(", ")),"Deadlines, gathering"],["Customers",esc(sec.customers.join(", ")),"Who pays"]])
    +`<p>Unsolved problems: ${sec.unsolved.map(esc).join("; ")}.</p><p>Foundational papers: ${sec.papers.map(esc).join("; ")}.</p>`)}
  ${secHtml(6,"Target companies and laboratories",`<p>Companies: ${esc(sec.companies.join(", "))}. Startups: ${esc(sec.startups.join(", "))}. Labs: ${esc(sec.labs.join(", "))}. Approach with public evidence, not requests.</p>`)}
  ${secHtml(7,"Capability gap analysis",table(["Capability","Layer","Status","Kind","Mastery test"],
    p.gap.map(c=>[esc(c.name),String(c.layer),c.status,c.kind,esc(c.mastery)])))}
  ${secHtml(8,"Capability dependency graph",`<p>${p.gap.map(c=>`<strong>${esc(c.name)}</strong> (L${c.layer}${c.prereq?`, after ${esc(c.prereq)}`:""})`).join(" → ")}</p><p>Interactive graph: Stage 6 of the web app.</p>`)}
  ${secHtml(9,"Circumstance engineering strategy",table(["Capability","Circumstance that makes it necessary"],
    p.gap.filter(c=>c.status==="missing").map(c=>[esc(c.name),esc(c.circumstance)]))
    +(state.commitments.length?`<p>Committed: ${state.commitments.map(c=>esc(c.circumstance)).join("; ")}.</p>`:"")
    +`<p>Healthy accountability only: achievable, ethical, reversible.</p>
      <h3>The achievement engine (Atomic Habits mechanism)</h3><p>${esc(p.habits.principle)}</p>
      ${table(["Keystone habit","Implementation intention","Habit stack","Two-minute version"],
        p.habits.keystone.map(k=>[esc(k.capability),esc(k.implementationIntention),esc(k.habitStack),esc(k.twoMinute)]))}
      <p>${esc(p.habits.weeklyReview)}</p>`)}
  ${secHtml(10,"Open-source contribution roadmap",table(["Repository","Purpose","Difficulty","Start"],
    sec.oss.map(o=>[`<a href="${o.url}">${o.handle}</a>`,esc(o.purpose),o.difficulty,esc(o.start)]))
    +`<p>Verified ${"2026-12-14"} via GitHub API. Progression: user → reproducer → small tested fix → reviewer → trusted contributor.</p>`)}
  ${secHtml(11,"Flagship product specification",`<p><strong>Problem:</strong> ${esc(sec.unsolved[0])} for ${esc(sec.customers[0].toLowerCase())}.</p><p><strong>Build:</strong> ${esc(sec.product)}</p><p>MVP: smallest version one real user depends on weekly. Metrics: weekly real users, task success, one published quality number.</p>`)}
  ${secHtml(12,"Research roadmap",`<p><strong>Question:</strong> ${esc(sec.research)}</p><p>Papers: ${sec.papers.map(esc).join("; ")}. Reproduce first, pre-register the metric, publish failures too. Venues: ${esc(sec.conferences.join(", "))}.</p>`)}
  ${secHtml(13,"Professional relationship strategy",`<p>Communities: ${esc(sec.communities.join(", "))}. Labs: ${esc(sec.labs.join(", "))}. Rule: relationships through useful work — artifacts first, asks second.</p>`)}
  ${secHtml(14,"Personalized learning curriculum",p.curriculum.map(l=>`<h3>Layer ${l.layer} — ${l.name}</h3>`+
    table(["Capability","Why","Prereq","Mastery"],l.items.map(it=>[esc(it.capability),esc(it.why),esc(it.prereq),esc(it.mastery)]))).join(""))}
  ${["First 30 days","First 90 days","First year","Until graduation"].map((h,i)=>
    secHtml(15+i,["First 30-day action plan","First 90-day action plan","One-year roadmap","Roadmap until graduation"][i],
    table(["Action","Deadline","Deliverable","Evidence","Fallback"],p.roadmap[h].map(m=>[esc(m.action),esc(m.deadline),esc(m.deliverable),esc(m.evidence),esc(m.fallback)])))).join("")}
  ${secHtml(19,"Weekly operating schedule",table(["Block","Hours","Why"],p.weekly.map(w=>[w.block,String(w.hours),w.note])))}
  ${secHtml(20,"Success metrics",`<ul><li>Evidence shipped per quarter (merged PRs, users, results) — not hours logged.</li>
    <li>Capability mastery tests passed (Stage 6 list).</li><li>External feedback received and acted on.</li>
    <li>Commitments kept or openly renegotiated.</li><li>Quarterly review completed; identity revised on evidence.</li></ul>`)}
  ${secHtml(21,"Risk analysis and alternative paths",table(["Risk","Severity","Mitigation"],p.risks.map(r=>[esc(r.risk),esc(r.severity),esc(r.mitigation)]))
    +`<p>Alternative sector: <strong>${esc(alt.name)}</strong>. Transferable core: ${esc(sec.transferable.join(", "))}.</p>`)}
  ${secHtml(22,"Sources and references",`<ul>${SOURCES.map(s=>`<li><a href="${s.url}">${esc(s.label)}</a> — verified ${s.date}</li>`).join("")}</ul>
    <p>Representative companies/investors are ecosystem examples, not funding claims. Repository identities verified via GitHub API, 2026-12-14.</p>
    <p>Achievement engine: ${p.habits.sources.map(esc).join(" ")}</p>`)}
  ${secHtml(23,"Personal commitment statement",`<p>I will become a ${esc(role().name.toLowerCase())} in ${esc(sec.name.toLowerCase())} by engineering my circumstances, not by waiting for motivation. My first commitment starts this week, my evidence is public, and I review and adapt quarterly.</p><p>Signed: ______________________ &nbsp; Date: ${date}</p>`)}
  <div class="pagenum">SelfPath · ${date}</div>`;
}
function printDoc(onePage){
  $("#print-area").innerHTML = documentHTML(onePage);
  document.title = onePage ? "My SelfPath — one-page action plan" : "My SelfPath — Engineering My Future Self";
  setTimeout(()=>window.print(), 60);
}

/* ---------- Actions ---------- */
function download(name, text, type="application/json"){
  const a=document.createElement("a");
  a.href=URL.createObjectURL(new Blob([text],{type})); a.download=name; a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),2000);
}
function gotoStage(n){ state.view="journey"; state.stage=Math.min(12,Math.max(1,n));
  state.maxStage=Math.max(state.maxStage,state.stage); render(); }

function bind(){
  document.querySelectorAll("[data-act]").forEach(el=>el.onclick=()=>{
    const act=el.dataset.act;
    if(act==="home"){state.view="home";render();}
    if(act==="journey"){state.view="journey";render();}
    if(act==="os"){state.view="os";render();}
    if(act==="data"){state.view="data";$("#app").innerHTML=header()+dataView()+footer();bind();save();}
    if(act==="start"){gotoStage(state.maxStage>1?state.stage:1);}
    if(act==="demo"){
      state.answers={curiosity:["physical","intelligence"],problem:"Why do robots fail outside the lab?",emulate:"A robotics research engineer whose systems work in the real world",build:"A hospital robot that reliably helps nurses",mode:"engineering",orientation:"research",field:"engineering",level:"late-undergrad",skills:["programming","mathematics"],hours:12,geo:"global / relocate",risk:"high",values:["intellectual depth","impact"],environment:"lab",haveCapabilities:[],primarySector:"robotics",role:"research-engineer"};
      state.maxStage=12; gotoStage(3);
    }
    if(act==="prev") gotoStage(state.stage-1);
    if(act==="next"){ captureText(); gotoStage(state.stage+1); }
    if(act==="qprev"){ captureText(); state.q=Math.max(0,state.q-1); render(); }
    if(act==="qnext"){ captureText(); state.q=Math.min(QUESTIONS.length-1,state.q+1); render(); }
    if(act==="pdf-full") printDoc(false);
    if(act==="pdf-one") printDoc(true);
    if(act==="export") download("selfpath-profile.json", JSON.stringify({app:"SelfPath",version:1,exported:new Date().toISOString(),state,plan:plan()},null,2));
    if(act==="mentor"){
      const text=`You are an exceptional career mentor. Below is my SelfPath plan (deterministic, rule-based). Challenge it: where is it naive, what circumstance would you design instead, and what is the single highest-leverage change for the next 90 days?\n\n${JSON.stringify({answers:A(),plan:plan()},null,2)}`;
      navigator.clipboard?.writeText(text); el.textContent="Copied ✓";
    }
    if(act==="add-commitment"){
      const circ=$("#cm-circ").value.trim();
      if(!circ){ alert("Name the circumstance first — environment, people, community."); return; }
      if(!$("#cm-healthy").checked){ alert("Run the healthy-accountability check first: achievable, ethical, reversible."); return; }
      state.commitments.push({circumstance:circ,responsibility:$("#cm-resp").value.trim(),deadline:$("#cm-date").value,accountability:$("#cm-acc").value.trim(),done:false});
      render();
    }
    if(act==="add-log"){
      const text=$("#log-text").value.trim(); if(!text) return;
      state.log.push({kind:$("#log-kind").value,text,date:new Date().toISOString().slice(0,10)}); render();
    }
    if(act==="snapshot"){
      state.snapshots.push({label:`${sector().name} · ${role().name}`,date:new Date().toISOString().slice(0,10),answers:JSON.parse(JSON.stringify(A()))});
      render();
    }
    if(act==="delete"){
      if(confirm("Delete ALL SelfPath data stored on this device? Export first if you want a copy.")){
        localStorage.removeItem(KEY); state=fresh(); render();
      }
    }
  });
  document.querySelectorAll("[data-stage]").forEach(el=>el.onclick=()=>gotoStage(Number(el.dataset.stage)));
  document.querySelectorAll("[data-goto]").forEach(el=>el.onclick=()=>gotoStage(Number(el.dataset.goto)));
  document.querySelectorAll("[data-q]").forEach(el=>el.onclick=()=>{
    const {q,v,type,max}=el.dataset, a=A();
    if(type==="single"){ a[q]=v; }
    else { a[q]=a[q]||[]; const i=a[q].indexOf(v);
      if(i>=0) a[q].splice(i,1);
      else { if(max&&a[q].length>=Number(max)){ alert(`Pick up to ${max} — constraints are the point.`); return; } a[q].push(v); } }
    if(q==="curiosity"||q==="mode"||q==="field") { /* recommendations re-derive live */ }
    render();
  });
  const ba=$("#ba-range");
  if(ba){ const apply=()=>{ const a=$("#ba-after"); if(a) a.style.clipPath=`inset(0 0 0 ${100-Number(ba.value)}%)`; };
    ba.oninput=apply; apply(); }
  const range=$("#qrange");
  if(range) range.oninput=()=>{ A().hours=Number(range.value); save();
    range.previousElementSibling.innerHTML=`${range.value}<span class="mut" style="font-size:18px"> hours / week</span>`; };
  document.querySelectorAll("[data-pick-primary]").forEach(el=>el.onclick=()=>{A().primarySector=el.dataset.pickPrimary;render();});
  document.querySelectorAll("[data-pick-alt]").forEach(el=>el.onclick=()=>{A().alternativeSector=el.dataset.pickAlt;render();});
  document.querySelectorAll("[data-pick-role]").forEach(el=>el.onclick=()=>{captureText();A().role=el.dataset.pickRole;render();});
  document.querySelectorAll("[data-route]").forEach(el=>el.onclick=()=>{state.routeTab=el.dataset.route;render();});
  document.querySelectorAll("[data-cap]").forEach(el=>el.onchange=()=>{
    const a=A(); a.haveCapabilities=a.haveCapabilities||[];
    const i=a.haveCapabilities.indexOf(el.dataset.cap);
    if(el.checked&&i<0)a.haveCapabilities.push(el.dataset.cap);
    if(!el.checked&&i>=0)a.haveCapabilities.splice(i,1);
    render();
  });
  document.querySelectorAll("[data-commit]").forEach(el=>el.onclick=()=>{
    state.commitments.push({capability:el.dataset.commit,circumstance:el.dataset.circ,responsibility:"",deadline:"",accountability:"",done:false});
    el.textContent="Committed ✓ — see below / operating system"; save();
  });
  document.querySelectorAll("[data-vote]").forEach(el=>el.onchange=()=>{
    const today=new Date().toISOString().slice(0,10);
    state.votes=state.votes||{}; state.votes[today]=state.votes[today]||[];
    const i=Number(el.dataset.vote), at=state.votes[today].indexOf(i);
    if(el.checked&&at<0)state.votes[today].push(i);
    if(!el.checked&&at>=0)state.votes[today].splice(at,1);
    render();
  });
  document.querySelectorAll("[data-commit-done]").forEach(el=>el.onchange=()=>{
    state.commitments[Number(el.dataset.commitDone)].done=el.checked; save();
  });
  document.querySelectorAll("[data-restore]").forEach(el=>el.onclick=()=>{
    A(); state.answers=JSON.parse(JSON.stringify(state.snapshots[Number(el.dataset.restore)].answers)); render();
  });
  document.querySelectorAll("[data-eco]").forEach(el=>el.onclick=()=>{
    const d=$("#eco-detail"); if(!d) return;
    const [group,...rest]=el.dataset.eco.split(": ");
    const why={"Companies":"They set the quality bar and hire at scale.","Startups":"Frontier problems; ownership for juniors who prove capability.",
      "Investors":"Market signal — read their theses to see where value is expected.","Labs / universities":"Where knowledge is produced; collaboration routes.",
      "Open source":"Your permissionless entry ticket: public proof.","Communities":"Relationships through useful work.",
      "Conferences":"Deadlines that force finished work.","Customers":"Who ultimately pays — every strategy ends at a budget."}[group]||"";
    d.innerHTML=`<strong>${esc(el.dataset.eco)}</strong> — ${esc(why)}`;
    document.querySelectorAll(".node.sel").forEach(n=>n.classList.remove("sel")); el.classList.add("sel");
  });
  const imp=$("#import-file");
  if(imp) imp.onchange=async()=>{
    try{ const data=JSON.parse(await imp.files[0].text());
      if(data.app!=="SelfPath"||!data.state) throw new Error("not a SelfPath profile");
      state=data.state; render();
    }catch(e){ const m=$("#data-msg"); if(m)m.textContent="Import failed: "+e.message; }
  };
}
function captureText(){
  const t=$("#qtext");
  if(t&&state.view==="journey"&&state.stage===1) A()[QUESTIONS[state.q].id]=t.value.trim();
  const io=$("#identity-override");
  if(io) A().identityOverride=io.value.trim();
  save();
}

render();
