// Configuração dos projetos do Cockpit (ids do Linear) e dos blockers.
// Blockers são julgamento humano (interno x externo), então ficam aqui — mas cada um precisa estar
// ligado a uma task de um milestone; quando a task é concluída, o blocker some sozinho do painel.

export const PROJECTS = {
  "anti-banking": { name: "Anti Banking", linearProjectId: "47c55255-de0a-45c0-9919-04e1f2132355" },
  "anti-sacado": { name: "Anti Sacado", linearProjectId: "37062b7b-23d9-4724-af18-54bbe6b8720d" },
  decentral: { name: "Decentral", linearProjectId: "c070788d-b8fe-4acf-a8c7-b3f137d132ed" },
  // Governança Tech (Downstream) incorporou o antigo Gestão de Conhecimento (Core, MCP, CGO) em 30/11/2026 (P-DUX-21).
  "governanca-tech": { name: "Governança Tech (Downstream)", linearProjectId: "8c7df1b6-e83c-42f9-a215-ebfcace3a131" },
};

export const BLOCKERS = {
  "anti-banking": [
    { tag: "externo", issue: "DUX-523", text: "Aguardando resposta da Hiperbanco — testando a API de feedback de abertura de conta." },
  ],
  "anti-sacado": [],
  decentral: [
    { tag: "interno", issue: "DUX-510", text: "Preço da saída antecipada via suporte — decisão pendente com o Lucas." },
    { tag: "interno", issue: "DUX-507", text: "Contrato da pool Hydration (ciclo de 60 dias com votação) — decisão pendente com o Lucas." },
    { tag: "interno", issue: "DUX-511", text: "Plano de lançamento da V3 alinhado com marketing — pendente com o Lucas." },
  ],
  "governanca-tech": [],
};

// Projeto "Upstream - Novos Projetos" (board Kanban da aba admin). Slug = sufixo da URL do projeto no Linear.
export const UPSTREAM = {
  projectSlug: "e6787a72646c",
  projectUrl: "https://linear.app/wearedux/project/upstream-novos-projetos-e6787a72646c",
  labelGroup: "Upstream",
};

export const ADMIN_DEFAULT = "lucashenning@wearedux.com";
export const ALLOWED_DOMAIN = "wearedux.com";
