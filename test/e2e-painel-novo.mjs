// Painel de Projetos: sub-abas Atual / Novo / Metodologia. Novo = visão leiga (marcos recolhidos, resumo da semana,
// pessoas e áreas como flags, Anti Banking em pausa no fim), fechamento quantitativo e comentário de sexta (só admin grava).
// Uso: node test/e2e-painel-novo.mjs [pasta-de-capturas]
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { boot } from "./helpers.mjs";
import { runSeed } from "../scripts/seed.mjs";

const { chromium } = createRequire(process.env.PW_MODULES || "/home/claude/.npm-global/lib/node_modules/")("playwright");
const out = process.argv[2] || "/tmp";
const env = await boot();
await runSeed({ log: () => {} });
const admin = await env.cookieFor("lucashenning@wearedux.com", "Lucas Henning");
const member = await env.cookieFor("luma@wearedux.com", "Luma Americano");
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || "/opt/pw-browsers/chromium" });
async function open(cookie, hash, opts = { viewport: { width: 1280, height: 900 } }) {
  const ctx = await browser.newContext(opts);
  const [n, v] = cookie.split("=");
  await ctx.addCookies([{ name: n, value: decodeURIComponent(v), url: env.base }]);
  await ctx.route((u) => !/^(127\.0\.0\.1|localhost)$/.test(u.hostname), (r) => r.abort());
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.clock.install({ time: new Date("2026-12-01T12:00:00-03:00") });
  await page.goto(env.base + "/" + hash, { waitUntil: "domcontentloaded" });
  return { ctx, page, errors };
}

