// biblioteca.js — mostra rascunhos e publicadas da conta e abre a leitura de qualquer história publicada
(() => {
  "use strict";

  function iniciar() {
    const R = window.Readeriso;
    const escapar = R.escaparHTML;

    const abas = document.querySelectorAll("#abas .filtro");
    const listaLivros = document.getElementById("listaLivros");
    const mensagemVazia = document.getElementById("mensagemVazia");
    const contadorLivros = document.getElementById("contadorLivros");
    const tituloLista = document.getElementById("tituloLista");
    const secaoLivros = document.getElementById("secaoLivros");
    const painelLeitura = document.getElementById("painelLeitura");
    const btnFechar = document.getElementById("btnFecharLeitura");
    const btnFavoritar = document.getElementById("btnFavoritarLeitura");
    const leituraStats = document.getElementById("leituraStats");
    const listaEmAndamento = document.getElementById("listaEmAndamento");
    const secaoEmAndamento = document.getElementById("secaoEmAndamento");
    const anterior = document.getElementById("btnCapituloAnterior");
    const proximo = document.getElementById("btnProximoCapitulo");
    const indicadorCapitulo = document.getElementById("capituloAtual");

    let tipoAtual = "publicados";
    let livroAberto = null;
    let indiceCapitulo = 0;
    let timerProgresso;
    const TITULOS = {
      publicados: "Minhas publicadas",
      todos: "Todas as publicadas",
      rascunhos: "Rascunhos"
    };

    // Card de uma história com botões Ler / Editar
    function criarCard(livro) {
      const id = encodeURIComponent(livro.id);
      const capitulos = livro.capitulos.length;
      const meu = livro.autorId === R.idUsuario();
      const capa = livro.capa
        ? `<div class="capa-historia"><img src="${escapar(livro.capa)}" alt="Capa de ${escapar(livro.titulo)}" loading="lazy"></div>`
        : `<div class="capa-historia sem-capa" aria-hidden="true">▧</div>`;

      const botaoLer = livro.publicada
        ? `<button type="button" class="btn-principal" data-ler="${escapar(livro.id)}">Ler</button>`
        : "";
      // Só o autor edita o livro e vê as estatísticas
      const botaoEditar = meu
        ? `<a href="editor.html?id=${id}" class="btn-secundario">${livro.publicada ? "Editar" : "Continuar escrevendo"}</a>`
        : "";
      const stats = livro.publicada && meu ? `<p class="stats-livro">${R.textoEstatisticas(livro.id)}</p>` : "";
      // Na aba "Todas" mostra quem escreveu
      const autor = tipoAtual === "todos" ? `<p class="autor-historia">${escapar(R.autorDe(livro).nome)}${R.autorDe(livro).username ? `<small class="arroba">@${escapar(R.autorDe(livro).username)}</small>` : ""}</p>` : "";

      return `
        <article class="card-historia">
           ${capa}
          <p class="genero">${escapar(livro.genero.toUpperCase())}</p>
          <h3>${escapar(livro.titulo || "História sem título")}</h3>
          <p class="descricao-historia">${escapar(livro.descricao || "Sem descrição.")}</p>
          ${autor}
          <p class="info-livro">${livro.publicada ? "Publicada" : "Rascunho"} · ${capitulos} ${capitulos === 1 ? "capítulo" : "capítulos"}</p>
          ${stats}
          <div class="card-acoes">
            ${botaoLer}
            ${botaoEditar}
          </div>
        </article>
      `;
    }

    // Lista as histórias da aba atual
    function carregarBiblioteca() {
      // "todos" = publicadas de qualquer conta; as outras abas = só desta conta
      const fonte = tipoAtual === "todos" ? R.listarPublicadas() : R.listar();

      const filtrados = fonte
        .filter(livro => tipoAtual === "rascunhos" ? !livro.publicada : livro.publicada)
        .sort((a, b) => b.atualizadoEm - a.atualizadoEm);

      tituloLista.innerHTML = `${TITULOS[tipoAtual]}<span>.</span>`;
      contadorLivros.textContent = `${filtrados.length} ${filtrados.length === 1 ? "história" : "histórias"}`;
      listaLivros.innerHTML = filtrados.map(criarCard).join("");

      // Mensagem de "vazio" muda conforme a aba
      mensagemVazia.querySelector("p").textContent = tipoAtual === "todos"
        ? "Ainda não há histórias publicadas por nenhuma conta."
        : "Sua estante está esperando. Crie sua primeira história e ela aparecerá aqui.";
      mensagemVazia.querySelector("a").hidden = tipoAtual === "todos";
      mensagemVazia.hidden = filtrados.length > 0;
      const andamento = R.leiturasEmAndamento();
      listaEmAndamento.innerHTML = andamento.map(({ livro, progresso }) => {
        const capitulo = livro.capitulos.findIndex(c => c.id === progresso.capituloId);
        const indice = capitulo >= 0 ? capitulo : Math.min(progresso.indice, livro.capitulos.length - 1);
        return `<article class="card-historia card-retomar"><p class="sobretitulo">CAPÍTULO ${indice + 1}</p><h3>${escapar(livro.titulo)}</h3><p class="info-livro">${escapar(livro.capitulos[indice]?.titulo || `Capítulo ${indice + 1}`)}</p><button type="button" class="btn-principal" data-retomar="${escapar(livro.id)}">Continuar lendo</button></article>`;
      }).join("");
      secaoEmAndamento.hidden = andamento.length === 0;
    }

    function salvarPosicao() {
      if (!livroAberto) return;
      const secao = document.querySelector(".capitulo-leitura");
      if (!secao) return;
      const altura = Math.max(1, secao.offsetHeight - window.innerHeight);
      const posicao = Math.min(1, Math.max(0, (window.scrollY + window.innerHeight - secao.offsetTop) / altura));
      R.salvarProgresso(livroAberto, { indice: indiceCapitulo, capituloId: R.obter(livroAberto)?.capitulos[indiceCapitulo]?.id, posicao });
    }

    function renderizarCapitulo(livro, indice, posicao = 0) {
      indiceCapitulo = Math.max(0, Math.min(indice, livro.capitulos.length - 1));
      const capitulo = livro.capitulos[indiceCapitulo];
      document.getElementById("leituraCapitulos").innerHTML = `<section class="capitulo-leitura"><p class="sobretitulo">CAPÍTULO ${indiceCapitulo + 1}</p><h3>${escapar(capitulo.titulo || `Capítulo ${indiceCapitulo + 1}`)}</h3><div class="texto-capitulo" style="text-align: ${capitulo.alinhamento}">${capitulo.conteudo.trim() ? R.formatarTexto(capitulo.conteudo) : "<p>Este capítulo ainda não tem texto.</p>"}</div></section>`;
      indicadorCapitulo.textContent = `Capítulo ${indiceCapitulo + 1} de ${livro.capitulos.length}`;
      anterior.disabled = indiceCapitulo === 0;
      proximo.disabled = indiceCapitulo === livro.capitulos.length - 1;
      R.salvarProgresso(livro.id, { indice: indiceCapitulo, capituloId: capitulo.id, posicao });
      requestAnimationFrame(() => {
        const section = document.querySelector(".capitulo-leitura");
        if (!section) return;
        window.scrollTo(0, section.offsetTop + posicao * Math.max(0, section.offsetHeight - window.innerHeight));
      });
      carregarBiblioteca();
    }

    function atualizarBotaoFavorito() {
      const favorito = R.ehFavorito(livroAberto);
      btnFavoritar.setAttribute("aria-pressed", favorito);
      btnFavoritar.textContent = favorito ? "♥ Favoritado" : "♡ Favoritar";
    }

    // Abre a leitura de uma história publicada (de qualquer conta)
    function abrirLeitura(id, { externa = false, retomar = true } = {}) {
      const livro = R.obter(id);
      if (!livro || !livro.publicada) return;

      const meu = livro.autorId === R.idUsuario();
      const autor = R.autorDe(livro);

      // Conta como visualização (o autor não conta)
      R.registrarVisualizacao(livro.id);
      livroAberto = livro.id;

      document.getElementById("leituraGenero").textContent = livro.genero.toUpperCase();
      document.getElementById("leituraTitulo").innerHTML = `${escapar(livro.titulo || "História sem título")}<span>.</span>`;
      document.getElementById("leituraDescricao").textContent = livro.descricao;

      // Nome (e foto) da conta que escreveu
      document.getElementById("leituraAutorAvatar").innerHTML = R.avatarHTML(autor.nome, autor.foto);
      const linkAutor = document.getElementById("leituraAutor");
      linkAutor.textContent = autor.username ? `${autor.nome} · @${autor.username}` : autor.nome;
      linkAutor.href = `perfil.html?usuario=${encodeURIComponent(R.referenciaPerfilPublico(livro.autorId))}`;

      // Autor vê as estatísticas; os outros veem o botão de favoritar
      leituraStats.textContent = meu ? R.textoEstatisticas(livro.id) : "";
      leituraStats.hidden = !meu;
      btnFavoritar.hidden = meu;
      if (!meu) atualizarBotaoFavorito();

      // Quem veio do Explorar volta para o Explorar
      btnFechar.dataset.destino = externa && !meu ? "explorar.html" : "";
      btnFechar.textContent = btnFechar.dataset.destino ? "← Voltar para o Explorar" : "← Voltar para a biblioteca";

      const progresso = retomar ? R.progressoDe(livro.id) : null;
      const indiceSalvo = progresso ? livro.capitulos.findIndex(c => c.id === progresso.capituloId) : -1;
      renderizarCapitulo(livro, indiceSalvo >= 0 ? indiceSalvo : (progresso?.indice || 0), progresso?.posicao || 0);

      painelLeitura.hidden = false;
      secaoLivros.hidden = true;
      painelLeitura.scrollIntoView();
    }

    function fecharLeitura() {
      painelLeitura.hidden = true;
      secaoLivros.hidden = false;
      livroAberto = null;
      // Tira o ?ler= da URL para não reabrir ao recarregar
      window.history.replaceState(null, "", window.location.pathname);
    }

    // Troca de aba
    abas.forEach(aba => {
      aba.addEventListener("click", () => {
        tipoAtual = aba.dataset.tipo;
        abas.forEach(item => item.classList.toggle("ativo", item === aba));
        fecharLeitura();
        carregarBiblioteca();
      });
    });

    // Botão "Ler" dos cards
    listaLivros.addEventListener("click", evento => {
      const botao = evento.target.closest("[data-ler]");
      if (botao) abrirLeitura(botao.dataset.ler);
    });
    listaEmAndamento.addEventListener("click", evento => {
      const botao = evento.target.closest("[data-retomar]");
      if (botao) abrirLeitura(botao.dataset.retomar, { externa: true, retomar: true });
    });
    anterior.addEventListener("click", () => { if (livroAberto && indiceCapitulo > 0) renderizarCapitulo(R.obter(livroAberto), indiceCapitulo - 1); });
    proximo.addEventListener("click", () => { const livro = R.obter(livroAberto); if (livro && indiceCapitulo < livro.capitulos.length - 1) renderizarCapitulo(livro, indiceCapitulo + 1); });
    window.addEventListener("scroll", () => {
      if (!livroAberto || painelLeitura.hidden) return;
      clearTimeout(timerProgresso);
      timerProgresso = setTimeout(salvarPosicao, 350);
    }, { passive: true });

    btnFechar.addEventListener("click", () => {
      if (btnFechar.dataset.destino) window.location.href = btnFechar.dataset.destino;
      else {
        fecharLeitura();
        carregarBiblioteca(); // atualiza as estatísticas dos cards
      }
    });

    // Favoritar o livro aberto
    btnFavoritar.addEventListener("click", () => {
      if (!livroAberto) return;
      R.alternarFavorito(livroAberto);
      atualizarBotaoFavorito();
    });

    carregarBiblioteca();

    // Abre direto a leitura quando vem de outra página (biblioteca.html?ler=ID)
    const idLeitura = new URLSearchParams(window.location.search).get("ler");
    if (idLeitura) abrirLeitura(idLeitura, { externa: true });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", iniciar);
  else iniciar();
})();
