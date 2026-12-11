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
  assert.deepEqual(await page.$$eval(".pj-sub-btn", (els) => els.map((e) => e.textContent.trim())), ["Atual", "Calendário", "Metodologia", "Old"]);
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
  assert.deepEqual(await page.$$eval("#pnRun .pn-card h4", (els) => els.map((e) => e.textContent)), ["Risco Sacado", "Decentral", "Risco Cedente no Portal ANTI", "Antecipação com AdSense", "Governança Tech"]);
  assert.equal(await page.locator("#pnPausedBox").evaluate((d) => d.open), false);
  assert.equal(await page.locator('#pnPaused .pn-card[data-pn="banking"]').isVisible(), false);
  assert.equal(await page.locator('#pnRun .pn-card[data-pn="banking"]').count(), 0);
  const sac = page.locator('#pnRun .pn-card[data-pn="sacado"]');
  // OKRs (iniciativas do Linear) antes dos marcos: ativas e concluídas à vista, planejadas recolhidas em "Próximos OKRs"
  assert.deepEqual(await sac.locator(".pn-k").allInnerTexts().then((a) => a.slice(0, 2).map((t) => t.toUpperCase())), ["OKRS: OBJETIVOS MENSURÁVEIS", "MILESTONES: ENTREGAS INTERNAS"]);
  assert.equal(await page.locator("#pjPanelNovo").evaluate((el) => /\bmarcos?\b/i.test(el.innerText)), false, "um termo só: milestones");
  // concluídos em cima, em execução embaixo
  assert.deepEqual(await sac.locator(".pn-okr > .pn-okr-list .pn-okr-h b").allInnerTexts(), ["Lançar o piloto", "Realizar as primeiras 10 operações com a Mynd"]);
  assert.match(await sac.locator(".pn-okr-it.done").innerText(), /Concluído em 03\/12\s*Atual\s*1\s*Total\s*1 piloto no ar\s*100%/i);
  assert.match(await sac.locator(".pn-okr > .pn-okr-list .pn-okr-it").nth(1).innerText(), /Realizar as primeiras 10 operações com a Mynd\s*Atual\s*—\s*Total\s*10 operações\s*Ainda sem atualização · Mais informações/i);
  assert.doesNotMatch(await sac.locator(".pn-okr-list").first().innerText(), /Objetivo|Completude|Mensurável/i);
  assert.equal(await sac.locator("details.pn-okr-next").evaluate((d) => d.open), false);
  assert.match(await sac.locator("details.pn-okr-next summary").innerText(), /Próximos OKRs \(2\)/);
  assert.equal(await sac.locator(".pn-okr").evaluate((e) => getComputedStyle(e).backgroundColor), "rgb(227, 234, 251)", "OKRs em azul claro");
  const dec = page.locator('#pnRun .pn-card[data-pn="decentral"]');
  const decTxt = await dec.locator(".pn-okr-it").innerText();
  assert.match(decTxt, /Migrar 70% do capital da V2 para a V3\s*✓ No prazo\s*Atual\s*US\$ 1,06 mi\s*Total\s*US\$ 1,41 mi\s*\(70% de US\$ 2,01 mi da V2\)\s*75%\s*Atualizado em 03\/12 · Mais informações/i);
  assert.doesNotMatch(decTxt, /carteiras|KYC/);
  assert.match(await dec.locator(".pn-okr-ref a").getAttribute("href"), /#initiative-update-66f4d0ab$/);
  assert.equal(await dec.locator("details.pn-okr-next").count(), 0);
  // update de iniciativa no Linear + botão Update (só admin) → os OKRs mudam na hora, sem recarregar a página
  await page.waitForSelector("#pjPanelNovo [data-update]:not([hidden])");
  const decInit = env.mock.state.initiatives.find((i) => i.id === "6c76394d-fed4-4c11-8417-f77ee9f36ef6");
  const prevUpd = decInit.lastUpdate;
  decInit.lastUpdate = { id: "u-e2e", body: "**Update 10/12**\nKR-DEC-1 | Capital migrado | atual US$ 1,30 mi | meta US$ 1,41 mi", health: "atRisk", createdAt: "2026-12-10T15:00:00Z", url: "https://linear.app/x/activity#initiative-update-u-e2e" };
  decInit.health = "atRisk";
  await page.click("#pjPanelNovo [data-update]");
  await page.waitForFunction(() => /US\$ 1,3 mi/.test(document.querySelector('#pnRun .pn-card[data-pn="decentral"] .pn-okr').innerText), null, { timeout: 15000 });
  assert.match(await dec.locator(".pn-okr-it").innerText(), /! Em risco[\s\S]*US\$ 1,3 mi[\s\S]*92%[\s\S]*Atualizado em 10\/12/);
  await page.waitForFunction(() => /7 OKRs/.test(document.querySelector("#pjPanelNovo [data-update-msg]").textContent), null, { timeout: 15000 });
  decInit.lastUpdate = prevUpd; decInit.health = "onTrack";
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
  assert.match(await m0.locator(".pn-tl").innerText(), /Em andamento \(2\)/);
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
  assert.match(await m0.locator(".pn-m-mini").innerText(), /2\s+em andamento[\s\S]*a fazer[\s\S]*18\s+entregues/);
  assert.doesNotMatch(await sac.locator(".pn-flags").innerText(), /·\s*\d/);
  // resumo da semana, sem nível de task
  assert.match(await sac.locator(".pn-wk").innerText(), /Semana passada · 30\/11 a 04\/12[\s\S]*Esta semana · 07 a 11\/12/i);
  assert.doesNotMatch(await sac.locator(".pn-wk").innerText(), /DUX-\d+/);
  // Cedente: portal para clientes já cadastrados (piloto SUBA), fluxo self-service e onboarding pausado (Linear, 11/12)
  const ced = page.locator('#pnRun .pn-card[data-pn="cedente"]');
  assert.equal(await ced.locator("details.pn-m").count(), 3);
  assert.match(await ced.locator("details.pn-m summary").first().innerText(), /Portal para clientes já cadastrados[\s\S]*0%/);
  assert.match(await ced.locator("details.pn-m summary").nth(1).innerText(), /Implementar o fluxo self-service do cedente puro[\s\S]*43%/);
  assert.doesNotMatch(await ced.innerText(), /Ainda sem milestones/);
  // fechamento quantitativo
  assert.match(await page.locator("#pnKpis").innerText(), /24\s+entregas na semana passada[\s\S]*semana anterior: 21 · esta semana até agora: 15[\s\S]*\+3\s+saldo de tarefas abertas[\s\S]*Decentral\s+projeto que mais entregou/);
  assert.equal(await page.locator("#pnChartDone .pn-bar-row").count(), 5);
  assert.match(await page.locator("#pnChartDoing").innerText(), /18 tarefas em andamento/);
  assert.deepEqual(await page.$$eval("#pnBurn tbody tr", (rows) => rows.map((r) => r.innerText.replace(/\s+/g, " ").trim())), ["23 a 27/11 11 21 -10 ▼", "30/11 a 04/12 27 24 +3 ▲", "07 a 11/12 (até 11/12) 35 15 +20 ▲"]);
  // burndown no formato do Painel antigo: total + 4 projetos, semana atual por padrão, setas para o histórico
  const rows = () => page.$$eval("#pnBdTable tbody tr", (rs) => rs.map((r) => r.innerText.replace(/\s+/g, " ").trim()));
  assert.equal(await page.locator("#pnBdWeek").innerText(), "07 a 11/12 · em aberto, até sex 11/12");
  assert.equal(await page.locator("#pnBdChart svg polyline").count(), 6);
  assert.equal(await page.locator("#pnBdNext").isDisabled(), true);
  assert.deepEqual(await page.$$eval("#pnBdChart .pn-bd-legend span", (els) => els.map((e) => e.textContent)), ["Total", "Decentral", "Risco Sacado", "Antecipação com AdSense", "Risco Cedente", "Governança Tech"]);
  assert.match((await rows())[0], /^Risco Sacado mais entregou 35 → 34 5 6 -1 ▼$/);
  assert.match(await page.locator("#pnBdRead").innerText(), /Risco Sacado concentrou a energia desta semana até agora: 6 de 15 entregas/);
  await page.click("#pnBdPrev");
  assert.equal(await page.locator("#pnBdWeek").innerText(), "30/11 a 04/12");
  assert.deepEqual((await rows()).slice(0, 1).concat((await rows()).slice(-1)), ["Decentral mais entregou 27 → 23 7 11 -4 ▼", "Total 107 → 107 27 24 0"]);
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
  // calendário dos projetos: linha do tempo compacta; "Expandir" abre o mês (agenda) em tela cheia
  await page.click('.pj-sub-btn[data-pjsub="cal"]');
  assert.match(page.url(), /#projetos-calendario$/);
  assert.equal(await page.locator("#pjPanelCal").isVisible(), true);
  assert.equal(await page.locator("#pjcTitle").innerText(), "Dezembro e janeiro de 2026–2027");
  assert.deepEqual(await page.$$eval("#pjcView .cal-name b", (els) => els.map((e) => e.textContent)), ["Decentral", "Risco Sacado", "AdSense", "Risco Cedente", "Governança Tech"]);
  assert.equal(await page.locator("#pjcView .cal-ck.cal-ms").count(), 7);
  assert.equal(await page.locator("#pjcView .cal-ck.cal-okr").count(), 2);
  assert.equal(await page.locator("#pjcView .cal-ck.cal-key").count(), 5);
  assert.match(await page.locator("#pjcView .cal-ck.cal-key", { hasText: "Solana" }).innerText(), /14\/12 · Data-chave Abre a pool exclusiva da Solana/i);
  assert.match(await page.locator("#pjcView .cal-ck.cal-okr").first().innerText(), /31\/01\/27 · OKR Integrar com o CRM da Mynd via API · ✓ No prazo/i);
  assert.match(await page.locator("#pjcView .cal-span").first().innerText(), /Migração V2 → V3/);
  await page.locator("#pjcBox").screenshot({ path: `${out}/painel-calendario.png` });
  await page.click("#pjcExpand");
  assert.equal(await page.locator("#pjcBox.expanded #pjcView.cal-month").count(), 1);
  assert.equal(await page.locator("#pjcTitle").innerText(), "Dezembro de 2026");
  assert.match(await page.locator("#pjcView .cal-ev.cal-key", { hasText: "Solana" }).innerText(), /Data-chave · Decentral\s*Abre a pool exclusiva da Solana/);
  await page.screenshot({ path: `${out}/painel-calendario-mes.png` });
  await page.click("#pjcNext");
  assert.equal(await page.locator("#pjcTitle").innerText(), "Janeiro de 2027");
  assert.equal(await page.locator("#pjcView .cal-ev.cal-okr").count(), 2);
  await page.keyboard.press("Escape");
  assert.equal(await page.locator("#pjcBox.expanded").count(), 0);
  assert.equal(await page.locator("#pjcView.cal-grid").count(), 1, "recolher volta para a linha do tempo");
  // o calendário do Roadmap continua independente
  assert.equal(await page.locator("#calView .cal-name").count(), 3);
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
