/**
 * SISTEMA MESTRE DE DASHBOARD - PIC UVA
 * Responsável por ler o arquivo 'eletropostos.json' e renderizar a interface
 */

// Estado global da aplicação para controle de filtros e renderização
const state = {
  allPoints: [], // Armazena todos os 412 pontos originais do JSON
  filteredPoints: [], // Armazena apenas os pontos após a aplicação dos filtros
  map: null,
  markersLayer: null,
  charts: {}, // Guarda instâncias do Chart.js para permitir updates
};

// Dicionário de elementos do HTML fornecidos pelo seu amigo para manipulação via JS
const elements = {
  appShell: document.getElementById("appShell"),
  authShell: document.getElementById("authShell"),
  searchInput: document.getElementById("searchInput"),
  regionSelect: document.getElementById("regionSelect"),
  zoneSelect: document.getElementById("zoneSelect"),
  accessSelect: document.getElementById("accessSelect"),
  typeSelect: document.getElementById("typeSelect"),
  themeToggle: document.getElementById("themeToggle"),
  resetFilters: document.getElementById("resetFilters"),
  showRioStations: document.getElementById("showRioStations"),
  fitMap: document.getElementById("fitMap"),
  results: document.getElementById("results"),
  resultsCount: document.getElementById("resultsCount"),
  status: document.getElementById("status"),

  // Alvos dos Cards de Estatísticas superiores
  statTotal: document.querySelector("[data-stat='total']"),
  statConnectors: document.querySelector("[data-stat='connectors']"),
  statZones: document.querySelector("[data-stat='zones']"),
  statPublic: document.querySelector("[data-stat='public']"),

  // Elementos de Metadados dos Gráficos
  zoneMeta: document.getElementById("zoneMeta"),
  typeMeta: document.getElementById("typeMeta"),
  accessMeta: document.getElementById("accessMeta"),
  bairroMeta: document.getElementById("bairroMeta"),
};

// Paleta de cores oficial
const CoresPainel = [
  "#ff6b4a",
  "#2a9d8f",
  "#f4b860",
  "#56c1b2",
  "#ff7b5b",
  "#6b7c93",
];

// Inicialização assim que a página é carregada
document.addEventListener("DOMContentLoaded", () => {
  configurarLayoutInicial();
  configurarTheme();
  initMap();
  configurarEventos();
  carregarDadosJson();
});

function configurarLayoutInicial() {
  if (elements.authShell) elements.authShell.classList.add("hidden");
  if (elements.appShell) elements.appShell.classList.remove("hidden");
  if (elements.status)
    elements.status.textContent = "Painel local conectado com sucesso.";
}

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
  elements.searchInput.addEventListener("input", aplicarFiltros);
  elements.regionSelect.addEventListener("change", aplicarFiltros);
  elements.zoneSelect.addEventListener("change", aplicarFiltros);
  elements.accessSelect.addEventListener("change", aplicarFiltros);
  elements.typeSelect.addEventListener("change", aplicarFiltros);

  if (elements.resetFilters)
    elements.resetFilters.addEventListener("click", restaurarFiltros);
  if (elements.showRioStations)
    elements.showRioStations.addEventListener("click", restaurarFiltros);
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
    if (!resposta.ok)
      throw new Error("Não foi possível carregar o arquivo JSON.");

    state.allPoints = await resposta.json();
    state.filteredPoints = [...state.allPoints];

    popularDropdowns();
    atualizarPainelGeral();
  } catch (erro) {
    console.error("Erro ao processar JSON:", erro);
    if (elements.status)
      elements.status.textContent = "Erro ao carregar banco de dados JSON.";
  }
}