// 1) sub-abas: Atual continua igual e é a padrão
{
  const { ctx, page, errors } = await open(admin, "#projetos");
  await page.waitForSelector("#pjPanelAtual:not([hidden])");
  assert.deepEqual(await page.$$eval(".pj-sub-btn", (els) => els.map((e) => e.textContent.trim())), ["Atual", "Novo", "Metodologia"]);
  assert.equal(await page.locator("#pjPanelAtual .card[data-project]").count() >= 4, true);
  assert.equal(await page.locator("#pjPanelNovo").isVisible(), false);
  await page.click('.pj-sub-btn[data-pjsub="novo"]');
  assert.match(page.url(), /#projetos-novo$/);
  assert.equal(await page.locator("#pjPanelNovo").isVisible(), true);
  assert.equal(await page.locator("#pjPanelAtual").isVisible(), false);
  // em execução: Sacado, Decentral, Cedente e AdSense; Anti Banking só em pausa, recolhido no fim
  assert.deepEqual(await page.$$eval("#pnRun .pn-card h4", (els) => els.map((e) => e.textContent)), ["Risco Sacado", "Decentral", "Risco Cedente no Portal ANTI", "Antecipação com AdSense"]);
  assert.equal(await page.locator("#pnPausedBox").evaluate((d) => d.open), false);
  assert.equal(await page.locator('#pnPaused .pn-card[data-pn="banking"]').isVisible(), false);
  assert.equal(await page.locator('#pnRun .pn-card[data-pn="banking"]').count(), 0);
  // marcos um embaixo do outro, recolhidos; as tarefas só aparecem ao clicar
  const sac = page.locator('#pnRun .pn-card[data-pn="sacado"]');
  assert.equal(await sac.locator("details.pn-m").count(), 3);
  assert.equal(await page.locator("#pnRun details.pn-m[open]").count(), 0);
  const m0 = sac.locator("details.pn-m").first();
  assert.equal(await m0.locator(".pn-tl").isVisible(), false);
  await m0.locator("summary").first().click();
  assert.equal(await m0.locator(".pn-tl").isVisible(), true);
  assert.match(await m0.locator(".pn-tl").innerText(), /Em andamento \(3\)/);
  assert.match(await m0.locator(".pn-m-meta").innerText(), /Meta 28\/09 \(já passou\)/);
  // pessoas e áreas como flags (sem contagem)
  assert.ok((await sac.locator(".pn-flag").count()) >= 3);
  // Business Owner e Tech Lead em destaque; sem BO definido aparece "a definir"
  assert.deepEqual(await sac.locator(".pn-role").allInnerTexts().then((a) => a.map((t) => t.replace(/\s+/g, " ").trim())), ["BUSINESS OWNER a definir", "TECH LEAD Zaidan"]);
  assert.deepEqual(await page.locator('#pnRun .pn-card[data-pn="decentral"] .pn-role').allInnerTexts().then((a) => a.map((t) => t.replace(/\s+/g, " ").trim())), ["BUSINESS OWNER Lucas Albino", "TECH LEAD Hyago"]);
  // áreas com cores diferentes
  const areaColors = await sac.locator(".pn-area").evaluateAll((els) => els.map((e) => getComputedStyle(e).color));
  assert.equal(new Set(areaColors).size, areaColors.length, "cada área com a sua cor");
  // marco com as cores do Painel atual: amarelo DUX na barra e contadores coloridos por status
  assert.equal(await m0.evaluate((d) => getComputedStyle(d.querySelector(".pn-m-bar i")).backgroundColor), "rgb(248, 171, 26)");
  assert.match(await m0.locator(".pn-m-mini").innerText(), /3\s+em andamento[\s\S]*a fazer[\s\S]*17\s+entregues/);
  assert.doesNotMatch(await sac.locator(".pn-flags").innerText(), /·\s*\d/);
  // resumo da semana, sem nível de task
  assert.match(await sac.locator(".pn-wk").innerText(), /Semana passada · 23 a 27\/11[\s\S]*Esta semana · 30\/11/i);
  assert.doesNotMatch(await sac.locator(".pn-wk").innerText(), /DUX-\d+/);
  // Cedente sem marcos ainda
  assert.match(await page.locator('#pnRun .pn-card[data-pn="cedente"]').innerText(), /Ainda sem marcos/);
  // fechamento quantitativo
  assert.match(await page.locator("#pnKpis").innerText(), /21\s+entregas na semana passada[\s\S]*semana anterior: 12[\s\S]*-10\s+saldo de tarefas abertas[\s\S]*Decentral\s+projeto que mais entregou/);
  assert.equal(await page.locator("#pnChartDone .pn-bar-row").count(), 4);
  assert.match(await page.locator("#pnChartDoing").innerText(), /17 tarefas em andamento/);
  assert.deepEqual(await page.$$eval(".pn-burn-table tbody tr", (rows) => rows.map((r) => r.innerText.replace(/\s+/g, " ").trim())), ["16 a 20/11 30 12 +18 ▲", "23 a 27/11 11 21 -10 ▼", "30/11 a 04/12 (até hoje) 15 7 +8 ▲"]);
  assert.ok((await page.locator("#pnHighlights li").count()) >= 3);
  // comentário de sexta: admin escreve e salva
  assert.equal(await page.locator("#pnNoteEdit").isVisible(), true);
  assert.match(await page.locator("#pnNoteSub").innerText(), /30\/11 a 04\/12/);
  await page.fill("#pnNoteText", "Semana da V3 aberta para todos e da primeira operação com a Mynd.");
  await page.click("#pnNoteSave");
  await page.waitForFunction(() => document.getElementById("pnNoteMsg").textContent === "Comentário salvo.");
  await page.waitForFunction(() => /V3 aberta/.test(document.getElementById("pnNoteView").textContent));
  await page.locator("#pjPanelNovo").screenshot({ path: `${out}/painel-novo.png` });
  // metodologia
  await page.click('.pj-sub-btn[data-pjsub="metodo"]');
  assert.match(page.url(), /#projetos-metodologia$/);
  assert.equal(await page.locator("#pjPanelMetodo .mt-ev").count(), 6);
  assert.deepEqual(await page.$$eval("#pjPanelMetodo .mt-ev b", (els) => els.map((e) => e.textContent)), ["Weekly - Risco Sacado", "Weekly - Decentral", "Weekly - Risco Cedente", "Weekly - Downstream", "Weekly - Antecipação c/ AdSense", "[weekly closing]"]);
  assert.equal(await page.locator(".mt-table tbody tr").count(), 5);
  await page.locator("#pjPanelMetodo").screenshot({ path: `${out}/painel-metodologia.png` });
  // a aba Levantamento continua com as próprias sub-abas
  await page.click('.tab-btn[data-page="tools"]');
  assert.equal(await page.locator("#subpanel-portal").isVisible(), true);
  assert.deepEqual(errors, []);
  await ctx.close();
}
// 2) outra pessoa lê o comentário mas não edita; link direto e escuro
{
  const { ctx, page, errors } = await open(member, "#projetos-novo", { viewport: { width: 1280, height: 900 }, colorScheme: "dark" });
  await page.waitForSelector("#pjPanelNovo:not([hidden])");
  await page.waitForFunction(() => /V3 aberta/.test(document.getElementById("pnNoteView").textContent));
  assert.equal(await page.locator("#pnNoteEdit").isVisible(), false);
  await page.locator("#pjPanelNovo").screenshot({ path: `${out}/painel-novo-dark.png` });
  assert.deepEqual(errors, []);
  await ctx.close();
}
// 3) o servidor recusa gravação de quem não é admin
{
  const { call } = await import("./helpers.mjs");
  const r = await call(env.base, "/api/db", { cookie: member, method: "POST", body: { op: "set", c: "notes", id: "semana-2026-12-04", data: { text: "x" } } });
  assert.equal(r.status, 403);
  const g = await call(env.base, "/api/db?c=notes", { cookie: member });
  assert.equal(g.status, 200);
}
// 4) celular: sem rolagem lateral
{
  const { ctx, page, errors } = await open(admin, "#projetos-novo", { viewport: { width: 400, height: 800 } });
  await page.waitForSelector("#pjPanelNovo:not([hidden])");
  const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  assert.ok(over <= 1, `rolagem horizontal: ${over}px`);
  await page.screenshot({ path: `${out}/painel-novo-mobile.png` });
  await page.click('.pj-sub-btn[data-pjsub="metodo"]');
  const over2 = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  assert.ok(over2 <= 1, `rolagem horizontal na metodologia: ${over2}px`);
  assert.deepEqual(errors, []);
  await ctx.close();
}
await browser.close();
await env.close?.();
console.log("e2e-painel-novo ok");
process.exit(0);
