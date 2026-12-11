// Modo apresentação do Painel (aba Atual): slides em tela cheia — capa, projetos (1 ou 2 por tela), fechamento e próximas datas.
// Uso: node test/e2e-apresentacao.mjs [pasta-de-capturas]
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { boot } from "./helpers.mjs";
import { runSeed } from "../scripts/seed.mjs";
import { refreshAll } from "../lib/linear.js";

const { chromium } = createRequire(process.env.PW_MODULES || "/home/claude/.npm-global/lib/node_modules/")("playwright");
const out = process.argv[2] || "/tmp";
const env = await boot();
await runSeed({ log: () => {} });
await refreshAll({ reason: "e2e" });
const member = await env.cookieFor("luma@wearedux.com", "Luma Americano");
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || "/opt/pw-browsers/chromium" });
async function open(hash, opts) {
  const ctx = await browser.newContext(opts);
  const [n, v] = member.split("=");
  await ctx.addCookies([{ name: n, value: decodeURIComponent(v), url: env.base }]);
  await ctx.route((u) => !/^(127\.0\.0\.1|localhost)$/.test(u.hostname), (r) => r.abort());
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.clock.install({ time: new Date("2026-12-03T12:00:00-03:00") });
  await page.goto(env.base + "/" + hash, { waitUntil: "domcontentloaded" });
  return { ctx, page, errors };
}
const over = (page) => page.evaluate(() => [...document.querySelectorAll("#pnShowStage .ps-slide")].some((s) => s.scrollHeight > s.clientHeight + 2 || s.scrollWidth > s.clientWidth + 2));

// 1) 1 projeto por tela, telão 16:9
{
  const { ctx, page, errors } = await open("#projetos", { viewport: { width: 1600, height: 900 } });
  await page.waitForSelector("#pnShowBtn");
  assert.equal(await page.locator("#pnShow").isVisible(), false);
  await page.click("#pnShowBtn");
  assert.equal(await page.locator("#pnShow").isVisible(), true);
  assert.equal(await page.locator("#pnShowCount").innerText(), "1 / 8");
  assert.match(await page.locator("#pnShowStage").innerText(), /O que está em andamento na DUX[\s\S]*24\s*entregas na semana passada[\s\S]*15\s*entregas nesta semana/);
    for (let i = 0; i < 8; i++) {
    assert.equal(await over(page), false, `slide ${i + 1} cabe na tela`);
    await page.screenshot({ path: `${out}/apresentacao-${i + 1}.png` });
    if (i < 7) await page.keyboard.press("ArrowRight");
  }
  assert.equal(await page.locator("#pnShowCount").innerText(), "8 / 8");
  assert.match(await page.locator("#pnShowStage").innerText(), /Próximas datas[\s\S]*04\/12[\s\S]*Decentral/i);
  for (let i = 0; i < 5; i++) await page.keyboard.press("ArrowLeft");
  assert.equal(await page.locator("#pnShowCount").innerText(), "3 / 8");
  // report da semana em tópicos: destaques, entregas e próximos passos (sem bloco de texto)
  assert.match(await page.locator("#pnShowStage").innerText(), /Destaques[\s\S]*Entregue na semana[\s\S]*Próximos passos/i);
  assert.equal(await page.locator("#pnShowStage .ps-text").count(), 0);
  // sem nomes de pessoas na apresentação (nem BO/TL, nem responsáveis nos tópicos)
  assert.equal(await page.locator("#pnShowStage .ps-people").count(), 0);
  assert.doesNotMatch(await page.locator("#pnShowStage").innerText(), /Lucas|Felipe|Fred|Hyago|André|Zaidan|Luma|Roberto|Thiago/);
  assert.match(await page.locator("#pnShowStage").innerText(), /Decentral[\s\S]*Migrar 70% do capital da V2 para a V3[\s\S]*US\$ 1,06 mi[\s\S]*US\$ 1,41 mi[\s\S]*75%[\s\S]*Avanços da semana/i);
  // 2 por tela
  await page.click('#pnShow [data-per="2"]');
  assert.equal(await page.locator("#pnShowCount").innerText(), "2 / 6");
  assert.equal(await page.locator("#pnShowStage .ps-card.boxed").count(), 2);
  assert.equal(await over(page), false, "2 por tela cabe");
  await page.screenshot({ path: `${out}/apresentacao-2por-tela.png` });
  await page.keyboard.press("ArrowRight");
  assert.equal(await over(page), false, "2 por tela (2) cabe");
  await page.screenshot({ path: `${out}/apresentacao-2por-tela-b.png` });
  // auto
  await page.click("#pnShowAuto");
  assert.equal(await page.locator("#pnShowAuto").getAttribute("aria-pressed"), "true");
  await page.clock.runFor(20500);
  assert.equal(await page.locator("#pnShowCount").innerText(), "4 / 6");
  await page.keyboard.press("Escape");
  assert.equal(await page.locator("#pnShow").isVisible(), false);
  assert.deepEqual(errors, []);
  await ctx.close();
}
// 2) link direto, notebook e escuro
{
  const { ctx, page, errors } = await open("#projetos-apresentacao", { viewport: { width: 1280, height: 720 }, colorScheme: "dark" });
  await page.waitForSelector("#pnShow:not([hidden])");
  for (let i = 0; i < 8; i++) {
    assert.equal(await over(page), false, `1280x720 slide ${i + 1} cabe`);
    if (i === 1) await page.screenshot({ path: `${out}/apresentacao-dark-projeto.png` });
    await page.keyboard.press("ArrowRight");
  }
  assert.deepEqual(errors, []);
  await ctx.close();
}
await browser.close();
await env.close?.();
console.log("e2e-apresentacao ok");
process.exit(0);
