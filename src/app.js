import { SECTORS, ROLES, CURIOSITY_TAGS, VALUES, MODES, FIELDS, SKILLS, SOURCES, DATA_VERSION, LAYERS } from "./data.js";
import { scoreSectors, recommend, experimentsFor, buildPlan, sectorById, roleById, identityStatement, capabilityGap } from "./engine.js";
import { buildMentorPrompt, MENTOR_MODELS, MENTOR_TASKS } from "./mentor.js";

const KEY = "selfpath.v1";
const STAGES = ["Discover yourself","Discover the future","Choose your playing field","Map the industry","Choose your future identity","Invert the problem","Engineer the circumstances","Personal go-to-market","Your curriculum","Execution roadmap","Challenge the plan","Your SelfPath document"];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const $ = (s, el=document) => el.querySelector(s);
const pad2 = (n) => String(n).padStart(2,"0");
const reduceMotion = () => !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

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

/* ---------- Layout primitives ---------- */
const LOGO_MARK = `<svg class="logo-mark" viewBox="0 0 100 100" aria-hidden="true"><path d="M12 84 C 40 84, 34 46, 56 46 S 76 16, 86 16" fill="none" stroke="currentColor" stroke-width="11" stroke-linecap="round"/><circle cx="86" cy="16" r="11" fill="#c7ff9f"/></svg>`;
// Chapter opener: giant numeral, kicker, display title, lede. Every stage opens the same way.
function opener(n, kicker, title, lede){
  return `<header class="chapter">
    <div class="chapter-no" aria-hidden="true"><span class="cn">${pad2(n)}</span><span class="cn-of">/12</span></div>
    <div class="kicker chapter-k">${kicker}</div>
    <h2 class="display chapter-t">${title}</h2>
    ${lede?`<p class="lede chapter-l">${lede}</p>`:""}
  </header>`;
}
const blockHead = (title) => `<div class="block-head"><h3>${title}</h3></div>`;
const dots = (n, label) => `<span class="dots" role="img" aria-label="${label} ${n} of 5">${[1,2,3,4,5].map(i=>`<i class="${i<=n?"on":""}"></i>`).join("")}</span>`;
const hoursHTML = (v) => `${v}<span class="hours-unit"> hours / week</span>`;
const hoursFill = (v) => `${((Number(v)-2)/38*100).toFixed(1)}%`;
function chapterEnd(s){
  return s>=12
    ? `<button class="chapter-end" data-act="os"><span class="ce-k">Next</span><span class="ce-t">Open your operating system</span><span class="ce-arr" aria-hidden="true">→</span></button>`
    : `<button class="chapter-end" data-act="next"><span class="ce-k">Next chapter · ${pad2(s+1)}</span><span class="ce-t">${STAGES[s]}</span><span class="ce-arr" aria-hidden="true">→</span></button>`;
}

/* Stage-1 question photos: CC-licensed, credits in docs/CREDITS.md.
   Essence = what the question is really asking; scope = what the answer
   actually influences downstream in the engine (truthful, not decorative). */
const QUESTION_MEDIA = {
  curiosity:["A telescope at dusk, aimed at first stars","What pulls you when nobody is grading you",["sector ranking","top-3 industries"]],
  problem:["A hedge maze seen from above","A problem worth years, not weeks",["identity statement","research direction"]],
  emulate:["Following a silhouette along the shore","Borrow a life, then make it yours",["role choice","identity statement"]],
  build:["Hands assembling a prototype robot","The thing you would make if you could",["flagship product","go-to-market"]],
  mode:["A ship's compass, steady in rough water","Your verb: discover, invent, engineer, operate, sell",["sector fit","role fit"]],
  orientation:["A row of old doors, each a different life","Research, product, company — or undecided",["sector weighting","route emphasis"]],
  field:["Equations chalked across a blackboard","The discipline you start from",["sector bonus","curriculum base"]],
  level:["A spiral staircase from above","Where on the climb you stand today",["roadmap pacing","experiment size"]],
  skills:["A pegboard of well-used tools","Starting capital, honestly counted",["capability gap","sector fit"]],
  hours:["A station clock, hands mid-swing","The dose your system must survive on",["roadmap scale","habit design"]],
  geo:["A wing over sunset clouds","How far the future is allowed to be",["hubs","sector bonus"]],
  risk:["A tightrope walker, pole balanced","Barrier height vs. differentiation",["sector scoring","stress test"]],
  values:["A compass rose set in stone","Constraints the plan must respect",["sector scoring","fallbacks"]],
  environment:["A scientist at work in a laboratory","The room where you do your best work",["habit anchor","circumstances"]],
};

function header(){
  const v = state.view;
  const item = (act, label, short) => `<button data-act="${act}" class="${v===act?"on":""}"${v===act?' aria-current="page"':""}${short?` aria-label="${label}"`:""}>${short?`<span class="lg">${label}</span><span class="sm" aria-hidden="true">${short}</span>`:label}</button>`;
  return `<header class="top"><div class="top-in">
    <a class="logo" href="#" data-act="home">${LOGO_MARK}<span class="wm">Self<span>Path</span></span></a>
    <nav aria-label="Primary">${item("home","Home")}${item("journey","Journey")}${item("os","Operating system","System")}${item("data","Your data","Data")}</nav>
  </div></header>`;
}
function footer(){
  return `<footer class="footer"><div class="footer-in">
    <p class="f-tag"><strong>SelfPath — Engineer Your Future Self.</strong> Don't predict your future. Engineer the circumstances that create it.</p>
    <p class="f-meta">Deterministic rule-based engine (not an LLM) · Knowledge base v${DATA_VERSION} · Your answers stay on this device · <a href="https://github.com/zozo123/self-path">Source on GitHub</a></p>
  </div></footer>`;
}

// Re-rendering the same screen (a chip, a checkbox, a tab) keeps scroll and skips entrance motion;
// a new screen (stage, question, view) scrolls to top and plays the chapter transition.
let lastScreen = "";
function render(){
  save();
  const app = $("#app");
  const screen = `${state.view}|${state.stage}|${state.q}`;
  const same = screen === lastScreen, y = window.scrollY;
  lastScreen = screen;
  app.classList.toggle("settled", same);
  document.body.dataset.view = state.view==="home"||state.view==="os" ? state.view : "journey";
  app.innerHTML = header() + (state.view==="home" ? home() : state.view==="os" ? osView() : journey()) + footer();
  bind();
  window.scrollTo({top: same ? y : 0, behavior: "instant"});
}