function popularDropdowns() {
  const regioes = new Set();
  const acessos = new Set();
  const carregamentos = new Set();

  state.allPoints.forEach((p) => {
    if (p.Regiao_Sistema) regioes.add(p.Regiao_Sistema);
    if (p.Acesso) acessos.add(p.Acesso);
    if (p["Tipo de Carregamento do Eletroposto"]) {
      carregamentos.add(p["Tipo de Carregamento do Eletroposto"]);
    }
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
  preencherSelect(elements.accessSelect, acessos);
  preencherSelect(elements.typeSelect, carregamentos);

  const cidades = new Set(
    state.allPoints.map((p) => p.Município || "Rio de Janeiro"),
  );
  preencherSelect(elements.zoneSelect, cidades);
}

function aplicarFiltros() {
  const textoBusca = elements.searchInput.value.toLowerCase().trim();
  const regiaoSel = elements.regionSelect.value;
  const cidadeSel = elements.zoneSelect.value;
  const acessoSel = elements.accessSelect.value;
  const tipoSel = elements.typeSelect.value;

  state.filteredPoints = state.allPoints.filter((p) => {
    const matchTexto =
      !textoBusca ||
      String(p.Nome).toLowerCase().includes(textoBusca) ||
      String(p.Endereço).toLowerCase().includes(textoBusca) ||
      String(p.Bairro).toLowerCase().includes(textoBusca);

    const matchRegiao = regiaoSel === "all" || p.Regiao_Sistema === regiaoSel;
    const matchCidade =
      cidadeSel === "all" || (p.Município || "Rio de Janeiro") === cidadeSel;
    const matchAcesso = acessoSel === "all" || p.Acesso === acessoSel;
    const matchTipo =
      tipoSel === "all" || p["Tipo de Carregamento do Eletroposto"] === tipoSel;

    return matchTexto && matchRegiao && matchCidade && matchAcesso && matchTipo;
  });

  atualizarPainelGeral();
}

function restaurarFiltros() {
  elements.searchInput.value = "";
  elements.regionSelect.value = "all";
  elements.zoneSelect.value = "all";
  elements.accessSelect.value = "all";
  elements.typeSelect.value = "all";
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
  elements.statTotal.textContent = state.filteredPoints.length;

  const conectores = state.filteredPoints.reduce(
    (sum, p) => sum + (Number(p["Qde."]) || 1),
    0,
  );
  elements.statConnectors.textContent = conectores;

  const cidadesDistintas = new Set(
    state.filteredPoints.map((p) => p.Município || "Rio de Janeiro"),
  );
  elements.statZones.textContent = cidadesDistintas.size;

  const publicos = state.filteredPoints.filter(
    (p) =>
      String(p.Acesso).toLowerCase().includes("púb") ||
      !p.Acesso ||
      String(p.Acesso) === "",
  ).length;
  elements.statPublic.textContent = publicos;
}

function renderizarMapaPontos() {
  state.markersLayer.clearLayers();

  state.filteredPoints.forEach((p) => {
    const lat = Number(p.Latitude_Decimal);
    const lng = Number(p.Longitude_Decimal);

    if (lat && lng) {
      const marker = L.marker([lat, lng]);

      // ADAPTAÇÃO DO BALLOON DO MAPA: Se o nome estiver vazio, exibe o padrão "Eletroposto - Bairro"
      let nomePopup = p.Nome;
      if (!nomePopup || nomePopup.trim() === "") {
        nomePopup = p.Bairro
          ? `Eletroposto - ${p.Bairro}`
          : `Eletroposto - ${p.Município || "RJ"}`;
      }

      const popupHtml = `
                <div style="font-family: sans-serif; font-size: 13px;">
                    <strong style="color: #ff6b4a;">${nomePopup}</strong><br>
                    <span style="color:#566067; font-size:11px;">${p.Endereço}</span><br><br>
                    <b>Tomadas:</b> ${p["Qde."]} conectores<br>
                    <b>Padrão:</b> ${p["Tipo de Carregamento do Eletroposto"]}<br>
                    <b>Fonte:</b> ${p.Regiao_Sistema}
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
      '<div class="empty-state">Nenhum eletroposto corresponde aos filtros selecionados.</div>';
    return;
  }

  state.filteredPoints.forEach((p) => {
    // ADAPTAÇÃO DO CARD LATERAL: Se o nome estiver em branco, replica o visual estético do seu amigo
    let tituloCard = p.Nome;
    if (!tituloCard || tituloCard.trim() === "") {
      tituloCard = p.Bairro
        ? `Eletroposto - ${p.Bairro}`
        : `Eletroposto - ${p.Município || "RJ"}`;
    }

    const card = document.createElement("article");
    card.className = "result-card";
    card.innerHTML = `
            <div class="result-title">${tituloCard}</div>
            <div class="result-meta">${p.Endereço || "Endereço não informado"}</div>
            <div class="tag-row">
                <span class="tag accent">${p.Regiao_Sistema}</span>
                <span class="tag warn">${p["Qde."]} Conectores</span>
                <span class="tag">${p["Tipo de Carregamento do Eletroposto"]}</span>
            </div>
        `;
    card.style.cursor = "pointer";
    card.addEventListener("click", () => {
      if (p.Latitude_Decimal && p.Longitude_Decimal) {
        state.map.setView([p.Latitude_Decimal, p.Longitude_Decimal], 15);
        const mapDiv = document.getElementById("mapa");
        if (mapDiv) mapDiv.scrollIntoView({ behavior: "smooth" });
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
        {
          data: valores,
          backgroundColor: CoresPainel,
          borderWidth: 1,
        },
      ],
    },
    options: {
      maintainAspectRatio: false,
      plugins: { legend: { display: tipo === "doughnut" } },
      scales: tipo === "bar" ? { y: { beginAtZero: true } } : {},
    },
  });

  if (metaElement) {
    metaElement.textContent = `${chaves.length} categorias mapeadas`;
  }
}

function renderizarGraficosDashboard() {
  if (!window.Chart) return;

  const agruparContagem = (propriedade) => {
    const contagem = {};
    state.filteredPoints.forEach((p) => {
      let valor = p[propriedade] || "Não Informado";
      if (valor === "") valor = "Não Informado";
      contagem[valor] = (contagem[valor] || 0) + 1;
    });
    const ordenado = Object.entries(contagem)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);
    return {
      chaves: ordenado.map((x) => x[0]),
      valores: ordenado.map((x) => x[1]),
    };
  };

  const gRegiao = agruparContagem("Regiao_Sistema");
  renderCientistaChart(
    "zoneChart",
    "bar",
    gRegiao.chaves,
    gRegiao.valores,
    elements.zoneMeta,
  );

  const gTipo = agruparContagem("Tipo de Carregamento do Eletroposto");
  renderCientistaChart(
    "typeChart",
    "doughnut",
    gTipo.chaves,
    gTipo.valores,
    elements.typeMeta,
  );

  const gAcesso = agruparContagem("Acesso");
  renderCientistaChart(
    "accessChart",
    "doughnut",
    gAcesso.chaves,
    gAcesso.valores,
    elements.accessMeta,
  );

  const contagemCidades = {};
  state.filteredPoints.forEach((p) => {
    let cidade = p.Município || "Rio de Janeiro";
    if (cidade === "") cidade = "Rio de Janeiro";
    contagemCidades[cidade] = (contagemCidades[cidade] || 0) + 1;
  });
  const ordenadoCidades = Object.entries(contagemCidades)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6);

  renderCientistaChart(
    "bairroChart",
    "bar",
    ordenadoCidades.map((x) => x[0]),
    ordenadoCidades.map((x) => x[1]),
    elements.bairroMeta,
  );
}

function focarMapaGeral() {
  if (state.markersLayer && state.markersLayer.getLayers().length > 0) {
    const bounds = L.featureGroup(state.markersLayer.getLayers()).getBounds();
    state.map.fitBounds(bounds.pad(0.1));
  }
}
