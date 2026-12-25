import express from "express";
function requireText(value, label, limit) {
  if (typeof value !== "string" || !value.trim() || value.trim().length > limit)
    throw new TypeError(label + " is required and must fit within " + limit + " characters.");
  return value.trim();
}

function normalize(body) {
  const { contact, posts } = body ?? {};
  if (!contact || !Array.isArray(posts)) throw new TypeError("Invalid site content.");
  const clean = {};
  for (const key of ["tradeName", "legalName", "registration", "dispatch", "delivery", "cancellation", "returns", "refund", "address", "phone", "email", "instagram", "facebook", "youtube", "credit"]) {
    clean[key] = contact[key]?.trim?.() ? requireText(contact[key], key, 350) : "";
  }
  if (clean.phone && !/^\+?[0-9 ()-]{7,25}$/.test(clean.phone)) throw new TypeError("Check the branch phone number.");
  if (clean.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(clean.email)) throw new TypeError("Check the email address.");
  for (const key of ["instagram", "facebook", "youtube"]) {
    if (clean[key] && !/^https:\/\//i.test(clean[key])) throw new TypeError("Social links must start with https://");
  }
  const entries = posts.map(post => {
    if (!["event", "news", "article"].includes(post?.type) || !/^\d{4}-\d{2}-\d{2}$/.test(post.date) ||
        !Number.isFinite(Date.parse(post.date))) throw new TypeError("Choose a date and category.");
    return {
      type: post.type, date: post.date, published: post.published === true,
      title: requireText(post.title, "Title", 140),
      body: requireText(post.body, "Article", 6000),
    };
  });
  const site = { contact: clean, posts: entries };
  return site;
}

export function siteRoutes(authenticate, cloud) {
  const router = express.Router();
  router.get("/api/site", async (_, res) => {
    const { contact, posts } = await cloud.readSite();
    res.json({ contact, posts: posts.filter(post => post.published) });
  });
  router.get("/api/admin/site", authenticate, async (_, res) => res.json(await cloud.readSite()));
  router.put("/api/admin/site", authenticate, express.json({limit:"1mb"}), async (req, res) => {
    let site;
    try { site = normalize(req.body); }
    catch (error) { return res.status(400).json({ error: error.message }); }
    await cloud.writeSite(site);
    res.json(site);
  });
  return router;
}