/* ---------- Home ---------- */
function home(){
  const started = state.maxStage > 1 || (A().curiosity||[]).length;
  const sectors = SECTORS.map(x=>x.name);
  const loop = (items, cls) => `<div class="mq ${cls}"><div class="mq-track">${[...items,...items].map(n=>`<span>${esc(n)}</span><i></i>`).join("")}</div></div>`;
  return `<main class="home">
  <section class="hero">
    <div class="kicker rise">SelfPath — Engineer Your Future Self</div>
    <h1 class="hero-title rise2">Decide who you<br>want to <em>become.</em><br>Then make it necessary.</h1>
    <div class="hero-route" aria-hidden="true">
      <svg class="pathline" viewBox="0 0 1200 120"><path d="M8 104 C 300 104, 390 34, 650 46 S 1030 18, 1188 16" pathLength="1" fill="none" stroke="#c7ff9f" stroke-width="3" stroke-linecap="round"/></svg>
      <span class="hr-dot hr-a"></span><span class="hr-dot hr-b"></span>
      <span class="hr-lbl hr-la">Today</span><span class="hr-lbl hr-lb">In three years</span>
    </div>
    <div class="hero-foot">
      <p class="lede rise3">Not another career recommendation platform. Discover who you want to become, reverse-engineer that identity, and design the circumstances — environment, commitments, relationships, responsibilities — that make growing into that person unavoidable.</p>
      <div class="hero-cta rise3">
        <div class="cta-row">
          <button class="btn acc xl" data-act="start">${started ? "Continue your SelfPath →" : "Begin →"}</button>
          <button class="btn ghost xl" data-act="demo">See a worked example</button>
        </div>
        <p class="fine">One question at a time · ~15 minutes · No account · Answers never leave this device</p>
      </div>
    </div>
  </section>

  <section class="ba-section">
    <figure class="ba" role="group" aria-label="Before and after: drag to transform" style="--v:50">
      <div class="side before">
        <svg class="ba-path" viewBox="0 0 1000 200" preserveAspectRatio="none" aria-hidden="true"><path d="M0 120 C 70 40, 150 190, 230 110 S 330 30, 400 130 S 520 190, 590 100 S 700 40, 770 140 S 900 150, 1000 80" fill="none" stroke="#4d4d4d" stroke-width="2" stroke-dasharray="3 9" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>
        <div class="ba-copy"><div class="lbl">Today</div>
          <div class="big">A student.<br>Courses. Hope.</div>
          <ul><li>Education → degree → job search</li><li>Skills collected, proof missing</li><li>Motivation doing the heavy lifting</li></ul></div>
      </div>
      <div class="side after" id="ba-after">
        <svg class="ba-path" viewBox="0 0 1000 200" preserveAspectRatio="none" aria-hidden="true"><path d="M0 178 C 260 178, 330 80, 560 96 S 860 26, 1000 18" fill="none" stroke="#c7ff9f" stroke-width="3" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>
        <div class="ba-copy"><div class="lbl">In three years</div>
          <div class="big">A person with<br>an <em>identity.</em></div>
          <ul><li>Desired identity → industry → valuable problems</li><li>Circumstances that make capability necessary</li><li>Public proof: users, contributions, results</li></ul></div>
      </div>
      <div class="ba-line" aria-hidden="true"><span class="ba-knob"><svg viewBox="0 0 24 24" width="22" height="22"><path d="M9 6 L3 12 L9 18 M15 6 L21 12 L15 18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></span></div>
      <input type="range" id="ba-range" min="4" max="96" value="50" aria-label="Drag: today to future self">
    </figure>
    <p class="ba-cap">Drag. That's the whole product: engineer the circumstances between those two people.</p>
  </section>

  <div class="marquee" aria-hidden="true">${loop(sectors,"mq-a")}${loop(STAGES,"mq-b")}</div>

  <section class="phases" aria-label="Six phases">
    <ol class="phase-route">
    ${[["01","Discover","Who am I? Who do I want to become?"],["02","Choose","Industry, ecosystem, professional identity"],["03","Invert","Reverse-engineer capabilities and proof"],["04","Engineer","Circumstances that make growth necessary"],["05","Execute","Open source, product, research, relationships"],["06","Evolve","Measure, learn, adapt, strengthen identity"]]
      .map(p=>`<li class="phase"><span class="ph-dot" aria-hidden="true"></span><b>${p[0]}</b><strong>${p[1]}</strong><p>${p[2]}</p></li>`).join("")}
    </ol>
  </section>

  <section class="spread engine">
    <div class="spread-l">
      <div class="kicker">The achievement engine</div>
      <h2>Systems beat goals.<br>Identity beats <em>both.</em></h2>
      <p class="lede">Built on the mechanism from James Clear's <em>Atomic Habits</em>: every action is a vote for who you're becoming. SelfPath designs the identity and the circumstances; the four laws make showing up automatic.</p>
      <div class="bigstat"><span class="bs-n" aria-hidden="true">37.8×</span><p class="small">1% better per day compounds to ~37.8× in a year. The plan exists so you survive the valley where effort hasn't paid off yet.</p></div>
    </div>
    <ol class="laws">
    ${[["1 · Make it obvious","A cue, a time, a place, a habit stack. Never a mood."],["2 · Make it attractive","Join the room where your future identity is ordinary."],["3 · Make it easy","Two-minute starters. Master showing up before scaling up."],["4 · Make it satisfying","Identity votes, tracked. Never miss twice."]]
      .map(l=>{ const [n,t]=l[0].split(" · "); return `<li class="law"><span class="law-n" aria-hidden="true">${n}</span><strong><span class="sr">${n} · </span>${t}</strong><p>${l[1]}</p></li>`; }).join("")}
    </ol>
  </section>

  <section class="spread diff">
    <div class="spread-l">
      <div class="kicker">The differentiation</div>
      <h2>Career planning asks<br>what to <em>learn.</em><br>SelfPath asks who to <em>become.</em></h2>
    </div>
    <div class="spread-r">
      <div class="versus" role="table" aria-label="Conventional career platform versus SelfPath">
        <div class="vs-row vs-head" role="row"><span role="columnheader">Conventional career platform</span><span role="columnheader">SelfPath</span></div>
        ${[["Recommends professions","Helps construct a professional identity"],["Recommends courses","Derives learning from necessary capabilities"],["Matches people with jobs","Helps people become valuable to an industry"],["Sets goals","Engineers circumstances"],["Measures activity","Measures demonstrated achievements"],["Produces recommendations","Produces an executable personal strategy"]]
          .map(r=>`<div class="vs-row" role="row"><span role="cell" class="vs-old">${r[0]}</span><span role="cell" class="vs-new">${r[1]}</span></div>`).join("")}
      </div>
      <p class="mut small vs-note">For undergraduates in CS, engineering, math, physics, biology — starting possibly in Israel, thinking globally — and for career changers. Fifteen sectors read as market signals from Y Combinator and Sequoia, Accel, a16z, Khosla, Bessemer, Lightspeed. Every factual claim sourced and dated; nothing fabricated.</p>
    </div>
  </section>

  <section class="finale"><div class="finale-in">
    <p class="finale-t">Don't predict your future. <em>Engineer</em> the circumstances that create it.</p>
    <button class="btn dark xl" data-act="start">Engineer your future self →</button>
  </div></section>
  </main>`;
}

