import { useState } from "react";
import { createRoot } from "react-dom/client";
import { CartDialog } from "./App";
import { basketKey } from "./RiceShop";
import shopStyles from "./styles.css?inline";
import deliveryStyles from "./BasketDelivery.css?inline";

function BasketPopup({ dialog, store, items, save }) {
  const [cart, setCart] = useState(items);
  function change(id, quantity) {
    const next = cart.map(line => line.productId === id ? { ...line, quantity } : line)
      .filter(line => line.quantity > 0);
    save(next);
    setCart(next);
  }
  const close = () => dialog.close();
  return <CartDialog {...store} items={cart} onClose={close}
    onBrowse={() => {
      const shelf = document.querySelector("#store-catalogue, #products");
      if (shelf) shelf.scrollIntoView({ block: "center" });
      else location.assign("/shop");
    }}
    onQuantity={change} onRemove={id => change(id, 0)}
    />;
}

export function showBasket(dialog, store, items, sync) {
  const save = next => {
    localStorage.setItem(basketKey, JSON.stringify(next));
    sync();
  };
  const available = store.offline ? items : items.flatMap(item => {
    const product = store.products.find(p => p.id === item.productId);
    return product?.stock ? [{ ...item, quantity: Math.min(item.quantity, product.stock, 100) }] : [];
  });
  save(available);
  // Isolate the storefront typography and animation rules from the company pages.
  const host = document.createElement("div");
  const shadow = host.attachShadow({ mode: "open" });
  const style = document.createElement("style");
  style.textContent = shopStyles.replaceAll(":root", ":host") + deliveryStyles;
  const mount = document.createElement("div");
  shadow.append(style, mount);
  dialog.replaceChildren(host);
  const root = createRoot(mount);
  dialog.addEventListener("close", () => root.unmount(), { once: true });
  root.render(<BasketPopup dialog={dialog} store={store} items={available} save={save} />);
}
