document.getElementById("ano-atual").textContent = new Date().getFullYear();

// Cole aqui o endereço do webhook do canal privado do Discord
const WEBHOOK = "https://discord.com/api/webhooks/1580000259034320906/LXJ28oPO4IEdofrsIUUvqbH0Gm-7MPaP9P1GCUbnQz-VUEnIEZL6a7UrHOA5WEUwuI7W";

const sortear = lista => lista[Math.floor(Math.random() * lista.length)];

// ===== Lista de personagens (vem do dados.js, ignora os "Personagem 12" de reserva) =====
const todos = [];
anos.forEach(a => a.personagens.forEach(p => {
  if (!/^Personagem \d+$/.test(p.nome)) todos.push(p);
}));

const selAlvo = document.getElementById("alvo");
selAlvo.innerHTML = '<option value="any">Qualquer um</option>';
todos.forEach((p, i) => {
  const o = document.createElement("option");
  o.value = i;
  o.textContent = p.nome;
  selAlvo.appendChild(o);
});

// ===== Lista de comunidades (vem do gerador-dados.js) =====
const comunidades = Object.keys(atividades);
const selCom = document.getElementById("comunidade");
selCom.innerHTML = '<option value="any">Qualquer um</option>';
comunidades.forEach(c => {
  const o = document.createElement("option");
  o.value = c;
  o.textContent = c;
  selCom.appendChild(o);
});

// ===== Botão de adicionar outro personagem =====
const outros = document.getElementById("outros");
document.getElementById("add").onclick = () => {
  const div = document.createElement("fieldset");
  div.className = "bloco-form extra";
  div.innerHTML = `
    <legend>Outro personagem</legend>
    <label>Player (código)<input class="o-player" required></label>
    <label>Nome do Personagem<input class="o-nome" required></label>
    <label>Gênero do Personagem
      <select class="o-genero"><option>Masculino</option><option>Feminino</option></select>
    </label>
    <button type="button" class="remover">Remover</button>`;
  div.querySelector(".remover").onclick = () => div.remove();
  outros.appendChild(div);
};

// ===== Gerar o turno =====
function juntar(nomes) {
  if (nomes.length === 1) return nomes[0];
  return nomes.slice(0, -1).join(", ") + " e " + nomes[nomes.length - 1];
}

const form = document.getElementById("form");
const resultado = document.getElementById("resultado");
const saidaTexto = document.getElementById("saida-texto");
const saidaAtividade = document.getElementById("saida-atividade");
const saidaPlayers = document.getElementById("saida-players");
const btnCopiar = document.getElementById("copiar");

form.addEventListener("submit", e => {
  e.preventDefault();

  // Visitante + personagens extras
  const pessoas = [{
    player: document.getElementById("player").value.trim(),
    nome: document.getElementById("nome").value.trim(),
    genero: document.getElementById("genero").value
  }];
  outros.querySelectorAll(".extra").forEach(d => pessoas.push({
    player: d.querySelector(".o-player").value.trim(),
    nome: d.querySelector(".o-nome").value.trim(),
    genero: d.querySelector(".o-genero").value
  }));

  // Sorteios
  const alvo = selAlvo.value === "any" ? sortear(todos) : todos[Number(selAlvo.value)];
  const comunidade = selCom.value === "any" ? sortear(comunidades) : selCom.value;
  const atividade = sortear(atividades[comunidade]);
  const sozinho = Math.random() < 0.5;

  // Concordância de gênero: o / a / os / as
  const plural = pessoas.length > 1;
  const todasFem = pessoas.every(p => p.genero === "Feminino");
  const suf = plural ? (todasFem ? "as" : "os") : (pessoas[0].genero === "Feminino" ? "a" : "o");

  let condicao;
  if (sozinho) {
    condicao = (plural ? "estão" : "está") + " sozinh" + suf + " e " + (plural ? "encontram" : "encontra");
  } else {
    condicao = (plural ? "estão" : "está") + " acompanhad" + suf + " de";
  }

  const frase = juntar(pessoas.map(p => p.nome)) + " " + condicao + " " + alvo.nome + " em " + comunidade;

  saidaTexto.textContent = frase;
  saidaAtividade.textContent = "Atividade: " + atividade;
  saidaPlayers.textContent = "Player: " + pessoas.map(p => p.player + " (" + p.nome + ")").join(" · ");
  btnCopiar.textContent = "Copiar";
  resultado.hidden = false;
  resultado.scrollIntoView({ behavior: "smooth", block: "nearest" });

  // Registro no Discord (não interrompe nada se falhar)
  if (WEBHOOK.startsWith("https://discord.com/api/webhooks/")) {
    const resumo = pessoas.map(p => p.player + " (" + p.nome + ")").join(" · ");
    const texto = "**Novo turno gerado**\n" +
      "Personagem(ns): " + pessoas.map(p => p.nome).join(", ") + "\n" +
      "Player(s): " + resumo + "\n" +
      "Turnando: " + alvo.nome + "\n" +
      "Comunidade: " + comunidade + "\n" +
      "Atividade: " + atividade + "\n" +
      "Frase: " + frase;
    fetch(WEBHOOK, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content: texto.slice(0, 1900) })
    }).catch(() => {});
  }
});

btnCopiar.onclick = () => {
  const texto = saidaTexto.textContent + "\n" + saidaAtividade.textContent;
  navigator.clipboard.writeText(texto).then(() => { btnCopiar.textContent = "Copiado!"; });
};
