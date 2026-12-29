// npm run ui:check: builds the app against a fake Supabase, drives every page in a real
// browser, checks behaviour and past visual regressions, and saves screenshots to
// .ui-check/shots for a person to look at. Exits 1 on any failure. No Docker needed.
// Flags: --no-build reuses the last .next-ui-check build.
import { spawn, spawnSync } from "node:child_process";
import { mkdir, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import { chromium } from "playwright-core";
import { startMock } from "./mock-supabase.mjs";

const MOCK_PORT = 54329;
const APP_PORT = 3199;
const base = `http://127.0.0.1:${APP_PORT}`;
const shots = ".ui-check/shots";
const env = {
  ...process.env,
  UI_CHECK: "1", // next.config.ts builds into .next-ui-check so the real .next is untouched
  NEXT_PUBLIC_SUPABASE_URL: `http://127.0.0.1:${MOCK_PORT}`,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "ui-check",
};
const nextBin = createRequire(import.meta.url).resolve("next/dist/bin/next");

if (!process.argv.includes("--no-build")) {
  const build = spawnSync(process.execPath, [nextBin, "build"], { env, stdio: "inherit" });
  if (build.status !== 0) process.exit(build.status ?? 1);
}

const { server, log, slow } = await startMock(MOCK_PORT);
const app = spawn(process.execPath, [nextBin, "start", "-p", String(APP_PORT), "-H", "127.0.0.1"], { env, stdio: "ignore" });
let browser;
let failed = 0;
const until = async (condition, ms = 10000) => {
  for (const start = Date.now(); Date.now() - start < ms; await new Promise((r) => setTimeout(r, 100))) if (condition()) return true;
  return false;
};
const check = (name, ok, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? `  (${detail})` : ""}`);
  if (!ok) failed++;
};

try {
  for (let i = 0; ; i++) {
    const ready = await fetch(`${base}/login`).then((r) => r.ok, () => false);
    if (ready) break;
    if (i > 60) throw new Error("next start did not come up on " + base);
    await new Promise((r) => setTimeout(r, 500));
  }
  browser = await chromium.launch({ channel: "chrome" }).catch(() => chromium.launch());
  await rm(shots, { recursive: true, force: true });
  await mkdir(shots, { recursive: true });

  const phone = { viewport: { width: 390, height: 844 } };
  const desk = { viewport: { width: 1280, height: 900 } };
  const open = async (path, ctxOptions = phone) => {
    const ctx = await browser.newContext(ctxOptions);
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("dialog", (d) => d.accept());
    const res = await page.goto(base + path, { waitUntil: "networkidle" });
    return { page, ctx, errors, status: res.status() };
  };
  const style = (page, selector, prop) =>
    page.evaluate(([s, p]) => { const e = document.querySelector(s); return e ? getComputedStyle(e)[p] : null; }, [selector, prop]);
  const fillLamp = async (page) => {
    await page.getByLabel("Yes").check();
    await page.getByLabel("What price (Rp) would you expect?").fill("250.000");
    await page.locator('input[name="q4"][value="5"]').check();
  };

  // Every page renders, with both brand fonts, and gets a screenshot.
  const pages = [
    ["survey", "/s/bamboo-desk-lamp", 200], ["closed", "/s/clay-vase", 200], ["collage", "/", 200],
    ["login", "/login", 200], ["not-found", "/s/nope", 404], ["admin", "/admin", 200],
    ["editor", "/admin/products/p1", 200], ["results", "/admin/products/p1/results", 200], ["preview", "/admin/products/p1/preview", 200],
  ];
  for (const [name, path, expected] of pages) {
    for (const [size, options] of [["phone", phone], ["desktop", desk]]) {
      const { page, ctx, errors, status } = await open(path, options);
      await page.screenshot({ path: `${shots}/${name}-${size}.png`, fullPage: true, animations: "disabled" });
      check(`page ${name} ${size} renders`, status === expected && errors.length === 0, `HTTP ${status}${errors.length ? `, ${errors[0]}` : ""}`);
      if (size === "phone") {
        // Large surfaces stay flat white so the product photos carry the colour.
        const heavy = await page.evaluate(() =>
          [...document.querySelectorAll("body *:not(img)")]
            .filter((e) => { const r = e.getBoundingClientRect(); return r.width >= innerWidth * 0.6 && r.height >= 80; })
            .map((e) => [e, getComputedStyle(e)])
            .filter(([, s]) => !["rgba(0, 0, 0, 0)", "rgb(255, 255, 255)"].includes(s.backgroundColor) || s.backgroundImage !== "none" || s.boxShadow !== "none")
            .map(([e, s]) => `${e.tagName.toLowerCase()}.${e.className} ${s.backgroundColor} ${s.boxShadow.slice(0, 30)}`));
        check(`page ${name} keeps large surfaces flat white`, heavy.length === 0, heavy[0]);
        check(`page ${name} uses Montserrat`, (await style(page, "body", "fontFamily"))?.includes("Montserrat"));
        check(`page ${name} sets the wordmark in Forta`, (await style(page, ".brand", "fontFamily"))?.includes("forta"));
      }
      await ctx.close();
    }
  }

  // A link to a slow page answers the click at once with a loading state.
  {
    const { page, ctx } = await open("/admin", desk);
    slow.ms = 1500;
    await page.getByRole("link", { name: "Results" }).first().click();
    const shown = await page.getByRole("status").first().waitFor({ timeout: 700 }).then(() => true, () => false);
    check("an admin link click shows a loading state at once", shown);
    await page.waitForURL(/\/results$/);
    slow.ms = 0;
    await ctx.close();
  }
  {
    const { page, ctx } = await open("/");
    slow.ms = 1500;
    await page.getByRole("link", { name: /Give feedback/ }).first().click();
    const shown = await page.getByRole("status").first().waitFor({ timeout: 700 }).then(() => true, () => false);
    check("a collage card click shows a loading state at once", shown);
    await page.waitForURL(/\/s\//);
    slow.ms = 0;
    await ctx.close();
  }

  // A slow database is when people click twice: the button says it is busy and the second click does nothing.
  {
    const { page, ctx } = await open("/admin", desk);
    const creates = () => log.filter((r) => r.method === "POST" && r.path === "/rest/v1/products").length;
    const before = creates();
    await page.getByLabel("Name").fill("Twin lamp");
    slow.ms = 1500;
    await page.getByRole("button", { name: "Create product" }).dblclick();
    const busy = await page.locator('button[aria-busy="true"]').waitFor({ timeout: 1000 }).then(() => true, () => false);
    check("a clicked action button shows it is busy", busy);
    await new Promise((r) => setTimeout(r, 4000));
    slow.ms = 0;
    check("double-clicking Create product creates one product", creates() - before === 1, `${creates() - before} inserts`);
    await ctx.close();
  }

  // Survey: send, then the phone remembers it; a fresh browser still gets the form.
  {
    const { page, ctx } = await open("/s/bamboo-desk-lamp");
    check("survey progress starts at 0 of 5", await page.getByText("0 of 5 answered").isVisible());
    await page.getByLabel("Yes").check();
    check("survey progress counts an answer", await page.getByText("1 of 5 answered").isVisible());
    await fillLamp(page);
    await page.getByRole("button", { name: "Send answers" }).click();
    await page.getByText("Thank you. Your answers have been saved.").waitFor();
    await page.screenshot({ path: `${shots}/survey-thanks-phone.png`, fullPage: true, animations: "disabled" });
    check("survey sends answers once", log.filter((r) => r.path.endsWith("/rpc/submit_response")).length === 1);
    await page.reload({ waitUntil: "networkidle" });
    check("survey shows 'already answered' after reload", await page.getByText("You have already answered this survey.").isVisible());
    await ctx.close();
    const fresh = await open("/s/bamboo-desk-lamp");
    check("survey form shows in a fresh browser", await fresh.page.getByRole("button", { name: "Send answers" }).isVisible());
    await fresh.ctx.close();
  }

  // Gallery: the next button moves the counter.
  {
    const { page, ctx } = await open("/s/bamboo-desk-lamp");
    check("gallery starts at 1 / 3", await page.getByText("1 / 3").isVisible());
    await page.getByRole("button", { name: "Next image" }).click();
    check("gallery next image shows 2 / 3", await page.getByText("2 / 3").waitFor({ timeout: 5000 }).then(() => true, () => false));
    await ctx.close();
  }

  // Preview: sends nothing, remembers nothing, and previews closed products.
  {
    const before = log.filter((r) => r.path.endsWith("/rpc/submit_response")).length;
    const { page, ctx } = await open("/admin/products/p1/preview");
    await fillLamp(page);
    await page.getByRole("button", { name: "Send answers" }).click();
    await page.getByText("Preview: these answers were not saved.").waitFor();
    check("preview sends no answers", log.filter((r) => r.path.endsWith("/rpc/submit_response")).length === before);
    check("preview does not mark the survey answered", (await page.evaluate(() => localStorage.getItem("buwara:answered:bamboo-desk-lamp"))) === null);
    await page.goto(base + "/admin/products/p2/preview", { waitUntil: "networkidle" });
    check("preview of a closed product hides the closed notice", (await page.getByText("This survey is closed").count()) === 0);
    await ctx.close();
  }

  // Admin: delete all responses, then delete the product (row first, files after).
  {
    const { page, ctx } = await open("/admin/products/p1/results", desk);
    await page.getByRole("button", { name: "Delete all responses" }).click();
    // The URL already matches /results before the click, so wait for the request itself.
    const deletedAll = await until(() => log.some((r) => r.method === "DELETE" && r.path === "/rest/v1/responses" && r.search.includes("product_id=eq.p1")));
    check("delete all responses targets this product", deletedAll);
    await page.goto(base + "/admin/products/p1", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Delete product" }).click();
    await page.waitForURL((u) => u.pathname === "/admin");
    const rowAt = log.findIndex((r) => r.method === "DELETE" && r.path === "/rest/v1/products");
    const filesAt = log.findIndex((r) => r.method === "DELETE" && r.path === "/storage/v1/object/product-images");
    check("delete product removes the row before the files", rowAt !== -1 && filesAt > rowAt);
    check("delete product removes every image file", (log[filesAt]?.body ?? "").includes("p1/lamp-3.svg"));
    await ctx.close();
  }

  // Keep-alive reaches the database on every call (not cached).
  {
    const hits = () => log.filter((r) => r.path.endsWith("/rpc/collage_is_public")).length;
    const before = hits();
    const r1 = await fetch(`${base}/api/keep-alive`);
    await fetch(`${base}/api/keep-alive`);
    check("keep-alive answers 200 ok", r1.status === 200 && (await r1.json()).ok === true);
    check("keep-alive is not cached", hits() - before === 2);
  }

  // Past visual regressions, each found by a person after an agent said "done".
  {
    const editor = await open("/admin/products/p1", desk);
    check("regression: typed text in inputs inside labels is not bold", (await style(editor.page, "label textarea", "fontWeight")) === "400");
    const radius = await style(editor.page, ".notice", "borderTopLeftRadius");
    check("regression: a notice's accent edge has a square corner", radius === "0px", `border-top-left-radius ${radius}`);
    await editor.ctx.close();
    const collage = await open("/");
    const empty = await collage.page.evaluate(() => [...document.querySelectorAll(".mosaic")].filter((m) => m.children.length === 0).map((m) => getComputedStyle(m).display));
    check("regression: an image-less product card hides its empty mosaic", empty.length > 0 && empty.every((d) => d === "none"), empty.join(","));
    const logo = await collage.page.evaluate(() => document.querySelector(".brand img")?.offsetWidth ?? 0);
    check("regression: the header compass is at least 44px", logo >= 44, `${logo}px`);
    await collage.ctx.close();
    const preview = await open("/admin/products/p1/preview", desk);
    const widths = await preview.page.evaluate(() => [".notice", "article"].map((s) => Math.round(document.querySelector(s)?.getBoundingClientRect().width ?? -1)));
    check("regression: the preview notice is as wide as the survey", widths[0] === widths[1], widths.join(" vs "));
    await preview.ctx.close();
  }
} catch (error) {
  check("ui-check ran to the end", false, error.message);
} finally {
  await browser?.close();
  app.kill();
  server.close();
}

console.log(failed ? `\n${failed} check(s) FAILED. Screenshots: ${shots}` : `\nAll checks passed. Screenshots for review: ${shots}`);
process.exit(failed ? 1 : 0);