/* ---------- Journey shell: canvas + sticky identity rail ---------- */
function journey(){
  const s = state.stage, p = plan(), sec = sector();
  const has = (A().curiosity||[]).length;
  const statement = has ? esc(identityStatement(A(), sec, role())) : "";
  const menu = `<details class="chaptermenu"><summary>Chapters ☰</summary><div class="menu">
    ${STAGES.map((t,i)=>`<button data-stage="${i+1}" class="${s===i+1?"on":i+1<state.maxStage?"done":""}" ${i+1>state.maxStage?"disabled":""}><span class="n">${String(i+1).padStart(2,"0")}</span>${t}</button>`).join("")}
  </div></details>`;
  const back = (act) => `<button class="btn ghost back" data-act="${act}"><span aria-hidden="true">←</span><span class="lbl">Back</span></button>`;
  const next = (act, name, pre) => `<button class="btn acc next" data-act="${act}"><span class="nx">${pre?`<span class="nx-pre">${pre}</span> `:""}<span class="nx-name">${name}</span></span><span class="nx-arr" aria-hidden="true">→</span></button>`;
  let action;
  if (s===1) {
    action = state.q < QUESTIONS.length-1
      ? `${state.q>0?back("qprev"):""}${next("qnext","Next question")}`
      : `${back("qprev")}${next("next","See the future you're choosing among")}`;
  } else if (s<12) {
    action = `${back("prev")}${next("next",STAGES[s],"Next:")}`;
  } else {
    action = `${back("prev")}${next("os","Open your operating system")}`;
  }
  const count = s===1 ? `Question ${pad2(state.q+1)} / ${QUESTIONS.length}` : `Stage ${pad2(s)} / 12`;
  const railId = has
    ? `<div class="rail-id"><div class="kicker live">Identity forming</div>
        <p class="rail-statement">${statement}</p>
        <div class="rail-tags"><span>${esc(sec.name)}</span><span>${esc(role().name)}</span><span>${A().hours||10}h/week</span></div></div>`
    : `<div class="rail-id empty"><div class="kicker live">Identity forming</div>
        <p class="rail-statement">Your identity statement forms here, one answer at a time.</p></div>`;
  const route = `<ol class="route" aria-label="Stages">${STAGES.map((t,i)=>{
    const n=i+1, st = n===s?"on":n<s?"past":n<=state.maxStage?"open":"locked";
    return `<li class="wp ${st}"><button data-stage="${n}" ${n>state.maxStage?"disabled":""}${n===s?' aria-current="step"':""}><span class="wp-dot" aria-hidden="true"></span><span class="wp-n">${pad2(n)}</span><span class="wp-t">${t}</span></button></li>`;
  }).join("")}</ol>`;
  return `<main class="journey">
    <div class="canvas">
      <div class="progresswrap">
        <div class="pw-row">
          <div class="pw-meta"><span class="kicker">Stage ${s} of 12</span><strong>${STAGES[s-1]}</strong></div>
          ${menu}
        </div>
        <div class="progress"><i style="width:${s/12*100}%"></i></div>
      </div>
      <div class="canvas-progress" aria-hidden="true"><i style="width:${s/12*100}%"></i></div>
      ${has?`<details class="idpeek"><summary><span class="kicker">Identity forming</span><span class="peek">${statement}</span></summary></details>`:""}
      <section class="stagebody stage-${s}" aria-label="Stage ${s}: ${STAGES[s-1]}">${stageBody(s,p,sec)}${s>1?chapterEnd(s):""}</section>
    </div>
    <aside class="rail" aria-label="Identity and route">
      ${railId}
      ${route}
      <div class="actionbar"><span class="ab-count" aria-hidden="true">${count}</span>${action}</div>
    </aside>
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
    input = `<div class="chips ${q.type}" role="group" aria-label="${esc(q.q)}">${q.options.map(([v,l])=>{
      const on = q.type==="multi" ? (val||[]).includes(v) : val===v;
      return `<button class="chip ${on?"on":""}" data-q="${q.id}" data-v="${esc(v)}" data-type="${q.type}" ${q.max?`data-max="${q.max}"`:""} aria-pressed="${on}">${esc(l)}</button>`;
    }).join("")}</div>`;
  } else if (q.type==="text"){
    input = `<textarea id="qtext" class="qtext" placeholder="${esc(q.ph||"")}" aria-label="${esc(q.q)}">${esc(val||"")}</textarea>`;
  } else if (q.type==="range"){
    const h = val||10;
    input = `<div class="hours"><div class="hours-big" id="qhours">${hoursHTML(h)}</div>
      <input type="range" id="qrange" min="2" max="40" step="1" value="${h}" style="--fill:${hoursFill(h)}" aria-label="Hours per week">
      <div class="hours-scale" aria-hidden="true">${[2,10,20,30,40].map(t=>`<span style="left:${hoursFill(t)}">${t}h</span>`).join("")}</div></div>`;
  }
  const adaptive = adaptiveNote();
  const media = QUESTION_MEDIA[q.id];
  return `<div class="qlayout">
    <figure class="qphoto">
      <img src="assets/questions/${q.id}.jpg" alt="${esc(media[0])}" loading="lazy">
      <figcaption><span class="qessence">${esc(media[1])}</span>
      <span class="qscope">${media[2].map(t=>`<span class="tag">${esc(t)}</span>`).join("")}</span>
      <span class="qcredit">Photo: CC-licensed, see docs/CREDITS.md</span></figcaption>
    </figure>
    <div class="qwrap q-${q.type}">
    <div class="qtop">
      <div class="kicker">Stage 1 · Discover yourself · Question ${state.q+1} of ${QUESTIONS.length}</div>
      <div class="qticks" aria-hidden="true">${QUESTIONS.map((_,i)=>`<i class="${i<state.q?"done":i===state.q?"on":""}"></i>`).join("")}</div>
    </div>
    <div class="chapter-no q-no" aria-hidden="true"><span class="cn">${pad2(state.q+1)}</span><span class="cn-of">/${QUESTIONS.length}</span></div>
    <h2 class="q">${q.q}</h2>${q.sub?`<p class="qsub">${q.sub}</p>`:""}${adaptive}${input}
    <p class="qfoot">You don't need to know what you want yet. Uncertainty is data — the system designs experiments for it in Stage 3. Every answer changes what comes next; go back and change anything, anytime.</p>
    </div>
  </div>`;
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
  return opener(2,"Stage 2 · Discover the future","Where the world is being rebuilt","Fifteen sectors, read as market signals — Y Combinator batches and early-stage activity at Sequoia, Accel, a16z, Khosla, Bessemer, Lightspeed — not as hype. Your top matches are marked. Open any sector.")
  + `<section class="block"><ol class="index">${SECTORS.map((s,i)=>`<li class="ix ${top.has(s.id)?"match":""}"><details>
    <summary>
      <span class="ix-n">${pad2(i+1)}</span>
      <span class="ix-main"><span class="ix-name">${s.name}</span>${top.has(s.id)?`<span class="tag">matches you</span>`:""}
        <span class="ix-tagline">${s.tagline}</span>
        <span class="ix-open-l">What it is, why it matters, what's unsolved</span></span>
      <span class="ix-meta"><span class="meter"><span class="ml">Barrier</span>${dots(s.barrier,"barrier")}</span><span class="meter"><span class="ml">Undergrad access</span>${dots(s.accessibility,"undergraduate access")}</span></span>
      <span class="ix-plus" aria-hidden="true"></span>
    </summary>
    <div class="ix-body">
      <div><p><strong>What:</strong> ${s.what}</p><p><strong>Why it matters:</strong> ${s.why}</p>
        <p><strong>Unsolved:</strong></p><ul>${s.unsolved.map(u=>`<li>${u}</li>`).join("")}</ul></div>
      <div><p><strong>Enablers:</strong> ${s.enablers.join(" · ")}</p>
        <p><strong>Representative companies:</strong> ${s.companies.join(", ")} · <strong>Startups:</strong> ${s.startups.join(", ")}</p>
        <p><strong>Investors active here:</strong> ${s.investors.join(", ")} · <strong>Careers:</strong> ${s.careers.join(", ")}</p>
        <p><strong>Education:</strong> ${s.education}</p><p><strong>Geography:</strong> ${s.geo}</p>
        <p class="mut small">Representative examples, not funding claims. Sources & verification dates in Stage 12.</p></div>
    </div></details></li>`).join("")}</ol></section>`;
}

/* ---------- Stage 3 ---------- */
function stage3(p){
  const recs = recommend(A()), a=A();
  const rows = scoreSectors(A());
  const max = Math.max(...rows.map(r=>r.score),1);
  const chosen = sector().id;
  return opener(3,"Stage 3 · Choose your playing field","Three candidate industries, with reasons","Scored from your answers: curiosity, working mode, field, strengths, hours, risk, values, geography, orientation. Change an answer in Stage 1 and this re-ranks. The decision is explicitly reversible — you are choosing a first playing field, not a life sentence.")
  + `<section class="block"><div class="podium">${recs.map((r,i)=>{
      const sel = a.primarySector===r.sector.id||(!a.primarySector&&i===0);
      return `<article class="pod ${sel?"sel":""}">
        <div class="pod-top"><span class="pod-rank" aria-hidden="true">${i+1}</span><span class="pod-score">#${i+1} · score ${r.score}</span></div>
        <h3>${r.sector.name}</h3>
        <p class="pod-tag">${r.sector.tagline}</p>
        <ul class="ticks">${r.reasons.slice(0,4).map(x=>`<li>${esc(x)}</li>`).join("")}</ul>
        <div class="row pod-act"><button class="btn ${a.primarySector===r.sector.id?"acc":"ghost"}" data-pick-primary="${r.sector.id}">Primary</button>
        <button class="btn ghost" data-pick-alt="${r.sector.id}">Alternative</button></div></article>`;}).join("")}</div></section>
  <section class="block">${blockHead("Comparison matrix — all fifteen")}
    <div class="matrix" role="table" aria-label="Comparison matrix — all fifteen sectors">
      <div class="mx-row mx-head" role="row"><span role="columnheader">Sector</span><span role="columnheader">Fit for you</span><span role="columnheader">Barrier</span><span role="columnheader">Undergrad access</span><span role="columnheader">Transferable skills</span><span role="columnheader"><span class="sr">Action</span></span></div>
      ${rows.map((r,i)=>`<div class="mx-row ${r.sector.id===chosen?"on":""}" role="row">
        <span class="mx-name" role="cell"><span class="mx-i">${pad2(i+1)}</span><strong>${r.sector.name}</strong></span>
        <span class="mx-fit" role="cell"><span class="bar"><i style="width:${Math.max(4,r.score/max*100)}%"></i></span><span class="mx-score">${r.score}</span></span>
        <span class="mx-b" role="cell"><span class="ml">Barrier </span>${r.sector.barrier}/5</span>
        <span class="mx-a" role="cell"><span class="ml">Access </span>${r.sector.accessibility}/5</span>
        <span class="mx-t" role="cell">${r.sector.transferable.join(", ")}</span>
        <span class="mx-c" role="cell"><button class="chip sm" data-pick-primary="${r.sector.id}">Choose</button></span></div>`).join("")}
    </div></section>
  <section class="block">${blockHead("Uncertain? Run experiments before choosing")}
    <p class="lede">Three small, practical tests of the actual work in <strong>${esc(sector().name)}</strong> — cheaper than a semester of guessing:</p>
    <div class="exps">${experimentsFor(sector()).map((e,i)=>`<article class="exp"><span class="exp-n" aria-hidden="true">${pad2(i+1)}</span><h4>Experiment ${i+1} — ${esc(e.title)}</h4><p>${esc(e.detail)}</p><p class="small mut">Deliverable: ${esc(e.deliverable)}</p></article>`).join("")}</div>
  </section>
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
  // Wider canvas, larger type, labels anchored away from the hub so neighbours stop colliding.
  const W=1160,H=760,cx=W/2,cy=H/2, f=(n)=>n.toFixed(1);
  let nodes="",edges="",leaves="";
  groups.forEach(([g,items],gi)=>{
    const ang = gi/groups.length*Math.PI*2 - Math.PI/2;
    const gx = cx+Math.cos(ang)*240, gy = cy+Math.sin(ang)*178;
    edges += `<line x1="${cx}" y1="${cy}" x2="${f(gx)}" y2="${f(gy)}" stroke="#2c2c2c" stroke-width="1.4"/>`;
    nodes += `<g class="node grp" data-eco="${esc(g)}" tabindex="0" role="button" aria-label="${esc(g)}"><circle cx="${f(gx)}" cy="${f(gy)}" r="46" fill="#121212" stroke="#3a3a3a" stroke-width="1.5"/>
      <text x="${f(gx)}" y="${f(gy+5)}" text-anchor="middle" font-size="14" font-weight="700">${esc(g==="Open source"?"Open source":g==="Labs / universities"?"Labs":g.split(" ")[0])}</text></g>`;
    items.forEach((it,ii)=>{
      const a2 = ang + (ii-(items.length-1)/2)*0.3;
      const out = items.length===3 && ii===1 ? 1.085 : 1;
      const x = cx+Math.cos(a2)*372*out, y = cy+Math.sin(a2)*292*out;
      const c = Math.cos(a2), anchor = c>0.33?"start":c<-0.33?"end":"middle";
      const tx = anchor==="start"?x+13:anchor==="end"?x-13:x;
      const ty = anchor==="middle" ? (Math.sin(a2)<0 ? y-15 : y+25) : y+5;
      edges += `<line x1="${f(gx)}" y1="${f(gy)}" x2="${f(x)}" y2="${f(y)}" stroke="#242424"/>`;
      leaves += `<g class="node leaf" data-eco="${esc(g)}: ${esc(it)}"><circle class="hit" cx="${f(x)}" cy="${f(y)}" r="20" fill="transparent"/><circle cx="${f(x)}" cy="${f(y)}" r="6.5" fill="#c7ff9f"/>
        <text x="${f(tx)}" y="${f(ty)}" text-anchor="${anchor}" font-size="14.5" fill="#cfcfc9">${esc(it.length>26?it.slice(0,25)+"…":it)}</text></g>`;
    });
  });
  return `<figure class="graph-frame eco-frame">
    <div class="graph-scroll" data-center>
    <svg class="graph eco" viewBox="0 0 ${W} ${H}" role="img" aria-label="Ecosystem map for ${esc(sec.name)}">${edges}
      <circle cx="${cx}" cy="${cy}" r="108" fill="none" stroke="#c7ff9f" stroke-opacity=".14"/>
      <circle cx="${cx}" cy="${cy}" r="70" fill="#c7ff9f"/><text x="${cx}" y="${cy-2}" text-anchor="middle" fill="#0c1a05" font-size="16" font-weight="700">${esc(sec.name.split(" ")[0])}</text>
      <text x="${cx}" y="${cy+18}" text-anchor="middle" fill="#33511f" font-size="12.5">you enter here</text>${nodes}${leaves}</svg>
    </div>
    <figcaption><p class="mut small" id="eco-detail">Tap any node: why it matters to you, specifically.</p><span class="pan-hint">Swipe to pan the map ↔</span></figcaption>
  </figure>`;
}
function stage4(p,sec){
  return opener(4,"Stage 4 · Map the industry",`The ${esc(sec.name)} ecosystem, around you`,"Every entity below is relevant for a reason: companies define the bar, startups define the frontier, investors signal where capital believes, labs produce the knowledge, open source is your entry ticket, customers are who ultimately pays.")
  + `<section class="block block-wide">${ecosystemGraph(sec)}</section>
  <section class="block"><div class="split2">
    <div><h3>Foundational technologies & papers</h3><ol class="numlist">${sec.papers.map(x=>`<li>${esc(x)}</li>`).join("")}</ol>
      <p class="small mut">Read these to speak the field's language. Reproduce one in your first year.</p></div>
    <div><h3>Unsolved problems = your opportunity</h3><ol class="numlist">${sec.unsolved.map(x=>`<li>${esc(x)}</li>`).join("")}</ol>
      <p class="small mut">Careers are made on unsolved problems, not on saturated ones.</p></div>
  </div></section>
  <section class="block"><div class="ledger" role="table" aria-label="Ecosystem entities and why they matter">
    <div class="lg-row lg-head" role="row"><span role="columnheader">Entity type</span><span role="columnheader">Who</span><span role="columnheader">Why it matters to you</span></div>
  ${[["Established companies",sec.companies,"They set the quality bar and hire at scale; their engineering blogs are free curriculum."],
     ["Early-stage startups",sec.startups,"Frontier problems, small teams, real ownership for juniors who prove capability."],
     ["Investors",sec.investors,"Market signal: where informed capital expects value. Read their theses."],
     ["Labs / universities",sec.labs,"Where the knowledge is produced; collaboration and grad-school routes."],
     ["Open-source projects",sec.oss.map(o=>o.handle),"Your permissionless entry: public proof of capability."],
     ["Communities",sec.communities,"Relationships through useful work, not networking theater."],
     ["Conferences",sec.conferences,"Deadlines that force finished work; rooms where the field gathers."],
     ["Customers",sec.customers,"Who pays. Every career strategy ends at someone's budget."]]
    .map(r=>`<div class="lg-row" role="row"><span class="lg-k" role="cell">${r[0]}</span><span class="lg-who" role="cell">${r[1].map(x=>`<span class="who">${esc(x)}</span>`).join("")}</span><span class="lg-why" role="cell">${r[2]}</span></div>`).join("")}
  </div></section>`;
}

