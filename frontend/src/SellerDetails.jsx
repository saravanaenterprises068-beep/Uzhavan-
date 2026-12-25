import { useEffect, useState } from "react";
import { withStoreDefaults } from "./storePolicies";

export default function SellerDetails() {
  const [seller, setSeller] = useState(() => withStoreDefaults());
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/site", {signal:controller.signal, cache:"no-store"})
      .then(response => response.ok ? response.json() : null)
      .then(site => {
        if (site?.contact && !controller.signal.aborted) setSeller(withStoreDefaults(site.contact));
      })
      .catch(() => { /* The bundled seller details remain available offline. */ });
    return () => controller.abort();
  }, []);
  return <section className="order-seller" aria-label="Registered seller">
    <span>Sold by <strong>{seller.tradeName}</strong></span>
    <span>{seller.registration}</span>
    <a href="/contact-us/" target="_blank" rel="noreferrer">Contact seller</a>
  </section>;
}
