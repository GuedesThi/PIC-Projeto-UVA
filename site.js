/**
 * SISTEMA MESTRE DE DASHBOARD - PIC UVA
 * Responsável por ler o arquivo 'eletropostos.json' e renderizar a interface
 */

const state = {
  allPoints: [],
  filteredPoints: [],
  topBairrosRj: [],
  map: null,
  markersLayer: null,
  charts: {},
};

const elements = {
  appShell: document.getElementById("appShell"),
  searchInput: document.getElementById("searchInput"),
  regionSelect: document.getElementById("regionSelect"),
  zoneSelect: document.getElementById("zoneSelect"),
  themeToggle: document.getElementById("themeToggle"),
  resetFilters: document.getElementById("resetFilters"),
  fitMap: document.getElementById("fitMap"),
  results: document.getElementById("results"),
  resultsCount: document.getElementById("resultsCount"),
  status: document.getElementById("status"),

  statTotal: document.querySelector("[data-stat='total']"),
  statConnectors: document.querySelector("[data-stat='connectors']"),
  statZones: document.querySelector("[data-stat='zones']"),

  zoneMeta: document.getElementById("zoneMeta"),
  bairroMeta: document.getElementById("bairroMeta"),
};

const CoresPainel = [
  "#ff6b4a",
  "#2a9d8f",
  "#f4b860",
  "#56c1b2",
  "#ff7b5b",
  "#6b7c93",
  "#e76f51",
  "#264653",
];

document.addEventListener("DOMContentLoaded", () => {
  if (elements.status)
    elements.status.textContent = "Painel local conectado com sucesso.";
  configurarTheme();
  initMap();
  configurarEventos();
  carregarDadosJson();
});

function configurarTheme() {
  document.body.dataset.theme = "light";
  if (elements.themeToggle) {
    elements.themeToggle.addEventListener("click", () => {
      const atual = document.body.dataset.theme || "light";
      const novo = atual === "dark" ? "light" : "dark";
      document.body.dataset.theme = novo;
      elements.themeToggle.textContent =
        novo === "dark" ? "Modo claro" : "Modo escuro";
    });
  }
}

function configurarEventos() {
  if (elements.searchInput)
    elements.searchInput.addEventListener("input", aplicarFiltros);
  if (elements.regionSelect)
    elements.regionSelect.addEventListener("change", aplicarFiltros);
  if (elements.zoneSelect)
    elements.zoneSelect.addEventListener("change", aplicarFiltros);

  if (elements.resetFilters)
    elements.resetFilters.addEventListener("click", restaurarFiltros);
  if (elements.fitMap)
    elements.fitMap.addEventListener("click", focarMapaGeral);
}

function initMap() {
  state.map = L.map("map", { zoomControl: true }).setView([-22.91, -43.2], 9);
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution: "&copy; OpenStreetMap contributors",
  }).addTo(state.map);
  state.markersLayer = L.layerGroup().addTo(state.map);
}

async function carregarDadosJson() {
  try {
    const resposta = await fetch("eletropostos.json");
    if (!resposta.ok) throw new Error("Falha ao abrir eletropostos.json");

    const dadosJson = await resposta.json();

    // Suporta tanto o formato direto de array quanto a estrutura de objeto com nó top_bairros_rj
    if (Array.isArray(dadosJson)) {
      state.allPoints = dadosJson;
      state.topBairrosRj = [];
    } else {
      state.allPoints = dadosJson.eletropostos || [];
      state.topBairrosRj = dadosJson.top_bairros_rj || [];
    }

    state.filteredPoints = [...state.allPoints];
    popularDropdowns();
    atualizarPainelGeral();
  } catch (erro) {
    console.error(erro);
    if (elements.status)
      elements.status.textContent = "Erro ao carregar banco de dados JSON.";
  }
}