/* ---------- Stage 5 ---------- */
function stage5(p,sec){
  const a=A(), cur=a.role||p.role;
  return opener(5,"Stage 5 · Choose your future identity",`<span class="pre">An industry is not a profession.</span> Who do you want to become in three years?`,"")
  + `<section class="block"><div class="roles">${ROLES.map((r,i)=>`<article class="role ${cur===r.id?"sel":""}">
    <div class="role-top"><span class="role-n" aria-hidden="true">${pad2(i+1)}</span>${r.modes.includes(a.mode)?`<span class="tag">fits “${esc(a.mode)}”</span>`:""}</div>
    <h3>${r.name}</h3>
    <p class="role-d">In ${esc(sec.name)}: to ${esc(r.identity.replace("{sector}",sec.name.toLowerCase()))}.</p>
    <p class="small mut">Proof that convinces: ${r.proof.join(" · ")}</p>
    <button class="btn ${cur===r.id?"acc":"ghost"}" data-pick-role="${r.id}">Become this</button></article>`).join("")}</div></section>
  <section class="block">
    <div class="pull"><div class="kicker">Your identity statement</div><p class="pull-q">${esc(p.identity)}</p></div>
    <label class="flabel" for="identity-override">Make it yours (optional override — precise beats poetic):</label>
    <textarea id="identity-override" placeholder="I want to become a… specializing in…, capable of…">${esc(a.identityOverride||"")}</textarea>
    <p class="mut small">Explore multiple identities freely — switching role re-derives capabilities, circumstances, and roadmap everywhere downstream.</p>
  </section>`;
}

/* ---------- Stage 6 ---------- */
function stage6(p,sec){
  const gap = capabilityGap(A(),sec);
  const layers=[1,2,3,4,5];
  const W=1100,colW=W/5,NW=184,NH=64,ROW=100,TOP=118; let nodes="",edges="";
  const pos={};
  layers.forEach(L=>{
    const items=gap.filter(c=>c.layer===L);
    items.forEach((c,i)=>{ pos[c.name]=[colW*(L-0.5), TOP+i*ROW]; });
  });
  gap.forEach(c=>{
    if(c.prereq&&pos[c.prereq]){const [x1,y1]=pos[c.prereq],[x2,y2]=pos[c.name];
      edges+= x1===x2
        ? `<path d="M${x1},${y1+NH/2} L${x2},${y2-NH/2-5}" fill="none" stroke="#4a4a4a" stroke-width="1.4" marker-end="url(#arr)"/>`
        : `<path d="M${x1+NW/2},${y1} C ${x1+NW/2+40},${y1} ${x2-NW/2-40},${y2} ${x2-NW/2-4},${y2}" fill="none" stroke="#4a4a4a" stroke-width="1.4" marker-end="url(#arr)"/>`;}
  });
  gap.forEach(c=>{const [x,y]=pos[c.name], have=c.status==="existing";
    nodes+=`<g><rect x="${x-NW/2}" y="${y-NH/2}" width="${NW}" height="${NH}" rx="14" fill="${have?"#1d2f13":"#141414"}" stroke="${have?"#c7ff9f":"#383838"}" stroke-width="1.4"/>
    <foreignObject x="${x-NW/2+8}" y="${y-NH/2+4}" width="${NW-16}" height="${NH-8}"><div xmlns="http://www.w3.org/1999/xhtml" class="fo">${esc(c.name)}</div></foreignObject></g>`;});
  const H=Math.max(300,...layers.map(L=>TOP+gap.filter(c=>c.layer===L).length*ROW));
  const qs=[["What convinces an exceptional company or lab?",`${role().proof.join("; ")}.`],
    ["What achievements demonstrate it?","Public, measured, reproducible work — not course certificates."],
    ["What capabilities produce those?","The graph below."],
    ["What foundations support them?","Layers 1–2. Skipping them is borrowing against your future."],
    ["What responsibilities force them?","Stage 7 — the heart of SelfPath."],
    ["What circumstances can you create today?","Also Stage 7, with dates."]];
  return opener(6,"Stage 6 · Invert the problem","Reason backward from the person","")
  + `<section class="block"><ol class="inverse">${qs.map((q,i)=>`<li><span class="inv-n" aria-hidden="true">${i+1}</span><strong>${q[0]}</strong> <span>${q[1]}</span></li>`).join("")}</ol></section>
  <section class="block block-wide">
    <p class="lede">Mark what you already have. Honest marking makes the gap — and therefore the plan — real. Completing a course is not acquiring a capability; the mastery test is.</p>
    <figure class="graph-frame cap-frame"><div class="graph-scroll">
    <svg class="graph capgraph" viewBox="0 0 ${W} ${H}" role="img" aria-label="Capability dependency graph">
      <defs><marker id="arr" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8" fill="#777"/></marker></defs>
      ${layers.map(L=>`<line x1="${colW*L}" y1="18" x2="${colW*L}" y2="${H-14}" stroke="#1b1b1b" ${L===5?'stroke-opacity="0"':""}/>
        <text x="${colW*(L-0.5)}" y="34" text-anchor="middle" font-size="12" font-weight="700" fill="#c7ff9f" letter-spacing="1.6">LAYER ${L}</text>
        <foreignObject x="${colW*(L-1)+14}" y="42" width="${colW-28}" height="40"><div xmlns="http://www.w3.org/1999/xhtml" class="fo fo-h">${esc(LAYERS[L-1]||"")}</div></foreignObject>`).join("")}
      ${edges}${nodes}</svg></div>
      <figcaption><span class="legend"><i class="sw-have"></i>Existing</span><span class="legend"><i class="sw-miss"></i>Missing</span><span class="legend">Arrow: prerequisite → capability</span></figcaption>
    </figure>
  </section>
  <section class="block"><div class="caps">
  ${gap.map(c=>`<label class="caprow ${c.status}"><input type="checkbox" data-cap="${esc(c.name)}" ${c.status==="existing"?"checked":""} aria-label="I already have: ${esc(c.name)}">
    <span class="cap-main"><span class="cap-name">${esc(c.name)}</span>
    <span class="cap-tags"><span class="tag ${c.status==="existing"?"":"grey"}">${c.status}</span><span class="tag grey">${c.kind}</span>${c.demonstrable?`<span class="tag grey">publicly demonstrable</span>`:""}</span></span>
    <span class="cap-test"><span><b>Prerequisite:</b> ${esc(c.prereq||"none")}</span><span><b>Mastery test:</b> ${esc(c.mastery)}</span></span></label>`).join("")}
  </div></section>`;
}

