// Sub-aba "Calendário" dentro do Roadmap de Produtos: linha do tempo (padrão) e mês, períodos tracejados, marcos do Linear coloridos pela saúde e tela cheia (relógio fixo em 25/11/2026).
// Uso: node test/e2e-calendar.mjs [pasta-de-capturas]
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { boot } from "./helpers.mjs";
import { runSeed } from "../scripts/seed.mjs";

const { chromium } = createRequire(process.env.PW_MODULES || "/home/claude/.npm-global/lib/node_modules/")("playwright");
const out = process.argv[2] || "/tmp";
const env = await boot();
await runSeed({ log: () => {} });
const cookie = await env.cookieFor("lucashenning@wearedux.com", "Lucas Henning");
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || "/opt/pw-browsers/chromium" });
const [n, v] = cookie.split("=");
async function open(opts, hash = "", now = "2026-11-25T12:00:00-03:00") {
  const ctx = await browser.newContext(opts);
  await ctx.addCookies([{ name: n, value: decodeURIComponent(v), url: env.base }]);
  await ctx.route((u) => !/^(127\.0\.0\.1|localhost)$/.test(u.hostname), (r) => r.abort());
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.clock.install({ time: new Date(now) });
  await page.goto(env.base + "/" + hash, { waitUntil: "domcontentloaded" });
  return { ctx, page, errors };
}

