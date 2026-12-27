import HubMap from "./HubMap";
import AdminDialog from "./AdminDialog";
import {loginPopup} from "./loginPopup";
import {currentBuyer, requireBuyer} from "./buyer";
import { offlineStore } from "./ReferencePrices";
import SellerDetails from "./SellerDetails";
import { Tracking } from "./ParcelCheckout";
import { Hubs, Dispatch } from "./HubAdmin";
import EnquiryAdmin from "./EnquiryAdmin";
import SiteEditor from "./SiteEditor";
import { RiceShop, readBasket, basketKey } from "./RiceShop";
const isShop = location.pathname.replace(/\/+$/, "") === "/shop";
const shopName = "Uzhavan";
import Account, { SaveRice } from "./Account";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

import usePreviewMotion from "./usePreviewMotion";
import BasketDelivery, { SackTie, TiedSack, WovenBasket } from "./BasketDelivery";

export const money = (amount) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount ?? 0);

export async function api(path, options = {}) {
  let response;
  try {
    response = await fetch(path, {
      ...options,
      credentials: "same-origin",
      headers: {
        ...(options.body ? { "Content-Type": "application/json" } : {}),
        ...options.headers,
      },
    });
  } catch (error) {
    if (error instanceof TypeError) {
      throw new Error("The shop is temporarily unavailable. Please try again later.");
    }
    throw error;
  }
  if (response.status === 204) {
    return null;
  }
  const responseBody = await response.text();
  let result;
  try {
    if (!responseBody.trim()) {
      throw new SyntaxError("Empty response body.");
    }
    result = JSON.parse(responseBody);
  } catch {
    throw new Error("The shop is temporarily unavailable. Please try again later.");
  }
  if (!response.ok) {
    const error = new Error(result.error ?? "The request could not be completed.");
    error.status = response.status;
    throw error;
  }
  return result;
}

function Icon({ name, size = 20 }) {
  const paths = {
    profile: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>,
    bag: <><path d="M5 8h14l1 13H4L5 8Z" /><path d="M9 8V6a3 3 0 0 1 6 0v2" /><path d="M9 13c1.8 1.4 4.2 1.4 6 0" /></>,
    arrow: <><path d="M5 12h14" /><path d="m13 6 6 6-6 6" /></>,
    leaf: <><path d="M20 4c-9 0-15 4-15 11a5 5 0 0 0 5 5c7 0 11-6 10-16Z" /><path d="M5 19c3-4 6-7 12-10" /></>,
    grain: <><path d="M12 21V4" /><path d="M12 9C8 9 6 7 6 4c4 0 6 2 6 5Z" /><path d="M12 13c4 0 6-2 6-5-4 0-6 2-6 5Z" /><path d="M12 17c-4 0-6-2-6-5 4 0 6 2 6 5Z" /><path d="M12 21c4 0 6-2 6-5-4 0-6 2-6 5Z" /></>,
    close: <><path d="m6 6 12 12M18 6 6 18" /></>,
    plus: <><path d="M12 5v14M5 12h14" /></>,
    minus: <path d="M5 12h14" />,
    edit: <><path d="m14 5 5 5" /><path d="M4 20h4l11-11a2.1 2.1 0 0 0-4-4L4 16v4Z" /></>,
    trash: <><path d="M4 7h16M10 11v6m4-6v6M6 7l1 14h10l1-14M9 7V4h6v3" /></>,
    print: <><path d="M7 8V3h10v5M7 17H5a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" /><path d="M7 14h10v7H7z" /><path d="M17 11h.01" /></>,
    check: <path d="m5 12 4 4L19 6" />,
    sprout: <><path d="M12 21v-9" /><path d="M12 14c-5 0-8-3-8-8 5 0 8 3 8 8Z" /><path d="M12 11c0-5 3-8 8-8 0 5-3 8-8 8Z" /></>,
  };
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      {paths[name] ?? paths.grain}
    </svg>
  );
}

function readSavedCart() {
  try {
    const saved = localStorage.getItem("ulavan-rice-cart");
    const parsed = saved ? JSON.parse(saved) : [];
    return Array.isArray(parsed)
      ? parsed.filter((item) => typeof item.productId === "string" && Number.isInteger(item.quantity) && item.quantity > 0)
      : [];
  } catch {
    localStorage.removeItem("ulavan-rice-cart");
    return [];
  }
}