/* ---------- Stage 7 ---------- */
function stage7(p,sec){
  const missing = p.gap.filter(c=>c.status==="missing");
  const chain=["Future identity","Designed circumstances","Real responsibilities","Necessary capabilities","Demonstrable achievements","Actual identity"];
  return opener(7,"Stage 7 · Engineer the circumstances","The most important stage in SelfPath",`Willpower is a bad operating system. Circumstances are a good one. For every capability you need, design a real-world situation where developing it becomes <em>necessary</em> — because someone depends on you, a date is public, or feedback is unavoidable.`)
  + `<section class="block"><ol class="chain" aria-label="Circumstance chain">${chain.map((c,i)=>`<li class="${i===0||i===5?"end":""}"><span class="ch-n">${pad2(i+1)}</span><span class="ch-t">${c}</span></li>`).join("")}</ol></section>
  <section class="block">${blockHead("Circumstance Designer — one per missing capability")}
  ${missing.length?`<ol class="designer">${missing.map((c,i)=>`<li class="dz">
    <span class="dz-n" aria-hidden="true">${pad2(i+1)}</span>
    <div class="dz-cap"><div class="flabel">Desired capability</div><h4>${esc(c.name)}</h4></div>
    <div class="dz-circ"><div class="flabel">Circumstance that makes it necessary</div>
      <p class="dz-text">${esc(c.circumstance)}</p>
      <p class="small mut">Mastery evidence: ${esc(c.mastery)}</p>
      <button class="btn ghost" data-commit="${esc(c.name)}" data-circ="${esc(c.circumstance)}">Commit to this circumstance</button></div></li>`).join("")}</ol>`
    :`<div class="note">You marked every capability as existing. Either you're ready — go prove it in Stage 8 — or revisit Stage 6 with more honesty.</div>`}
  </section>
  ${achievementEngine(p,sec)}
  <section class="block">${blockHead("Design your own commitment")}
  <div class="formcard"><div class="form-grid">
    <div class="f full"><label class="flabel" for="cm-circ">Circumstance (environment, people, community)</label><input type="text" id="cm-circ" placeholder="e.g. Join the lab's weekly meeting; own their data pipeline"></div>
    <div class="f"><label class="flabel" for="cm-resp">Responsibility (what others depend on)</label><input type="text" id="cm-resp" placeholder="e.g. The pipeline runs every Monday; failures page me"></div>
    <div class="f"><label class="flabel" for="cm-date">Deadline</label><input type="date" id="cm-date"></div>
    <div class="f full"><label class="flabel" for="cm-acc">Accountability & feedback (who tells you the truth, how often)</label><input type="text" id="cm-acc" placeholder="e.g. Lab PI reviews output weekly; users file issues"></div>
    <div class="f full check healthy"><input type="checkbox" id="cm-healthy"><label class="small" for="cm-healthy"><strong>Healthy accountability check:</strong> achievable within my ${A().hours||10}h/week, ethical (no fake users or metrics), and reversible if circumstances change. Pressure that fails these tests is artificial — redesign it.</label></div>
  </div>
  <button class="btn acc" data-act="add-commitment">Add commitment</button></div>
  </section>
  ${state.commitments.length?`<section class="block">${blockHead("Your commitments")}<div class="commits">${state.commitments.map((c,i)=>`<div class="check">
    <input type="checkbox" data-commit-done="${i}" ${c.done?"checked":""} aria-label="Mark commitment done">
    <div><strong>${esc(c.circumstance)}</strong>${c.capability?` <span class="tag">${esc(c.capability)}</span>`:""}
    <div class="small mut">${esc(c.responsibility||"")}${c.deadline?` · by ${esc(c.deadline)}`:""}${c.accountability?` · feedback: ${esc(c.accountability)}`:""}</div></div></div>`).join("")}</div></section>`:""}`;
}

/* ---------- Achievement engine (Atomic Habits mechanism) ---------- */
function compoundingChart(){
  const W=1000,H=340,L=56,R=40,T=44,B=46,pts=[];
  for(let d=0;d<=365;d+=5){ const x=L+d/365*(W-L-R), y=H-B-Math.pow(1.01,d)/37.8*(H-T-B); pts.push(`${x.toFixed(0)},${y.toFixed(0)}`); }
  const grid=[0.25,0.5,0.75].map(k=>`<line x1="${L}" y1="${(H-B-(H-T-B)*k).toFixed(0)}" x2="${W-R}" y2="${(H-B-(H-T-B)*k).toFixed(0)}" stroke="#1a1a1a"/>`).join("");
  return `<svg class="graph compounding" viewBox="0 0 ${W} ${H}" role="img" aria-label="1 percent better every day compounds to about 37.8 times in a year">
    <defs><linearGradient id="cg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c7ff9f" stop-opacity=".26"/><stop offset="1" stop-color="#c7ff9f" stop-opacity="0"/></linearGradient></defs>
    ${grid}<line x1="${L}" y1="${H-B}" x2="${W-R}" y2="${H-B}" stroke="#333"/>
    <line x1="${L}" y1="${H-B}" x2="${W-R}" y2="${T}" stroke="#555" stroke-dasharray="5 7"/>
    <text x="${W-R-120}" y="${T+6}" text-anchor="end" font-size="14" fill="#a3a3a3">what you expect (linear)</text>
    <polygon points="${L},${H-B} ${pts.join(" ")} ${W-R},${H-B}" fill="url(#cg)"/>
    <polyline points="${pts.join(" ")}" fill="none" stroke="#c7ff9f" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="${W-R}" cy="${T}" r="7" fill="#c7ff9f"/>
    <text x="${L+12}" y="${H-B-22}" font-size="14" fill="#a3a3a3">the valley: effort in, results lag</text>
    <text x="${W-R-24}" y="${H-150}" text-anchor="end" font-size="24" font-weight="700" fill="#c7ff9f">1.01^365 ≈ 37.8×</text>
    <text x="${L}" y="${H-16}" font-size="13" fill="#8a8a8a">day 0</text>
    <text x="${W-R}" y="${H-16}" text-anchor="end" font-size="13" fill="#8a8a8a">day 365</text></svg>`;
}
function achievementEngine(p,sec){
  const h=p.habits;
  return `<section class="block engine-block">
    <div class="subchapter"><h3 class="sub-t">The achievement engine</h3>
    <p class="lede">Circumstances decide <em>what</em> becomes necessary. Habits decide whether you show up daily until it compounds. This is the mechanism from James Clear's <em>Atomic Habits</em> — identity-based habits — wired into your plan.</p></div>
    <div class="note big">${esc(h.principle)}</div>
    <figure class="graph-frame chart-frame">${compoundingChart()}<figcaption><span>${esc(h.compounding.note)}</span></figcaption></figure>
    <ol class="laws4">${h.fourLaws.map((l,i)=>`<li>
      <span class="law-n" aria-hidden="true">${i+1}</span>
      <div class="law-k">Law ${i+1} · ${esc(l.stage)}</div>
      <h4>${esc(l.law)}</h4><p class="small">${esc(l.selfpath)}</p></li>`).join("")}</ol>
    <p class="mut small">${esc(h.inverse)}</p>
  </section>
  <section class="block">${blockHead("Your three keystone habits")}
  <p class="mut">One per missing capability that matters most. Each is a daily vote for the identity — small, obvious, easy, satisfying.</p>
  <div class="keystones">${h.keystone.map((k,i)=>`<article class="ks">
    <div class="ks-top"><span class="ks-n" aria-hidden="true">${i+1}</span><span class="tag">identity vote</span></div>
    <h4><span class="sr">${i+1}. </span>${esc(k.capability)}</h4>
    <dl>
      <div><dt>Vote</dt><dd>${esc(k.identityVote)}</dd></div>
      <div><dt>Implementation intention</dt><dd>${esc(k.implementationIntention)}</dd></div>
      <div><dt>Habit stack</dt><dd>${esc(k.habitStack)}</dd></div>
      <div><dt>Make it easy</dt><dd>${esc(k.twoMinute)}</dd></div>
      <div><dt>Environment</dt><dd>${esc(k.environment)}</dd></div>
      <div><dt>Reward</dt><dd>${esc(k.reward)}</dd></div>
      <div><dt>Recovery</dt><dd>${esc(k.recovery)}</dd></div>
    </dl></article>`).join("")}</div>
  <div class="note">${esc(h.weeklyReview)}</div>
  <p class="mut small">Sources, paraphrased with attribution — read the originals: ${h.sources.map(esc).join(" · ")}</p>
  </section>`;
}

/* ---------- Stage 8 ---------- */
function stage8(p,sec){
  const tab = state.routeTab||"oss";
  const tabs=[["oss","A · Open source"],["product","B · Build a product"],["research","C · Research"],["ecosystem","D · Ecosystem"]];
  const spec = (rows) => `<dl class="spec">${rows.map(r=>`<div><dt>${r[0]}</dt><dd>${esc(r[1])}</dd></div>`).join("")}</dl>`;
  let body="";
  if(tab==="oss") body = `<p class="lede">Verified repositories (identity + activity checked ${"2026-12-14"} against the GitHub API). Meaningful contributions over star counts. No invented issues, no guaranteed acceptance — maintainers owe you nothing; earn review with small, tested, well-described changes.</p>
    <div class="repos">${sec.oss.map(o=>`<article class="repo">
      <div class="repo-h"><a class="repo-name" href="${o.url}" target="_blank" rel="noopener">${o.handle}</a>
      <div class="repo-tags"><span class="tag grey">difficulty: ${o.difficulty}</span><span class="tag grey">verified ${o.verified}</span></div></div>
      <div class="repo-b"><p>${o.purpose}. Required knowledge: ${sec.capabilities.slice(1,4).map(c=>c.name.toLowerCase()).join(", ")}.</p>
      <p class="small"><strong>Start:</strong> ${o.start} · <a href="${o.contributing}" target="_blank" rel="noopener">Contribution guidelines</a> (read before your first PR; if the link 404s, check the repo root — guidelines move).</p>
      <p class="small mut"><strong>Progression:</strong> user → reproducer of issues → small tested fix → regular reviewer of others' PRs → trusted contributor. The last step is reputation, and reputation is the asset.</p></div></article>`).join("")}</div>`;
  if(tab==="product") body = `<article class="specsheet"><h3>Flagship project</h3>
    <div class="spec-lead">
      <p><span class="flabel">Problem</span>${esc(sec.unsolved[0])} — for ${esc(sec.customers[0].toLowerCase())}.</p>
      <p><span class="flabel">Build</span>${esc(sec.product)}</p>
      <p><span class="flabel">Your unfair input</span>${A().build?`you said you'd build “${esc(A().build)}” — bend the flagship toward that.`:"your curiosity and constraints, from Stage 1."}</p>
    </div>
    ${spec([["Target users",sec.customers.join("; ")+" — start with exactly one team/person"],
       ["MVP","The smallest version one real user depends on weekly. No accounts, no settings page, no admin panel."],
       ["Architecture","Boring technology you can operate alone; the novelty budget goes to the core problem."],
       ["Required capabilities",sec.capabilities.slice(2,5).map(c=>c.name).join("; ")],
       ["Milestones","Week 2: ugly working core · Week 6: one external user · Week 12: retention/feedback evidence"],
       ["Deployment","Public URL from day one; uptime is part of the curriculum."],
       ["User acquisition","Direct outreach to ten named people; community posts with measured results, not announcements."],
       ["Evaluation metrics","Weekly active real users, task success rate, one quality number you publish."]])}
    <p class="mut small">The product's real function: it creates a situation where you are responsible for delivering real value. That responsibility is the teacher.</p></article>`;
  if(tab==="research") body = `<article class="specsheet"><h3>Research direction</h3>
    <div class="spec-lead one"><p><span class="flabel">Question</span>${esc(sec.research)}</p></div>
    ${spec([["Foundational papers",sec.papers.join("; ")],
       ["Hypothesis","State it so it can be wrong. Write it down before running anything."],
       ["Baseline","The strongest simple method. Beating a weak baseline proves nothing."],
       ["Methodology","Reproduce first, vary one thing, measure with uncertainty."],
       ["Data","Public datasets / open benchmarks wherever possible — reproducibility is credibility."],
       ["Evaluation","Pre-registered metric + subgroup/failure analysis."],
       ["Reproducibility","One command reruns everything; seeds, versions, and data provenance recorded."],
       ["Collaborators",sec.labs.join("; ")+" — approach with a reproduced result, not a request."],
       ["Venues",sec.conferences.join("; ")+" — workshops first; deadlines force finished work."]])}
    <p class="mut small">Goal: generate knowledge, not merely consume it.</p></article>`;
  if(tab==="ecosystem") body = `<article class="specsheet"><h3>Become a participant, not a spectator</h3>
    <div class="ledger" role="table" aria-label="Ecosystem routes">
      <div class="lg-row lg-head" role="row"><span role="columnheader">Route</span><span role="columnheader">Where</span><span role="columnheader">How (useful work first)</span></div>
    ${[["Research labs",sec.labs.join("; "),"Reproduce a lab's paper, send the artifact with one good question."],
       ["Startups to follow",sec.startups.join("; "),"Follow their engineering output; build the thing adjacent to their roadmap."],
       ["Communities",sec.communities.join("; "),"Answer questions, review PRs, write the missing tutorial."],
       ["Working groups / OSS",sec.oss.map(o=>o.handle).join("; "),"Small tested contributions, consistently, for months."],
       ["Mentorship","International programs (e.g. Google Summer of Code, Outreachy, lab internships)","Apply with public evidence attached."],
       ["Hackathons & conferences",sec.conferences.join("; "),"Submit work; a deadline with reviewers beats a private goal."],
       ["Internships",sec.companies.join("; ")+" and startups above","Your portfolio links go in the application, above the CV."],
       ["Outreach","Named practitioners in "+sec.name,"One specific, evidence-backed message. Never 'pick your brain'."]]
      .map(r=>`<div class="lg-row" role="row"><span class="lg-k" role="cell">${r[0]}</span><span class="lg-where" role="cell">${esc(r[1])}</span><span class="lg-why" role="cell">${esc(r[2])}</span></div>`).join("")}</div>
    <p class="mut small">Relationships through useful work rather than generic networking. All four routes unify around one specialization: ${esc(p.identity)}</p></article>`;
  return opener(8,"Stage 8 · Personal go-to-market","Enter the industry, don't just study it","Four complementary routes, one coherent specialization. Run them in parallel at low intensity rather than sequentially at high intensity.")
  + `<section class="block"><div class="tabs" aria-label="Routes">${tabs.map(([id,l])=>`<button data-route="${id}" class="${tab===id?"on":""}" aria-pressed="${tab===id}">${l}</button>`).join("")}</div>
    <div class="route-body">${body}</div></section>`;
}

