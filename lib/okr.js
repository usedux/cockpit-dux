// OKRs do Painel (aba Atual): iniciativas do Linear → JSON do bloco "OKRs: objetivos mensuráveis".
// Fonte do número de cada OKR, nesta ordem:
//   1. a linha do KR principal no último update da iniciativa, no formato combinado com o time:
//      "KR-DEC-1 | Capital migrado V2 → V3 | atual US$ 1,20 mi | meta US$ 1,41 mi"
//   2. a tabela "Resultados-chave (KRs)" da descrição da iniciativa (colunas ID | Indicador | Unidade | Meta | Atual | …).
// Tudo aqui é puro (sem rede) para poder ser testado; a consulta ao Linear fica em lib/linear.js.
import { OKR_PROJECTS, OKR_UNITS } from "./config.js";

const MESES = { jan: 1, fev: 2, mar: 3, abr: 4, mai: 5, jun: 6, jul: 7, ago: 8, set: 9, out: 10, nov: 11, dez: 12 };
const HEALTH = { onTrack: "on", atRisk: "risk", offTrack: "off" };
const STATUS = { Active: "active", Completed: "completed", Planned: "planned" };

// ---------- texto → números ----------
function num(txt) {
  let t = String(txt).trim();
  if (t.includes(",")) t = t.replace(/\./g, "").replace(",", ".");
  else if ((t.match(/\./g) || []).length > 1 || /^\d{1,3}\.\d{3}$/.test(t)) t = t.replace(/\./g, "");
  const v = Number(t);
  return Number.isFinite(v) ? v : null;
}
const MONEY_RE = /(US\$|R\$|\$)\s*([\d.,]+)\s*(milh[õo]es|milh[ãa]o|mi\b|mm\b|m\b|mil\b|k\b)?/i;

export function parseAs(str, kind) {
  const s = String(str || "");
  if (kind === "money") {
    const m = MONEY_RE.exec(s);
    if (!m) return null;
    let v = num(m[2]);
    if (v === null) return null;
    const suf = (m[3] || "").toLowerCase();
    if (/^(mil|k)$/.test(suf)) v *= 1e3; else if (/^(mi|mm|m|milh)/.test(suf)) v *= 1e6;
    return { v, cur: m[1] === "R$" ? "R$" : "US$" };
  }
  if (kind === "pct") { const m = /([\d.,]+)\s*%/.exec(s); return m && num(m[1]) !== null ? { v: num(m[1]) } : null; }
  if (kind === "bool") {
    if (/\b(sim|feito|conclu[ií]d[oa])\b/i.test(s)) return { v: 1 };
    if (/\bn[ãa]o\b/i.test(s)) return { v: 0 };
    return null;
  }
  const m = /\d+(?:[.,]\d+)?/.exec(s.replace(/\d{1,2}\/\d{1,2}(\/\d{2,4})?/g, " "));
  return m ? { v: num(m[0]) } : null;
}
export function kindOf(meta) {
  const s = String(meta || "");
  if (MONEY_RE.test(s)) return "money";
  if (/\d\s*%/.test(s)) return "pct";
  if (/\b(sim|n[ãa]o)\b/i.test(s)) return "bool";
  return "count";
}
const br = (v, d) => v.toLocaleString("pt-BR", { minimumFractionDigits: 0, maximumFractionDigits: d });
export function fmtMoney(v, cur = "US$") {
  if (v >= 1e6) return `${cur} ${br(Math.round(v / 1e4) / 100, 2)} mi`;
  if (v >= 1e3) return `${cur} ${br(v >= 1e5 ? Math.round(v / 1e3) : Math.round(v / 100) / 10, 1)} mil`;
  return `${cur} ${br(Math.round(v), 0)}`;
}