// 1) pela sub-aba, dia 24/11: linha do tempo (padrão), marcos coloridos, troca para o mês, navegação, expandir
{
  const { ctx, page, errors } = await open({ viewport: { width: 1280, height: 900 }, colorScheme: "light" });
  await page.waitForSelector('.rm-sub-btn[data-rmsub="calendar"]');
  // não é uma aba de topo: o menu continua com as mesmas abas e o Roadmap abre na sub-aba "Roadmap"
  assert.deepEqual(await page.$$eval(".tabs > *", (els) => els.map((e) => e.getAttribute("data-page") || (e.classList.contains("nav-ext") ? "ext" : "admin"))), ["roadmap", "projects", "tools", "upstream", "ext", "admin"]);
  assert.deepEqual(await page.$$eval(".rm-sub-btn", (els) => els.map((e) => e.textContent.trim())), ["Roadmap", "Calendário"]);
  assert.equal(await page.locator("#rmPanelCalendar").isVisible(), false);
  await page.click('.rm-sub-btn[data-rmsub="calendar"]');
  assert.equal(await page.locator("#rmPanelCalendar").isVisible(), true);
  assert.match(page.url(), /#calendario$/);
  // minimalista: sem cartões por produto, direto no calendário
  assert.equal(await page.locator("#rmPanelCalendar .cal-card, #calNow").count(), 0);
  // linha do tempo: novembro e dezembro, dias em colunas, um produto por linha
  assert.equal(await page.locator('[data-calview="linha"]').getAttribute("aria-pressed"), "true");
  assert.equal(await page.locator("#calTitle").innerText(), "Novembro e dezembro de 2026");
  assert.equal(await page.locator("#calView .cal-dh").count(), 61);
  assert.equal((await page.locator("#calView .cal-dh.today").innerText()).replace(/\s+/g, " ").trim(), "Q 25");
  assert.deepEqual(await page.$$eval("#calView .cal-name b", (els) => els.map((e) => e.textContent)), ["Risco Sacado", "Decentral", "AdSense"]);
  assert.equal(await page.locator("#calView .cal-span").count(), 3);
  assert.equal(await page.locator("#calView .cal-span").first().evaluate((e) => getComputedStyle(e).borderTopStyle), "dashed");
  assert.deepEqual(await page.$$eval("#calView .cal-span", (els) => els.map((e) => e.style.gridColumn)), ["17 / 32", "17 / 38", "2 / 28"]);
  assert.match(await page.locator("#calView .cal-span").nth(2).innerText(), /^◀ Piloto NWB/); // AdSense começou em 28/10, antes de novembro
  // marcos com a saúde em texto e cor; os do mesmo produto que ficam perto vão para faixas diferentes
  const ck = await page.$$eval("#calView .cal-ck", (els) => els.map((e) => e.className.match(/cal-h-(\w+)/)[1] + "|" + e.textContent));
  assert.deepEqual(ck, [
    "risk|30/11 · Validar as primeiras 20 operações na plataforma · ! Em risco",
    "risk|01/12 · Plano de expansão · ! Em risco",
    "off|15/11 · Lançamento privado · ✕ Atrasado",
    "risk|30/11 · Lançamento público · ! Em risco",
    "risk|26/11 · Usar a receita do próximo mês da NWB para abater a antecipação vigente · ! Em risco",
  ]);
  // legenda explica cada status em uma frase
  assert.deepEqual(await page.$$eval(".cal-status dt", (els) => els.map((e) => e.textContent)), ["✓ No prazo", "! Em risco", "✕ Atrasado", "✓ Concluído"]);
  assert.match(await page.locator(".cal-status").innerText(), /A data passou e o marco não foi concluído/);
  const rowsOf = await page.$$eval("#calView .cal-ck", (els) => els.map((e) => e.style.gridRow));
  assert.notEqual(rowsOf[0], rowsOf[1], "30/11 e 01/12 do Sacado não podem dividir a mesma faixa");
  const boxes = await page.$$eval("#calView .cal-ck span", (els) => els.map((e) => e.getBoundingClientRect()).map((r) => [r.left, r.right, r.top, r.bottom]));
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
    const [a, b] = [boxes[i], boxes[j]];
    assert.ok(a[1] <= b[0] || b[1] <= a[0] || a[3] <= b[2] || b[3] <= a[2], `rótulos ${i} e ${j} se sobrepõem`);
  }
  await page.locator("#rmPanelCalendar").screenshot({ path: `${out}/calendario-linha.png` });
  // navegação na linha do tempo: setembro mostra o piloto Off track (meta 28/09)
  await page.click("#calPrev"); await page.click("#calPrev");
  assert.equal(await page.locator("#calTitle").innerText(), "Setembro e outubro de 2026");
  assert.match(await page.locator("#calView .cal-ck").first().textContent(), /28\/09 · Piloto Risco Sacado- Cliente 1 · ✕ Atrasado/);
  await page.click("#calToday");
  // troca para o mês (quadrado)
  await page.click('[data-calview="mes"]');
  assert.equal(await page.locator('[data-calview="mes"]').getAttribute("aria-pressed"), "true");
  assert.equal(await page.locator("#calTitle").innerText(), "Novembro de 2026");
  assert.equal(await page.locator("#calView .cal-wk").count(), 5);
  assert.equal((await page.locator("#calView .cal-day.today").innerText()).trim(), "25");
  assert.equal(await page.locator("#calView .cal-bar-ev").count(), 10); // Sacado 3, Decentral 3, AdSense 4 semanas
  const ev = await page.$$eval("#calView .cal-ev", (els) => els.map((e) => e.className.match(/cal-h-(\w+)/)[1] + ":" + e.textContent));
  assert.deepEqual(ev.sort(), ["off:✕ AtrasadoLançamento privado", "risk:! Em riscoLançamento público", "risk:! Em riscoPlano de expansão", "risk:! Em riscoUsar a receita do próximo mês da NWB para abater a antecipação vigente", "risk:! Em riscoValidar as primeiras 20 operações na plataforma"].sort());
  await page.locator("#rmPanelCalendar").screenshot({ path: `${out}/calendario-mes.png` });
  await page.click("#calNext");
  assert.equal(await page.locator("#calTitle").innerText(), "Dezembro de 2026");
  await page.click("#calToday");
  await page.click('[data-calview="linha"]');
  assert.equal(await page.locator("#calTitle").innerText(), "Novembro e dezembro de 2026");
  // expandir: tela cheia, Esc recolhe
  await page.click("#calExpand");
  assert.equal(await page.locator("#calBox.expanded").count(), 1);
  assert.equal(await page.locator("#calExpand").innerText(), "Recolher");
  const box = await page.locator("#calBox").boundingBox();
  assert.ok(box.width >= 1270 && box.height >= 890, `expandido deve ocupar a tela: ${JSON.stringify(box)}`);
  await page.screenshot({ path: `${out}/calendario-expandido.png` });
  await page.keyboard.press("Escape");
  assert.equal(await page.locator("#calBox.expanded").count(), 0);
  // voltar para a sub-aba Roadmap limpa o hash; ir para outra aba esconde o calendário
  await page.click('.rm-sub-btn[data-rmsub="roadmap"]');
  assert.equal(await page.locator("#rmPanelRoadmap").isVisible(), true);
  assert.doesNotMatch(page.url(), /#/);
  assert.equal(await page.locator("#page-roadmap .rm-lanes .rm-rowhead").count(), 8);
  await page.click('.rm-sub-btn[data-rmsub="calendar"]');
  await page.click('.tab-btn[data-page="projects"]');
  assert.equal(await page.locator("#page-roadmap").isVisible(), false);
  assert.deepEqual(errors, []);
  await ctx.close();
}
// 2) link direto + escuro
{
  const { ctx, page, errors } = await open({ viewport: { width: 1280, height: 900 }, colorScheme: "dark" }, "#calendario");
  await page.waitForSelector("#rmPanelCalendar:not([hidden])");
  await page.locator("#rmPanelCalendar").screenshot({ path: `${out}/calendario-dark.png` });
  assert.deepEqual(errors, []);
  await ctx.close();
}
// 3) celular: a página não rola de lado (só o calendário, dentro do próprio contêiner)
{
  const { ctx, page, errors } = await open({ viewport: { width: 400, height: 800 }, colorScheme: "light" }, "#calendario");
  await page.waitForSelector("#rmPanelCalendar:not([hidden])");
  const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  assert.ok(over <= 1, `rolagem horizontal da página: ${over}px`);
  await page.screenshot({ path: `${out}/calendario-mobile.png`, fullPage: false });
  assert.deepEqual(errors, []);
  await ctx.close();
}
await browser.close();
await env.close?.();
console.log("e2e-calendar ok");
