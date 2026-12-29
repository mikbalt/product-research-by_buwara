// A fake Supabase (PostgREST, RPC and Storage) with canned data, so the real pages render
// without Docker. Used only by scripts/ui-check/run.mjs. Every request is recorded in `log`.
import { createServer } from "node:http";

const questions = [
  { id: "q1", position: 0, type: "choice", prompt: "Would you buy this lamp?", options: ["Yes", "Maybe", "No"], required: true },
  { id: "q2", position: 1, type: "number", prompt: "What price (Rp) would you expect?", options: [], required: true },
  { id: "q3", position: 2, type: "checkbox", prompt: "Where would you use it?", options: ["Desk", "Bedside", "Outdoors"], required: false },
  { id: "q4", position: 3, type: "scale", prompt: "How much do you like the design?", options: [], required: true },
  { id: "q5", position: 4, type: "text", prompt: "What would you change?", options: [], required: false },
];

const image = (id, path, position) => ({ id, path, position });
const products = [
  {
    id: "p1", slug: "bamboo-desk-lamp", name: "Bamboo Desk Lamp", survey_open: true, created_at: "2026-12-20T03:00:00Z",
    description: "A small rechargeable desk lamp with a hand-finished bamboo base. Three warm brightness levels, and a linen shade that softens the light.",
    product_images: [image("i1", "p1/lamp-1.svg", 0), image("i2", "p1/lamp-2.svg", 1), image("i3", "p1/lamp-3.svg", 2)],
    product_decisions: { decision: "go" }, responses: [{ count: 3 }], questions,
  },
  {
    id: "p2", slug: "clay-vase", name: "Clay Bud Vase", survey_open: false, created_at: "2026-12-18T03:00:00Z",
    description: "A small wheel-thrown vase for a single stem.",
    product_images: [image("i4", "p2/vase-1.svg", 0)], product_decisions: null, responses: [{ count: 0 }], questions: [],
  },
  {
    id: "p3", slug: "demo-product", name: "Demo product", survey_open: false, created_at: "2026-12-17T03:00:00Z",
    description: "A made-up product with no images yet.",
    product_images: [], product_decisions: null, responses: [{ count: 0 }], questions: [],
  },
];

const responses = [
  { id: "r1", name: "Sari", created_at: "2026-12-21T04:10:00Z", answers: [
    { question_id: "q1", value: "Yes" }, { question_id: "q2", value: 250000 }, { question_id: "q3", value: ["Desk", "Bedside"] },
    { question_id: "q4", value: 5 }, { question_id: "q5", value: "A warmer light colour would be lovely." }] },
  { id: "r2", name: null, created_at: "2026-12-22T09:30:00Z", answers: [
    { question_id: "q1", value: "Maybe" }, { question_id: "q2", value: 175000 }, { question_id: "q3", value: ["Desk"] }, { question_id: "q4", value: 4 }] },
  { id: "r3", name: "Budi", created_at: "2026-12-23T12:05:00Z", answers: [
    { question_id: "q1", value: "Yes" }, { question_id: "q2", value: 300000 }, { question_id: "q4", value: 4 },
    { question_id: "q5", value: "Make the base a little heavier." }] },
];

// Stand-in product photos: a lamp shape on a soft gradient.
const palettes = { "lamp-1": ["#efe7da", "#d9cbb5", "#9a6b43"], "lamp-2": ["#dfe6e3", "#c3d0cc", "#4b6b63"], "lamp-3": ["#f3eee6", "#e2d6c4", "#7c5a3c"], "vase-1": ["#e9e4ee", "#d3cbdc", "#5e4f73"] };
const svg = ([from, to, ink]) => `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="900" viewBox="0 0 1200 900">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs>
<rect width="1200" height="900" fill="url(#g)"/><circle cx="600" cy="380" r="200" fill="${ink}"/>
<rect x="560" y="560" width="80" height="170" fill="${ink}"/><rect x="420" y="720" width="360" height="36" fill="${ink}"/></svg>`;

const survey = (p) => ({
  name: p.name, description: p.description, survey_open: p.survey_open,
  images: p.product_images.map((i) => i.path),
  questions: p.survey_open ? p.questions.map((q) => ({ id: q.id, type: q.type, prompt: q.prompt, options: q.options, required: q.required })) : [],
});

const rpc = {
  is_admin: () => true,
  collage_is_public: () => true,
  get_survey: ({ p_slug }) => { const p = products.find((x) => x.slug === p_slug); return p ? survey(p) : null; },
  submit_response: () => undefined,
  move_question: () => undefined,
};

const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "GET,POST,PATCH,DELETE,OPTIONS" };

export function startMock(port) {
  const log = [];
  // Set slow.ms to hold every answer back, so a test can see a pending state.
  const slow = { ms: 0 };
  const server = createServer(async (req, res) => {
    const url = new URL(req.url, "http://x");
    const send = (status, body, type = "application/json") => {
      res.writeHead(status, { "content-type": type, ...cors });
      res.end(body === undefined ? "" : type === "application/json" ? JSON.stringify(body) : body);
    };
    if (req.method === "OPTIONS") return send(204);
    let body = "";
    for await (const chunk of req) body += chunk;
    log.push({ method: req.method, path: url.pathname, search: url.search, body });
    if (slow.ms) await new Promise((r) => setTimeout(r, slow.ms));

    const img = url.pathname.match(/^\/storage\/v1\/object\/public\/product-images\/[^/]+\/([\w-]+)\.svg$/);
    if (img) return palettes[img[1]] ? send(200, svg(palettes[img[1]]), "image/svg+xml") : send(404, { error: "not found" });
    if (url.pathname === "/storage/v1/object/list/product-images") {
      const p = products.find((x) => x.id === JSON.parse(body || "{}").prefix);
      return send(200, (p?.product_images ?? []).map((i) => ({ name: i.path.split("/")[1], id: i.id })));
    }
    if (url.pathname === "/storage/v1/object/product-images" && req.method === "DELETE") return send(200, []);

    const call = url.pathname.match(/^\/rest\/v1\/rpc\/(\w+)$/);
    if (call) {
      const fn = rpc[call[1]];
      if (!fn) return send(404, { message: `no rpc ${call[1]}` });
      const out = fn(body ? JSON.parse(body) : {});
      return out === undefined ? send(204) : send(200, out);
    }

    const table = url.pathname.match(/^\/rest\/v1\/(\w+)$/);
    if (table && req.method === "GET") {
      const rows = { products, responses, questions }[table[1]] ?? [];
      const id = url.searchParams.get("id")?.replace(/^eq\./, "");
      const found = id ? rows.filter((x) => x.id === id) : rows;
      const single = (req.headers.accept ?? "").includes("vnd.pgrst.object");
      return send(200, single ? found[0] ?? null : found);
    }
    if (table) return send(204);
    if (url.pathname.startsWith("/auth/v1/")) return send(400, { error: "invalid_grant", error_description: "Invalid login credentials" });
    send(404, { message: `unhandled ${req.method} ${url.pathname}` });
  });
  return new Promise((resolve) => server.listen(port, "127.0.0.1", () => resolve({ server, log, slow })));
}