function popularDropdowns() {
  const regioes = new Set();
  const cidades = new Set();

  state.allPoints.forEach((p) => {
    let regOficial =
      p.Regiao_Oficial || p["Região de Governo"] || p.Regiao_Sistema;
    if (regOficial) regioes.add(regOficial);

    let mun = p.Município
      ? String(p.Município).trim().toUpperCase()
      : "RIO DE JANEIRO";
    if (mun === "") mun = "RIO DE JANEIRO";
    cidades.add(mun);
  });

  const preencherSelect = (selectElement, conjuntoItens) => {
    if (!selectElement) return;
    selectElement.innerHTML = '<option value="all">Todos</option>';
    Array.from(conjuntoItens)
      .sort()
      .forEach((item) => {
        const opt = document.createElement("option");
        opt.value = item;
        opt.textContent = item;
        selectElement.appendChild(opt);
      });
  };

  preencherSelect(elements.regionSelect, regioes);
  preencherSelect(elements.zoneSelect, cidades);
}

function aplicarFiltros() {
  const textoBusca = elements.searchInput.value.toLowerCase().trim();
  const regiaoSel = elements.regionSelect.value;
  const cidadeSel = elements.zoneSelect.value;

  state.filteredPoints = state.allPoints.filter((p) => {
    const matchTexto =
      !textoBusca ||
      String(p.Nome).toLowerCase().includes(textoBusca) ||
      String(p.Endereço).toLowerCase().includes(textoBusca) ||
      String(p.Bairro).toLowerCase().includes(textoBusca);

    let regPonto =
      p.Regiao_Oficial || p["Região de Governo"] || p.Regiao_Sistema;
    const matchRegiao = regiaoSel === "all" || regPonto === regiaoSel;

    let munPonto = p.Município
      ? String(p.Município).trim().toUpperCase()
      : "RIO DE JANEIRO";
    if (munPonto === "") munPonto = "RIO DE JANEIRO";
    const matchCidade = cidadeSel === "all" || munPonto === cidadeSel;

    return matchTexto && matchRegiao && matchCidade;
  });

  atualizarPainelGeral();
}

function restaurarFiltros() {
  if (elements.searchInput) elements.searchInput.value = "";
  if (elements.regionSelect) elements.regionSelect.value = "all";
  if (elements.zoneSelect) elements.zoneSelect.value = "all";
  state.filteredPoints = [...state.allPoints];
  atualizarPainelGeral();
}

function atualizarPainelGeral() {
  renderizarCardsMetricas();
  renderizarMapaPontos();
  renderizarListaResultados();
  renderizarGraficosDashboard();
}

function renderizarCardsMetricas() {
  if (elements.statTotal)
    elements.statTotal.textContent = state.filteredPoints.length;

  const conectores = state.filteredPoints.reduce(
    (sum, p) => sum + (Number(p["Qde."]) || 1),
    0,
  );
  if (elements.statConnectors) elements.statConnectors.textContent = conectores;

  const cidadesDistintas = new Set(
    state.filteredPoints.map((p) => {
      let m = p.Município
        ? String(p.Município).trim().toUpperCase()
        : "RIO DE JANEIRO";
      return m === "" ? "RIO DE JANEIRO" : m;
    }),
  );
  if (elements.statZones)
    elements.statZones.textContent = cidadesDistintas.size;
}

function renderizarMapaPontos() {
  state.markersLayer.clearLayers();
  state.filteredPoints.forEach((p) => {
    const lat = Number(p.Latitude_Decimal);
    const lng = Number(p.Longitude_Decimal);
    if (lat && lng) {
      const marker = L.marker([lat, lng]);
      let nomePopup = p.Nome;
      if (!nomePopup || nomePopup.trim() === "") {
        nomePopup = p.Bairro
          ? `Eletroposto - ${p.Bairro}`
          : `Eletroposto - ${p.Município || "RJ"}`;
      }

      let regExibicao =
        p.Regiao_Oficial || p["Região de Governo"] || "Região Metropolitana";

      const popupHtml = `
                <div style="font-family: sans-serif; font-size: 13px;">
                    <strong style="color: #ff6b4a;">${nomePopup}</strong><br>
                    <span style="color:#566067; font-size:11px;">${p.Endereço}</span><br><br>
                    <b>Conectores:</b> ${p["Qde."]} ponto(s)<br>
                    <b>Região de Governo:</b> ${regExibicao}<br>
                    <b>Sub-região:</b> ${p.Subregiao_Oficial || p.Regiao_Sistema}
                </div>
            `;
      marker.bindPopup(popupHtml);
      state.markersLayer.addLayer(marker);
    }
  });
}

