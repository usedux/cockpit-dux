// Integração com o Linear (GraphQL) e sincronização dos dados ao vivo do cockpit.
import { PROJECTS, BLOCKERS, UPSTREAM } from "./config.js";
import { buildProjectBlocks } from "./builders.js";
import { buildOkrData, okrBlock } from "./okr.js";
import { store, col } from "./store.js";

const ENDPOINT = "https://api.linear.app/graphql";

export async function gql(query, variables = {}) {
  const key = process.env.LINEAR_API_KEY;
  if (!key) throw Object.assign(new Error("LINEAR_API_KEY não configurada"), { status: 500 });
  const res = await fetch(ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: key },
    body: JSON.stringify({ query, variables }),
  });
  const out = await res.json().catch(() => ({}));
  if (!res.ok || out.errors) throw new Error(`Linear: ${JSON.stringify(out.errors || out).slice(0, 400)}`);
  return out.data;
}

const ISSUES_Q = `
  query($id: ID!, $after: String) {
    issues(filter: { project: { id: { eq: $id } } }, first: 100, after: $after, orderBy: updatedAt) {
      pageInfo { hasNextPage endCursor }
      nodes {
        identifier title url createdAt updatedAt completedAt
        state { name type }
        assignee { name }
        labels { nodes { name } }
        projectMilestone { id }
      }
    }
  }`;

const MILESTONES_Q = `
  query($id: String!) {
    project(id: $id) {
      projectMilestones { nodes { id name progress targetDate sortOrder } }
    }
  }`;

// Última atualização (status update) publicada no projeto — é o "o que foi discutido/definido" da reunião.
// diffMarkdown = o resumo de progresso dos milestones que o Linear anexa à atualização ("Pontos de evolução").
const UPDATES_Q = `
  query($id: String!) {
    project(id: $id) {
      projectUpdates(first: 5) { nodes { body health createdAt url diffMarkdown user { name } } }
    }
  }`;
const UPDATES_Q_BASIC = UPDATES_Q.replace(" diffMarkdown", "");

export async function fetchLatestUpdate(projectId) {
  let d;
  try { d = await gql(UPDATES_Q, { id: projectId }); }
  catch { d = await gql(UPDATES_Q_BASIC, { id: projectId }); } // se o campo do resumo não existir, segue sem ele
  const nodes = d.project?.projectUpdates?.nodes || [];
  const latest = [...nodes].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))[0];
  return latest ? { body: latest.body || "", health: latest.health || null, createdAt: latest.createdAt, url: latest.url || null, author: latest.user?.name || null, diff: latest.diffMarkdown || "" } : null;
}

export function normalizeIssue(n) {
  return {
    id: n.identifier,
    title: n.title,
    url: n.url || null,
    status: n.state?.name,
    statusType: n.state?.type,
    assignee: n.assignee?.name || null,
    labels: (n.labels?.nodes || []).map((l) => l.name),
    milestoneId: n.projectMilestone?.id || null,
    completedAt: n.completedAt || null,
    createdAt: n.createdAt,
    updatedAt: n.updatedAt,
  };
}

// O campo `progress` do Linear vem em % (ex.: 67.19). Se um dia vier 0–1, ajuste LINEAR_PROGRESS_SCALE=fraction.
export function normalizeProgress(p) {
  const v = Number(p || 0);
  return process.env.LINEAR_PROGRESS_SCALE === "fraction" ? v * 100 : v;
}

export async function fetchIssues(projectId) {
  const out = [];
  let after = null;
  for (let page = 0; page < 20; page++) {
    const d = await gql(ISSUES_Q, { id: projectId, after });
    out.push(...d.issues.nodes.map(normalizeIssue));
    if (!d.issues.pageInfo.hasNextPage) break;
    after = d.issues.pageInfo.endCursor;
  }
  return out;
}

