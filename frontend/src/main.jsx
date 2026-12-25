import React from "react";
import { createRoot } from "react-dom/client";
import { installRiceMotion } from "./riceMotion";
import "./firebase";

import "./customer-care.css";

installRiceMotion();
const path = location.pathname.replace(/\/+$/, "") || "/";
const root = document.getElementById("root");
const shop = path === "/shop";
const customer = ["/signup","/login","/profile","/checkout"].includes(path);
const commerce = shop || customer || path === "/admin";
if (path === "/demo") location.replace("/");
const fonts = document.createElement("link");
fonts.rel = "stylesheet";
fonts.media = "print";
fonts.onload = () => { fonts.media = "all"; };
fonts.href = "https://fonts.googleapis.com/css2?family=" + (commerce
  ? "DM+Sans:wght@400;500;600;700&family=Fraunces:opsz,wght@9..144,500;9..144,600;9..144,700&display=swap"
  : "Google+Sans:ital,opsz,wght@0,17..18,400..700;1,17..18,400..700&family=Cormorant+Garamond:ital,wght@0,300..700;1,300..700&display=swap");
document.head.append(fonts);

if (customer) {
  Promise.all([import("./CustomerPages.jsx"),import("./styles.css")]).then(([{default:Page}])=>createRoot(root).render(<Page path={path}/>));
} else if (commerce) {
  document.title = shop ? "Shop rice | Uzhavan by Saravana Rice" : "Admin | Uzhavan Rice";
  document.querySelector('meta[name="description"]').content = "Traditional South Indian rice, thoughtfully sourced. Every qualifying order helps support the people who grow it.";
  Promise.all([import("./App.jsx"), import("./styles.css")]).then(([{ default: App }]) => {
    createRoot(root).render(<React.StrictMode><App /></React.StrictMode>);
  });
} else {
  import("./company/index.js").then(({ renderCompany }) => renderCompany(root, path));
}
