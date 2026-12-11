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

// OKRs do Painel (aba Atual): projetos do Linear que recebem o bloco de OKRs (chave do card → id do projeto).
// As iniciativas ligadas a esses projetos viram os OKRs; ver lib/okr.js.
export const OKR_PROJECTS = {
  sacado: "37062b7b-23d9-4724-af18-54bbe6b8720d",
  decentral: "c070788d-b8fe-4acf-a8c7-b3f137d132ed",
  adsense: "d4e1b5da-3a22-4f37-a687-85d023d4abe0",
  cedente: "4729a6b2-7d3d-412f-8107-39c35f00c83f",
  governanca: "8c7df1b6-e83c-42f9-a215-ebfcace3a131", // Governança Tech (Downstream), P-DUX-21
};
// Nome curto e unidade exibidos ao lado do Total, por iniciativa (id do Linear). Sem entrada: nome sem o prefixo do projeto.
export const OKR_UNITS = {
  "dda65f47-2cd9-456c-a9bf-2f65077dbf94": { name: "Lançar o piloto", unit: "piloto no ar" },   // I-1
  "435ba8c4-c681-4b1b-bbc5-290160c7de6d": { unit: "operações" },                                // I-2
  "88032803-107e-445f-bcb8-b15064e30a7d": { unit: "integração no ar" },                         // I-3
  "fa27fa1e-1ac9-4163-92ec-f7490732d0b5": { unit: "parceiro" },                                 // I-4
  "6c76394d-fed4-4c11-8417-f77ee9f36ef6": { unit: "(70% de US$ 2,01 mi da V2)" },               // I-5: meta = 70% da base
  "1e414bd5-dc47-4c31-887e-41abdd97f912": { unit: "operação" },                                 // I-6
  "d67152ab-185b-437c-9c42-ad9926c91fb5": { unit: "contrato" },                                 // I-7
  "d1944f96-04fc-43e0-b094-9b26466572d0": { unit: "operações" },                                // I-8 (Risco Cedente)
  "7fafc41a-6634-447b-8f70-48e848e5f4a0": { unit: "ferramentas" },                              // I-10 (Governança)
  "cfd957ef-b8b6-43b3-8458-23984bcbeabd": { unit: "entregas" },                                 // I-11 (Governança)
  "7eff2465-9994-4b33-813e-d474fbb17162": { unit: "entregas" },                                 // I-12 (Governança)
  "e235596e-d041-4cb4-96ce-674678f2beb6": { unit: "serviços" },                                 // I-13 (Governança)
  "cc628e9f-a7d3-4d46-bd6a-296119790e99": { name: "Abrir a conta da NWB na Vindux", unit: "%" }, // I-14 (AdSense)
};

// Projeto "Upstream - Novos Projetos" (board Kanban da aba admin). Slug = sufixo da URL do projeto no Linear.
export const UPSTREAM = {
  projectSlug: "e6787a72646c",
  projectUrl: "https://linear.app/wearedux/project/upstream-novos-projetos-e6787a72646c",
  labelGroup: "Upstream",
};

export const ADMIN_DEFAULT = "lucashenning@wearedux.com";
export const ALLOWED_DOMAIN = "wearedux.com";