/* ---------- Stage 9 ---------- */
function stage9(p,sec){
  return opener(9,"Stage 9 · Your curriculum","Learning, derived from necessity","Reverse-engineered from your identity, in five layers. Every item connects to a responsibility or objective — if a course doesn't serve a circumstance, it waits.")
  + p.curriculum.map(l=>`<section class="block layer ${l.items.length?"":"empty"}">
    <header class="layer-h"><span class="layer-n" aria-hidden="true">L${l.layer}</span><h3>Layer ${l.layer} — ${l.name}</h3><span class="small mut">${l.items.length} capabilit${l.items.length===1?"y":"ies"}</span></header>
    <div class="layer-items">${l.items.map(it=>`<article class="lc">
      <div class="lc-h"><h4>${esc(it.capability)}</h4><span class="tag ${it.status==="existing"?"":"grey"}">${it.status}</span></div>
      <dl class="lc-dl">
        <div><dt>Why</dt><dd>${esc(it.why)}</dd></div>
        <div><dt>Prerequisite</dt><dd>${esc(it.prereq)}</dd></div>
        <div><dt>Resources</dt><dd>${esc(it.resources.join(" · "))}</dd></div>
        <div><dt>Exercise / circumstance</dt><dd>${esc(it.exercise)}</dd></div>
        <div class="mastery"><dt>Mastery, measurably</dt><dd>${esc(it.mastery)}</dd></div>
      </dl></article>`).join("")}</div></section>`).join("");
}

/* ---------- Stage 10 ---------- */
function stage10(p,sec){
  return opener(10,"Stage 10 · Execution roadmap",`Four nested plans, scaled to ${A().hours||10}h/week`,`Workload adapts to your stated hours${A().level?`, your stage (${esc(A().level)})`:""} and constraints. Every milestone carries its own evidence and fallback.`)
  + `<section class="block"><ol class="horizons">${Object.entries(p.roadmap).map(([horizon,items])=>`<li class="hz">
    <div class="hz-h"><span class="hz-dot" aria-hidden="true"></span><h3>${horizon}</h3><span class="small mut">${items.length} milestone${items.length===1?"":"s"}</span></div>
    <div class="hz-items">${items.map(m=>`<article class="ms">
      <div class="ms-h"><h4>${esc(m.action)}</h4><span class="ms-dl">${esc(m.deadline)}</span></div>
      <p class="small mut ms-meta">Capabilities: ${esc(m.caps.join(", "))} · Depends on: ${esc(m.dep)}</p>
      <dl class="ms-facts">
        <div><dt>Deliverable</dt><dd>${esc(m.deliverable)}</dd></div>
        <div><dt>Success =</dt><dd>${esc(m.success)}</dd></div>
        <div><dt>Evidence</dt><dd>${esc(m.evidence)}</dd></div>
        <div><dt>Feedback</dt><dd>${esc(m.feedback)}</dd></div>
        <div class="fail"><dt>If it fails</dt><dd>${esc(m.fallback)}</dd></div>
      </dl></article>`).join("")}</div></li>`).join("")}</ol></section>
  <section class="block">${blockHead("Weekly operating schedule")}
    <div class="weekbar" role="img" aria-label="Weekly hours: ${esc(p.weekly.map(w=>`${w.hours}h ${w.block}`).join(", "))}">${p.weekly.map((w,i)=>`<span class="wb c${i}" style="flex:${w.hours}"><b>${w.hours}h</b></span>`).join("")}</div>
    <div class="ledger week" role="table" aria-label="Weekly operating schedule">
      <div class="lg-row lg-head" role="row"><span role="columnheader">Block</span><span role="columnheader">Hours</span><span role="columnheader">Why</span></div>
      ${p.weekly.map((w,i)=>`<div class="lg-row" role="row"><span class="lg-k" role="cell"><i class="sw c${i}" aria-hidden="true"></i>${w.block}</span><span class="lg-h" role="cell">${w.hours}h</span><span class="lg-why" role="cell">${w.note}</span></div>`).join("")}
    </div>
  </section>`;
}

