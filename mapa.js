document.getElementById("ano-atual").textContent = new Date().getFullYear();

const MAPA_URL = "https://cdn.jsdelivr.net/npm/world-atlas@2/countries-110m.json";
const GEO_URL = "https://cdn.jsdelivr.net/npm/d3-geo@3/dist/d3-geo.min.js";

const caixa = document.getElementById("mapa");
const janela = document.getElementById("janela");
const corpo = document.getElementById("janela-corpo");
const carregando = document.getElementById("carregando");

// ===== Personagens do dados.js (ignora os de reserva) =====
const lista = [];
anos.forEach(a => a.personagens.forEach(p => {
  if (/^Personagem \d+$/.test(p.nome)) return;
  const m = (p.local || "").match(/\(([A-Z]{3})\)/);
  lista.push({ ...p, codigo: m ? m[1] : null });
}));
const porPais = {};
lista.forEach(p => { if (p.codigo) (porPais[p.codigo] = porPais[p.codigo] || []).push(p); });

// Nomes em português para os países que têm personagem
const nomePt = {
  THA: "Tailândia", KOR: "Coreia do Sul", USA: "Estados Unidos", PHL: "Filipinas",
  ESP: "Espanha", SGP: "Singapura", CHN: "China", BLZ: "Belize",
  PRK: "Coreia do Norte", BRA: "Brasil", CAN: "Canadá", BEL: "Bélgica"
};

// Carrega as ferramentas de projeção do d3 (mantém a biblioteca principal pequena)
function carregarGeo() {
  return new Promise((ok, erro) => {
    if (window.d3 && window.d3.geoNaturalEarth1) return ok();
    const s = document.createElement("script");
    s.src = GEO_URL;
    s.onload = ok;
    s.onerror = erro;
    document.head.appendChild(s);
  });
}

Promise.all([
  fetch(MAPA_URL).then(r => r.json()),
  carregarGeo()
]).then(([mundo]) => {
  carregando.hidden = true;
  desenhar(mundo);
}).catch(() => {
  carregando.textContent = "Não foi possível carregar o mapa. Verifique a internet e recarregue com Ctrl + F5.";
});

function desenhar(mundo) {
  const geojson = topojsonFeature(mundo);

  const largura = caixa.clientWidth || 800;
  const altura = caixa.clientHeight || 460;

  const svg = d3.select("#mapa").append("svg")
    .attr("viewBox", `0 0 ${largura} ${altura}`);

  svg.append("rect").attr("class", "oceano")
    .attr("width", largura).attr("height", altura);

  const g = svg.append("g");
  const projecao = d3.geoNaturalEarth1().fitSize([largura, altura], { type: "Sphere" });
  const caminho = d3.geoPath(projecao);

  g.selectAll("path")
    .data(geojson.features)
    .join("path")
    .attr("class", d => "pais" + (porPais[d.id] ? " tem" : ""))
    .attr("d", caminho)
    .on("click", (evento, d) => abrirJanela(d, caminho));

  // ===== Zoom e arrasto =====
  const zoom = d3.zoom()
    .scaleExtent([1, 12])
    .on("zoom", evento => {
      g.attr("transform", evento.transform);
      g.selectAll(".pais").attr("stroke-width", .5 / evento.transform.k);
      esconderJanela();
    });

  svg.call(zoom).on("dblclick.zoom", null);
  svg.on("mousedown", () => caixa.classList.add("arrastando"));
  svg.on("mouseup mouseleave", () => caixa.classList.remove("arrastando"));

  document.getElementById("mais").onclick = () => svg.transition().call(zoom.scaleBy, 1.6);
  document.getElementById("menos").onclick = () => svg.transition().call(zoom.scaleBy, 1 / 1.6);
  document.getElementById("reset").onclick = () => {
    svg.transition().call(zoom.transform, d3.zoomIdentity);
    esconderJanela();
  };
}

// Converte o TopoJSON em GeoJSON, sem depender da biblioteca topojson-client
function topojsonFeature(mundo) {
  const features = [];
  Object.values(mundo.objects).forEach(obj => {
    if (obj.type === "GeometryCollection") obj.geometries.forEach(x => features.push(paraFeature(mundo, x)));
  });
  return { type: "FeatureCollection", features };
}

function paraFeature(mundo, geo) {
  const anel = a => {
    const pontos = [];
    a.forEach(i => {
      const arco = i < 0 ? mundo.arcs[~i].slice().reverse() : mundo.arcs[i];
      arco.forEach(([x, y]) => pontos.push([
        x * mundo.transform.scale[0] + mundo.transform.translate[0],
        y * mundo.transform.scale[1] + mundo.transform.translate[1]
      ]));
    });
    return pontos;
  };
  const multi = geo.type === "MultiPolygon";
  const coords = multi ? geo.arcs.map(pol => pol.map(anel)) : geo.arcs.map(anel);
  return {
    type: "Feature",
    id: geo.id,
    properties: geo.properties || {},
    geometry: { type: multi ? "MultiPolygon" : "Polygon", coordinates: coords }
  };
}

// ===== Janela que abre ao lado do país =====
function abrirJanela(d, caminho) {
  const [cx, cy] = caminho.centroid(d);
  const nome = nomePt[d.id] || d.properties.name || "País";
  const gente = porPais[d.id] || [];

  let html = "<h3>" + nome + "</h3>";
  if (!gente.length) {
    html += '<p class="vazio">Sem nenhum personagem por enquanto</p>';
  } else {
    html += gente.map(p => {
      const foto = p.imagem
        ? `<img src="${p.imagem}" alt="${p.nome}" onerror="this.outerHTML='<div class=&quot;sem-foto&quot;>?</div>'">`
        : '<div class="sem-foto">?</div>';
      return `<div class="item">${foto}
        <div>
          <a href="personagem.html?id=${p.id}">${p.nome}</a>
          <span>${p.pai || ""}</span>
        </div>
      </div>`;
    }).join("");
  }
  html += '<button type="button" class="fechar" id="fechar-janela">✕</button>';
  corpo.innerHTML = html;

  // Posição do país na tela: o SVG usa viewBox, então converte para pixels reais
  const caixaRect = caixa.getBoundingClientRect();
  const svgRect = caixa.querySelector("svg").getBoundingClientRect();
  const escala = svgRect.width / caixa.querySelector("svg").viewBox.baseVal.width;
  const x = svgRect.left - caixaRect.left + cx * escala;
  const y = svgRect.top - caixaRect.top + cy * escala;

  janela.hidden = false;
  const larguraJ = janela.offsetWidth;
  const alturaJ = janela.offsetHeight;

  let esq, lado;
  if (x + 24 + larguraJ < caixaRect.width) { esq = x + 24; lado = "esq"; }
  else { esq = Math.max(6, x - larguraJ - 24); lado = "dir"; }

  let topo = Math.max(6, Math.min(y - 22, caixaRect.height - alturaJ - 6));

  janela.style.left = esq + "px";
  janela.style.top = topo + "px";
  janela.querySelector(".seta").className = "seta " + lado;

  document.getElementById("fechar-janela").onclick = esconderJanela;
}

function esconderJanela() { janela.hidden = true; }
