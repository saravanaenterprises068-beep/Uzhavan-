import ReferencePrices, { listedProducts, offlineStore } from "./ReferencePrices";
import SellerDetails from "./SellerDetails";
import care from "./customer-care.html?raw";
import { useEffect, useRef, useState } from "react";
import { Tracking } from "./ParcelCheckout";
import { createRoot } from "react-dom/client";
import "./RiceShop.css";

export const basketKey = "uzhavan-basket";
export function readBasket() {
  try {
    const items = JSON.parse(localStorage.getItem(basketKey));
    return Array.isArray(items) ? items.filter(i => typeof i?.productId === "string" && Number.isInteger(i.quantity) && i.quantity > 0) : [];
  } catch { return []; }
}
const price = n => "₹" + n.toLocaleString("en-IN");

function Pack({ product }) {
  return <span className="grain-photo" aria-hidden="true">
    <span className="grain-pack"><b>Uzhavan</b><small>BY SARAVANA RICE</small>
      <span>{product.name}</span><img src="/uzhavan-fields.svg" alt="" />
      <small>{product.weight}</small>
    </span>
  </span>;
}

function Shelf({ products, onAdd, selected, onBuy, basket, copy = false }) {
  return <div className="grain-grid" aria-hidden={copy || undefined}>{products.map(product => {
    const held = basket.find(i => i.productId === product.id)?.quantity || 0;
    const full = held >= Math.min(100, product.stock ?? 100);
    return <article className="grain-tile" data-pack={product.id} key={product.id}>
      <a tabIndex={copy ? -1 : undefined} href={"/shop?product=" + encodeURIComponent(product.id)} className="grain-product">
        <Pack product={product} />
        <strong>{product.name}</strong>
        <span>{product.weight} <b>{price(product.price)}</b></span>
      </a>
      {selected && <p>{product.description}</p>}
      <div className="grain-buttons">
        <button tabIndex={copy ? -1 : undefined} disabled={full} onClick={event => onAdd(product, event.currentTarget)}>{product.stock === 0 ? "Sold out" : full ? "All available packs in cart" : "Add to cart"}</button>
        {onBuy && <button disabled={product.stock === 0} onClick={() => onBuy(product)}>Buy now</button>}
      </div>
    </article>;
  })}</div>;
}

export function RiceShop({ products, basket, onAdd, onBuy, onCart, offline = false }) {
  const id = new URLSearchParams(location.search).get("product");
  const selected = products.find(p => p.id === id);
  return <div className="grain-shop">
    <header><a href="/">Uzhavan<small>BY SARAVANA RICE MART</small></a><button type="button" className="view-basket" onClick={onCart}>Cart ({basket.reduce((n,i)=>n+i.quantity,0)})</button></header>
    <main className="grain-shelf" id="our-rice">
      {!offline && <Tracking token={localStorage.getItem("uzhavan-last-tracking")} />}
      <a href={id ? "/shop" : "/#products"}>← {id ? "All rice varieties" : "Home"}</a>
      <h1>{selected ? selected.name : "Shop our rice"}</h1>
      {offline ? <ReferencePrices /> : <p className="pickup-note">Prices in INR per pack. <a href="/shipping-and-delivery/">MSS counter pickup</a> with freight payable at collection. Choose Buy now to check out as a guest.</p>}
      <SellerDetails />
      {id && !selected && <p>This rice is no longer listed. Browse the available packs below.</p>}
      {!products.length && <p>There are no packs available today.</p>}
      <Shelf products={selected ? [selected] : products} basket={basket} selected={selected} onAdd={onAdd} onBuy={onBuy} />
    </main>
    <footer dangerouslySetInnerHTML={{__html:care}}/>
  </div>;
}

function Featured({ onAdd }) {
  const [store, setStore] = useState(null);
  const [basket, setBasket] = useState(readBasket);
  useEffect(() => {
    const sync = () => setBasket(readBasket());
    window.addEventListener("basketchange", sync);
    loadCatalogue().then(setStore);
    return () => window.removeEventListener("basketchange", sync);
  }, []);
  if (!store) return <p>Loading rice varieties...</p>;
  if (!store.products.length) return <p>There are no packs available today.</p>;
  return <>{store.offline && <ReferencePrices />}<ProductLoop products={store.products} basket={basket} onAdd={onAdd} /></>;
}

async function loadCatalogue() {
  try {
    const response = await fetch("/api/store", {cache:"no-store"});
    if (response.ok) {
      const store = await response.json();
      if (Array.isArray(store.products)) return store;
    }
  } catch { /* Use the published catalogue until stock can be checked. */ }
  return offlineStore;
}

