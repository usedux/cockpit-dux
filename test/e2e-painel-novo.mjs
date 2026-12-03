// Painel de Projetos: sub-abas Atual / Metodologia / Old (só admin, com cadeado). Atual = visão leiga (marcos recolhidos, resumo da semana,
// pessoas e áreas como flags, Anti Banking em pausa no fim), fechamento quantitativo e comentário de sexta (só admin grava).
// Uso: node test/e2e-painel-novo.mjs [pasta-de-capturas]
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { boot } from "./helpers.mjs";
import { runSeed } from "../scripts/seed.mjs";
import { refreshAll } from "../lib/linear.js";

const { chromium } = createRequire(process.env.PW_MODULES || "/home/claude/.npm-global/lib/node_modules/")("playwright");
const out = process.argv[2] || "/tmp";
const env = await boot();
await runSeed({ log: () => {} });
// sincroniza antes: sem isso a primeira visita do admin sincroniza sozinha e recarrega a página no meio do teste
await refreshAll({ reason: "e2e" });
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

// 1) sub-abas: a visão leiga é a Atual (padrão); o Painel antigo fica em "Old", depois de Metodologia, só para o admin
{
  const { ctx, page, errors } = await open(admin, "#projetos");
  await page.waitForSelector("#pjPanelNovo:not([hidden])");
  await page.waitForSelector("#pjOldBtn:not([hidden])");
  assert.deepEqual(await page.$$eval(".pj-sub-btn", (els) => els.map((e) => e.textContent.trim())), ["Atual", "Metodologia", "Old"]);
  assert.equal(await page.locator("#pjOldBtn svg").count(), 1, "cadeado na aba Old");
  assert.equal(await page.locator("#pjPanelAtual").isVisible(), false);
  await page.click('.pj-sub-btn[data-pjsub="old"]');
  assert.match(page.url(), /#projetos-old$/);
  assert.equal(await page.locator("#pjPanelAtual").isVisible(), true);
  assert.equal(await page.locator("#pjPanelAtual .card[data-project]").count() >= 4, true);
  await page.click('.pj-sub-btn[data-pjsub="atual"]');
  assert.match(page.url(), /#projetos$/);
  assert.equal(await page.locator("#pjPanelNovo").isVisible(), true);
  assert.equal(await page.locator("#pjPanelAtual").isVisible(), false);
  // em execução: Sacado, Decentral, Cedente e AdSense; Anti Banking só em pausa, recolhido no fim
  assert.deepEqual(await page.$$eval("#pnRun .pn-card h4", (els) => els.map((e) => e.textContent)), ["Risco Sacado", "Decentral", "Risco Cedente no Portal ANTI", "Antecipação com AdSense"]);
  assert.equal(await page.locator("#pnPausedBox").evaluate((d) => d.open), false);
  assert.equal(await page.locator('#pnPaused .pn-card[data-pn="banking"]').isVisible(), false);
  assert.equal(await page.locator('#pnRun .pn-card[data-pn="banking"]').count(), 0);
  const sac = page.locator('#pnRun .pn-card[data-pn="sacado"]');
  // OKRs (iniciativas do Linear) antes dos marcos: ativas e concluídas à vista, planejadas recolhidas em "Próximos OKRs"
  assert.deepEqual(await sac.locator(".pn-k").allInnerTexts().then((a) => a.slice(0, 2).map((t) => t.toUpperCase())), ["OKRS: OBJETIVOS MENSURÁVEIS", "MILESTONES: ENTREGAS INTERNAS"]);
  assert.equal(await page.locator("#pjPanelNovo").evaluate((el) => /\bmarcos?\b/i.test(el.innerText)), false, "um termo só: milestones");
  // concluídos em cima, em execução embaixo
  assert.deepEqual(await sac.locator(".pn-okr > .pn-okr-list .pn-okr-h b").allInnerTexts(), ["Lançar o piloto", "Validar as primeiras 10 operações com a Mynd"]);
  assert.match(await sac.locator(".pn-okr-it.done").innerText(), /Concluído em 03\/12\s*Atual\s*1\s*Total\s*1 piloto no ar/i);
  assert.match(await sac.locator(".pn-okr > .pn-okr-list .pn-okr-it").nth(1).innerText(), /Validar as primeiras 10 operações com a Mynd\s*Atual\s*—\s*Total\s*10 operações\s*Ainda sem atualização · Mais informações/i);
  assert.doesNotMatch(await sac.locator(".pn-okr-list").first().innerText(), /Objetivo|Completude|Mensurável/i);
  assert.equal(await sac.locator("details.pn-okr-next").evaluate((d) => d.open), false);
  assert.match(await sac.locator("details.pn-okr-next summary").innerText(), /Próximos OKRs \(2\)/);
  assert.equal(await sac.locator(".pn-okr").evaluate((e) => getComputedStyle(e).backgroundColor), "rgb(227, 234, 251)", "OKRs em azul claro");
  const dec = page.locator('#pnRun .pn-card[data-pn="decentral"]');
  const decTxt = await dec.locator(".pn-okr-it").innerText();
  assert.match(decTxt, /Migrar 70% do capital da V2 para a V3\s*✓ No prazo\s*Atual\s*US\$ 24,9 mil\s*Total\s*US\$ 2,1 mi\s*Atualizado em 19\/11 · Mais informações/i);
  assert.doesNotMatch(decTxt, /carteiras|KYC/);
  assert.match(await dec.locator(".pn-okr-ref a").getAttribute("href"), /#initiative-update-95400295$/);
  assert.equal(await dec.locator("details.pn-okr-next").count(), 0);
  assert.match(await page.locator('#pnRun .pn-card[data-pn="cedente"] .pn-okr').innerText(), /Ainda sem OKR/);
  await dec.screenshot({ path: `${out}/painel-okr-decentral.png` });
  await sac.locator("details.pn-okr-next summary").click();
  await sac.locator(".pn-okr").screenshot({ path: `${out}/painel-okr-sacado.png` });
  // milestones um embaixo do outro, recolhidos; as tarefas só aparecem ao clicar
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
  assert.match(await page.locator('#pnRun .pn-card[data-pn="cedente"]').innerText(), /Ainda sem milestones/);
  // fechamento quantitativo
  assert.match(await page.locator("#pnKpis").innerText(), /21\s+entregas na semana passada[\s\S]*semana anterior: 12 · esta semana até agora: 13[\s\S]*-10\s+saldo de tarefas abertas[\s\S]*Decentral\s+projeto que mais entregou/);
  assert.equal(await page.locator("#pnChartDone .pn-bar-row").count(), 4);
  assert.match(await page.locator("#pnChartDoing").innerText(), /17 tarefas em andamento/);
  assert.deepEqual(await page.$$eval("#pnBurn tbody tr", (rows) => rows.map((r) => r.innerText.replace(/\s+/g, " ").trim())), ["16 a 20/11 30 12 +18 ▲", "23 a 27/11 11 21 -10 ▼", "30/11 a 04/12 (até 02/12) 18 13 +5 ▲"]);
  // burndown no formato do Painel antigo: total + 4 projetos, semana atual por padrão, setas para o histórico
  const rows = () => page.$$eval("#pnBdTable tbody tr", (rs) => rs.map((r) => r.innerText.replace(/\s+/g, " ").trim()));
  assert.equal(await page.locator("#pnBdWeek").innerText(), "30/11 a 04/12 · em aberto, até qua 02/12");
  assert.equal(await page.locator("#pnBdChart svg polyline").count(), 5);
  assert.equal(await page.locator("#pnBdNext").isDisabled(), true);
  assert.deepEqual(await page.$$eval("#pnBdChart .pn-bd-legend span", (els) => els.map((e) => e.textContent)), ["Total", "Decentral", "Risco Sacado", "Antecipação com AdSense", "Risco Cedente"]);
  assert.match((await rows())[0], /^Decentral mais entregou 27 → 22 5 10 -5 ▼$/);
  assert.match(await page.locator("#pnBdRead").innerText(), /Decentral concentrou a energia desta semana até agora: 10 de 13 entregas/);
  await page.click("#pnBdPrev");
  assert.equal(await page.locator("#pnBdWeek").innerText(), "23 a 27/11");
  assert.deepEqual((await rows()).slice(0, 1).concat((await rows()).slice(-1)), ["Decentral mais entregou 39 → 27 5 17 -12 ▼", "Total 85 → 75 11 21 -10 ▼"]);
  await page.locator("#pnBd").screenshot({ path: `${out}/painel-burndown.png` });
  for (let i = 0; i < 12; i++) if (!(await page.locator("#pnBdPrev").isDisabled())) await page.click("#pnBdPrev");
  assert.equal(await page.locator("#pnBdWeek").innerText(), "21 a 25/09");
  // pontos: em validação (ninguém pontua no Linear ainda)
  await page.click('#pnBd [data-bdu="p"]');
  assert.match(await page.locator("#pnBd .pn-seg").innerText(), /Pontos\s*\(em validação\)/);
  assert.match(await page.locator("#pnBdChart .pn-bd-empty").innerText(), /em validação/);
  await page.click('#pnBd [data-bdu="t"]');
  assert.equal(await page.locator("#pnBdChart svg").count(), 1);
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
// 2) outra pessoa lê o comentário mas não edita e não vê a aba Old (nem pelo link direto); escuro
{
  const { ctx, page, errors } = await open(member, "#projetos-old", { viewport: { width: 1280, height: 900 }, colorScheme: "dark" });
  await page.waitForSelector("#pjPanelNovo:not([hidden])");
  await page.waitForTimeout(500);
  assert.equal(await page.locator("#pjOldBtn").isVisible(), false);
  assert.equal(await page.locator("#pjPanelAtual").isVisible(), false);
  assert.deepEqual(await page.$$eval(".tabs > .tab-btn:not([hidden])", (els) => els.map((e) => e.getAttribute("data-page"))), ["projects", "tools", "roadmap"]);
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