/* ---------- Stage 11 ---------- */
function stage11(p,sec){
  const sev = (s) => /^high/.test(s) ? "high" : s==="low" ? "low" : "med";
  return opener(11,"Stage 11 · Challenge the plan","Stress test before you commit","A plan that only works if everything goes right is a wish. Each risk below gets a mitigation that preserves optionality without eliminating focus.")
  + `<section class="block"><ol class="risks">${p.risks.map((r,i)=>`<li class="risk sev-${sev(r.severity)}">
    <div class="risk-h"><span class="risk-n" aria-hidden="true">${pad2(i+1)}</span><span class="sev">severity: ${esc(r.severity)}</span></div>
    <h4>${esc(r.risk)}</h4>
    <p class="small"><strong>Mitigation:</strong> ${esc(r.mitigation)}</p></li>`).join("")}</ol></section>
  <section class="block">${blockHead("Transferable core — valuable in every future")}
  <p class="tags-lg">${sec.transferable.map(t=>`<span class="tag">${esc(t)}</span>`).join("")}
  <span class="tag">${esc(sectorById(p.alternative).name)} (alternative)</span></p>
  <div class="note">Focus with a fallback: primary <strong>${esc(sec.name)}</strong>, alternative <strong>${esc(sectorById(p.alternative).name)}</strong>, shared transferable core above. Review quarterly (operating system); switch on evidence, not on mood.</div>
  </section>`;
}

/* ---------- Stage 12 ---------- */
function stage12(p,sec){
  const date = new Date().toISOString().slice(0,10);
  return `<header class="chapter doc-chapter">
    <div class="chapter-no" aria-hidden="true"><span class="cn">12</span><span class="cn-of">/12</span></div>
    <div class="kicker chapter-k">Stage 12 · Your SelfPath document</div>
    <h2 class="display chapter-t">My SelfPath — Engineering My Future Self</h2>
    <p class="lede doc-id">${esc(p.identity)}</p>
  </header>
  <section class="block doc-spread">
    <div class="doc-main">
      <div class="doc-tiles">
        <div class="tile-s"><div class="flabel">Primary sector</div><strong>${esc(sec.name)}</strong><p class="small">${esc(sec.tagline)}</p></div>
        <div class="tile-s"><div class="flabel">Alternative</div><strong>${esc(sectorById(p.alternative).name)}</strong><p class="small">Kept warm, explicitly reversible.</p></div>
        <div class="tile-s"><div class="flabel">Identity</div><strong>${esc(role().name)}</strong><p class="small">${A().hours||10}h/week · ${esc(A().geo||"global")} · risk: ${esc(A().risk||"medium")}</p></div>
      </div>
      <p class="doc-body">The full document — executive summary, profile, ecosystem map, capability gaps, circumstance strategy, all four routes, curriculum, 30/90-day/year/graduation plans, weekly schedule, metrics, risks, sources, and your commitment statement — is generated from <em>your</em> answers, not a template with names swapped.</p>
      <div class="doc-actions">
        <button class="btn acc xl" data-act="pdf-full">Download full PDF</button>
        <button class="btn ghost" data-act="pdf-one">One-page action plan (PDF)</button>
        <button class="btn ghost" data-act="export">Export profile (JSON)</button>
        <button class="btn ghost" data-act="mentor">Copy mentor prompt</button>
      </div>
      <p class="mut small">PDFs are generated on-device via your browser's print engine: selectable text, clickable references, page numbers. Optional AI refinement: the mentor prompt lets you paste your plan into any LLM you choose — SelfPath itself needs no API key and pretends to be nothing it isn't.</p>
    </div>
    <div class="doc-cover" aria-hidden="true">
      <div class="paper paper-back"></div>
      <div class="paper">
        <div class="paper-k"><span>SelfPath</span><span>${date}</span></div>
        <svg class="paper-route" viewBox="0 0 200 64"><path d="M4 58 C 60 58, 70 22, 118 26 S 176 8, 194 8" fill="none" stroke="#0a7a5c" stroke-width="3" stroke-linecap="round"/><circle cx="194" cy="8" r="5" fill="#0a7a5c"/></svg>
        <div class="paper-t">My SelfPath</div>
        <div class="paper-s">Engineering My Future Self</div>
        <p class="paper-id">${esc(p.identity)}</p>
        <div class="paper-foot"><span>${esc(sec.name)}</span><span>${esc(role().name)}</span></div>
      </div>
    </div>
  </section>
  ${mentorPanel(p,sec)}
  <section class="block">${blockHead("Personal commitment statement")}
  <blockquote class="signature">I will become a ${esc(role().name.toLowerCase())} in ${esc(sec.name.toLowerCase())} by engineering my circumstances, not by waiting for motivation. My first commitment starts this week, my evidence is public, and I review and adapt quarterly. — ${date}</blockquote></section>
  <section class="block">${blockHead("Sources & references")}
  <ul class="sources small">${SOURCES.map(s=>`<li><a href="${s.url}" target="_blank" rel="noopener">${esc(s.label)}</a> — verified ${s.date}</li>`).join("")}
  <li>Open-source catalog: each repository's identity/activity verified against the GitHub API on 2026-12-14 (one rename caught: NREL/OpenStudio → NatLabRockies/OpenStudio).</li></ul>
  <p class="mut small">Facts, recommendations, predictions, and subjective assessments are distinguished throughout. Company/investor names are representative ecosystem examples, not funding claims. No job openings, statistics, or contribution opportunities are fabricated.</p></section>`;
}