// ---------- markdown → KRs ----------
export function parseKrTable(md) {
  const lines = String(md || "").split("\n").map((l) => l.trim()).filter((l) => l.startsWith("|"));
  const cells = (l) => l.replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
  const head = lines.findIndex((l) => /\bID\b/i.test(l) && /meta/i.test(l) && /atual/i.test(l));
  if (head < 0) return [];
  const h = cells(lines[head]).map((c) => c.toLowerCase());
  const at = (name) => h.findIndex((c) => c.startsWith(name));
  const iId = at("id"), iInd = at("indicador"), iUn = at("unidade"), iMeta = at("meta"), iAtual = at("atual");
  return lines.slice(head + 1).filter((l) => !/^\|\s*-/.test(l)).map(cells)
    .filter((c) => /^KR-/i.test(c[iId] || ""))
    .map((c) => ({ id: c[iId], indicador: c[iInd] || "", unidade: iUn >= 0 ? c[iUn] : "", meta: c[iMeta] || "", atual: c[iAtual] || "" }));
}
// "KR-DEC-1 | indicador | atual X | meta Y" (o primeiro com o id pedido, ou o primeiro KR do texto)
export function parseKrLine(body, id) {
  for (const line of String(body || "").split("\n")) {
    const parts = line.replace(/[`*_]/g, "").split("|").map((p) => p.trim());
    if (!/^KR-[\w-]+$/i.test(parts[0] || "")) continue;
    if (id && parts[0].toUpperCase() !== id.toUpperCase()) continue;
    const atual = parts.find((p) => /^atual\b/i.test(p)), meta = parts.find((p) => /^meta\b/i.test(p));
    if (!atual) continue;
    return { id: parts[0], atual: atual.replace(/^atual\s*:?\s*/i, ""), meta: meta ? meta.replace(/^meta\s*:?\s*/i, "") : null };
  }
  return null;
}

// ---------- datas ----------
const ymdBRT = (iso) => new Date(new Date(iso).getTime() - 3 * 3600e3).toISOString().slice(0, 10);
// Data do update: a do título/primeira linha ("Update: 19/11", "Update 03/Dezembro"); sem data, a de publicação.
export function updateDate(update) {
  if (!update) return null;
  const year = ymdBRT(update.createdAt).slice(0, 4);
  const first = String(update.body || "").split("\n").find((l) => l.trim() && !/^\s*!\[/.test(l)) || "";
  let m = /\b(\d{1,2})\s*\/\s*(\d{1,2})(?:\s*\/\s*(\d{2,4}))?\b/.exec(first);
  if (m) return `${m[3] ? (m[3].length === 2 ? "20" + m[3] : m[3]) : year}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  m = /\b(\d{1,2})\s*(?:\/|de)\s*([a-zç]{3})[a-zç]*/i.exec(first);
  if (m && MESES[m[2].toLowerCase()]) return `${year}-${String(MESES[m[2].toLowerCase()]).padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  return ymdBRT(update.createdAt);
}
function cellDate(txt, year) {
  const m = /update de (\d{1,2})\/(\d{1,2})/i.exec(String(txt || ""));
  return m ? `${year}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}` : null;
}

// ---------- uma iniciativa → um OKR do painel ----------
export function buildOkr(init, now = new Date()) {
  const status = STATUS[init.status] || null;
  const upd = init.lastUpdate || null;
  const md = init.content || init.description || "";
  const krs = parseKrTable(md);
  const main = krs[0] || null;
  const line = upd ? parseKrLine(upd.body, main?.id) : null;
  let metaTxt = (line && line.meta) || main?.meta || "", atualTxt = line ? line.atual : main?.atual || "";
  const kind = kindOf(metaTxt || atualTxt);
  const total = parseAs(metaTxt, kind), cur = parseAs(atualTxt, kind);
  const year = String(now.getFullYear());
  const ref = line ? updateDate(upd) : (cellDate(atualTxt, year) || (upd ? updateDate(upd) : null));
  const override = OKR_UNITS[init.id] || {};
  const out = {
    id: init.id,
    name: override.name || String(init.name).replace(/^[^-]{2,40}\s+-\s+/, ""),
    status,
    health: HEALTH[init.health] || HEALTH[upd?.health] || null,
    url: upd?.url || init.url,
    lastUpdateId: upd?.id || null,
    unit: override.unit ?? (kind === "count" && main?.unidade && !/^n[ºo°]?$/i.test(main.unidade) ? main.unidade : ""),
  };
  if (status === "completed") out.completedAt = init.completedAt ? ymdBRT(init.completedAt) : null;
  if (status === "planned") out.target = init.targetDate || null;
  if (ref && status !== "completed") out.ref = ref;
  const show = (x) => (kind === "money" ? fmtMoney(x.v, x.cur) : kind === "pct" ? `${br(x.v, 1)}%` : br(x.v, 2));
  if (total) out.total = show(total);
  out.cur = cur ? show(cur) : null;
  out.pct = cur && total && total.v > 0 ? Math.max(0, Math.min(100, Math.round((cur.v / total.v) * 1000) / 10)) : 0;
  if (status === "completed" && !cur) { out.cur = out.total || "1"; out.total = out.total || "1"; out.pct = 100; }
  if (!out.total) out.total = "—";
  return out;
}

const ORDER = { completed: 0, active: 1, planned: 2 };
export function buildOkrData(initiatives, now = new Date()) {
  const projects = Object.fromEntries(Object.keys(OKR_PROJECTS).map((k) => [k, []]));
  const byProjectId = Object.fromEntries(Object.entries(OKR_PROJECTS).map(([k, id]) => [id, k]));
  for (const init of initiatives || []) {
    if (!STATUS[init.status]) continue; // Proposed/Canceled ficam fora
    const keys = new Set((init.projects || []).map((id) => byProjectId[id]).filter(Boolean));
    if (!keys.size) continue;
    const okr = buildOkr(init, now);
    for (const k of keys) projects[k].push({ ...okr, _c: init.createdAt || "" });
  }
  for (const list of Object.values(projects)) {
    list.sort((a, b) => ORDER[a.status] - ORDER[b.status] || String(a._c).localeCompare(String(b._c)));
    list.forEach((o) => delete o._c);
  }
  return { asOf: ymdBRT(now.toISOString()), source: "Iniciativas do Linear (ao vivo: updates de iniciativa e tabela de KRs)", projects };
}
// Bloco HTML do LIVE:okr:data (o JSON vai num <script> de dados; "</" escapado para não fechar a tag).
export const okrBlock = (data) => `<script id="okrData" type="application/json">${JSON.stringify(data).replace(/</g, "\\u003c")}</script>`;
