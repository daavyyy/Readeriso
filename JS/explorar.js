// explorar.js — busca e filtros das histórias (livros fixos + publicadas de todas as contas)
// Os livros fixos ficam em livros-padrao.js; o catálogo vem de livros.js (Readeriso.catalogo).

// Mesmos gêneros do editor (sem "Yaoi")
const GENEROS = [
  "Fantasia", "Aventura", "Romance", "Ficção científica",
  "Terror", "Drama", "Comédia", "Mistério", "Outro"
];

document.addEventListener("DOMContentLoaded", () => {
  const R = window.Readeriso;
  const escapar = R.escaparHTML;
  const normalizar = R.normalizarTexto; // mesma regra nas duas pesquisas

  // Livros publicados por qualquer conta (inclui os fixos)
  let historias = [];
  let erroHistorias = false;
  try {
    R.verificarDados();
    historias = R.catalogo();
  } catch (erro) {
    erroHistorias = true;
    console.error("Erro ao carregar histórias:", erro);
  }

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
        <p class="autor-historia">Escrito por <a href="perfil.html?usuario=${encodeURIComponent(h.autorRef)}">${escapar(h.autor)}</a>${h.autorUsuario ? `<small class="arroba">@${escapar(h.autorUsuario)}</small>` : ""}</p>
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

    const termos = termo.split(/\s+/).map(p => p.replace(/^@+/, "")).filter(Boolean);
    const encontradas = historiasUnicas.map((historia, indice) => ({ historia, indice })).filter(({ historia: h }) => {
      const doGenero = !generosAtivos.size || generosAtivos.has(h.genero);
      const doStatus = !statusAtivos.size || statusAtivos.has(h.status || "em-andamento");
      const alvoBusca = normalizar(`${h.titulo} ${h.autor} ${h.autorUsuario}`);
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
    semResultado.textContent = erroHistorias
      ? "Não foi possível carregar as histórias. Recarregue a página para tentar de novo."
      : historiasUnicas.length ? "Nenhuma história encontrada. Tente outro termo ou remova filtros."
      : "Ainda não há histórias publicadas.";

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

  // ===== Pessoas e troca de modo =====
  const modos = document.getElementById("modoBusca");
  const status = document.getElementById("statusBusca");
  const secaoUsuarios = document.getElementById("usuarios");
  const secaoHistorias = document.getElementById("historias");
  const listaUsuarios = document.getElementById("listaUsuarios");
  const estado = document.getElementById("estadoUsuarios");
  let modo = "historias";
  let espera;

  function mostrarEstado(texto) {
    estado.textContent = texto;
    estado.hidden = !texto;
  }

  function renderizarUsuarios() {
    listaUsuarios.innerHTML = "";
    if (!campo.value.replace(/@/g, "").trim()) {
      mostrarEstado("Digite um nome ou @username para encontrar pessoas.");
      return;
    }
    try {
      const usuarios = R.pesquisarUsuarios(campo.value);
      listaUsuarios.innerHTML = usuarios.map(u => `
        <li><a class="card-usuario" href="perfil.html?usuario=${encodeURIComponent(u.ref)}">
          <span class="autor-avatar" aria-hidden="true">${R.avatarHTML(u.nome, u.foto)}</span>
          <span><strong>${escapar(u.nome)}</strong>${u.username ? `<small>@${escapar(u.username)}</small>` : ""}</span>
        </a></li>`).join("");
      mostrarEstado(usuarios.length ? "" : "Nenhuma pessoa encontrada. Confira a grafia ou tente outro nome.");
      status.textContent = usuarios.length ? `${usuarios.length} pessoa(s) encontrada(s).` : "";
    } catch (erro) {
      console.error("Erro ao pesquisar usuários:", erro);
      mostrarEstado("Não foi possível pesquisar agora. Digite novamente para tentar outra vez.");
    }
  }

  function atualizar() {
    clearTimeout(espera);
    status.textContent = "";
    if (modo === "usuarios") renderizarUsuarios();
    else renderizar();

    // Guarda a pesquisa no endereço, para o "voltar" do navegador restaurá-la
    const parametros = new URLSearchParams();
    if (modo === "usuarios") parametros.set("modo", "usuarios");
    if (campo.value.trim()) parametros.set("q", campo.value);
    const consulta = parametros.toString();
    history.replaceState(null, "", `${location.pathname}${consulta ? `?${consulta}` : ""}${location.hash}`);
  }

  function definirModo(novo) {
    modo = novo;
    const pessoas = modo === "usuarios";
    modos.querySelectorAll("[data-modo]").forEach(botao => {
      botao.classList.toggle("ativo", botao.dataset.modo === modo);
      botao.setAttribute("aria-pressed", String(botao.dataset.modo === modo));
    });
    secaoUsuarios.hidden = !pessoas;
    secaoHistorias.hidden = filtros.hidden = filtrosStatus.hidden = filtrosAtivos.hidden = pessoas;
    campo.placeholder = pessoas ? "Nome ou @username" : "Título, autor ou @username";
    campo.setAttribute("aria-label", pessoas ? "Pesquisar pessoas" : "Pesquisar histórias");
    atualizar();
  }

  modos.addEventListener("click", e => {
    const botao = e.target.closest("[data-modo]");
    if (botao) definirModo(botao.dataset.modo);
  });

  campo.addEventListener("input", () => {
    clearTimeout(espera);
    status.textContent = campo.value.trim() ? "Pesquisando…" : "";
    espera = setTimeout(atualizar, 200);
  });
  classificacao.addEventListener("change", renderizar);

  // Enter no campo leva até os resultados
  form.addEventListener("submit", e => {
    e.preventDefault();
    atualizar();
    (modo === "usuarios" ? secaoUsuarios : secaoHistorias).scrollIntoView();
  });

  const inicial = new URLSearchParams(location.search);
  campo.value = inicial.get("q") || "";
  definirModo(inicial.get("modo") === "usuarios" ? "usuarios" : "historias");
});