function useDialogFocus(dialogRef, onClose) {
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);
  useLayoutEffect(() => {
    const previousFocus = document.activeElement;
    const dialog = dialogRef.current;
    const focusable = () => dialog?.querySelectorAll(
      'button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href], [tabindex="0"]',
    ) ?? [];
    focusable()[0]?.focus();
    function handleKeyDown(event) {
      if (event.key === "Escape") {
        onCloseRef.current();
        return;
      }
      if (event.key !== "Tab") return;
      const controls = [...focusable()];
      if (!controls.length) return;
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (event.shiftKey && dialog.getRootNode().activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && dialog.getRootNode().activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    dialog?.addEventListener("keydown", handleKeyDown);
    return () => {
      dialog?.removeEventListener("keydown", handleKeyDown);
      if (previousFocus instanceof HTMLElement) previousFocus.focus({ preventScroll: true });
    };
  }, [dialogRef]);
}

function RiceNavLink({ href, icon, label, onClick }) {
  return (
    <a href={href} onClick={onClick} aria-label={label}>
      <Icon name={icon} />
      <span className="nav-label" aria-hidden="true">
        {Array.from(label, (letter, index) => letter === " " ? " " : (
          <span className="nav-letter" key={index} style={{
            "--delay": `${index * 28}ms`,
            "--drift": `${(index * 7) % 15 - 7}px`,
            "--spin": `${index % 2 ? 215 : -150}deg`,
          }}>
            <span>{letter}</span>
          </span>
        ))}
      </span>
    </a>
  );
}

function PloughTeam() {
  return (
    <svg className="plough" viewBox="0 0 236 100" fill="none" stroke="#4d3022" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <ellipse cx="112" cy="96" rx="100" ry="3" fill="#321d1733" stroke="none" />
      {/* Wooden beam, handle and iron share */}
      <path d="M42 44L73 90L178 39" stroke="#583b28" strokeWidth="8" />
      <path d="M42 43L73 88L178 37" stroke="#cb9553" strokeWidth="4" />
      <path d="M59 84L74 87L93 96H63Z" fill="#726958" />
      {/* Farmer */}
      {[false, true].map(far => (
        <g className={far ? "stride reverse" : "stride"} key={String(far)}>
          <path d="M29 59L26 75L28 93" stroke={far ? "#75402a" : "#a95e38"} strokeWidth="7" />
          <path d="M25 92H31L37 96H25Z" fill="#523123" />
        </g>
      ))}
      <path d="M24 27L27 17H38V32" fill="#aa623b" />
      <path d="M30 10Q45 6 43 20L46 23L42 24Q41 33 32 27L27 19Z" fill="#b76f47" />
      <path d="M25 13Q23 22 32 23L34 13M38 24L43 25" strokeWidth="3" />
      <path d="M20 15Q24 3 38 5L46 13L21 18L15 26L14 17Z" fill="#fff0ce" />
      <path d="M23 13L39 8" stroke="#bf8b59" />
      <path d="M21 29L34 26L42 37L35 57L14 54Z" fill="#b85632" />
      <path d="M16 51L37 53L42 69L12 66Z" fill="#fff2d5" />
      <path d="M15 62L38 65M29 54L25 63" stroke="#ce985d" />
      <path d="M30 35L42 45L54 40M35 31L48 37L64 28" stroke="#a7613d" strokeWidth="6" />
      {/* Cow and yoke */}
      {[125, 170, 135, 181].map((x, i) => (
        <g key={x} transform={`translate(${x} 0)`}>
          <g className={[0, 3].includes(i) ? "stride" : "stride reverse"}>
            <path d="M-7 55L-5 73L-3 92H4L5 75L9 55" fill={i < 2 ? "#b78756" : "#efd3a2"} />
            <path d="M-4 90H4L8 96H-5Z" fill="#473125" />
          </g>
        </g>
      ))}
      <path d="M122 37Q104 37 107 57T99 77" strokeWidth="3" />
      <path d="M100 68Q91 73 96 83Q104 80 100 68" fill="#654530" />
      <path d="M115 42Q118 28 144 34Q168 39 173 29Q182 15 197 34L209 44L192 58Q186 74 174 61Q147 73 124 62Q112 56 115 42Z" fill="#f5deb3" />
      <path d="M117 43Q120 31 140 35Q149 48 135 50L126 61Q113 56 117 43M167 36Q182 17 188 33L174 54Z" fill="#ad6036" stroke="none" />
      <path d="M204 32Q190 24 194 12Q199 23 209 23M211 25Q220 19 220 10Q228 24 216 31" fill="#f6d993" />
      <path d="M199 33Q204 21 217 29L230 45L220 54L202 47L195 38L184 35Q191 29 199 33Z" fill="#ffebc6" />
      <path d="M216 48L226 41Q237 45 228 53Q217 58 216 48Z" fill="#bd7957" />
      <circle cx="212" cy="36" r="1.7" fill="#392519" />
      <path d="M217 51L200 29M214 47L224 39" stroke="#a63c24" strokeWidth="3" />
      <path d="M174 30L188 54" stroke="#764322" strokeWidth="7" />
      <path d="M174 30L188 54" stroke="#e4b064" strokeWidth="3" />
      <path d="M64 28Q120 59 216 49" stroke="#683c23" strokeWidth="3" />
      <path d="M64 28Q120 59 216 49" stroke="#f6cd83" strokeWidth="1.3" />
    </svg>
  );
}

function HarvestBird() {
  return (
    <svg className="harvest-bird" viewBox="0 0 52 38" fill="#6d4831" stroke="#392b22" strokeWidth="1.3" strokeLinejoin="round">
      <g className="bird-body">
        <path d="M17 22L2 15L10 26L20 28" />
        <path d="M13 23Q26 17 31 17Q39 8 45 19L43 25Q29 39 13 23Z" fill="#f0d4a5" />
        <path d="M29 18Q38 7 45 19L37 17L33 22Z" />
        <circle cx="40" cy="20" r="1" fill="#281c17" />
        <path d="M44 20L51 24L43 25Z" fill="#e2a53c" />
        <path className="bird-wing" d="M33 23Q26 8 8 3L14 12L9 10Q16 28 33 23Z" />
        <ellipse className="picked-grain" cx="49" cy="24" rx="5" ry="2.2" fill="#ffe5a5" stroke="#965a2d" />
      </g>
    </svg>
  );
}

function RiceTrail({ flight, onFinish }) {
  const ref = useRef(null);
  const finish = useRef(onFinish);
  finish.current = onFinish;
  useEffect(() => {
    const layer = ref.current;
    const canvas = layer.querySelector("canvas");
    const team = layer.querySelector(".plough");
    const ctx = canvas.getContext("2d");
    const inset = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
    const width = layer.clientWidth;
    const height = layer.clientHeight;
    const ratio = Math.min(devicePixelRatio, 2);
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    ctx.scale(ratio, ratio);
    const teamWidth = team.getBoundingClientRect().width;
    const teamHeight = teamWidth * 100 / 236;
    const count = Math.ceil(width / 4);
    const grains = Array.from({ length: count }, (_, index) => ({
      x: (index + Math.random()) * width / count,
      delay: Math.random() * 540,
      duration: 620 + Math.random() * 360,
      angle: Math.random() * Math.PI,
      depth: Math.random() * 13,
      drift: Math.random() * 64 - 32,
    }));
    // Sample each flight once so the motion stays smooth between frames.
    const between = (low, high) => low + Math.random() * (high - low);
    const arrivals = [0, between(140, 320), between(470, 680), between(820, 1100)];
    const birds = Array.from(layer.querySelectorAll(".harvest-bird"), (bird, i) => {
      const grain = grains[Math.floor(count * (i + between(.24, .76)) / 4)];
      grain.depth = between(1, 10);
      grain.reserved = true;
      const [delay] = arrivals.splice(Math.floor(Math.random() * arrivals.length), 1);
      const descent = between(420, 740);
      const pickup = descent + between(130, 400);
      const takeoff = pickup + between(140, 330);
      const ascent = between(480, 800);
      const direction = i === 0 ? -1 : i === 3 ? 1 : Math.random() < .5 ? -1 : 1;
      bird.style.setProperty("--beat", `${between(95, 165)}ms`);
      return {
        bird, grain, delay, descent, pickup, takeoff, ascent, direction,
        size: between(.78, 1.07), glide: between(55, 185), exit: between(65, 200),
      };
    });
    const flockDuration = Math.max(...birds.map(b => b.delay + b.takeoff + b.ascent));
    const start = performance.now();
    let frame;
    let arrival;
    function animate(now) {
      const elapsed = now - start;
      const top = flight.target.getBoundingClientRect().top;
      if (arrival == null && Math.abs(top - inset) < 2) arrival = now;
      if ((arrival == null && elapsed > 2600) || (arrival != null && Math.abs(top - inset) > 12)) {
        finish.current();
        return;
      }
      const ground = top + 30;
      const sweep = arrival == null ? 0 : Math.max(0, now - Math.max(start + 880, arrival + 380));
      const crossing = Math.min(3900, 1900 + width * 1.12);
      const left = Math.min(1, sweep / crossing) * (width + teamWidth) - teamWidth;
      const blade = left + teamWidth * 90 / 236;
      team.style.transform = `translate3d(${left}px,${ground - teamHeight}px,0)`;
      birds.forEach(({ bird, grain, delay, descent, pickup, takeoff, ascent, direction, size, glide, exit }) => {
        const time = sweep - crossing - delay;
        if (time < 0) return;
        const approach = Math.max(0, 1 - time / descent);
        const leave = Math.min(1, Math.max(0, (time - takeoff) / ascent));
        const peck = Math.max(0, 1 - Math.abs(time - pickup) / 120);
        // Mirror and tilt around the beak, keeping it aligned with the chosen grain.
        const x = grain.x - 49 + direction * (exit * leave - glide * approach);
        const y = ground - grain.depth - 28 - 10 * (1 - peck) - (ground + 50) * (approach ** 2 + leave ** 2);
        const tilt = 19 * peck + 22 * approach - 32 * leave;
        bird.style.transform = `translate3d(${x}px,${y}px,0) scale(${direction * size},${size}) rotate(${tilt}deg)`;
        grain.picked = time >= pickup;
        bird.classList.toggle("feeding", approach === 0 && leave === 0);
        bird.classList.toggle("carrying", grain.picked);
      });
      ctx.clearRect(0, 0, width, height);
      ctx.lineWidth = 1;
      ctx.strokeStyle = "#995f29";
      for (const grain of grains) {
        if (grain.picked || (!grain.reserved && grain.x < blade) || elapsed < grain.delay) continue;
        const t = (elapsed - grain.delay) / grain.duration;
        const floor = ground - grain.depth - 4;
        const y = Math.min(floor, -12 + (height + 18) * t * t);
        const falling = y < floor;
        const x = grain.x + (falling ? grain.drift * Math.min(1, (floor - y) / 220) : 0);
        ctx.beginPath();
        ctx.ellipse(x, y, 6.5, 2.6, falling ? grain.angle + t * 6 : grain.angle * .8 - 1.2, 0, Math.PI * 2);
        ctx.fillStyle = grain.angle > 1.5 ? "#fff2c9" : "#edc880";
        ctx.fill();
        ctx.stroke();
      }
      if (sweep >= crossing + flockDuration) finish.current();
      else frame = requestAnimationFrame(animate);
    }
    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, [flight]);
  return (
    <div className="rice-trail" ref={ref} aria-hidden="true">
      <canvas />
      <PloughTeam />
      {Array.from({ length: 4 }, (_, i) => <HarvestBird key={i} />)}
    </div>
  );
}

function Header({ onProfile }) {
  const [flight, setFlight] = useState(null);
  function navigate(event) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const link = event.currentTarget;
    const target = document.querySelector(link.hash);
    setFlight({ target, id: performance.now() });
  }
  return (
    <>
      {flight && <RiceTrail key={flight.id} flight={flight} onFinish={() => setFlight(null)} />}
      <div className="announcement">
        <span>Small-batch rice, packed with care</span>
        <a href="#our-promise">A little good in every grain <Icon name="arrow" size={14} /></a>
      </div>
      <header className="site-header">
        <a className="brand" href="/" aria-label="Uzhavan Rice home">
          <span className="brand-mark"><Icon name="grain" size={22} /></span>
          <span className="brand-copy"><strong>Uzhavan</strong><small>RICE & GOOD ROOTS</small></span>
        </a>
        <nav id="main-navigation" className="main-nav" aria-label="Main navigation">
          <RiceNavLink href="#our-rice" label="Our rice" icon="grain" onClick={navigate} />
          <RiceNavLink href="#our-promise" label="Our promise" icon="sprout" onClick={navigate} />
          <RiceNavLink href="#story" label="Our story" icon="leaf" onClick={navigate} />
        </nav>
        <div className="header-actions">
          <button className="profile-button" aria-label="My profile and orders" aria-haspopup="dialog" onClick={onProfile}><Icon name="profile" size={21} /></button>
        </div>
      </header>
    </>
  );
}

function HarvestScene() {
  const sceneRef = useRef(null);
  useEffect(() => {
    const scene = sceneRef.current;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame;
    function render() {
      frame = null;
      const hero = scene.parentElement.getBoundingClientRect();
      const progress = Math.min(1, window.scrollY / Math.max(1, hero.bottom + window.scrollY));
      scene.style.setProperty("--harvest-progress", progress.toFixed(4));
    }
    function schedule() {
      if (frame == null) frame = requestAnimationFrame(render);
    }
    function syncMotion() {
      if (motion.matches) {
        window.removeEventListener("scroll", schedule);
        window.removeEventListener("resize", schedule);
        cancelAnimationFrame(frame);
        frame = null;
        scene.style.removeProperty("--harvest-progress");
      } else {
        window.addEventListener("scroll", schedule, { passive: true });
        window.addEventListener("resize", schedule);
        schedule();
      }
    }
    syncMotion();
    motion.addEventListener("change", syncMotion);
    return () => {
      motion.removeEventListener("change", syncMotion);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div ref={sceneRef} className="hero-scene">
      <img className="scene-landscape" src="/rice-harvest-1774.webp"
        srcSet="/rice-harvest-960.webp 960w, /rice-harvest-1774.webp 1774w"
        sizes="(max-width: 720px) 150vw, (max-width: 1050px) 1450px, 100vw"
        width="1774" height="887" fetchPriority="high"
        alt="A farmer inspecting golden rice panicles in a paddy field at sunset" />
      <div className="scene-atmosphere" />
      <span className="scene-caption">A FIELD, TENDED BY HAND</span>
    </div>
  );
}

function SiteFooter() {
  return (
    <footer className="site-footer">
      <a className="brand brand-footer" href="/">
        <span className="brand-mark"><Icon name="grain" size={22} /></span>
        <span className="brand-copy"><strong>Uzhavan</strong><small>RICE & GOOD ROOTS</small></span>
      </a>
      <p>Good food starts with good roots.</p>
      <small>© {new Date().getFullYear()} Uzhavan Rice</small>
    </footer>
  );
}

function ProductPreview({ product, onClose, onAdd, onBuy }) {
  const ref = useRef(null);
  const close = usePreviewMotion(ref, product.id, onClose);
  useDialogFocus(ref, close);
  return (
    <div className="overlay preview-overlay" onMouseDown={event => { if (event.target === event.currentTarget) close(); }}>
      <section className="preview" onMouseDown={event => { if (event.target === event.currentTarget) close(); }} role="dialog" aria-modal="true" aria-labelledby="preview-title" ref={ref}>
        <button className="icon-button preview-close" aria-label="Close product preview" onClick={() => close()}><Icon name="close" /></button>
        <div className="preview-art" aria-hidden="true">
          <svg viewBox="0 0 360 500" fill="none">
            <image href="/rice-sack.svg" y="140" width="360" height="360" style={{ clipPath: "inset(27% 0 0)", transformBox: "fill-box" }} />
            <g className="preview-neck" transform="translate(180 198)"><SackTie /></g>
            <g className="preview-opening">
              <path d="M126 238L108 198H252L234 238" fill="#e8d7b5" stroke="#674234" strokeWidth="4" />
              <ellipse cx="180" cy="198" rx="72" ry="17" fill="#56301b" stroke="#b4764d" strokeWidth="6" />
            </g>
            <g className="rice-stalk">
              <path d="M180 215Q167 34 229 45Q268 49 284 112" stroke="#74723a" strokeWidth="4" />
              <path d="M179 197Q174 125 103 78Q164 98 179 197" fill="#777e40" />
              <path d="M178 177Q195 117 236 111Q202 129 178 177" fill="#919751" />
              {Array.from({ length: 10 }, (_, i) => (
                <g key={i} transform={`translate(${204 + 8.5*i} ${45 + (i-2)**2 * 1.25}) rotate(${i*8 - 25})`}>
                  <path d="M0 0L4 22" stroke="#98712f" strokeWidth="1.7" />
                  <ellipse cx="0" cy="10" rx="4" ry="9" fill="#e3b75d" stroke="#986328" transform="rotate(22)" />
                  <ellipse cx="7" cy="18" rx="4" ry="10" fill="#f6d790" stroke="#986328" transform="rotate(-16 7 18)" />
                </g>
              ))}
            </g>
            <path className="preview-opening" d="M108 198Q180 231 252 198L242 222Q180 248 118 222Z" fill="#b4764d" stroke="#674234" strokeWidth="4" />
            <g className="loose-rope" strokeLinecap="round">
              {["#673c20", "#ecbd71"].map((color, index) => (
                <path key={color} d="M-44 12Q-20 18 13 0C66 -28 -29 -28 -30 -5C-31 16 39 9 37 -6C35 -20 -23 -19 -21 -3C-19 10 24 -2 31 6L46 16"
                  stroke={color} strokeWidth={index ? 4 : 8} />
              ))}
            </g>
          </svg>
        </div>
        <div className="preview-info">
          <p className="mini-kicker">{product.highlight}</p>
          <h2 id="preview-title">{product.name}</h2>
          <p>{product.description}</p>
          <div className="preview-price"><strong>{money(product.price)}</strong> {product.weight} · {product.stock ? `${product.stock} packs ready` : "Sold out"}</div>
          <button className="button button-primary" disabled={!product.stock} onClick={() => close(() => onBuy(product))}>Buy now <Icon name="arrow" size={17} /></button>
          <button className="button button-outline" disabled={!product.stock} onClick={() => close(() => { onAdd(product); onClose(); })}><Icon name="bag" size={17} /> Add to basket</button>
        </div>
      </section>
    </div>
  );
}

function ProductCard({ saved, toggle, product, onAdd, onPreview, revealDelay = 0 }) {
  return (
    <article className="product-card scroll-reveal" data-scroll-reveal style={{ "--reveal-delay": `${revealDelay}ms` }}>
      <div className="product-art" data-rice-id={product.id}>
        <SaveRice product={product} saved={saved} toggle={toggle} />
        <span className="product-tag">{product.highlight}</span>
        <TiedSack />
        <span className="pack-weight">{product.weight}</span>
      </div>
      <div className="product-info">
        <div className="product-title-row">
          <h3><button className="preview-trigger" aria-haspopup="dialog" onClick={() => onPreview(product)}>{product.name}</button></h3>
          <strong>{money(product.price)}</strong>
        </div>
        <p>{product.description}</p>
        <div className="product-buy-row">
          <span className="stock-note">{product.stock > 0 ? `${product.stock} packs ready` : "Currently sold out"}</span>
          <button className="button button-small button-outline" disabled={product.stock < 1} onClick={() => onAdd(product)}>
            <Icon name="plus" size={16} /> Add to basket
          </button>
        </div>
      </div>
    </article>
  );
}

function HomePage({ wishlist, toggle, onProfile, storeData, onPreview, onAdd }) {
  const { products, gifts } = storeData;
  const activeGifts = gifts.filter((gift) => gift.active).sort((a, b) => a.minimumSpend - b.minimumSpend);
  return (
    <>
      <Header onProfile={onProfile} />
      <main id="main">
        <section className="hero">
          <HarvestScene />
          <div className="hero-copy scroll-reveal" data-scroll-reveal>
            <p className="eyebrow"><span className="eyebrow-line" /> FROM OUR FIELDS TO YOUR TABLE</p>
            <h1>Good rice.<br /><em>Good roots.</em></h1>
            <p className="hero-description">The grains you grew up with, chosen with care and packed for the everyday meals that bring everyone home.</p>
            <div className="hero-actions">
              <a className="button button-primary" href="#our-rice">Find your rice <Icon name="arrow" size={17} /></a>
              <a className="text-link" href="#our-promise">A little more about us <span>↓</span></a>
            </div>
            <div className="hero-footnote"><Icon name="leaf" size={17} /> Traditional varieties. Honest ingredients. A farmer-first promise.</div>
          </div>
          <div className="hero-index"><span>RICE WITH ROOTS</span><span>—</span><span>EST. WITH CARE</span></div>
        </section>

        <section className="grain-note scroll-reveal" data-scroll-reveal aria-label="Our rice, at a glance">
          <div className="grain-note-intro"><span className="mini-kicker">A GOOD PLACE TO BEGIN</span><strong>Rice with a little more<br />behind every grain.</strong></div>
          <div className="grain-note-item"><span className="grain-icon"><Icon name="grain" /></span><span><strong>Familiar varieties</strong><small>Everyday rice and treasured favourites.</small></span></div>
          <div className="grain-note-item"><span className="grain-icon"><Icon name="sprout" /></span><span><strong>Picked with purpose</strong><small>A thoughtful selection for your kitchen.</small></span></div>
          <div className="grain-note-item"><span className="grain-icon"><Icon name="leaf" /></span><span><strong>Good roots</strong><small>Qualifying orders help support farmers.</small></span></div>
        </section>

        <section className="story-section section-shell" id="story">
          <div className="story-visual scroll-reveal" data-scroll-reveal>
            <div className="story-visual-inner"><img src="/rice-sack.svg" alt="Illustration of a rice sack with a small rice-sprig emblem" /></div>
            <span className="story-seal">A LITTLE<br />GOOD IN<br />EVERY GRAIN</span>
          </div>
          <div className="story-copy scroll-reveal" data-scroll-reveal>
            <p className="eyebrow"><span className="eyebrow-line" /> MORE THAN WHAT'S ON YOUR PLATE</p>
            <h2>Rice tastes better<br />when it <em>does good.</em></h2>
            <p>Ulavan means farmer. We want every bag to bring a little more care to your table—and a little more support to the people whose work makes it possible.</p>
            <a className="text-link" href="#our-promise">See how your order helps <Icon name="arrow" size={16} /></a>
          </div>
        </section>

        <section className="promise-section" id="our-promise">
          <div className="promise-heading scroll-reveal" data-scroll-reveal>
            <p className="eyebrow eyebrow-light"><span className="eyebrow-line" /> A SHARE THAT GROWS</p>
            <h2>Your meal can<br />help <em>grow good.</em></h2>
            <p>₹10 from every bag of rice goes towards farmer welfare.</p>
            <div className="promise-math"><span>YOUR RICE ORDER</span><span className="math-line" /><strong>A SHARE</strong><span>FOR FARMER WELFARE</span></div>
            <span className="promise-footnote">Every purchase includes a certificate.</span>
          </div>
          <div className="promise-rewards scroll-reveal" data-scroll-reveal>
            <div className="reward-heading"><span className="mini-kicker">A THANK-YOU FROM US</span><span>Free gifts with qualifying rice orders</span></div>
            {activeGifts.length === 0 ? <p className="empty-note">Our gift shelf is being restocked. Check back soon.</p> : activeGifts.map((gift, index) => (
              <div className="reward-row" key={gift.id}>
                <span className="reward-number">{String(index + 1).padStart(2, "0")}</span>
                {gift.imageUrl ? <img className="gift-photo" src={gift.imageUrl} alt=""/> : <span className="reward-icon"><Icon name={index === 0 ? "grain" : "leaf"} size={20} /></span>}
                <span className="reward-copy"><strong>{gift.name}</strong><small>{gift.description}</small></span>
                <span className="reward-minimum">FREE FROM<br /><strong>{money(gift.minimumSpend)}</strong></span>
              </div>
            ))}
            <a href="#our-rice" className="text-link reward-link">Choose your rice <Icon name="arrow" size={16} /></a>
          </div>
        </section>

        <section className="shop-section section-shell" id="our-rice">
          <div className="section-heading scroll-reveal" data-scroll-reveal>
            <div><p className="eyebrow"><span className="eyebrow-line" /> PICKED FOR YOUR PANTRY</p><h2>Find your <em>everyday.</em></h2></div>
            <p>From a quick lunch to a long Sunday table, start with the rice that feels right.</p>
          </div>
          {products.length === 0 ? (
            <div className="empty-products"><Icon name="grain" size={26} /><h3>Our rice shelf is being filled.</h3><p>Check back soon for the next harvest of favourites.</p></div>
          ) : (
            <div className="product-grid">
              {products.map((product, index) => <ProductCard saved={wishlist.includes(product.id)} toggle={toggle} key={product.id} product={product} onPreview={onPreview} onAdd={onAdd} revealDelay={Math.min(index * 70, 210)} />)}
            </div>
          )}
        </section>

        <section className="booking-section">
          <div className="booking-copy scroll-reveal" data-scroll-reveal>
            <p className="eyebrow eyebrow-light"><span className="eyebrow-line" /> YOUR PANTRY, YOUR PICK</p>
            <h2>Make room for<br /><em>something good.</em></h2>
            <p>Choose your rice, add it to your basket, and leave the rest to us. Qualifying orders receive a farmer-welfare certificate with the name you provide at checkout.</p>
            <a href="#our-rice" className="button button-cream">Choose your rice <Icon name="arrow" size={17} /></a>
          </div>
          <div className="booking-art scroll-reveal" data-scroll-reveal><img src="/rice-sack.svg" alt="" /><span>HARVESTED<br />WITH HEART</span><div className="booking-circle">RICE<br />FOR GOOD</div></div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}

function FieldGate() {
  return (
    <svg viewBox="0 0 340 300" preserveAspectRatio="none" fill="none" strokeLinecap="round">
      {["M24 246L312 70", "M18 26L18 290", "M319 40L319 273", "M8 68L325 64", "M6 155L326 150","M9 238L328 234"].map((d, i) => (
        <g key={d}>
          <path d={d} stroke="#57351d" strokeWidth={i === 1 ? 32 : 23} />
          <path d={d} stroke={i === 1 ? "#966631" : "#c59045"} strokeWidth={i === 1 ? 26 : 18} />
          <path d={d} transform="translate(-2 -4)" stroke="#efc47c" strokeWidth="4" />
          <path d={d} stroke="#805021" strokeWidth="17" strokeLinecap="butt" strokeDasharray="3 84" strokeDashoffset="34" />
        </g>
      ))}
      {[18,319].map(x => [66,152,236].map(y => (
        <g key={y} transform={`translate(${x} ${y})`}>
          <path d="M-14 -14L14 14M-14 14L14 -14" stroke="#58371c" strokeWidth="10" />
          <path d="M-14 -14L14 14M-14 14L14 -14" stroke="#efd09a" strokeWidth="6" strokeDasharray="3 2" />
        </g>
      )))}
    </svg>
  );
}

function PaddyEdge() {
  return (
    <svg viewBox="0 0 300 250" preserveAspectRatio="none">
      {Array.from({ length: 14 }, (_, i) => (
        <g key={i} transform={`translate(${i * 21} 255) rotate(${i % 3 * 12 - 12}) scale(${.65 + (i * 7 % 9) * .05})`}>
          <path d="M0 0Q-12 -201 12 -194Q30 -190 41 -137" fill="none" stroke="#756529" strokeWidth="4" />
          <path d="M0 0Q-4 -118 -59 -162Q-20 -115 0 0M0 0Q3 -111 55 -130Q21 -91 0 0" fill={i % 2 ? "#63703b" : "#8f9348"} />
          {Array.from({ length: 9 }, (_, j) => <ellipse key={j} rx="5" ry="11" fill={j % 2 ? "#f8d67c" : "#dca946"} stroke="#996627"
            transform={`translate(${5 + j * 4} ${-188 + j * j * .81}) rotate(${j % 2 ? 17 : -35})`} />)}
        </g>
      ))}
    </svg>
  );
}

function BasketEntrance({ entryTarget }) {
  const frame = useRef(null);
  useLayoutEffect(() => {
    const button = entryTarget?.isConnected ? entryTarget : document.querySelector(".cart-button, .grain-cart");
    if (!button) {
      frame.current.style.display = "none";
      return;
    }
    const rect = button.getBoundingClientRect();
    const x = rect.left + rect.width / 2 - innerWidth / 2;
    const y = rect.top + rect.height / 2 - innerHeight / 2;
    frame.current.style.setProperty("--entrance-start", `translate(${x}px, ${y}px) scale(.06)`);
  }, [entryTarget]);
  return (
    <div className="basket-entrance" aria-hidden="true" ref={frame}>
      <div className="farm-horizon"><img src="/ploughing-team.svg" alt="" /></div>
      <svg className="field-path" viewBox="0 0 1000 400" preserveAspectRatio="none">
        <path d="M503 2C290 98 592 130 315 244Q163 303 72 400H922Q903 321 665 223C426 125 374 103 520 2Z" fill="#dcae70" />
        <path d="M511 2C339 107 531 119 363 247Q212 346 197 400H836Q768 318 622 239C387 112 394 90 511 2Z" fill="#ecc384" />
        <path d="M380 354l39 -15m-57 37 28 -8m156 -140 31 12m-118 -82 12 -5" fill="none" stroke="#b98955" strokeWidth="6" strokeLinecap="round" />
      </svg>
      <div className="farm-crossing">
        {["left", "right"].map(side => (
          <div className={`field-side field-${side}`} key={side}>
            <div className="bamboo-gate"><FieldGate /></div>
            <div className="paddy-edge"><PaddyEdge /></div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function CartDialog({ offline, onBrowse, items, products, gifts, onClose, onQuantity, onRemove, entryTarget }) {
  const dialogRef = useRef(null);
  useDialogFocus(dialogRef, onClose);
  const cartItems = items.map((item) => ({ ...item, product: products.find((product) => product.id === item.productId) })).filter((item) => item.product);
  const subtotal = cartItems.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
  const earnedGift = gifts.filter((gift) => gift.active && subtotal >= gift.minimumSpend).sort((a, b) => b.minimumSpend - a.minimumSpend)[0];
  const nextGift = gifts.filter(gift => gift.active && gift.minimumSpend > subtotal).sort((a, b) => a.minimumSpend - b.minimumSpend)[0];
  const packCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);
  function browseRice() {
    onClose();
    if (onBrowse) return onBrowse();
    if (isShop && new URLSearchParams(location.search).has("product")) {
      location.assign("/shop");
      return;
    }
    document.getElementById("our-rice").scrollIntoView();
  }
  return (
    <div className="overlay basket-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <BasketEntrance entryTarget={entryTarget} />
      <section ref={dialogRef} className="dialog cart-dialog harvest-cart" role="dialog" aria-modal="true" aria-labelledby="cart-heading">
        <div className="dialog-header">
          <div>
            <p className="mini-kicker"><Icon name="grain" size={17} /> UZHAVAN RICE</p>
            <h2 id="cart-heading">Your basket{packCount > 0 && <small>{packCount} {packCount === 1 ? "pack" : "packs"}</small>}</h2>
          </div>
          <button className="icon-button" onClick={onClose} aria-label="Close basket"><Icon name="close" /></button>
        </div>
        {cartItems.length === 0 ? (
          <div className="cart-empty">
            <WovenBasket bags={[]} extra={0} />
            <h3>Your basket is empty</h3>
            <p>Choose a rice variety and pack size for your next meal.</p>
            <button className="button button-primary" onClick={browseRice}>Explore our rice <Icon name="arrow" size={17} /></button>
          </div>
        ) : (
          <div className="cart-layout">
            <div className="cart-lines">
              {cartItems.map(({ product, quantity }) => (
                <article className="cart-line" key={product.id}>
                  {product.imageUrl ? <img className="cart-photo" src={product.imageUrl} alt="" /> : <TiedSack />}
                  <div className="cart-line-copy">
                    <strong>{product.name}</strong>
                    <small>{product.weight} · {money(product.price)} each</small>
                  </div>
                  <strong className="cart-line-total">{money(product.price * quantity)}</strong>
                  <div className="quantity-control">
                    <button onClick={() => onQuantity(product.id, quantity - 1)} aria-label={`Remove one ${product.name}`}><Icon name="minus" size={15} /></button>
                    <span aria-live="polite">{quantity}</span>
                    <button disabled={quantity >= Math.min(product.stock ?? 100, 100)} onClick={() => onQuantity(product.id, quantity + 1)} aria-label={`Add one ${product.name}`}><Icon name="plus" size={15} /></button>
                  </div>
                  <button className="remove-link" aria-label={`Remove ${product.name} from basket`} onClick={() => onRemove(product.id)}>Remove</button>
                </article>
              ))}
              <button className="basket-browse text-link" onClick={browseRice}><Icon name="plus" size={16} /> Add more rice</button>
            </div>
            <div className="cart-summary">
              <h3>Order summary</h3>
              <div className="summary-row"><span>Rice ({packCount} {packCount === 1 ? "pack" : "packs"})</span><strong>{money(subtotal)}</strong></div>
              {earnedGift && <div className="summary-row gift-earned"><span className="reward-label">{earnedGift.imageUrl && <img className="gift-photo" src={earnedGift.imageUrl} alt=""/>}{earnedGift.name}</span><strong>Free</strong></div>}
              {nextGift && <div className="basket-reward" aria-live="polite">
                {nextGift.imageUrl && <img className="gift-photo" src={nextGift.imageUrl} alt=""/>}
                <p>Add <strong>{money(nextGift.minimumSpend - subtotal)}</strong> more to unlock <strong>{nextGift.name}</strong> for free.</p>
                <progress aria-label={`Progress towards ${nextGift.name}`} value={subtotal} max={nextGift.minimumSpend} />
                <small>{earnedGift ? "This replaces your current gift." : nextGift.description}</small>
              </div>}
              {!offline && <p className="basket-certificate"><Icon name="sprout" size={18} /> Farmer-welfare certificate included</p>}
              <div className="summary-row summary-total" aria-live="polite"><span>{offline ? "Estimated total" : "Total"}</span><strong>{money(subtotal)}</strong></div>
              {offline && <p>Saved on this device. Stock and pickup charges still need confirmation.</p>}
              <button className="button button-primary button-wide" onClick={() => location.assign("/checkout")}>Continue to checkout <Icon name="arrow" size={17} /></button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

function OrderFlight() {
  return (
    <div className="order-flight" aria-hidden="true">
      <div className="courier">
        <svg viewBox="0 0 320 200" fill="none" stroke="#492f23" strokeWidth="3" strokeLinejoin="round">
          <path d="M124 129L60 122L18 144L85 148L44 164L145 157" fill="#845238" />
          <path d="M134 129Q114 78 166 32Q184 78 179 123" fill="#956346" />
          <path d="M76 135Q134 96 180 100Q204 98 219 77C254 29 301 69 283 109Q273 134 225 154Q147 190 76 135Z" fill="#f5ddac" />
          <path d="M216 82Q249 26 285 78Q266 68 252 85L231 96Z" fill="#825036" />
          <path d="M282 83L311 96L282 103Z" fill="#e5a138" />
          <circle cx="266" cy="85" r="6" fill="#37251d" /><circle cx="268" cy="83" r="2" fill="white" stroke="none" />
          <path d="M217 83Q228 119 270 126L253 141Q214 132 205 95Z" fill="#a6412c" />
          <path d="M217 102L175 82L183 99L143 93Q173 119 216 117" fill="#b64b31" />
          <path d="M164 166L154 181H141M184 165L180 180H167" strokeLinecap="round" />
        </svg>
        <div className="courier-sack">
          <svg className="courier-strap" viewBox="0 0 100 100" fill="none">
            <path d="M21 63L34 100M78 65L92 100" stroke="#693b21" strokeWidth="6" />
            <path d="M21 63L34 100M78 65L92 100" stroke="#e4ae60" strokeWidth="3" />
          </svg>
          <TiedSack />
        </div>
        <svg className="courier-wing" viewBox="0 0 320 200" stroke="#492f23" strokeWidth="3" strokeLinejoin="round">
          <path d="M205 125Q164 56 61 36L89 69L54 59L85 90L64 86Q116 163 205 125Z" fill="#ad7145" />
          <path d="M89 69Q117 91 144 98M85 90Q119 113 149 115" fill="none" stroke="#f0bf84" />
        </svg>
      </div>
      <svg className="handoff" viewBox="0 0 300 100" stroke="#59341f" strokeWidth="3" strokeLinejoin="round">
        <path d="M0 40L133 41Q154 17 183 30L214 43L268 31Q289 27 279 43L220 75Q188 87 149 71L0 87" fill="#c78959" />
        <path d="M0 22L133 31L131 85L0 96" fill="#8d402c" /><path d="M113 31L111 85" stroke="#efcc98" strokeWidth="6" />
        <path d="M180 45Q196 43 212 53L238 47" fill="none" strokeLinecap="round" />
      </svg>
    </div>
  );
}

function Bill({ order }) {
  return (
    <div className="bill">
      <SellerDetails />
      <div className="bill-meta"><strong>{order.id}</strong><span>{new Date(order.createdAt).toLocaleDateString("en-IN")}</span></div>
      <p><strong>{order.customer.name}</strong><br />{order.customer.address}<br />{order.customer.phone}</p>
      {order.gift && <aside className="bill-reward">
        {order.gift.imageUrl ? <img className="gift-photo" src={order.gift.imageUrl} alt=""/> : <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true"><path d="M2 8h20v4H2zM4 12v9h16v-9M12 8v13M12 8C1 8 5-3 12 8c7-11 11 0 0 0Z"/></svg>}
        <div><small>Your free gift</small><strong>{order.gift.name}</strong><p>{order.gift.description}</p></div>
      </aside>}
      {order.items.map(line => (
        <div className="bill-line" key={line.productId}>
          <span>{line.name} · {line.weight}<small>{line.quantity} × {money(line.unitPrice)}</small></span>
          <strong>{money(line.lineTotal)}</strong>
        </div>
      ))}
      <div className="bill-line bill-total"><strong>Order total</strong><strong>{money(order.total)}</strong></div>
      {order.hub && <><p>MSS freight at pickup · {money(order.freight)}</p><HubMap hub={order.hub}/><Tracking token={order.trackingToken}/></>}
      <small>{order.payment === "razorpay" ? "Paid via Razorpay · " + order.paymentId : "Demo checkout. No payment was collected."}</small>
    </div>
  );
}

export function CertificateDialog({ order, replay, showCertificate, onClose }) {
  const [stage, setStage] = useState(() => showCertificate ? "certificate" : !replay ? "bill" : window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "message" : "flight");
  useEffect(() => {
    if (stage !== "flight" && stage !== "message") return;
    const timer = setTimeout(() => setStage(stage === "flight" ? "message" : "bill"), stage === "flight" ? 2950 : 1900);
    return () => clearTimeout(timer);
  }, [stage]);
  const intro = stage === "flight" || stage === "message";
  const dialogRef = useRef(null);
  const dismiss = () => intro ? setStage("bill") : onClose();
  useDialogFocus(dialogRef, dismiss);
  useLayoutEffect(() => {
    if (!intro) dialogRef.current.querySelector(".icon-button").focus();
  }, [stage, intro]);
  return (
    <div className="overlay certificate-overlay" onMouseDown={event => { if (event.target === event.currentTarget) dismiss(); }}>
      <section ref={dialogRef} className="dialog certificate-dialog" role="dialog" aria-modal="true" aria-labelledby="order-complete-heading">
        <div className="dialog-header no-print">
          <div><p className="mini-kicker">{shopName.toUpperCase()} RICE · ORDER CONFIRMED</p>
            <h2 id="order-complete-heading" aria-live="polite">{intro ? "Thank you for your order" : stage === "bill" ? "Your bill" : "Your certificate"}</h2>
          </div>
          <button className="icon-button" onClick={dismiss} aria-label={intro ? "Skip to bill" : "Close order confirmation"}><Icon name="close" /></button>
        </div>
        {intro ? (
          <div className="order-intro" role="status">
            {stage === "flight" ? <OrderFlight /> : <p>Your rice will be sent to your pickup counter.</p>}
            <button className="button button-outline" onClick={() => setStage("bill")}>View bill <Icon name="arrow" size={16} /></button>
          </div>
        ) : stage === "bill" ? (
          <>
            <Bill order={order} />
            <div className="dialog-actions no-print">
              <button className="button button-outline" onClick={() => window.print()}><Icon name="print" size={17} /> Print bill</button>
              {order.certificate && <button className="button button-quiet" onClick={() => setStage("certificate")}>View certificate</button>}
              <button className="button button-primary" onClick={onClose}>Done</button>
            </div>
          </>
        ) : (
          <>
        <div className="certificate-paper">
          <div className="certificate-topline"><span>{shopName.toUpperCase()} RICE</span><span>RICE & GOOD ROOTS</span></div>
          <span className="certificate-seal"><Icon name="sprout" size={27} /></span>
              <p className="mini-kicker">A NOTE OF THANKS</p>
              <h2>Good roots<br /><em>grow together.</em></h2>
              <p className="certificate-intro">This recognises that a share of your rice order is set aside for farmer welfare.</p>
              <strong className="certificate-name">{order.certificate.customerName}</strong>
              <div className="certificate-contribution"><span>A SHARE OF YOUR RICE PURCHASE</span><strong>For farmer welfare</strong><small>Already included in your rice order</small></div>
              <div className="certificate-meta"><span>ORDER <strong>{order.id}</strong></span><span>ISSUED <strong>{new Date(order.certificate.issuedAt).toLocaleDateString("en-IN")}</strong></span></div>
              <p className="certificate-signoff">With thanks,<br /><em>The {shopName} Rice team</em></p>
          {order.gift && <p className="certificate-gift"><Icon name="check" size={16} /> Your free gift: {order.gift.name}</p>}
          <div className="certificate-bottomline"><span>GOOD RICE. GOOD ROOTS.</span><span>{shopName.toUpperCase()}</span></div>
        </div>
        <div className="dialog-actions no-print">
          <button className="button button-outline" onClick={() => window.print()}><Icon name="print" size={17} /> Print / save certificate</button>
          <button className="button button-primary" onClick={() => setStage("bill")}>Back to bill</button>
        </div>
          </>
        )}
      </section>
    </div>
  );
}

function ItemPhoto({ initial, busy, label="Product" }) {
  const [preview, setPreview] = useState(initial);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState("");
  const input = useRef(null);
  async function choose(event) {
    const file = event.target.files[0];
    if (!file) return;
    setProcessing(true);
    setError("");
    let bitmap;
    try {
      if (!["image/jpeg","image/png","image/webp"].includes(file.type) || file.size > 10*1024*1024)
        throw Error();
      bitmap = await createImageBitmap(file);
      const canvas = document.createElement("canvas");
      for (const size of [1000, 760, 512]) {
        const scale = Math.min(1, size / Math.max(bitmap.width, bitmap.height));
        canvas.width = Math.max(1, Math.round(bitmap.width * scale));
        canvas.height = Math.max(1, Math.round(bitmap.height * scale));
        canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        let url = canvas.toDataURL("image/webp", .84);
        if (!url.startsWith("data:image/webp;")) {
          const ctx = canvas.getContext("2d");
          ctx.globalCompositeOperation = "destination-over";
          ctx.fillStyle = "#fff";
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          url = canvas.toDataURL("image/jpeg", .84);
        }
        if (url.startsWith("data:image/") && url.length <= 400023) {
          setPreview(url);
          return;
        }
      }
      throw Error();
    } catch {
      input.current.value = "";
      setError("Could not prepare this photo. Choose a JPG, PNG or WebP up to 10 MB.");
    } finally {
      bitmap?.close();
      setProcessing(false);
    }
  }
  return <div className="field-full photo-editor">
    <img src={preview || "/rice-sack.svg"} alt={label+" preview"} />
    <div>
      <label>{label} image (optional)
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" disabled={busy || processing} onChange={choose}/>
      </label>
      <small>{processing ? "Preparing photo…" : "JPG, PNG or WebP up to 10 MB"}</small>
      {preview && <button type="button" className="remove-link" disabled={busy || processing} onClick={()=>{setPreview(null);input.current.value="";setError("")}}>Remove image</button>}
      {error && <p role="alert" className="form-error">{error}</p>}
      <input type="hidden" name="photo" value={processing ? "pending" : preview || ""} />
    </div>
  </div>;
}

function AdminPage({ storeData, onReload, onLogout }) {
  const [tab, setTab] = useState("products");
  const [orders, setOrders] = useState([]);
  const [editor, setEditor] = useState(null);
  const editingProduct = editor?.product;
  const editingGift = editor?.gift;
  function openEditor(value) {
    setNotice("");
    setError("");
    setEditor(value);
  }
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api("/api/admin/orders").then(setOrders).catch((requestError) => setError(requestError.message));
  }, []);

  async function perform(action, successMessage) {
    setError("");
    setNotice("");
    setBusy(true);
    try {
      await action();
      await onReload();
      setNotice(successMessage);
      return true;
    } catch (requestError) {
      setError(requestError.message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function saveProduct(event) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const photo = form.get("photo");
    if (photo === "pending") return setError("Please wait for the photo preview before saving.");
    const payload = {
      imageUrl: photo === editingProduct?.imageUrl ? undefined : photo || null,
      name: form.get("name"),
      description: form.get("description"),
      weight: form.get("weight"),
      price: Number(form.get("price")),
      stock: Number(form.get("stock")),
      category: form.get("category"),
      highlight: form.get("highlight"),
    };
    const target = editingProduct ? `/api/admin/products/${editingProduct.id}` : "/api/admin/products";
    const saved = await perform(() => api(target, { method: editingProduct ? "PUT" : "POST", body: JSON.stringify(payload) }), editingProduct ? "Rice pack updated." : "Rice pack added.");
    if (saved) setEditor(null);
  }

  async function saveGift(event) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const photo = form.get("photo");
    if (photo === "pending") return setError("Please wait for the photo preview before saving.");
    const payload = {
      imageUrl: photo === editingGift?.imageUrl ? undefined : photo || null,
      name: form.get("name"),
      description: form.get("description"),
      minimumSpend: Number(form.get("minimumSpend")),
      active: form.get("active") === "on",
    };
    const target = editingGift ? `/api/admin/gifts/${editingGift.id}` : "/api/admin/gifts";
    const saved = await perform(() => api(target, { method: editingGift ? "PUT" : "POST", body: JSON.stringify(payload) }), editingGift ? "Free gift updated." : "Free gift added.");
    if (saved) setEditor(null);
  }

  const certificateCount = orders.filter((order) => order.certificate).length;
  return (
    <div className="admin-page">
      <header className="admin-header">
        <a className="brand" href="/"><span className="brand-mark"><Icon name="grain" size={22} /></span><span className="brand-copy"><strong>Uzhavan</strong><small>SHOP ADMIN</small></span></a>
        <div className="admin-header-actions"><a className="button button-outline button-small" href="/">Storefront <Icon name="arrow" size={15} /></a><button className="button button-quiet button-small" onClick={onLogout}>Sign out</button></div>
      </header>
      <main className="admin-main">
        <div className="admin-intro"><div><p className="eyebrow"><span className="eyebrow-line" /> YOUR SHOP, AT A GLANCE</p><h1>Good morning,<br /><em>shopkeeper.</em></h1><p>Keep the rice shelf fresh and every thank-you just right.</p></div><div className="admin-date"><span>ULAVAN RICE</span><strong>{new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "long", year: "numeric" })}</strong></div></div>
        <div className="admin-stats">
          <article><span>RICE VARIETIES</span><strong>{storeData.products.length}</strong><small>Available to browse</small></article>
          <article><span>FREE GIFT OPTIONS</span><strong>{storeData.gifts.filter((gift) => gift.active).length}</strong><small>Active reward levels</small></article>
          <article><span>ORDERS RECEIVED</span><strong>{orders.length}</strong><small>{certificateCount} welfare {certificateCount === 1 ? "certificate" : "certificates"} issued</small></article>
          <article className="admin-stat-highlight"><span>FARMER WELFARE</span><strong>₹10 / bag</strong><small>Certificate with every order</small></article>
        </div>
        <div className="admin-workspace">
          <div className="admin-tabs" role="tablist" aria-label="Shop administration">
            <button role="tab" aria-selected={tab === "site"} className={tab === "site" ? "active" : ""} onClick={() => setTab("site")}>Site, policies &amp; news</button>
            <button role="tab" aria-selected={tab === "products"} className={tab === "products" ? "active" : ""} onClick={() => setTab("products")}>Rice products <span>{storeData.products.length}</span></button>
            <button role="tab" aria-selected={tab === "gifts"} className={tab === "gifts" ? "active" : ""} onClick={() => setTab("gifts")}>Free gifts <span>{storeData.gifts.length}</span></button>
            <button role="tab" aria-selected={tab === "hubs"} className={tab === "hubs" ? "active" : ""} onClick={() => setTab("hubs")}>Pickup hubs</button>
            <button role="tab" aria-selected={tab === "enquiries"} className={tab === "enquiries" ? "active" : ""} onClick={()=>setTab("enquiries")}>Requests</button>
            <button role="tab" aria-selected={tab === "orders"} className={tab === "orders" ? "active" : ""} onClick={() => setTab("orders")}>Orders <span>{orders.length}</span></button>
          </div>
          {notice && <p className="admin-notice" role="status"><Icon name="check" size={17} /> {notice}</p>}
          {!editor && error && <p className="form-error admin-error" role="alert">{error}</p>}

          {tab === "site" && <SiteEditor api={api} />}
          {tab === "products" && (
            <div className="admin-tab-content">
              <div className="admin-section-heading"><div><p className="mini-kicker">THE RICE SHELF</p><h2>Products</h2></div><button className="button button-primary" disabled={busy} onClick={()=>openEditor({product:null})}>+ Add rice pack</button></div>
              <div className="admin-list">
                {storeData.products.map((product) => <article className="manage-row" key={product.id}>
                  <span className="manage-art"><img src={product.imageUrl || "/rice-sack.svg"} alt="" /></span>
                  <span className="manage-main"><strong>{product.name}</strong><small>{product.weight} · {product.stock} in stock · {product.highlight}</small></span>
                  <strong className="manage-price">{money(product.price)}</strong>
                  <span className="manage-actions"><button className="icon-button" aria-label={`Edit ${product.name}`} onClick={()=>openEditor({product})} disabled={busy}><Icon name="edit" size={17} /></button><button className="icon-button danger-icon" aria-label={`Delete ${product.name}`} onClick={() => { if (window.confirm(`Remove ${product.name} from the shop?`)) perform(() => api(`/api/admin/products/${product.id}`, { method: "DELETE" }), "Rice pack removed."); }}><Icon name="trash" size={17} /></button></span>
                </article>)}
                {storeData.products.length === 0 && <p className="empty-note">No rice packs yet.</p>}
              </div>
              {editor && <AdminDialog id="product-form" title={editingProduct ? "Edit rice pack" : "Add rice pack"}
                submitLabel={editingProduct ? "Save changes" : "Add rice pack"} onClose={()=>openEditor(null)}
                onSubmit={saveProduct} busy={busy} error={error}>
                <div className="field-grid">
                  <ItemPhoto initial={editingProduct?.imageUrl} busy={busy}/>
                  <label>Product name<input name="name" required maxLength={80} defaultValue={editingProduct?.name ?? ""} /></label>
                  <label>Pack size<input name="weight" required maxLength={40} placeholder="e.g. 5 kg" defaultValue={editingProduct?.weight ?? ""} /></label>
                  <label className="field-full">Description<input name="description" required maxLength={240} defaultValue={editingProduct?.description ?? ""} /></label>
                  <label>Price (₹)<input name="price" type="number" min="1" step="1" required defaultValue={editingProduct?.price ?? ""} /></label>
                  <label>Stock (packs)<input name="stock" type="number" min="0" step="1" required defaultValue={editingProduct?.stock ?? 0} /></label>
                  <label className="field-full">Category<input name="category" list="rice-types" required maxLength={40} defaultValue={editingProduct?.category ?? "Rice"} /></label>
                  <datalist id="rice-types">{[...new Set(["Rice","Boiled Rice","Idli Rice","Raw Rice","Steam Rice","Double Boiled Rice","Dal","Millets","Traditional Rice",...storeData.products.map(p=>p.category).filter(Boolean)])].map(type=><option key={type} value={type}/>)}</datalist>
                  <label className="field-full">Short shelf label<input name="highlight" required maxLength={40} placeholder="e.g. Everyday favourite" defaultValue={editingProduct?.highlight ?? ""} /></label>
                </div>
              </AdminDialog>}
            </div>
          )}

          {tab === "gifts" && (
            <div className="admin-tab-content">
              <div className="admin-section-heading"><div><p className="mini-kicker">A THANK-YOU FROM US</p><h2>Free gifts</h2></div><button className="button button-primary" disabled={busy} onClick={()=>openEditor({gift:null})}>+ Add free gift</button></div>
              <p>Customers receive the highest qualifying active gift.</p>
              <div className="admin-list gift-admin-list">
                {storeData.gifts.map((gift) => <article className="manage-row" key={gift.id}>
                  {gift.imageUrl ? <img className="gift-photo" src={gift.imageUrl} alt=""/> : <span className="manage-gift-icon"><Icon name="leaf" size={21} /></span>}
                  <span className="manage-main"><strong>{gift.name}</strong><small>{gift.description} · {gift.active ? "Active" : "Paused"}</small></span>
                  <strong className="manage-price">From {money(gift.minimumSpend)}</strong>
                  <span className="manage-actions"><button className="icon-button" aria-label={`Edit ${gift.name}`} onClick={()=>openEditor({gift})} disabled={busy}><Icon name="edit" size={17} /></button><button className="icon-button danger-icon" aria-label={`Delete ${gift.name}`} onClick={() => { if (window.confirm(`Remove ${gift.name} from free gifts?`)) perform(() => api(`/api/admin/gifts/${gift.id}`, { method: "DELETE" }), "Free gift removed."); }}><Icon name="trash" size={17} /></button></span>
                </article>)}
                {storeData.gifts.length === 0 && <p className="empty-note">No gifts yet.</p>}
              </div>
              {editor && <AdminDialog id="gift-form" title={editingGift ? "Edit free gift" : "Add free gift"}
                submitLabel={editingGift ? "Save changes" : "Add free gift"} onClose={()=>openEditor(null)}
                onSubmit={saveGift} busy={busy} error={error}>
                <div className="field-grid">
                  <ItemPhoto label="Gift" initial={editingGift?.imageUrl} busy={busy}/>
                  <label>Gift name<input name="name" required maxLength={80} defaultValue={editingGift?.name ?? ""} /></label>
                  <label>Qualifying rice total (₹)<input name="minimumSpend" type="number" min="1" step="1" required defaultValue={editingGift?.minimumSpend ?? ""} /></label>
                  <label className="field-full">Gift description<input name="description" required maxLength={240} defaultValue={editingGift?.description ?? ""} /></label>
                  <label className="check-label field-full"><input name="active" type="checkbox" defaultChecked={editingGift?.active ?? true} /> Show this gift in the shop and award it on qualifying orders</label>
                </div>
              </AdminDialog>}
            </div>
          )}

          {tab === "enquiries" && <EnquiryAdmin api={api}/>}
          {tab === "hubs" && <Hubs api={api} perform={perform} busy={busy} saveError={error} clearError={()=>setError("")}/>}
          {tab === "orders" && (
            <div className="admin-tab-content">
              <div className="admin-section-heading"><div><p className="mini-kicker">FROM THE SHOP FLOOR</p><h2>Recent orders</h2></div><span>Customer and farmer-welfare details for each order.</span></div>
              {orders.length === 0 ? <div className="empty-orders"><Icon name="bag" size={25} /><h3>No orders just yet.</h3><p>Your first customer order will appear here.</p></div> : <div className="admin-list order-list">{orders.map((order) => <article className="order-row" key={order.id}>
                <span className="order-date">{new Date(order.createdAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short" })}<small>{new Date(order.createdAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}</small></span>
                <span className="manage-main"><strong>{order.customer.name}</strong><small>{order.id} · {order.customer.phone}</small><small>{order.items.map((item) => `${item.quantity} × ${item.name}`).join(", ")}</small></span>
                <span className="order-farmer">{order.certificate ? <><strong>Certificate issued</strong><small>Farmer welfare</small></> : <small>No certificate</small>}</span>
                <strong className="manage-price">{money(order.total)}</strong>
                {order.hub && <Dispatch order={order} api={api} perform={perform} busy={busy} setOrders={setOrders}/>}
              </article>)}</div>}
            </div>
          )}
        </div>
        <p className="admin-security-note">{storeData.paymentMode === "razorpay" ? "Razorpay checkout enabled" : storeData.paymentMode === "demo" ? "Preview mode · Orders do not collect payment or send messages." : "Set up Razorpay to enable online payment."}</p>
      </main>
    </div>
  );
}

function AdminLogin({ onSubmit, error, busy }) {
  const [accessCode, setAccessCode] = useState("");
  return (
    <main className="admin-login-screen">
      <header className="admin-login-header">
        <a className="brand" href="/" aria-label="Uzhavan Rice storefront">
          <span className="brand-mark"><Icon name="grain" size={22} /></span>
          <span className="brand-copy"><strong>Uzhavan</strong><small>RICE & GOOD ROOTS</small></span>
        </a>
        <a className="text-link" href="/">Back to the shop <Icon name="arrow" size={15} /></a>
      </header>
      <section className="admin-login-card" aria-labelledby="admin-login-heading">
        <span className="admin-login-mark"><Icon name="sprout" size={26} /></span>
        <p className="eyebrow"><span className="eyebrow-line" /> RESTRICTED SHOP TOOLS</p>
        <h1 id="admin-login-heading">Admin sign in</h1>
        <p>Enter your access code to manage the Uzhavan Rice shop.</p>
        <form onSubmit={(event) => { event.preventDefault(); onSubmit(accessCode); }}>
          <label htmlFor="admin-access-code">Access code</label>
          <input
            id="admin-access-code"
            type="password"
            autoComplete="current-password"
            required
            value={accessCode}
            onChange={(event) => setAccessCode(event.target.value)}
          />
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="button button-primary button-wide" disabled={busy}>{busy ? "Checking access…" : "Open admin"}</button>
        </form>
      </section>
      <p className="admin-login-footer">ULAVAN RICE · SHOP MANAGEMENT</p>
    </main>
  );
}

const emptyAccount = { profile: null, addresses: [], wishlist: [], preferences: {} };

function App() {
  const [storeData, setStoreData] = useState(null);
  const [cart, setCart] = useState([]);
  const [shopBuyer,setShopBuyer] = useState(null);
  const buyerId = shopBuyer?.id;
  const [delivery, setDelivery] = useState(null);
  const [preview, setPreview] = useState(null);
  const [buyNow, setBuyNow] = useState(null);
  const [cartOrigin, setCartOrigin] = useState(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [account, setAccount] = useState(emptyAccount);
  const initialCartRequest = useRef(isShop && new URLSearchParams(location.search).has("cart"));
  function toggleSaved(id) {
    setAccount(current => ({
      ...current, wishlist: current.wishlist.includes(id)
        ? current.wishlist.filter(saved => saved !== id) : [...current.wishlist, id],
    }));
  }
  function reorder(items) {
    const next = cart.map(item => ({ ...item }));
    for (const item of items) {
      const product = storeData.products.find(entry => entry.id === item.productId);
      const existing = next.find(entry => entry.productId === item.productId);
      const quantity = (existing?.quantity || 0) + item.quantity;
      if (!product || quantity > Math.min(product.stock ?? 100, 100)) return "Not enough stock for this quantity. Your basket is unchanged.";
      if (existing) existing.quantity = quantity;
      else next.push({ productId: item.productId, quantity });
    }
    setCart(next);
    return "Added to your basket.";
  }
  const [profileOpen, setProfileOpen] = useState(false);
  const [orders, setOrders] = useState([]);
  const [completedOrder, setCompletedOrder] = useState(null);
  const [toast, setToast] = useState("");
  const isAdmin = window.location.pathname.replace(/\/+$/, "") === "/admin";
  const [adminAccess, setAdminAccess] = useState(() => isAdmin ? "checking" : "public");
  const [adminAuthError, setAdminAuthError] = useState("");
  const [adminBusy, setAdminBusy] = useState(false);
  const cartCount = cart.reduce((total, item) => total + item.quantity, 0);

  useEffect(() => {
    if (!isShop) return;
    let active = true;
    async function refreshBuyer() {
      const session = await currentBuyer();
      if (!active) return;
      const buyer = !session && initialCartRequest.current ? await loginPopup() : session;
      if (!active) return;
      if (!buyer && initialCartRequest.current) {
        initialCartRequest.current = false;
        history.replaceState(null, "", "/shop");
      }
      setShopBuyer(buyer);
      setCart(readBasket(buyer?.id));
      if (!buyer) setCartOpen(false);
    }
    refreshBuyer();
    function restore(event) { if (event.persisted || event.key === "uzhavan-session-change") location.reload(); }
    window.addEventListener("pageshow",restore);
    window.addEventListener("storage",restore);
    return () => {
      active=false;
      window.removeEventListener("pageshow",restore);
      window.removeEventListener("storage",restore);
    };
  }, []);

  useEffect(() => {
    if (!storeData || !buyerId || !initialCartRequest.current) return;
    initialCartRequest.current = false;
    history.replaceState(null, "", "/shop");
    setCartOpen(true);
  }, [storeData, buyerId]);

  async function shopAction(opener, product) {
    const buyer = await requireBuyer(opener);
    if (!buyer) return;
    const items = readBasket(buyer.id);
    setShopBuyer(buyer);
    setCart(items);
    setCartOrigin(opener);
    setCartOpen(true);
    if (product) addToCart(product, opener, items);
  }

  async function reloadStore() {
    const nextStore = await api("/api/store");
    if (isShop) {
      setCart(items => items.flatMap(item => {
        const product = nextStore.products.find(p => p.id === item.productId);
        return product?.stock ? [{ ...item, quantity: Math.min(product.stock, item.quantity, 100) }] : [];
      }));
    }
    setStoreData(nextStore);
    return nextStore;
  }

  useEffect(() => {
    if (!isAdmin) {
      reloadStore().catch(() => setStoreData(offlineStore));
      return;
    }
    api("/api/admin/session")
      .then(() => {
        setAdminAccess("authenticated");
        return reloadStore();
      })
      .catch((error) => {
        setAdminAuthError(error.status === 401 ? "" : error.message);
        setAdminAccess("locked");
      });
  }, [isAdmin]);

  useEffect(() => {
    if (isAdmin || !storeData) return undefined;
    const elements = document.querySelectorAll("#main [data-scroll-reveal]");
    if (!elements.length) return undefined;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) {
      elements.forEach((element) => element.classList.add("is-visible"));
      return undefined;
    }
    document.documentElement.classList.add("scroll-reveal-ready");
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        entry.target.classList.toggle("is-visible", entry.isIntersecting);
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
    elements.forEach((element) => observer.observe(element));
    return () => {
      observer.disconnect();
      document.documentElement.classList.remove("scroll-reveal-ready");
    };
  }, [isAdmin, Boolean(storeData)]);

  useEffect(() => {
    if (!buyerId) return;
    try { localStorage.setItem(basketKey(buyerId), JSON.stringify(cart)); }
    catch { setToast("Your browser cannot save the cart between visits."); }
  }, [cart,buyerId]);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(""), 2600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  function addToCart(product, opener, items = cart) {
    const existing = items.find((item) => item.productId === product.id);
    if (existing && existing.quantity >= Math.min(100, product.stock ?? 100)) {
      setToast(`Only ${product.stock ?? 100} pack(s) of ${product.name} are available.`);
      return;
    }
    if (isShop) {
      setCartOrigin(opener);
      setCartOpen(true);
    }
    const source = document.querySelector(`[data-rice-id="${CSS.escape(product.id)}"]`);
    if (!source || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      if (!isShop) setToast(`${product.name} added to your basket.`);
    } else {
      const bags = [];
      for (const item of cart) {
        const rice = storeData.products.find(entry => entry.id === item.productId);
        if (rice) bags.push(...Array(Math.min(item.quantity, 6 - bags.length)).fill(rice));
        if (bags.length === 6) break;
      }
      setDelivery({ source, bags: [...bags, product], extra: cartCount - bags.length, origin: window.scrollY });
      setToast("");
    }
    setCart(existing
      ? items.map((item) => item.productId === product.id ? { ...item, quantity: item.quantity + 1 } : item)
      : [...items, { productId: product.id, quantity: 1 }]);
  }

  function setCartQuantity(productId, quantity) {
    const product = storeData.products.find((item) => item.id === productId);
    setCart((current) => {
      if (quantity < 1) return current.filter((item) => item.productId !== productId);
      if (!product || quantity > Math.min(100, product.stock ?? 100)) return current;
      return current.map((item) => item.productId === productId ? { ...item, quantity } : item);
    });
  }

  function completeOrder(order) {
    setToast("");
    if (!buyNow) setCart([]);
    setBuyNow(null);
    setCartOpen(false);
    setOrders(previous => [order, ...previous]);
    setCompletedOrder({ order, replay: true });
    reloadStore().catch((error) => setToast(`Order placed. Store refresh failed: ${error.message}`));
  }

  async function loginAdmin(accessCode) {
    setAdminBusy(true);
    setAdminAuthError("");
    try {
      await api("/api/admin/login", {
        method: "POST",
        body: JSON.stringify({ accessCode }),
      });
      setAdminAccess("authenticated");
      await reloadStore();
    } catch (error) {
      setAdminAuthError(error.message);
    } finally {
      setAdminBusy(false);
    }
  }

  async function logoutAdmin() {
    try {
      await api("/api/admin/logout", { method: "POST" });
    } catch (error) {
      setAdminAuthError(error.message);
    }
    setStoreData(null);
    setAdminAccess("locked");
  }

  if (isAdmin && adminAccess === "locked") {
    return <AdminLogin onSubmit={loginAdmin} error={adminAuthError} busy={adminBusy} />;
  }

  if (!storeData) {
    const message = isAdmin
      ? adminAuthError || (adminAccess === "checking" ? "Checking admin access…" : "Opening shop management…")
      : "Opening the Uzhavan rice shelf…";
    return <main className="loading-screen"><span className="brand-mark"><Icon name="grain" size={23} /></span><h1>Good rice takes care.</h1><p>{message}</p></main>;
  }

  return (
    <>
      {isAdmin
        ? <AdminPage storeData={storeData} onReload={reloadStore} onLogout={logoutAdmin} />
        : <RiceShop offline={storeData.offline} buyer={shopBuyer} onCart={event=>shopAction(event.currentTarget)} products={storeData.products} basket={cart} onAdd={(product,opener)=>shopAction(opener,product)} onBuy={async product=>{
          const next="/checkout?product="+encodeURIComponent(product.id);
          const buyer = await requireBuyer();
          if (buyer) location.assign(next);
        }} />}
      {delivery && <BasketDelivery delivery={delivery} onFinish={setDelivery} />}
      {preview && <ProductPreview product={preview} onClose={() => setPreview(null)} onAdd={addToCart}
        onBuy={product => { setPreview(null); setBuyNow(product); }} />}
      {buyerId && (cartOpen || buyNow) && <CartDialog offline={storeData.offline} profile={{ name: "", phone: "", email: "", ...account.profile, address: account.addresses[0]?.address || "" }} direct={Boolean(buyNow)} items={buyNow ? [{ productId: buyNow.id, quantity: 1 }] : cart} products={storeData.products} gifts={storeData.gifts} hubs={storeData.hubs} paymentMode={storeData.paymentMode} entryTarget={cartOrigin} onClose={() => { setCartOpen(false); setBuyNow(null); setCartOrigin(null); }} onQuantity={setCartQuantity} onRemove={(id) => setCart((current) => current.filter((item) => item.productId !== id))} onComplete={completeOrder} />}
      {profileOpen && <Account account={account} orders={orders} store={storeData} money={money}
        basketTotal={cart.reduce((total, item) => total + item.quantity * (storeData.products.find(p => p.id === item.productId)?.price || 0), 0)}
        update={changes => setAccount(current => ({ ...current, ...changes }))} toggle={toggleSaved}
        onClose={() => setProfileOpen(false)} onReorder={reorder}
        onShop={() => { setProfileOpen(false); document.getElementById("our-rice").scrollIntoView(); }}
        signOut={() => { setAccount(emptyAccount); setOrders([]); setProfileOpen(false); }}
        onBill={(order, showCertificate = false) => { setProfileOpen(false); setCompletedOrder({ order, replay: false, showCertificate }); }} />}
      {completedOrder && <CertificateDialog {...completedOrder} onClose={() => setCompletedOrder(null)} />}
      {toast && !isAdmin && <div className="toast" role="status"><Icon name="check" size={18} />{toast}</div>}
    </>
  );
}

export default App;
