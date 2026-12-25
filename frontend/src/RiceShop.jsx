import ReferencePrices, { listedProducts, Enquire } from "./ReferencePrices";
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

function Shelf({ products, onAdd, selected, onBuy, basket, enquiryOnly = false, copy = false }) {
  return <div className="grain-grid" aria-hidden={copy || undefined}>{products.map(product => {
    const held = basket.find(i => i.productId === product.id)?.quantity || 0;
    const full = held >= Math.min(100, product.stock);
    return <article className="grain-tile" data-pack={product.id} key={product.id}>
      <a tabIndex={copy ? -1 : undefined} href={"/shop?product=" + encodeURIComponent(product.id)} className="grain-product">
        <Pack product={product} />
        <strong>{product.name}</strong>
        <span>{product.weight} <b>{price(product.price)}</b></span>
      </a>
      {selected && <p>{product.description}</p>}
      <div className="grain-buttons">
        {enquiryOnly ? <Enquire product={product} copy={copy} /> : <>
        <button tabIndex={copy ? -1 : undefined} disabled={full} onClick={event => onAdd(product, event.currentTarget)}>{!product.stock ? "Sold out" : full ? "All available packs in cart" : "Add to cart"}</button>
        {onBuy && <button disabled={!product.stock} onClick={() => onBuy(product)}>Buy now</button>}
        </>}
      </div>
    </article>;
  })}</div>;
}

export function OfflineShop() {
  return <RiceShop products={listedProducts} basket={[]} enquiryOnly />;
}

export function RiceShop({ products, basket, onAdd, onBuy, enquiryOnly = false }) {
  const id = new URLSearchParams(location.search).get("product");
  const selected = products.find(p => p.id === id);
  return <div className="grain-shop">
    <header><a href="/">Uzhavan<small>BY SARAVANA RICE MART</small></a></header>
    <main className="grain-shelf" id="our-rice">
      {!enquiryOnly && <Tracking token={localStorage.getItem("uzhavan-last-tracking")} />}
      <a href={id ? "/shop" : "/#products"}>← {id ? "All rice varieties" : "Home"}</a>
      <h1>{selected ? selected.name : "Shop our rice"}</h1>
      {enquiryOnly ? <ReferencePrices /> : <p className="pickup-note">Prices in INR per pack. <a href="/shipping-and-delivery/">MSS counter pickup</a> with freight payable at collection. Choose Buy now to check out as a guest.</p>}
      <SellerDetails />
      {id && !selected && <p>This rice is no longer listed. Browse the available packs below.</p>}
      {!products.length && <p>There are no packs available today.</p>}
      <Shelf enquiryOnly={enquiryOnly} products={selected ? [selected] : products} basket={basket} selected={selected} onAdd={onAdd} onBuy={onBuy} />
    </main>
    <footer dangerouslySetInnerHTML={{__html:care}}/>
  </div>;
}

function Featured({ openCart, requireCustomer }) {
  const [products, setProducts] = useState(null);
  const [basket, setBasket] = useState([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  useEffect(() => {
    function load() {
      Promise.all([
        fetch("/api/store", {cache:"no-store"}),
        fetch("/api/account", {cache:"no-store", credentials:"same-origin"}),
      ]).then(async ([storeResponse, accountResponse]) => {
        if (!storeResponse.ok || !accountResponse.ok) throw Error();
        const [store, account] = await Promise.all([storeResponse.json(), accountResponse.json()]);
        if (account) setBasket(readBasket());
        else {
          setBasket([]);
          localStorage.removeItem(basketKey);
        }
        setProducts(store.products);
        setError("");
      }).catch(() => setError("Unable to load rice or verify your account. Please try again."));
    }
    load();
    window.addEventListener("basketchange", load);
    window.addEventListener("pageshow", load);
    return () => {
      window.removeEventListener("pageshow", load);
      window.removeEventListener("basketchange", load);
    };
  }, []);
  async function add(product, opener) {
    try {
      if (!await requireCustomer(opener)) return;
    } catch {
      setNotice("Unable to verify your sign-in. Please try again.");
      return;
    }
    setNotice("");
    const items = readBasket();
    const line = items.find(i => i.productId === product.id);
    if (line) line.quantity = Math.min(line.quantity + 1, product.stock, 100);
    else items.push({ productId: product.id, quantity: 1 });
    setBasket(items);
    openCart(items);
  }
  if (error) return <><ReferencePrices /><ProductLoop products={listedProducts} basket={[]} enquiryOnly /></>;
  if (!products) return <p>Loading rice varieties…</p>;
  if (!products.length) return <p>There are no packs available today.</p>;
  return <>{notice && <p role="alert">{notice}</p>}<ProductLoop products={products} basket={basket} onAdd={add} /></>;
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
      createRoot(catalogue).render(<Catalogue Pack={Pack} filters={root.querySelector("#catalogue-filters")} />);
    });
  }
  const slot = root.querySelector("#featured-store");
  async function requireCustomer(opener) {
    const response = await fetch("/api/account", {cache:"no-store", credentials:"same-origin"});
    if (!response.ok) throw new Error("Unable to verify your sign-in.");
    const account = await response.json();
    if (!account) {
      window.dispatchEvent(new CustomEvent("uzhavan:login-required", {detail:{opener}}));
      return false;
    }
    return true;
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
      const [module, response] = await Promise.all([
        import("./BasketPopup.jsx"), fetch("/api/store", { cache: "no-store" })
      ]);
      if (!response.ok) throw Error();
      const store = await response.json();
      if (dialog.open) module.showBasket(dialog, store, items, sync);
    } catch {
      const message = dialog.querySelector("p");
      if (message) message.textContent = "Unable to open the basket. Please close and try again.";
    }
  }
  if (slot) createRoot(slot).render(<Featured openCart={openCart} requireCustomer={requireCustomer} />);
  const sync = () => window.dispatchEvent(new Event("basketchange"));
  window.addEventListener("pageshow", sync);
  window.addEventListener("storage", sync);
}
