document.getElementById("ano-atual").textContent = new Date().getFullYear();

const MAPA_URL = "https://cdn.jsdelivr.net/npm/world-atlas@2/countries-110m.json";
const GEO_URL = "https://cdn.jsdelivr.net/npm/d3-geo@3/dist/d3-geo.min.js";

const caixa = document.getElementById("mapa");
const janela = document.getElementById("janela");
const corpo = document.getElementById("janela-corpo");
const carregando = document.getElementById("carregando");

// O mapa identifica cada país por um código numérico; as fichas usam o de 3 letras.
const iso3 = {
  "032": "ARG", "036": "AUS", "040": "AUT", "056": "BEL", "076": "BRA",
  "124": "CAN", "152": "CHL", "156": "CHN", "170": "COL", "180": "COD",
  "208": "DNK", "214": "DOM", "218": "ECU", "818": "EGY", "724": "ESP",
  "246": "FIN", "250": "FRA", "826": "GBR", "276": "DEU", "300": "GRC",
  "320": "GTM", "328": "GUY", "340": "HND", "348": "HUN", "356": "IND",
  "360": "IDN", "372": "IRL", "364": "IRN", "368": "IRQ", "376": "ISR",
  "380": "ITA", "388": "JAM", "392": "JPN", "410": "KOR", "408": "PRK",
  "414": "KWT", "422": "LBN", "440": "LTU", "442": "LUX", "484": "MEX",
  "458": "MYS", "566": "NGA", "528": "NLD", "578": "NOR", "554": "NZL",
  "512": "OMN", "586": "PAK", "591": "PAN", "600": "PRY", "604": "PER",
  "608": "PHL", "616": "POL", "620": "PRT", "630": "PRI", "642": "ROU",
  "643": "RUS", "682": "SAU", "702": "SGP", "705": "SVN", "703": "SVK",
  "710": "ZAF", "752": "SWE", "756": "CHE", "764": "THA", "792": "TUR",
  "158": "TWN", "804": "UKR", "840": "USA", "858": "URY", "862": "VEN",
  "704": "VNM", "084": "BLZ", "275": "PSE", "700": "PSE"
};

// Nomes em português. Se quiser mais, acrescente linhas como DEU: "Alemanha",
const nomePt = {
  THA: "Tailândia", KOR: "Coreia do Sul", PRK: "Coreia do Norte",
  USA: "Estados Unidos", PHL: "Filipinas", ESP: "Espanha",
  SGP: "Singapura", CHN: "China", BLZ: "Belize", BRA: "Brasil",
  CAN: "Canadá", BEL: "Bélgica"
};

// ===== Personagens do dados.js (ignora os de reserva) =====
const lista = [];
anos.forEach(a => a.personagens.forEach(p => {
  if (/^Personagem \d+$/.test(p.nome)) return;
  const m = (p.local || "").match(/\(([A-Za-z]{3})\)/);
  lista.push({ ...p, codigo: m ? m[1].toUpperCase() : null });
}));
const porPais = {};
lista.forEach(p => { if (p.codigo) (porPais[p.codigo] = porPais[p.codigo] || []).push(p); });

function codigoDe(d) {
  const bruto = (d.id || d.properties.id || "").toString();
  const chave = bruto.padStart(3, "0");
  return iso3[chave] || null;
}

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
  const geojson = topojson.feature(mundo, mundo.objects.countries);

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
    .attr("class", d => "pais" + (porPais[codigoDe(d)] ? " tem" : ""))
    .attr("d", caminho)
    .on("click", (evento, d) => abrirJanela(evento, d, caminho));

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

// ===== Janela que abre ao lado do país =====
function abrirJanela(evento, d, caminho) {
  const [cx, cy] = caminho.centroid(d);
  const codigo = codigoDe(d);
  const nome = nomePt[codigo] || d.properties.name || "País";
  const gente = porPais[codigo] || [];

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

  // Converte a posição do país para pixels reais da tela
  const caixaRect = caixa.getBoundingClientRect();
  const svgEl = caixa.querySelector("svg");
  const svgRect = svgEl.getBoundingClientRect();
  const vb = svgEl.viewBox.baseVal;
  const escala = vb && vb.width ? svgRect.width / vb.width : 1;
  const transformacao = d3.zoomTransform(svgEl);
  const px = transformacao.applyX(cx) * escala;
  const py = transformacao.applyY(cy) * escala;

  const x = svgRect.left - caixaRect.left + px;
  const y = svgRect.top - caixaRect.top + py;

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