/* ---------- Operating system ---------- */
function osView(){
  const p=plan(), sec=sector();
  const kinds=["weekly commitment","achievement","github contribution","research progress","product milestone","relationship","capability assessment","monthly reflection","quarterly review"];
  return `<main class="os">
  <header class="os-head">
    <div class="kicker">Personal career operating system</div>
    <h2 class="display">Learn → Build → Contribute → Publish → Feedback → <em>Adapt</em></h2>
    <p class="lede">Focus on verifiable outcomes, not activity. <span class="os-id">${esc(p.identity)}</span></p>
  </header>
  <div class="bento">
    <section class="tile t-votes">${votesView(p)}</section>
    <section class="tile t-week"><h3>This week's shape (${A().hours||10}h)</h3>
      <div class="weekbar sm" aria-hidden="true">${p.weekly.map((w,i)=>`<span class="wb c${i}" style="flex:${w.hours}"><b>${w.hours}h</b></span>`).join("")}</div>
      ${p.weekly.map((w,i)=>`<p class="small wk"><i class="sw c${i}" aria-hidden="true"></i><span><strong>${w.hours}h</strong> — ${w.block}</span></p>`).join("")}
      <p class="small mut">Monthly: reflection entry below. Quarterly: re-run Stage 11, revise identity if evidence says so, regenerate the PDF.</p></section>
    <section class="tile t-commit"><h3>Commitments</h3>
      ${state.commitments.length?state.commitments.map((c,i)=>`<div class="check"><input type="checkbox" data-commit-done="${i}" ${c.done?"checked":""} aria-label="Mark commitment done">
        <div><strong>${esc(c.circumstance)}</strong><div class="small mut">${esc(c.responsibility||"")}${c.deadline?` · by ${esc(c.deadline)}`:""}</div></div></div>`).join("")
        :`<p class="mut">None yet — design one in Stage 7.</p>`}
      <button class="btn ghost" data-goto="7">Design circumstances</button></section>
    <section class="tile t-log"><h3>Log an outcome</h3>
      <div class="logform">
        <select id="log-kind" aria-label="Entry type">${kinds.map(k=>`<option>${k}</option>`).join("")}</select>
        <input type="text" id="log-text" placeholder="What happened? Link the evidence (PR, post, user, result)…" aria-label="Outcome">
        <button class="btn acc" data-act="add-log">Log it</button>
      </div>
      ${state.log.length?`<h3 class="evlog-h">Evidence log</h3><ol class="evlog">${[...state.log].reverse().map(e=>`<li class="ev">
        <span class="ev-dot" aria-hidden="true"></span><div><span class="tag">${esc(e.kind)}</span> <span class="small mut">${esc(e.date)}</span><div class="ev-t">${esc(e.text)}</div></div></li>`).join("")}</ol>`:""}
    </section>
    <section class="tile t-mentor">${mentorPanel(p,sec)}</section>
    <section class="tile t-alt"><div class="alt-h"><h3>Alternative paths</h3>
      <p class="mut">Snapshot this plan, explore a different sector/identity, and restore anytime — exploring never destroys your existing plan.</p></div>
      <div class="row"><button class="btn ghost" data-act="snapshot">Snapshot current plan</button>
      <button class="btn ghost" data-act="pdf-full">Regenerate PDF</button>
      <button class="btn ghost" data-goto="5">Revise identity</button></div>
      ${state.snapshots.length?`<div class="snaps">${state.snapshots.map((s,i)=>`<div class="check"><div><strong>${esc(s.label)}</strong>
        <span class="small mut">${esc(s.date)}</span> <button class="chip sm" data-restore="${i}">Restore</button></div></div>`).join("")}</div>`:""}
    </section>
  </div>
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
  return `<div class="votes-h"><h3>Identity votes</h3>
    <div class="vstats"><div class="vstat"><b>${streak}</b><span>day${streak===1?"":"s"} streak</span></div><div class="vstat"><b>${total}</b><span>total votes</span></div></div></div>
  <p class="mut">Every action is a vote for the person you want to become. Cast today's votes — the two-minute version counts.</p>
  ${missedYesterday && !cast.length ? `<div class="note warn"><strong>Never miss twice.</strong> Yesterday was the accident. Today's two-minute vote is the recovery — not a heroic catch-up.</div>` : ""}
  <div class="votes">${p.habits.keystone.map((k,i)=>`<label class="vote ${cast.includes(i)?"on":""}">
    <input type="checkbox" data-vote="${i}" ${cast.includes(i)?"checked":""} aria-label="Cast vote: ${esc(k.capability)}">
    <span><strong>${esc(k.capability)}</strong><span class="small mut">${esc(k.habitStack)}</span></span></label>`).join("")}</div>`;
}


/* ---------- Local mentor (on-device LLM writing help) ---------- */
let mentorWorker = null, mentorTask = "sharpen", mentorModel = "default", mentorReady = false;
function mentorPanel(p, sec){
  return `<section class="block mentor" id="mentor-panel">
    <div class="kicker">Local mentor · runs on your device</div>
    <h3 class="mentor-h">A small language model, inside this page.</h3>
    <p class="mut">Writing help for your plan — sharpen, challenge, draft. It runs 100% on-device (WebGPU or WASM) after a one-time model download, cached by your browser. Nothing you type or generate leaves this device. Small model, honest limits: drafts, not truth. The deterministic engine remains the source of your plan.</p>
    <div class="mentor-models" role="group" aria-label="Choose local model">
      ${MENTOR_MODELS.map(m=>`<button class="chip ${mentorModel===m.id?"on":""}" data-mentor-model="${m.id}" aria-pressed="${mentorModel===m.id}">${esc(m.label)} · ~${m.sizeMB}MB${m.webgpuOnly?" · WebGPU":""}</button>`).join("")}
    </div>
    <p class="small mut" id="mentor-note">${esc(MENTOR_MODELS.find(m=>m.id===mentorModel).note)} Download starts only when you click load.</p>
    <div class="row">
      <button class="btn acc" data-act="mentor-load">Load model on this device</button>
      <span class="small mut" id="mentor-status" role="status"></span>
    </div>
    <div class="bar mentor-bar" hidden id="mentor-bar"><i style="width:0%"></i></div>
    <div class="mentor-tasks" role="group" aria-label="Mentor tasks">
      ${MENTOR_TASKS.map(t=>`<button class="chip ${mentorTask===t.id?"on":""}" data-mentor-task="${t.id}" aria-pressed="${mentorTask===t.id}">${esc(t.label)}</button>`).join("")}
    </div>
    <div class="row"><button class="btn" data-act="mentor-run" ${mentorReady?"":"disabled"}>Generate draft</button>
    <button class="btn ghost" data-act="mentor-apply" hidden id="mentor-apply">Apply as identity statement</button></div>
    <textarea id="mentor-out" class="mentor-out" placeholder="Your draft will stream here. Edit it freely — it is yours." aria-label="Local mentor draft"></textarea>
  </section>`;
}
function mentorSay(text){ const el=$("#mentor-status"); if(el) el.textContent=text; }
function ensureMentorWorker(){
  if (mentorWorker) return mentorWorker;
  mentorWorker = new Worker("src/llm-worker.js", { type:"module" });
  mentorWorker.onmessage = (e)=>{
    const m=e.data||{};
    if(m.type==="status") mentorSay(m.status);
    if(m.type==="progress"){ const bar=$("#mentor-bar"); if(bar){bar.hidden=false; bar.firstElementChild.style.width=m.pct+"%";}
      mentorSay(`Downloading model… ${m.pct}% (${m.file||""})`); }
    if(m.type==="ready"){ mentorReady=true; mentorSay(`Ready: ${m.repo} on ${m.device} (${m.dtype}). Cached for next time.`);
      const bar=$("#mentor-bar"); if(bar) bar.hidden=true;
      document.querySelectorAll("[data-act='mentor-run']").forEach(b=>b.disabled=false); }
    if(m.type==="token"){ const out=$("#mentor-out"); if(out){ out.value+=m.text; out.scrollTop=out.scrollHeight; } }
    if(m.type==="done"){ mentorSay("Draft ready — edit it, it's yours.");
      const ap=$("#mentor-apply"); if(ap) ap.hidden = mentorTask!=="sharpen"; }
    if(m.type==="error"){ mentorSay("Local model unavailable: "+m.error+" Your plan is unaffected — try the Tiny model or copy the mentor prompt instead."); }
  };
  mentorWorker.onerror = (e)=>mentorSay("Local model failed to start: "+(e.message||"worker error")+". Your plan is unaffected.");
  return mentorWorker;
}

/* ---------- Data view ---------- */
function dataView(){
  return `<main class="dataview"><div class="dv-grid">
  <div class="dv-main">
    <div class="kicker">Data integrity & privacy</div><h2 class="display">Your answers stay on this device</h2>
    <p class="lede">No backend, no account, no analytics, no API secrets in frontend code. Personal profiles are never committed to the public repository.</p>
    <div class="row dv-actions">
      <button class="btn" data-act="export">Export complete profile (JSON)</button>
      <label class="btn ghost" style="cursor:pointer">Import profile<input type="file" id="import-file" accept="application/json" hidden></label>
      <button class="btn ghost danger" data-act="delete">Delete all stored data</button>
    </div>
    <p class="mut small" id="data-msg"></p>
  </div>
  <aside class="tile dv-side"><h3>How recommendations work</h3>
  <p class="mut">A deterministic rule-based engine scores fifteen sectors against your curiosity, mode, field, strengths, hours, risk, values, geography, and orientation, then derives capabilities, circumstances, routes, curriculum, and roadmaps from the chosen sector and role. Same answers, same plan. It is not an LLM and does not pretend to be one. Knowledge base v${DATA_VERSION}; maintenance guide in the repo's docs/DATA.md.</p></aside>
  </div></main>`;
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
    if(act==="data"){state.view="data";lastScreen="data";document.body.dataset.view="data";$("#app").classList.remove("settled");$("#app").innerHTML=header()+dataView()+footer();bind();save();window.scrollTo({top:0,behavior:"instant"});}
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
    if(act==="mentor-load"){
      const m=MENTOR_MODELS.find(x=>x.id===mentorModel);
      if(!confirm(`Download ${m.label} (~${m.sizeMB}MB) once and run it on this device? It is cached by your browser; nothing you write leaves the device.`)) return;
      mentorSay("Starting local model…");
      ensureMentorWorker().postMessage({type:"load",repo:m.repo,webgpuOnly:m.webgpuOnly});
    }
    if(act==="mentor-run"){
      const out=$("#mentor-out"); if(out) out.value="";
      mentorSay("Thinking locally…");
      ensureMentorWorker().postMessage({type:"generate",
        messages:buildMentorPrompt(mentorTask,A(),plan(),sector(),role())});
    }
    if(act==="mentor-apply"){
      const out=$("#mentor-out"); const text=(out?.value||"").trim();
      if(text){ A().identityOverride=text; save(); mentorSay("Applied as your identity statement."); render(); }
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
  // Before/after: the wipe position lives in --v on the frame, so CSS can lay it out as a
  // vertical wipe on desktop and a rising tide on mobile. Higher value = more future self.
  const ba=$("#ba-range");
  if(ba){ const frame=ba.closest(".ba");
    const apply=(v=ba.value)=>{ frame.style.setProperty("--v", v); ba.setAttribute("aria-valuetext", `${Math.round(v)}% future self`); };
    ba.oninput=()=>apply(); apply(); introSweep(ba, frame, apply); }
  const range=$("#qrange");
  if(range) range.oninput=()=>{ A().hours=Number(range.value); save();
    $("#qhours").innerHTML=hoursHTML(range.value); range.style.setProperty("--fill", hoursFill(range.value)); };
  // Maps pan on small screens: start centred on the hub.
  document.querySelectorAll(".graph-scroll[data-center]").forEach(el=>{ if(el.scrollWidth>el.clientWidth) el.scrollLeft=(el.scrollWidth-el.clientWidth)/2; });
  document.querySelectorAll("[data-pick-primary]").forEach(el=>el.onclick=()=>{A().primarySector=el.dataset.pickPrimary;render();});
  document.querySelectorAll("[data-pick-alt]").forEach(el=>el.onclick=()=>{A().alternativeSector=el.dataset.pickAlt;render();});
  document.querySelectorAll("[data-pick-role]").forEach(el=>el.onclick=()=>{captureText();A().role=el.dataset.pickRole;render();});
  document.querySelectorAll("[data-mentor-model]").forEach(el=>el.onclick=()=>{mentorModel=el.dataset.mentorModel;render();});
  document.querySelectorAll("[data-mentor-task]").forEach(el=>el.onclick=()=>{mentorTask=el.dataset.mentorTask;render();});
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
  document.querySelectorAll(".node[tabindex]").forEach(el=>el.onkeydown=(e)=>{ if(e.key==="Enter"||e.key===" "){ e.preventDefault(); el.onclick?.(); } });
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
// The Remini moment: the first time the frame scrolls into view, the future wipes in once.
function introSweep(input, frame, apply){
  if (reduceMotion() || !("IntersectionObserver" in window) || $("#app").classList.contains("settled")) return;
  const target = Number(input.value), from = 12;
  input.value = from; apply(from);
  // Any user input wins immediately — the sweep never fights a hand or a key.
  let t0 = null, stopped = false;
  const stop = () => { stopped = true; };
  ["pointerdown","keydown","input"].forEach(ev=>input.addEventListener(ev, stop, {once:true}));
  const io = new IntersectionObserver((entries)=>{
    if (!entries.some(e=>e.isIntersecting)) return;
    io.disconnect();
    if (stopped) return;
    const step = (t) => { if (stopped || !input.isConnected) return; t0 ??= t;
      const k = Math.min(1, (t-t0)/1400), e = 1-Math.pow(1-k,3), v = from+(target-from)*e;
      input.value = Math.round(v); apply(v); if (k<1) requestAnimationFrame(step); };
    setTimeout(()=>requestAnimationFrame(step), 220);
  }, {threshold:0.45});
  io.observe(frame);
}
function captureText(){
  const t=$("#qtext");
  if(t&&state.view==="journey"&&state.stage===1) A()[QUESTIONS[state.q].id]=t.value.trim();
  const io=$("#identity-override");
  if(io) A().identityOverride=io.value.trim();
  save();
}

render();
