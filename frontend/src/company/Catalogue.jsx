import ReferencePrices, { listedProducts } from "../ReferencePrices";
import {useEffect, useState} from "react";
import {createPortal} from "react-dom";

const pageSize = 5;
const categoryOf = product => product.category || "Rice";

export function Catalogue({filters, Pack, onAdd}) {
  const [products, setProducts] = useState(null);
  const [failed, setFailed] = useState(false);
  const [category, setCategory] = useState("");
  const [expanded, setExpanded] = useState(false);
  const [sort, setSort] = useState("");
  const [page, setPage] = useState(1);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/store", {cache:"no-store", signal:controller.signal})
      .then(response => {
        if (!response.ok) throw Error();
        return response.json();
      })
      .then(data => {
        if (!Array.isArray(data.products)) throw Error();
        setProducts(data.products);
      })
      .catch(() => { if (!controller.signal.aborted) { setProducts(listedProducts); setFailed(true); } });
    return () => controller.abort();
  }, []);


  useEffect(() => {
    if (!failed) return;
    const buttons = document.querySelectorAll(".products-page .js-quote-open");
    function ask(event) {
      event.stopImmediatePropagation();
      window.open("https://wa.me/919952499582?text=Please%20send%20me%20a%20bulk%20rice%20quote.", "_blank", "noopener,noreferrer");
    }
    buttons.forEach(button => button.addEventListener("click", ask, true));
    return () => buttons.forEach(button => button.removeEventListener("click", ask, true));
  }, [failed]);

  if (!products) return <p role="status">Loading products…</p>;
  if (!products.length) return <p role="status">No products are available yet.</p>;

  const categories = ["", ...new Set(products.map(categoryOf))];
  const matches = products.filter(p => !category || categoryOf(p) === category);
  if (sort) matches.sort((a,b) => a.name.localeCompare(b.name) * (sort === "name-asc" ? 1 : -1));
  const pages = Math.ceil(matches.length / pageSize);
  function changePage(next) {
    setPage(next);
    document.getElementById("store-catalogue").scrollIntoView({block:"start"});
  }

  return <>
    {createPortal(<>
      <h4 className="ps-heading">Category</h4>
      <button type="button" className="ps-toggle" aria-expanded={expanded} aria-controls="rice-categories"
        onClick={() => setExpanded(!expanded)}>Category <span>{category || "All"}</span></button>
      <div className="ps-cats" id="rice-categories">
        {categories.map(type => <button key={type} className={"ps-cat" + (category === type ? " is-active" : "")}
          aria-pressed={category === type} onClick={() => {
            setCategory(type);
            setExpanded(false);
            setPage(1);
            filters.querySelector(".ps-toggle").focus({preventScroll:true});
          }}>{type || "All"}</button>)}
      </div>
    </>, filters)}
    {failed && <ReferencePrices />}
    <div className="products-toolbar">
      <p className="products-count" aria-live="polite"><strong>{matches.length}</strong> {matches.length === 1 ? "Product" : "Products"}</p>
      <div className="products-sort">
        <select aria-label="Sort products" className="js-sort" value={sort} onChange={e => {setSort(e.target.value); setPage(1)}}>
          <option value="">Sort By</option><option value="name-asc">Name A-Z</option><option value="name-desc">Name Z-A</option>
        </select>
      </div>
    </div>
    <div className="product-rows">
      {matches.slice((page-1)*pageSize, page*pageSize).map(product => {
        const url = "/shop?product=" + encodeURIComponent(product.id);
        return <article key={product.id} className="product-row">
          <a href={url} aria-label={"View " + product.name} className="product-row-img"><Pack product={product}/></a>
          <div className="product-row-info">
            <div>
              <div className="product-badges"><span className="product-badge">{product.highlight}</span></div>
              <h3 className="product-name"><a href={url}>{product.name}</a></h3>
              <p className="product-sub">{product.description}</p>
              <p className="catalogue-price">₹{product.price.toLocaleString("en-IN")} · {product.weight} · {failed ? "Listed price" : product.stock ? "In stock" : "Out of stock"}</p>
            </div>
            <div className="product-info-footer">
              <button type="button" className="btn btn-primary" disabled={product.stock === 0} onClick={event => onAdd(product, event.currentTarget)}>{product.stock === 0 ? "Sold out" : "Add to cart"}</button>
              {!failed && <button className="ps-cat" onClick={() => document.querySelector('[data-quote-modal="products"]')._quoteOpen(product.name)}>Get a quote</button>}
            </div>
          </div>
        </article>;
      })}
    </div>
    {pages > 1 && <nav className="products-pagination" aria-label="Products pagination">
      <button className="pg-link pg-prev" disabled={page===1} onClick={() => changePage(page-1)}>Previous</button>
      <span aria-live="polite">{page} / {pages}</span>
      <button className="pg-link pg-next" disabled={page===pages} onClick={() => changePage(page+1)}>Next</button>
    </nav>}
  </>;
}
