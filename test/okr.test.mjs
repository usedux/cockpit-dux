// OKRs do Painel: iniciativas do Linear → JSON do bloco LIVE:okr:data (lib/okr.js) e o caminho webhook → refresh.
import test from "node:test";
import assert from "node:assert/strict";
import { buildOkrData, buildOkr, parseKrLine, parseKrTable, parseAs, kindOf, fmtMoney, updateDate, okrBlock } from "../lib/okr.js";
import { initiatives } from "./fixtures.mjs";

const NOW = new Date("2026-12-03T21:00:00Z");

test("números: dinheiro (pt-BR e en), mil/mi, %, sim/não e contagem", () => {
  assert.deepEqual(parseAs("US$ 2,012M", "money"), { v: 2012000, cur: "US$" });
  assert.deepEqual(parseAs("$1.06M", "money"), { v: 1060000, cur: "US$" });
  assert.deepEqual(parseAs("US$ 950 mil", "money"), { v: 950000, cur: "US$" });
  assert.deepEqual(parseAs("R$ 2.012.037,02", "money"), { v: 2012037.02, cur: "R$" });
  assert.deepEqual(parseAs("52,8% da V2", "pct"), { v: 52.8 });
  assert.deepEqual(parseAs("sim, até 31/01/2027", "bool"), { v: 1 });
  assert.deepEqual(parseAs("não", "bool"), { v: 0 });
  assert.deepEqual(parseAs("1, até 31/01/2027", "count"), { v: 1 });
  assert.equal(parseAs("a confirmar", "count"), null);
  assert.equal(kindOf("70% da V2 = US$ 1,41 mi"), "money");
  assert.equal(kindOf("70%"), "pct");
  assert.equal(fmtMoney(1063130.76), "US$ 1,06 mi");
  assert.equal(fmtMoney(24900), "US$ 24,9 mil");
  assert.equal(fmtMoney(950000), "US$ 950 mil");
});

test("tabela de KRs da descrição e linha de KR do update", () => {
  const rows = parseKrTable(initiatives[4].content);
  assert.equal(rows[0].id, "KR-DEC-1");
  assert.match(rows[0].meta, /US\$ 1,41 mi/);
  assert.deepEqual(parseKrLine("**Update 10/12**\nKR-DEC-1 | Capital migrado | atual US$ 1,20 mi | meta US$ 1,41 mi\nLeitura: …", "KR-DEC-1"),
    { id: "KR-DEC-1", atual: "US$ 1,20 mi", meta: "US$ 1,41 mi" });
  assert.equal(parseKrLine("KR-SAC-1 | x | atual 3 | meta 10", "KR-DEC-1"), null);
});

test("data do update: a do título; sem data, a de publicação (Brasília); linhas de imagem não contam", () => {
  assert.equal(updateDate({ body: "**Update:  19/11**\n\n![i](https://u/1/2?x)", createdAt: "2026-12-03T13:17:33Z" }), "2026-11-19");
  assert.equal(updateDate({ body: "**Update 03/Dezembro**\n* x", createdAt: "2026-12-03T18:54:20Z" }), "2026-12-03");
  assert.equal(updateDate({ body: "![img](https://uploads.linear.app/d38/7c35/f2c?sig=12/34)\n\nFaça um ajuste", createdAt: "2026-12-04T01:00:00Z" }), "2026-12-03");
});

test("iniciativas → OKRs por projeto: concluídas, ativas e planejadas; Proposed fica fora", () => {
  const d = buildOkrData(initiatives, NOW);
  assert.equal(d.asOf, "2026-12-03");
  assert.deepEqual(d.projects.sacado.map((o) => [o.name, o.status]), [
    ["Lançar o piloto", "completed"], ["Realizar as primeiras 10 operações com a Mynd", "active"],
    ["Integrar com o CRM da Mynd via API", "planned"], ["Ter um segundo parceiro na fila", "planned"]]);
  assert.deepEqual(d.projects.cedente, []);
  const dec = d.projects.decentral[0];
  assert.deepEqual([dec.cur, dec.total, dec.pct, dec.health, dec.ref, dec.unit], ["US$ 1,06 mi", "US$ 1,41 mi", 75.2, "on", "2026-12-03", "(70% de US$ 2,01 mi da V2)"]);
  assert.match(dec.url, /#initiative-update-66f4d0ab$/);
  const pil = d.projects.sacado[0];
  assert.deepEqual([pil.cur, pil.total, pil.pct, pil.completedAt, pil.unit], ["1", "1", 100, "2026-12-03", "piloto no ar"]);
  const ops = d.projects.sacado[1];
  assert.deepEqual([ops.cur, ops.total, ops.unit, ops.ref], [null, "10", "operações", undefined]);
  assert.deepEqual(d.projects.adsense.map((o) => [o.cur, o.total, o.unit]), [["0", "1", "operação"], ["0", "1", "contrato"]]);
  assert.equal(d.projects.sacado[3].target, "2027-01-31");
});

test("update com a linha do KR vale mais que a tabela da descrição", () => {
  const init = { ...initiatives[4], lastUpdate: { id: "u2", body: "**Update 10/12**\n\nKR-DEC-1 | Capital migrado V2 → V3 | atual US$ 1,30 mi | meta US$ 1,41 mi", health: "atRisk", createdAt: "2026-12-10T15:00:00Z", url: "https://linear.app/x#initiative-update-u2" }, health: "atRisk" };
  const o = buildOkr(init, NOW);
  assert.deepEqual([o.cur, o.total, o.pct, o.health, o.ref, o.lastUpdateId], ["US$ 1,3 mi", "US$ 1,41 mi", 92.2, "risk", "2026-12-10", "u2"]);
});

test("bloco HTML: JSON num <script> de dados, sem deixar fechar a tag", () => {
  const html = okrBlock({ projects: { sacado: [{ name: "</script><b>x" }] } });
  assert.match(html, /^<script id="okrData" type="application\/json">/);
  assert.doesNotMatch(html.slice(10, -9), /<\/script>/);
  assert.equal(JSON.parse(html.replace(/^<script[^>]*>|<\/script>$/g, "")).projects.sacado[0].name, "</script><b>x");
});
