import catalogue from "./catalogue.json";

export const listedProducts = catalogue.products;

export function Enquire({product, copy}) {
  const text = "Hello Uzhavan, please confirm the current price and availability of " + product.name + " (" + product.weight + ") and the MSS pickup charges.";
  return <a className="pack-enquiry" tabIndex={copy ? -1 : undefined}
    href={"https://wa.me/919952499582?text=" + encodeURIComponent(text)}
    target="_blank" rel="noopener noreferrer">Ask on WhatsApp</a>;
}

export default function ReferencePrices() {
  return <p className="catalogue-note" role="status">
    Prices per pack as of {catalogue.date}. Online checkout is unavailable.
    Confirm availability, price and MSS pickup charges with us on WhatsApp.
  </p>;
}
