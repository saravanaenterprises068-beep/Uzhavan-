import corners from "./fieldCorners.html?raw";
import harvest from "./harvest.html?raw";
import "./riceMotion.css";

const motion = matchMedia("(prefers-reduced-motion: no-preference)");
const key = "uzhavan-rice-motion";
const random = (min, max) => min + Math.random() * (max - min);
const layers = new Set();

const capacity = 64;
const trailerCapacity = 3;
const storageKey = "uzhavan-harvest";
const scene = document.createElement("div");
scene.className = "harvest-scene";
scene.setAttribute("aria-hidden", "true");
// Each copy needs its own SVG gradients, clips and wheel references.
let serial = 0;
function makeRig() {
  const template = document.createElement("template");
  const prefix = "harvest-" + serial++ + "-";
  template.innerHTML = harvest.replace(/(id="|url\(#|href="#)(tractor-|sack-)/g, "$1"+prefix+"$2");
  return template.content.firstElementChild;
}

const openRig = makeRig();
openRig.querySelector(".harvest-tractor").remove();
const sack = openRig.querySelector(".harvest-sack");
const overflow = document.createElement("span");
overflow.className = "harvest-extra";
scene.append(openRig, overflow);
const waiting = [];
const fleet = new Map(); // rig → number of sacks reserved for its trip
let loading = false;
let collected = 0;
let inTransit = 0;
let generation = 0;

function clear() {
  generation++;
  for (const layer of layers) layer.remove();
  layers.clear();
  for (const animation of scene.getAnimations({subtree:true})) animation.cancel();
  for (const rig of [...waiting,...fleet.keys()]) rig.remove();
  waiting.length = 0;
  fleet.clear();
  inTransit = 0;
  loading = false;
}

// Count every grain until its tractor exits. Only materialize the visible queue.
function level() {
  const remainder = collected % capacity;
  sack.style.setProperty("--level",70*(1-remainder/capacity)+"px");
  let queued = Math.floor(collected/capacity);
  for (const load of fleet.values()) queued -= load;
  const slots = innerWidth <= 600 ? 2 : 3;
  const visible = Math.min(queued,slots-Number(loading));
  scene.style.setProperty("--bay",slots);
  while (waiting.length > visible) waiting.pop().remove();
  while (waiting.length < visible) {
    const rig = makeRig();
    rig.classList.add("packed");
    waiting.push(rig);
    scene.append(rig);
    rig.querySelector(".harvest-sack").animate([
      {transform:"translateX(-80%) scale(.85)"}, {transform:"translateY(-15%)"}, {transform:"none"}
    ],{duration:320,easing:"ease-out"});
  }
  waiting.forEach((rig,i)=>rig.style.setProperty("--slot",slots-i-Number(loading)));
  overflow.hidden = queued <= visible;
  overflow.textContent = "+" + (queued-visible);
  try { sessionStorage.setItem(storageKey,String(collected)); } catch {}
}

function available() {
  return motion.matches && !document.hidden && !document.querySelector(
    '#rice-wait:not(.arrived), dialog[open], .quote-modal.open, .mobile-nav-overlay.open'
  );
}

async function pickup() {
  if (loading || !waiting.length || fleet.size >= 2 || !available()) return;
  loading = true;
  const run = generation;
  const rig = waiting.shift();
  fleet.set(rig,1);
  const tractor = rig.querySelector(".harvest-tractor");
  let cargo = rig.querySelector(".harvest-sack");
  rig.classList.add("dispatching");
  tractor.style.visibility = "hidden";
  const width = rig.offsetWidth;
  const vehicleWidth = tractor.getBoundingClientRect().width;

  const drive = (element,from,to,duration,easing) => {
    const options = {duration,easing,fill:"forwards"};
    for (const wheel of tractor.querySelectorAll(".tyre")) {
      const radius = wheel.getBoundingClientRect().width / 2;
      wheel.animate([{transform:"rotate(0rad)"},{transform:"rotate("+((to-from)/radius)+"rad)"}],options);
    }
    return element.animate([{transform:"translateX("+from+"px)"},{transform:"translateX("+to+"px)"}],options).finished;
  };
  try {
    await rig.animate([{},{}],{duration:330}).finished;
    const approach = rig.offsetLeft + vehicleWidth;
    tractor.style.removeProperty("visibility");
    await drive(tractor,-approach,0,1200,"cubic-bezier(.28,.55,.38,1)");
    // Load front to back. Recheck the queue after every lift so newly
    // filled sacks can catch this ride, even when only one was ready on arrival.
    let origin = 0;
    while (true) {
      const load = fleet.get(rig);
      const slot = (trailerCapacity-load)*62.5;
      await cargo.animate([
        {transform:`translateX(${origin}%)`},
        {transform:`translateX(${origin}%) scale(1.07,.92)`,offset:.1},
        {transform:`translate(${(origin+slot)/2}%,-84%) scale(.76) rotate(7deg)`,offset:.5},
        {transform:`translate(${slot}%,-46%) scale(.79,.67)`,offset:.86},
        {transform:`translate(${slot}%,-48%) scale(.76)`}
      ],{duration:540,easing:"ease-in-out",fill:"forwards"}).finished;
      if (generation !== run) return;
      if (load === trailerCapacity || !waiting.length) break;
      const next = waiting.shift();
      origin = 100*(next.getBoundingClientRect().left-rig.getBoundingClientRect().left)/width;
      cargo = next.querySelector(".harvest-sack");
      cargo.getAnimations().forEach(animation=>animation.cancel());
      rig.append(cargo);
      next.remove();
      fleet.set(rig,load+1);
      level();
    }
    const distance = innerWidth + width - rig.offsetLeft;
    const duration = Math.min(4100,2000+innerWidth*1.3);
    const departure = drive(rig,0,distance,duration,"linear");
    // Release the loading bay only once the entire trailer has cleared it.
    await Promise.all([departure, (async () => {
      await rig.animate([{},{}],{duration:duration*Math.min(1,(vehicleWidth+width*.25)/distance)}).finished;
      if (run !== generation) return;
      loading = false;
      level();
      pickup();
    })()]);
    if (run !== generation) return;
    collected -= capacity * fleet.get(rig);
    fleet.delete(rig);
    rig.remove();
    level();
    pickup();
  } catch (error) {
    if (error.name !== "AbortError") throw error;
  }
}

function scatter(x,y,direction, wave=false, travel=0, source=null) {
  if (!motion.matches || document.hidden || document.querySelector("#rice-wait:not(.arrived)")) return;
  const local = !available();
  if (local && (source || wave)) return;
  const count = local ? 6 : source ? 4 : wave ? 16 : 10;
  // Limit particle work during very fast clicks without losing the rice.
  if (layers.size >= 10) {
    if (!local) {
      collected += count;
      level();
      pickup();
    }
    return;
  }
  const run = generation;
  if (!local) inTransit += count;
  const layer = document.createElement("div");
  layer.className = "rice-motion";
  layer.setAttribute("aria-hidden", "true");
  layers.add(layer);
  document.body.append(layer);
  if (local && document.querySelector("dialog[open]") && layer.showPopover) {
    layer.popover = "manual";
    layer.showPopover();
  }
  const target = sack.getBoundingClientRect();
  const flights = [];
  for (let i=0;i<count;i++) {
    const grain = document.createElement("i");
    layer.append(grain);
    const t = (i+Math.random())/count;
    const origin = source?.children[i]?.getBoundingClientRect();
    const sx = origin?.x ?? (wave ? innerWidth*t : x+random(-12,12)-travel*(1-t));
    const sy = origin?.y ?? (wave ? -14 : y+random(-6,6));
    const endX = local ? sx + random(-52,52) : target.left + target.width*random(.33,.67)-7;
    const endY = local ? sy + random(42,92) : target.top + target.height*.22;
    const rise = Math.min(sy-5,random(35,85));
    const drift = direction*20 + random(-36,36);
    const angle = random(-90,90);
    const spin = random(190,420)*(i%2 ? -1 : 1);
    // Sample the curve so grains fan out, then converge at the open rim.
    const frames = Array.from({length:19},(_,n)=>{
      const u = n/18;
      const progress = u*u*(3-2*u);
      const px = sx+(endX-sx)*progress + drift*Math.sin(2*Math.PI*u)*(1-u);
      const py = sy+(endY-sy)*u*u - (wave ? 0 : rise*4*u*(1-u));
      return {opacity:Math.min(1,n/2,(18-n)/2),
        transform:"translate3d("+px+"px,"+py+"px,0) rotate("+(angle+spin*u)+"deg) scale("+(1-u*.44)+")"};
    });
    flights.push(grain.animate(frames,{duration:local ? 520 : random(730,980),delay:t*180}).finished);
  }
  Promise.allSettled(flights).then(()=>{
    layer.remove();
    layers.delete(layer);
    if (local || generation!==run) return;
    inTransit-=count;
    collected+=count;
    level();
    sack.animate([{transform:"scale(1)"},{transform:"scale(1.1,.9)"},{transform:"scale(1)"}],{duration:220});
    pickup();
  });
}

export function installRiceMotion() {
  document.body.insertAdjacentHTML("beforeend",corners);
  document.body.append(scene);
  const field = document.querySelector(".field-corners");
  const arm = field.querySelector(".field-arm");
  let lastScroll = window.scrollY;
  window.addEventListener("scroll", () => {
    if (!motion.matches || Math.abs(window.scrollY-lastScroll)<24) return;
    lastScroll = window.scrollY;
    const lift = arm.getAnimations().find(animation=>animation.animationName==="liftSheaf");
    const progress = lift?.effect.getComputedTiming().progress;
    if (progress == null || progress < .8) return;
    const advance = (1-progress)*lift.effect.getTiming().duration;
    for (const animation of field.getAnimations({subtree:true})) {
      if (animation.effect.getTiming().iterations===Infinity) animation.currentTime += advance;
    }
  }, {passive:true});
  function restore() {
    try { collected = Math.max(0,Math.floor(Number(sessionStorage.getItem(storageKey)) || 0)); } catch {}
    level();
  }
  restore();
  window.addEventListener("resize",level);
  // Use the crop and farmer's actual animation cycles, including scroll advances.
  function harvestCycle(event) {
    if (event.animationName !== "dropRice" || event.target.previousElementSibling) return;
    scatter(0,0,0,false,0,event.target.parentElement);
  }
  document.addEventListener("animationstart",harvestCycle);
  document.addEventListener("animationiteration",harvestCycle);
  const ready = () => {
    pickup();
    if (arrival) {
      scatter(arrival.fraction*innerWidth,0,arrival.direction||1,true);
      arrival=null;
    }
  };
  let arrival;
  window.addEventListener("uzhavan:page-ready",ready,{once:true});
  document.addEventListener("visibilitychange",ready);
  document.addEventListener("close",ready,true);
  document.addEventListener("click",()=>setTimeout(pickup,300));
  let lastPress;
  document.addEventListener("click", event => {
    if (!motion.matches || event.button !== 0 || !event.isTrusted) return;
    const control = event.target.closest?.("button, a[href], [role=button], [role=tab]");
    // Pointer clicks anywhere use the real coordinates. Keyboard activations use
    // the control centre, ignoring the second click browsers forward from labels.
    if (!event.detail && !control) return;
    const rect = control?.getBoundingClientRect();
    const x = event.detail ? event.clientX : rect.left + rect.width/2;
    const y = event.detail ? event.clientY : rect.top + rect.height/2;
    const group = control?.closest('[role=tablist], #primary-menu, #mobile-menu, .ps-cats');
    const old = group?.querySelector('[aria-selected=true], [aria-current=page], [aria-pressed=true]')?.getBoundingClientRect();
    const travel = old?.width ? rect.left + rect.width / 2 - old.left - old.width / 2 : 0;
    const label = control?.getAttribute("aria-label") || control?.textContent.trim() || "";
    const direction = Math.sign(travel) || (/prev|back|left/i.test(label) ? -1 : /next|right/i.test(label) ? 1 : 0);
    lastPress = control ? {fraction:x / innerWidth, direction, time:Date.now()} : null;
    scatter(x, y, direction, false, travel);
  }, true);

  // Carry a click through full document navigation, including programmatic checkout.
  window.addEventListener("pagehide", () => {
    collected += inTransit;
    level();
    clear();
    if (!lastPress || Date.now() - lastPress.time > 1600) return;
    try { sessionStorage.setItem(key, JSON.stringify(lastPress)); } catch {}
    lastPress = null;
  });
  window.addEventListener("pageshow", () => {
    restore();
    pickup();
    let press;
    try {
      press = JSON.parse(sessionStorage.getItem(key));
      sessionStorage.removeItem(key);
    } catch { return; }
    if (!press || Date.now() - press.time > 8000 || !motion.matches) return;
    if (performance.getEntriesByType("navigation")[0]?.type === "reload") return;
    arrival=press;
    if (available()) ready();
  });
  motion.addEventListener("change", () => {clear(); restore(); ready()});
}
