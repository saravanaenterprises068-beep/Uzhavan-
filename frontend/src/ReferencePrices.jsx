import catalogue from "./catalogue.json";

export const listedProducts = catalogue.products;

export const offlineStore = {products:listedProducts, gifts:[], hubs:catalogue.hubs, offline:true, paymentMode:"unavailable"};

export function basketEnquiry(lines) {
  const packs = lines.map(({product,quantity}) => quantity + " x " + product.name + " (" + product.weight + ")");
  const text = ["Hello Uzhavan, please confirm availability, today's prices and MSS pickup charges for my basket.", ...packs].join("\n");
  return "https://wa.me/919952499582?text=" + encodeURIComponent(text);
}

export default function ReferencePrices() {
  return <p className="catalogue-note" role="status">
    Prices per pack as of {catalogue.date}. Add packs to your cart and review the estimated total. Online payment and stock checks are temporarily unavailable.
  </p>;
}