function ProductLoop({ products, ...props }) {
  const rail = useRef(null);
  const [paused, setPaused] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches);
  // Keep at least five cards beyond a full cycle, even with a short catalogue.
  const copies = 1 + Math.ceil(5 / products.length);
  useEffect(() => {
    if (paused || products.length === 1) return;
    const el = rail.current;
    let frame, last, fraction = 0;
    function tick(now) {
      const elapsed = Math.min(now - (last || now), 64);
      last = now;
      if (!el.matches(":focus-within, :active") && !(matchMedia("(hover:hover)").matches && el.matches(":hover")) && !document.querySelector("dialog[open]")) {
        fraction += elapsed * 0.038;
        const pixels = Math.floor(fraction);
        fraction -= pixels;
        if (pixels) {
          const next = el.scrollLeft - pixels;
          el.scrollLeft = next < 0 ? next + el.firstElementChild.offsetWidth : next;
        }
      }
      frame = requestAnimationFrame(tick);
    }
    const observer = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      if (entry.isIntersecting) frame = requestAnimationFrame(tick);
    });
    observer.observe(el);
    return () => { observer.disconnect(); cancelAnimationFrame(frame); };
  }, [paused, products.length]);

  function move(direction) {
    setPaused(true);
    const el = rail.current;
    const width = el.firstElementChild.offsetWidth;
    const step = width / products.length;
    el.scrollLeft %= width;
    if (direction < 0 && el.scrollLeft < step) el.scrollLeft += width;
    el.scrollBy({ left: direction * step, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  }
  if (products.length === 1) return <>
    <Shelf products={products} {...props} />
    <a className="grain-all" href="/shop">Shop all rice →</a>
  </>;
  return <>
    <div ref={rail} className="grain-loop" onTouchStart={() => setPaused(true)}>
      {Array.from({ length: copies }, (_, i) =>
        <Shelf key={i} products={products} copy={i > 0} {...props} />)}
    </div>
    <div className="grain-controls">
    </div>
  </>;
}

export function mountShopping(root) {
  const catalogue = root.querySelector("#store-catalogue");
  if (catalogue) {
    import("./company/Catalogue.jsx").then(({Catalogue}) => {
      createRoot(catalogue).render(<Catalogue Pack={Pack} onAdd={addPack} filters={root.querySelector("#catalogue-filters")} />);
    });
  }
  const slot = root.querySelector("#featured-store");
  function addPack(product) {
    const items = readBasket();
    const line = items.find(item => item.productId === product.id);
    if (line) line.quantity = Math.min(line.quantity + 1, product.stock ?? 100, 100);
    else items.push({productId:product.id, quantity:1});
    openCart(items);
  }
  async function openCart(items) {
    if (document.querySelector(".basket-window")) return;
    const dialog = document.createElement("dialog");
    dialog.className = "basket-window";
    dialog.setAttribute("aria-label", "Shopping cart");
    dialog.innerHTML = '<div class="basket-loading"><button type="button" aria-label="Close basket">×</button><p>Opening your basket…</p></div>';
    dialog.querySelector("button").onclick = () => dialog.close();
    document.body.append(dialog);
    dialog.addEventListener("close", () => {
      root.inert = false;
      dialog.remove();
      window.dispatchEvent(new Event("basketchange"));
    }, { once: true });
    // Keep Razorpay's body-level iframe above the cart during hosted payment.
    root.inert = true;
    dialog.show();
    try {
      localStorage.setItem(basketKey, JSON.stringify(items));
      sync();
      const [module, store] = await Promise.all([import("./BasketPopup.jsx"), loadCatalogue()]);
      if (dialog.open) module.showBasket(dialog, store, items, sync);
    } catch {
      const message = dialog.querySelector("p");
      if (message) message.textContent = "Unable to open the basket. Please close and try again.";
    }
  }
  if (slot) createRoot(slot).render(<Featured onAdd={addPack} />);
  const buttons = [...root.querySelectorAll(".customer-links")].map(slot => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "view-basket";
    button.onclick = () => openCart(readBasket());
    slot.before(button);
    return button;
  });
  const sync = () => {
    const count = readBasket().reduce((n,item)=>n+item.quantity,0);
    buttons.forEach(button => button.textContent = "Cart (" + count + ")");
    window.dispatchEvent(new Event("basketchange"));
  };
  sync();
  window.addEventListener("pageshow", sync);
  window.addEventListener("storage", sync);
}
