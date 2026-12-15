// explorar.js — busca e filtros das histórias (livros fixos + publicadas de todas as contas)
// Os livros fixos ficam em livros-padrao.js; o catálogo vem de livros.js (Readeriso.catalogo).

// Mesmos gêneros do editor (sem "Yaoi")
const GENEROS = [
  "Fantasia", "Aventura", "Romance", "Ficção científica",
  "Terror", "Drama", "Comédia", "Mistério", "Outro"
];

// Remove acentos e deixa minúsculo, para a busca ignorar maiúsculas/acentos
function normalizar(texto) {
  return String(texto).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}

document.addEventListener("DOMContentLoaded", () => {
  const R = window.Readeriso;
  const escapar = R.escaparHTML;

  // Livros publicados por qualquer conta (inclui os fixos)
  const historias = R.catalogo();

  const campo = document.getElementById("campoBusca");
  const form = document.getElementById("formBusca");
  const filtros = document.getElementById("filtrosGenero");
  const filtrosStatus = document.getElementById("filtrosStatus");
  const filtrosAtivos = document.getElementById("filtrosAtivos");
  const lista = document.getElementById("listaHistorias");
  const semResultado = document.getElementById("semResultado");
  const titulo = document.getElementById("tituloHistorias");
  const descricao = document.getElementById("descricaoHistorias");
  const classificacao = document.getElementById("classificacaoHistorias");

  const generosAtivos = new Set();
  const statusAtivos = new Set();
  const historiasUnicas = [...new Map(historias.map(historia => [String(historia.id), historia])).values()];

  // Monta o HTML de um card de história
  function criarCard(h) {
    let selo = "";
    if (h.demo) selo = `<span class="aviso-demo">Obra demonstrativa</span>`;
    else if (h.propria) selo = `<span class="aviso-demo selo-obra">Sua obra</span>`;
    const statusTexto = h.status === "concluida" ? "Concluída" : "Em andamento";

    // Só o autor vê as estatísticas do próprio livro
    const stats = h.propria ? `<p class="stats-livro">${R.textoEstatisticas(h.id)}</p>` : "";

    return `
      <article class="card-historia">
        <a class="capa-historia${h.capa ? "" : " sem-capa"}" href="${escapar(h.link)}" aria-label="Ler ${escapar(h.titulo)}">
          ${h.capa ? `<img src="${escapar(h.capa)}" alt="Capa de ${escapar(h.titulo)}" loading="lazy">` : "▧"}
        </a>
        <p class="genero">${escapar(h.genero.toUpperCase())}</p>
        <p class="status-obra">${statusTexto}</p>
        <h3><a href="${escapar(h.link)}">${escapar(h.titulo)}</a></h3>
        <p class="descricao-historia">${escapar(h.descricao)}</p>
        <p class="autor-historia">Escrito por <a href="perfil.html?usuario=${encodeURIComponent(h.autorRef)}">${escapar(h.autor)}</a></p>
        ${stats}
        ${selo}
      </article>
    `;
  }

  // ===== Filtros de gênero =====
  const generos = GENEROS;

  filtros.innerHTML = generos.map(g => `
    <button type="button" class="filtro" data-genero="${escapar(g)}" aria-pressed="false">
      ${escapar(g)}
    </button>
  `).join("");

  filtros.addEventListener("click", e => {
    const botao = e.target.closest(".filtro");
    if (!botao) return;

    if (generosAtivos.has(botao.dataset.genero)) generosAtivos.delete(botao.dataset.genero);
    else generosAtivos.add(botao.dataset.genero);
    botao.classList.toggle("ativo", generosAtivos.has(botao.dataset.genero));
    botao.setAttribute("aria-pressed", String(generosAtivos.has(botao.dataset.genero)));
    renderizar();
  });

  filtrosStatus.addEventListener("click", e => {
    const botao = e.target.closest("[data-status]");
    if (!botao) return;
    if (statusAtivos.has(botao.dataset.status)) statusAtivos.delete(botao.dataset.status);
    else statusAtivos.add(botao.dataset.status);
    botao.classList.toggle("ativo", statusAtivos.has(botao.dataset.status));
    botao.setAttribute("aria-pressed", String(statusAtivos.has(botao.dataset.status)));
    renderizar();
  });

  filtrosAtivos.addEventListener("click", e => {
    const botao = e.target.closest("[data-remover-tipo]");
    if (!botao) return;
    const { removerTipo, removerValor } = botao.dataset;
    if (removerTipo === "genero") generosAtivos.delete(removerValor);
    if (removerTipo === "status") statusAtivos.delete(removerValor);
    renderizar();
  });

  // ===== Busca =====
  function renderizar() {
    const termo = normalizar(campo.value);

    const termos = termo.split(/\s+/).filter(Boolean);
    const encontradas = historiasUnicas.map((historia, indice) => ({ historia, indice })).filter(({ historia: h }) => {
      const doGenero = !generosAtivos.size || generosAtivos.has(h.genero);
      const doStatus = !statusAtivos.size || statusAtivos.has(h.status || "em-andamento");
      const alvoBusca = `${normalizar(h.titulo)} ${normalizar(h.autor)}`;
      const doTermo = termos.every(palavra => alvoBusca.includes(palavra));
      return doGenero && doStatus && doTermo;
    });

    const valorContador = (contador, id) => {
      const valor = contador(id);
      return Number.isFinite(valor) && valor >= 0 ? valor : 0;
    };
    encontradas.sort((a, b) => {
      let diferenca = 0;
      if (classificacao.value === "visualizacoes") {
        diferenca = valorContador(R.contarVisualizacoes, b.historia.id) - valorContador(R.contarVisualizacoes, a.historia.id);
      } else if (classificacao.value === "favoritos") {
        diferenca = valorContador(R.contarFavoritos, b.historia.id) - valorContador(R.contarFavoritos, a.historia.id);
      } else if (classificacao.value === "popularidade") {
        const popularidade = h => valorContador(R.contarVisualizacoes, h.id) + valorContador(R.contarFavoritos, h.id);
        diferenca = popularidade(b.historia) - popularidade(a.historia);
      } else {
        diferenca = (Number(b.historia.criadoEm) || 0) - (Number(a.historia.criadoEm) || 0);
      }
      return diferenca || a.indice - b.indice;
    });

    lista.innerHTML = encontradas.map(({ historia }) => criarCard(historia)).join("");
    semResultado.hidden = encontradas.length > 0;

    // Troca o título da seção quando há busca ou filtro ativo
    if (termo || generosAtivos.size || statusAtivos.size) {
      titulo.innerHTML = "Resultados<span>.</span>";
      descricao.textContent = `${encontradas.length} história(s) encontrada(s).`;
    } else {
      titulo.innerHTML = "Histórias em destaque<span>.</span>";
      descricao.textContent = "Uma seleção de histórias para sua próxima leitura.";
    }

    filtrosAtivos.innerHTML = [
      ...[...generosAtivos].map(valor => ({ tipo: "genero", valor })),
      ...[...statusAtivos].map(valor => ({ tipo: "status", valor }))
    ].map(({ tipo, valor }) => `<button type="button" class="filtro-ativo" data-remover-tipo="${tipo}" data-remover-valor="${escapar(valor)}">${escapar(tipo === "genero" ? valor : valor === "concluida" ? "Concluídas" : "Em andamento")} <span aria-hidden="true">×</span><span class="visually-hidden">Remover filtro</span></button>`).join("");
  }

  campo.addEventListener("input", renderizar);
  classificacao.addEventListener("change", renderizar);

  // Enter no campo leva até os resultados
  form.addEventListener("submit", e => {
    e.preventDefault();
    document.getElementById("historias").scrollIntoView();
  });

  renderizar();
});
