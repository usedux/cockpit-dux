// Painel de Projetos: hierarquia do card — status do projeto → milestones em andamento (recolhidos) → principais
// blockers → resumo da última agenda (com pontos de evolução) → áreas envolvidas; objetivo e próximos no fim.
// Uso: node test/e2e-painel.mjs [captura.png]
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { boot } from "./helpers.mjs";
import { runSeed } from "../scripts/seed.mjs";
import { refreshAll } from "../lib/linear.js";
import { PROJECTS } from "../lib/config.js";

const { chromium } = createRequire(process.env.PW_MODULES || "/home/claude/.npm-global/lib/node_modules/")("playwright");
const env = await boot();
await runSeed({ log: () => {} });
env.mock.state.updates[PROJECTS["anti-sacado"].linearProjectId] = {
  body: "## Atualização — 16/11 — reunião com a Mynd\n\nOrigem: reunião com a Mynd.\n\n**Checkpoints**\n- Validar as primeiras 20 operações\n- Plano de expansão\n- Enviar convites\n- Refazer o vídeo da demo\n- Marcar a reunião técnica\n- Desenhar o fluxo de aprovação\n  - subitem que não entra no resumo",
  health: "onTrack", createdAt: "2026-11-16T13:56:20.533Z", url: "https://linear.app/wearedux/project/x#u", user: { name: "Lucas Henning" },
  diffMarkdown: "*Progress since Oct 28*:\n—  **Piloto Risco Sacado- Cliente 1**:  64% → 81%\n—  **Plano de expansão** added:  0%  ·  Dec 1",
};
await refreshAll({ reason: "e2e-painel" });
const cookie = await env.cookieFor("lucashenning@wearedux.com", "Lucas Henning");
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || "/opt/pw-browsers/chromium" });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const [n, v] = cookie.split("=");
await ctx.addCookies([{ name: n, value: decodeURIComponent(v), url: env.base }]);
await ctx.route((u) => !/^(127\.0\.0\.1|localhost)$/.test(u.hostname), (r) => r.abort());
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
await page.goto(env.base + "/#projetos-old", { waitUntil: "domcontentloaded" });
await page.waitForSelector('#page-projects .card[data-project="anti-sacado"] details.ms');

const card = page.locator('#page-projects .card[data-project="anti-sacado"]');
// 1) ordem das seções
assert.deepEqual(await card.locator(".cs-h, .blockers-head").allInnerTexts().then((a) => a.map((t) => t.trim().toLowerCase())),
  ["status do projeto", "milestones em andamento", "principais blockers", "resumo da última agenda", "áreas envolvidas"]);
const y = async (sel) => (await card.locator(sel).first().boundingBox()).y;
assert.ok(await y(".cs-status") < await y(".cs-ms") && await y(".cs-ms") < await y(".cs-upd"), "status → milestones → agenda");
assert.ok(await y(".cs-blk") < await y(".cs-areas"), "blockers antes das áreas");
// 2) status: saúde do Linear em português simples (✓ No prazo), com a explicação, e contadores das tasks em andamento
assert.match(await card.locator(".cs-status .pst-health").innerText(), /✓ No prazo[\s\S]*16\/11[\s\S]*dentro do combinado/);
assert.match(await card.locator(".cs-status .pst-nums").innerText(), /em execução[\s\S]*em teste[\s\S]*faltam[\s\S]*em produção[\s\S]*milestone/);
// 3) milestones: % visível, tasks recolhidas no início e abrem ao clicar
const ms = card.locator("details.ms").first();
assert.equal(await ms.evaluate((d) => d.open), false);
assert.match(await ms.locator(".ms-pct").innerText(), /\d+\s*%/);
assert.equal(await ms.locator(".ms-hot").isVisible(), false, "tasks recolhidas");
assert.equal(await page.locator("#page-projects details.ms[open]").count(), 0, "todos os milestones começam recolhidos");
await ms.locator("summary.ms-sum").click();
assert.equal(await ms.locator(".ms-hot .col.progress .task").first().isVisible(), true, "abre com as tasks por status");
assert.equal(await ms.locator("details.cold.done").evaluate((d) => d.open), false);
await ms.locator("summary.ms-sum").click();
// 4) agenda: título, pontos de evolução e resumo; ata completa recolhida
const upd = card.locator(".cs-upd");
assert.match(await upd.locator(".upd-title").innerText(), /Atualização — 16\/11/);
assert.match(await upd.locator(".upd-evo").innerText(), /pontos de evolução desde 28\/10[\s\S]*Piloto Risco Sacado- Cliente 1 64% → 81%[\s\S]*Plano de expansão novo marco · meta 01\/12/i);
assert.equal(await upd.locator(".upd-sum li").count(), 5);
assert.doesNotMatch(await upd.locator(".upd-sum").innerText(), /subitem/);
assert.equal(await upd.locator("details.upd-full").evaluate((d) => d.open), false);
// 5) áreas envolvidas: só as que aparecem nas tasks dos milestones
assert.ok((await card.locator(".cs-areas .chip").count()) >= 1);
assert.match(await card.locator(".cs-areas").innerText(), /Operações · \d+/);
// 6) objetivo e próximos milestones recolhidos no fim
assert.equal(await card.locator("details.cs-extra").evaluate((d) => d.open), false);
// 7) projeto bloqueado mantém o destaque dos blockers e projeto sem milestone em andamento continua legível
const bank = page.locator('#page-projects .card[data-project="anti-banking"]');
assert.equal(await bank.locator(".cs-blk .blockers.hl").count(), 1);
await card.screenshot({ path: process.argv[2] || "/tmp/painel-card.png" });
await page.setViewportSize({ width: 400, height: 900 });
const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
assert.ok(over <= 1, `rolagem horizontal no celular: ${over}px`);
assert.deepEqual(errors, []);
await browser.close(); await env.close?.();
console.log("e2e-painel ok");
process.exit(0);