export async function fetchMilestones(projectId) {
  const d = await gql(MILESTONES_Q, { id: projectId });
  return (d.project?.projectMilestones?.nodes || [])
    .map((m) => ({ id: m.id, name: m.name, progress: normalizeProgress(m.progress), targetDate: m.targetDate || null, sortOrder: m.sortOrder ?? 0 }))
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

export async function fetchAllProjects() {
  const out = {};
  await Promise.all(
    Object.entries(PROJECTS).map(async ([key, p]) => {
      // a atualização do projeto é "extra": se a consulta falhar, o resto do painel continua e o aviso vai para meta.warnings
      const [issues, milestones, upd] = await Promise.all([
        fetchIssues(p.linearProjectId),
        fetchMilestones(p.linearProjectId),
        fetchLatestUpdate(p.linearProjectId).then((update) => ({ update }), (e) => ({ update: null, error: e.message })),
      ]);
      out[key] = { issues, milestones, update: upd.update, updateError: upd.error || null };
    })
  );
  return out;
}

// ---------- Iniciativas (OKRs do Painel, aba Atual) ----------
// content = descrição longa em markdown (com a tabela de KRs); lastUpdate = último update da iniciativa.
const INITIATIVES_Q = `
  query($after: String) {
    initiatives(first: 50, after: $after) {
      pageInfo { hasNextPage endCursor }
      nodes {
        id name status health targetDate completedAt createdAt url description content
        projects { nodes { id } }
        lastUpdate { id body health createdAt url }
      }
    }
  }`;
const INITIATIVES_Q_BASIC = INITIATIVES_Q.replace(" content", "");

export async function fetchInitiatives() {
  const out = [];
  let after = null, q = INITIATIVES_Q;
  for (let page = 0; page < 10; page++) {
    let d;
    try { d = await gql(q, { after }); }
    catch (e) { if (q === INITIATIVES_Q_BASIC) throw e; q = INITIATIVES_Q_BASIC; d = await gql(q, { after }); }
    for (const n of d.initiatives.nodes) {
      out.push({ ...n, projects: (n.projects?.nodes || []).map((p) => p.id), lastUpdate: n.lastUpdate || null });
    }
    if (!d.initiatives.pageInfo.hasNextPage) break;
    after = d.initiatives.pageInfo.endCursor;
  }
  return out;
}

// ---------- Upstream (board Kanban da aba admin) ----------
const UP_PROJECT_Q = `
  query($slug: String!) {
    projects(filter: { slugId: { eq: $slug } }, first: 1) { nodes { id name url state } }
  }`;
const UP_ISSUES_Q = `
  query($id: ID!, $after: String) {
    issues(filter: { project: { id: { eq: $id } } }, first: 100, after: $after, orderBy: updatedAt) {
      pageInfo { hasNextPage endCursor }
      nodes {
        identifier title url createdAt updatedAt
        state { name type }
        assignee { name }
        creator { name }
        labels { nodes { name color parent { name } } }
      }
    }
  }`;
const UP_LANES_Q = `
  query($g: String!) {
    issueLabels(filter: { parent: { name: { eq: $g } } }, first: 50) { nodes { name color } }
  }`;
const UP_HISTORY_Q = `
  query($id: String!) {
    issue(id: $id) { history(first: 100) { nodes { createdAt addedLabels { name } } } }
  }`;

export async function syncUpstream() {
  const pr = await gql(UP_PROJECT_Q, { slug: UPSTREAM.projectSlug });
  const project = pr.projects.nodes[0];
  if (!project) throw new Error(`Projeto Upstream (${UPSTREAM.projectSlug}) não encontrado no Linear`);

  const nodes = [];
  let after = null;
  for (let page = 0; page < 10; page++) {
    const d = await gql(UP_ISSUES_Q, { id: project.id, after });
    nodes.push(...d.issues.nodes);
    if (!d.issues.pageInfo.hasNextPage) break;
    after = d.issues.pageInfo.endCursor;
  }

  let lanes = [];
  try {
    const d = await gql(UP_LANES_Q, { g: UPSTREAM.labelGroup });
    lanes = d.issueLabels.nodes.map((l) => ({ name: l.name, color: l.color })).sort((a, b) => a.name.localeCompare(b.name, "pt", { numeric: true }));
  } catch {
    const seen = new Map();
    for (const n of nodes) for (const l of n.labels.nodes) if (l.parent?.name === UPSTREAM.labelGroup) seen.set(l.name, l.color);
    lanes = [...seen].map(([name, color]) => ({ name, color })).sort((a, b) => a.name.localeCompare(b.name, "pt", { numeric: true }));
  }

  const current = await store.hgetall("col:upstream");
  const prevDoc = (id) => { try { return current[id] ? JSON.parse(current[id]) : null; } catch { return null; } };
  const docs = {};
  await Promise.all(
    nodes.map(async (n) => {
      const laneLabel = n.labels.nodes.find((l) => l.parent?.name === UPSTREAM.labelGroup);
      const lane = laneLabel?.name || null;
      let laneSince = n.updatedAt, approx = true;
      const prev = prevDoc(n.identifier);
      if (lane && prev && prev.lane === lane && prev.laneSince) {
        // já sabemos desde quando está nessa raia — evita 1 consulta de histórico por issue a cada webhook
        laneSince = prev.laneSince; approx = !!prev.laneSinceApprox;
      } else if (lane) {
        try {
          const h = await gql(UP_HISTORY_Q, { id: n.identifier });
          const hits = (h.issue.history.nodes || []).filter((x) => (x.addedLabels || []).some((l) => l.name === lane)).map((x) => x.createdAt).sort();
          if (hits.length) { laneSince = hits[hits.length - 1]; approx = false; }
        } catch { /* mantém aproximação por updatedAt */ }
      }
      docs[n.identifier] = {
        identifier: n.identifier, title: n.title, url: n.url,
        status: n.state?.name, statusType: n.state?.type,
        assignee: n.assignee?.name || null, createdBy: n.creator?.name || null,
        labels: n.labels.nodes.filter((l) => l.parent?.name !== UPSTREAM.labelGroup).map((l) => l.name),
        lane, laneSince, laneSinceApprox: approx,
        createdAt: n.createdAt, updatedAt: n.updatedAt,
      };
    })
  );
  docs._meta = {
    lanes, projectName: project.name, projectStatus: project.state, projectUrl: project.url || UPSTREAM.projectUrl,
    source: `Linear · projeto ${project.name}`, syncedAt: new Date().toISOString(),
  };

  const stale = Object.keys(current).filter((id) => !(id in docs));
  await store.hset("col:upstream", Object.fromEntries(Object.entries(docs).map(([id, v]) => [id, JSON.stringify(v)])));
  await store.hdel("col:upstream", ...stale);
  await store.incr("ver:upstream");
  return { issues: nodes.length };
}

// ---------- Atualização completa ----------
// Com trava (evita rajadas de webhook) e "pending": se chegar evento durante a atualização, roda mais uma vez.
export async function refreshAll({ reason = "manual" } = {}) {
  if (!(await store.lock("lock:refresh", 25))) {
    await store.set("refresh:pending", "1");
    return { skipped: true, reason: "já existe uma atualização em andamento (será repetida ao final)" };
  }
  let result;
  try {
    for (let round = 0; round < 3; round++) {
      await store.del("refresh:pending");
      result = await runRefresh(reason);
      if (!(await store.get("refresh:pending"))) break;
    }
  } finally {
    await store.del("lock:refresh");
  }
  return result;
}

// Resumo por projeto: contagens, progresso dos milestones e as tasks em andamento (mais recentes primeiro).
export function buildDownstream(all) {
  const projects = Object.entries(all).map(([key, { issues, milestones }]) => {
    const started = issues.filter((i) => i.statusType === "started").sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
    return {
      key, name: PROJECTS[key]?.name || key, total: issues.length,
      done: issues.filter((i) => i.statusType === "completed").length,
      started: started.length,
      todo: issues.filter((i) => i.statusType === "unstarted" || i.statusType === "backlog" || i.statusType === "triage").length,
      milestones: milestones.map((m) => ({ name: String(m.name).trim(), progress: Math.round(Number(m.progress) || 0) })),
      tasks: started.slice(0, 6).map((i) => ({ id: i.id, title: i.title, status: i.status, assignee: i.assignee, url: i.url })),
    };
  });
  return { syncedAt: new Date().toISOString(), projects };
}

async function runRefresh(reason) {
  const all = await fetchAllProjects();
  const writes = {};
  const warnings = [];
  const summary = {};
  for (const [key, { issues, milestones, update, updateError }] of Object.entries(all)) {
    const blocks = buildProjectBlocks({ issues, milestones, blockers: BLOCKERS[key] || [], update });
    if (updateError) warnings.push(`${PROJECTS[key].name}: não foi possível ler a última atualização do projeto (${String(updateError).slice(0, 160)})`);
    for (const [section, html] of Object.entries(blocks)) {
      if (section.startsWith("_")) continue;
      writes[`${key}:${section}`] = html;
    }
    for (const w of blocks._warnings) warnings.push(`${PROJECTS[key].name}: ${w}`);
    summary[key] = { issues: issues.length, milestones: milestones.map((m) => ({ name: m.name.trim(), progress: m.progress })) };
  }
  // Metodologia de produto (Detalhamento de produtos): resumo do "plano de downstream" = projetos de entrega no Linear.
  try { await col.set("method", "downstream", buildDownstream(all)); } catch (e) { warnings.push(`Downstream: ${e.message}`); }
  // OKRs: iniciativas do Linear → bloco LIVE:okr:data (lido pela aba Atual do Painel)
  let okr = null;
  try {
    const data = buildOkrData(await fetchInitiatives());
    writes["okr:data"] = okrBlock(data);
    okr = Object.fromEntries(Object.entries(data.projects).map(([k, l]) => [k, l.length]));
  } catch (e) { warnings.push(`OKRs (iniciativas): ${e.message}`); }
  let upstream = null;
  try { upstream = await syncUpstream(); } catch (e) { warnings.push(`Upstream: ${e.message}`); }
  const meta = { syncedAt: new Date().toISOString(), reason, warnings };
  // carimbo "última atualização do Linear" no cabeçalho de Principais Projetos
  writes["meta:synced"] = `<time datetime="${meta.syncedAt}"></time>`;
  await store.hset("live", writes);
  await store.set("live:meta", JSON.stringify(meta));
  await store.incr("ver:live");
  return { ok: true, syncedAt: meta.syncedAt, summary, okr, upstream, warnings };
}