function renderizarListaResultados() {
  elements.results.innerHTML = "";
  elements.resultsCount.textContent = `${state.filteredPoints.length} encontrados`;
  if (state.filteredPoints.length === 0) {
    elements.results.innerHTML =
      '<div class="empty-state">Nenhum eletroposto encontrado.</div>';
    return;
  }
  state.filteredPoints.forEach((p) => {
    let tituloCard = p.Nome;
    if (!tituloCard || tituloCard.trim() === "") {
      tituloCard = p.Bairro
        ? `Eletroposto - ${p.Bairro}`
        : `Eletroposto - ${p.Município || "RJ"}`;
    }

    const tagSubregiao = p.Subregiao_Oficial || p.Regiao_Sistema;

    const card = document.createElement("article");
    card.className = "result-card";
    card.innerHTML = `
            <div class="result-title">${tituloCard}</div>
            <div class="result-meta">${p.Endereço || "Endereço não informado"}</div>
            <div class="tag-row">
                <span class="tag accent">${tagSubregiao}</span>
                <span class="tag warn">${p.Município || "RJ"}</span>
            </div>
        `;
    card.style.cursor = "pointer";
    card.addEventListener("click", () => {
      if (p.Latitude_Decimal && p.Longitude_Decimal) {
        state.map.setView([p.Latitude_Decimal, p.Longitude_Decimal], 15);
      }
    });
    elements.results.appendChild(card);
  });
}

function renderCientistaChart(canvasId, tipo, chaves, valores, metaElement) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (state.charts[canvasId]) {
    state.charts[canvasId].destroy();
  }
  state.charts[canvasId] = new Chart(ctx, {
    type: tipo,
    data: {
      labels: chaves,
      datasets: [
        { data: valores, backgroundColor: CoresPainel, borderWidth: 1 },
      ],
    },
    options: {
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: tipo === "bar" ? { y: { beginAtZero: true } } : {},
    },
  });
  if (metaElement)
    metaElement.textContent = `${chaves.length} categorias mapeadas`;
}

function renderizarGraficosDashboard() {
  if (!window.Chart) return;

  // 1. Gráfico: Postos por Região de Governo (Região Metropolitana: 364, Baixadas Litorâneas: 55, etc.)
  const contagemRegiao = {};
  state.filteredPoints.forEach((p) => {
    let valor = p.Regiao_Oficial || p["Região de Governo"] || "Não Informado";
    contagemRegiao[valor] = (contagemRegiao[valor] || 0) + 1;
  });

  const ordRegiao = Object.entries(contagemRegiao)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8);

  renderCientistaChart(
    "zoneChart",
    "bar",
    ordRegiao.map((x) => x[0]),
    ordRegiao.map((x) => x[1]),
    elements.zoneMeta,
  );

  // 2. Gráfico: Top Bairros Oficiais da Capital (Aba Bairros RJ)
  let chavesBairros = [];
  let valoresBairros = [];

  if (state.topBairrosRj && state.topBairrosRj.length > 0) {
    // Usa os dados oficiais consolidados da aba Bairros RJ
    const sliceBairros = state.topBairrosRj.slice(0, 8);
    chavesBairros = sliceBairros.map((b) => b.bairro);
    valoresBairros = sliceBairros.map((b) => b.qtd);
  } else {
    // Fallback dinâmico filtrando apenas postos do município do Rio de Janeiro
    const contagemBairros = {};
    state.filteredPoints.forEach((p) => {
      let mun = p.Município ? String(p.Município).trim().toUpperCase() : "";
      if (mun === "RIO DE JANEIRO") {
        let bairro = p.Bairro ? String(p.Bairro).trim() : "";
        if (bairro && bairro !== "None" && bairro !== "total") {
          contagemBairros[bairro] = (contagemBairros[bairro] || 0) + 1;
        }
      }
    });

    const ordBairros = Object.entries(contagemBairros)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8);

    chavesBairros = ordBairros.map((x) => x[0]);
    valoresBairros = ordBairros.map((x) => x[1]);
  }

  renderCientistaChart(
    "bairroChart",
    "bar",
    chavesBairros,
    valoresBairros,
    elements.bairroMeta,
  );
}

function focarMapaGeral() {
  if (state.markersLayer && state.markersLayer.getLayers().length > 0) {
    const bounds = L.featureGroup(state.markersLayer.getLayers()).getBounds();
    state.map.fitBounds(bounds.pad(0.1));
  }
}
