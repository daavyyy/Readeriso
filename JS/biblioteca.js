// biblioteca.js — acervo público: lista as obras publicadas de todas as contas e abre a leitura
(() => {
  "use strict";

  function iniciar() {
    const R = window.Readeriso;
    const escapar = R.escaparHTML;

    const filtrosGenero = document.getElementById("filtrosGenero");
    const listaLivros = document.getElementById("listaLivros");
    const mensagemVazia = document.getElementById("mensagemVazia");
    const contadorLivros = document.getElementById("contadorLivros");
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
    const campoBusca = document.getElementById("campoBusca");
    const textoVazio = document.getElementById("textoVazio");
    const btnLimparBusca = document.getElementById("btnLimparBusca");
    const btnLimparTexto = document.getElementById("btnLimparTexto");
    const btnFiltros = document.getElementById("btnFiltros");
    const painelFiltros = document.getElementById("painelFiltros");
    const grupoTags = document.getElementById("grupoTags");
    const filtrosTags = document.getElementById("filtrosTags");
    const buscaTags = document.getElementById("buscaTags");
    const filtrosAtivos = document.getElementById("filtrosAtivos");
    const abertura = document.getElementById("leituraAbertura");
    const navegacao = document.getElementById("navegacaoCapitulos");
    const fundo = document.querySelectorAll("body > header, body > main, body > footer");

    const generosAtivos = new Set(); // vazio = todos os gêneros
    const tagsAtivas = new Set(); // chaves em minúsculas
    let nomesTags = new Map(); // chave -> nome exibido
    let livroAberto = null;
    let indiceCapitulo = 0;
    let timerProgresso;
    let acervo = []; // cards já montados, para a pesquisa não reler o armazenamento a cada tecla
    let posicaoBiblioteca = null; // onde a pessoa estava antes de abrir a leitura
    let entradaNoHistorico = false; // o "voltar" do navegador/celular também fecha a leitura
    let fechando = false;
    // Card de uma obra: capa, título, autor e sinopse
    function criarCard(livro) {
      const autor = R.autorDe(livro);
      const titulo = livro.titulo || "História sem título";
      const capitulos = livro.capitulos.length;
      const perfil = `perfil.html?usuario=${encodeURIComponent(R.referenciaPerfilPublico(livro.autorId))}`;
      const capa = livro.capa
        ? `<img src="${escapar(livro.capa)}" alt="" loading="lazy">`
        : `<span class="capa-titulo">${escapar(titulo)}</span>`;

      return `
        <article class="card-historia card-obra">
          <button type="button" class="obra-capa" data-ler="${escapar(livro.id)}" aria-label="Ler ${escapar(titulo)}">${capa}</button>
          <div class="obra-info">
            <p class="genero">${escapar(R.textoGeneros(livro))}</p>
            <h3>${escapar(titulo)}</h3>
            <div class="obra-autor">
              <span class="autor-avatar" aria-hidden="true">${R.avatarHTML(autor.nome, autor.foto)}</span>
              <p class="autor-historia">por <a href="${perfil}">${escapar(autor.nome)}</a>${autor.username ? `<small class="arroba">@${escapar(autor.username)}</small>` : ""}</p>
            </div>
            <p class="descricao-historia">${escapar(livro.descricao || "Sem descrição.")}</p>
            ${R.tagsHTML(livro.tags, { clicavel: true })}
            <p class="info-livro">${capitulos} ${capitulos === 1 ? "capítulo" : "capítulos"} · ${livro.status === "concluida" ? "Concluída" : "Em andamento"}</p>
            <rd-interacoes obra="${escapar(livro.id)}"></rd-interacoes>
            <div class="card-acoes">
              <button type="button" class="btn-principal" data-ler="${escapar(livro.id)}">Ler</button>
              ${livro.autorId === R.idUsuario() ? `<span class="aviso-demo selo-obra">Sua obra</span>` : ""}
            </div>
          </div>
        </article>
      `;
    }

    // Aplica juntos a pesquisa de texto, os gêneros e as tags
    function mostrarObras() {
      const termo = campoBusca.value.trim();
      const palavras = R.normalizarTexto(termo).split(/\s+/).map(p => p.replace(/^@+/, "")).filter(Boolean);
      const filtrados = acervo.filter(obra =>
        (!generosAtivos.size || obra.generos.some(g => generosAtivos.has(g))) &&
        (!tagsAtivas.size || obra.tags.some(t => tagsAtivas.has(t))) &&
        palavras.every(p => obra.busca.includes(p))
      );
      const totalFiltros = generosAtivos.size + tagsAtivas.size;

      contadorLivros.textContent = `${filtrados.length} ${filtrados.length === 1 ? "obra encontrada" : "obras encontradas"}`;
      listaLivros.innerHTML = filtrados.map(obra => obra.html).join("");
      mensagemVazia.hidden = filtrados.length > 0;
      textoVazio.textContent = acervo.length
        ? `Nenhuma obra encontrada${termo ? ` para “${termo}”` : ""}${totalFiltros ? " com os filtros marcados" : ""}. Confira a escrita ou remova algum filtro.`
        : "Ainda não há histórias publicadas.";
      btnLimparBusca.hidden = !(acervo.length && (termo || totalFiltros));
      btnLimparTexto.hidden = !campoBusca.value;
      // Durante a pesquisa, "Em andamento" sai da frente dos resultados
      secaoEmAndamento.hidden = palavras.length > 0 || !listaEmAndamento.children.length;
      atualizarFiltros();
    }

    // Reflete os filtros marcados no botão, no painel, nos cards e na linha de filtros ativos
    function atualizarFiltros() {
      const total = generosAtivos.size + tagsAtivas.size;
      btnFiltros.textContent = total ? `Filtros (${total})` : "Filtros";
      btnFiltros.classList.toggle("ativo", total > 0);
      filtrosGenero.querySelectorAll("[data-genero]").forEach(botao => {
        const ativo = generosAtivos.has(botao.dataset.genero);
        botao.classList.toggle("ativo", ativo);
        botao.setAttribute("aria-pressed", String(ativo));
      });
      document.querySelectorAll("#filtrosTags [data-tag], #listaLivros [data-tag]").forEach(botao => {
        botao.setAttribute("aria-pressed", String(tagsAtivas.has(botao.dataset.tag)));
      });

      const chip = (tipo, valor, texto) => `<button type="button" class="filtro-ativo" data-tipo="${tipo}" data-valor="${escapar(valor)}" aria-label="Remover filtro ${escapar(texto)}">${escapar(texto)} <span aria-hidden="true">×</span></button>`;
      filtrosAtivos.hidden = !total;
      filtrosAtivos.innerHTML = total ? [
        ...[...generosAtivos].map(g => chip("genero", g, g)),
        ...[...tagsAtivas].map(t => chip("tag", t, `#${nomesTags.get(t)}`)),
        `<button type="button" class="limpar-tudo">Limpar filtros</button>`
      ].join("") : "";
    }

    // Com muitas tags, um campo ajuda a achar a desejada
    function filtrarListaTags() {
      const termo = R.normalizarTexto(buscaTags.value).replace(/^#/, "");
      filtrosTags.querySelectorAll("[data-tag]").forEach(botao => {
        botao.hidden = !R.normalizarTexto(botao.dataset.tag).includes(termo);
      });
    }

    function alternar(conjunto, valor) {
      if (!conjunto.delete(valor)) conjunto.add(valor);
      mostrarObras();
    }

    function limparFiltros() {
      generosAtivos.clear();
      tagsAtivas.clear();
      buscaTags.value = "";
      filtrarListaTags();
    }

    // Lista o acervo público, das obras mais recentes para as mais antigas
    function carregarBiblioteca() {
      const publicadas = R.listarPublicadas().sort((a, b) => b.atualizadoEm - a.atualizadoEm);
      const ordem = g => (R.GENEROS.indexOf(g) + 1) || R.GENEROS.length + 1;
      const generos = [...new Set(publicadas.flatMap(livro => livro.generos))].sort((a, b) => ordem(a) - ordem(b) || a.localeCompare(b, "pt-BR"));

      // Tags iguais escritas de formas diferentes viram um único filtro
      nomesTags = new Map();
      publicadas.forEach(livro => livro.tags.forEach(tag => {
        if (!nomesTags.has(R.chaveTag(tag))) nomesTags.set(R.chaveTag(tag), tag);
      }));
      const tags = [...nomesTags].sort((a, b) => a[1].localeCompare(b[1], "pt-BR"));
      generosAtivos.forEach(g => { if (!generos.includes(g)) generosAtivos.delete(g); });
      tagsAtivas.forEach(t => { if (!nomesTags.has(t)) tagsAtivas.delete(t); });

      acervo = publicadas.map(livro => {
        const autor = R.autorDe(livro);
        return {
          generos: livro.generos,
          tags: livro.tags.map(R.chaveTag),
          busca: R.normalizarTexto(`${livro.titulo || "História sem título"} ${autor.nome} ${autor.username} ${livro.descricao}`),
          html: criarCard(livro)
        };
      });

      filtrosGenero.innerHTML = generos.map(g =>
        `<button type="button" class="filtro" data-genero="${escapar(g)}" aria-pressed="false">${escapar(g)}</button>`
      ).join("");
      filtrosTags.innerHTML = tags.map(([chave, nome]) =>
        `<button type="button" class="tag" data-tag="${escapar(chave)}" aria-pressed="false">#${escapar(nome)}</button>`
      ).join("");
      grupoTags.hidden = !tags.length;
      buscaTags.hidden = tags.length <= 12;
      filtrarListaTags();
      btnFiltros.hidden = !publicadas.length;

      const andamento = R.leiturasEmAndamento();
      listaEmAndamento.innerHTML = andamento.map(({ livro, progresso }) => {
        const capitulo = livro.capitulos.findIndex(c => c.id === progresso.capituloId);
        const indice = capitulo >= 0 ? capitulo : Math.min(progresso.indice, livro.capitulos.length - 1);
        return `<article class="card-historia card-retomar"><p class="sobretitulo">CAPÍTULO ${indice + 1}</p><h3>${escapar(livro.titulo)}</h3><p class="info-livro">${escapar(livro.capitulos[indice]?.titulo || `Capítulo ${indice + 1}`)}</p><button type="button" class="btn-principal" data-retomar="${escapar(livro.id)}">Continuar lendo</button><button type="button" class="btn-secundario" data-lido="${escapar(livro.id)}">Marcar como lido</button></article>`;
      }).join("");
      mostrarObras();
    }

    // Quanto dá para rolar dentro do leitor. Os comentários ficam fora da conta,
    // para o progresso medir só o texto da história.
    const comunidade = document.getElementById("leituraComunidade");
    const rolagemMaxima = () => Math.max(0, painelLeitura.scrollHeight - comunidade.offsetHeight - painelLeitura.clientHeight);

    function salvarPosicao() {
      clearTimeout(timerProgresso);
      if (!livroAberto || painelLeitura.hidden) return;
      const maximo = rolagemMaxima();
      const posicao = maximo ? Math.min(1, Math.max(0, painelLeitura.scrollTop / maximo)) : 0;
      R.salvarProgresso(livroAberto, { indice: indiceCapitulo, capituloId: R.obter(livroAberto)?.capitulos[indiceCapitulo]?.id, posicao });
    }

    function renderizarCapitulo(livro, indice, posicao = 0) {
      clearTimeout(timerProgresso);
      indiceCapitulo = Math.max(0, Math.min(indice, livro.capitulos.length - 1));
      const capitulo = livro.capitulos[indiceCapitulo];
      document.getElementById("leituraCapitulos").innerHTML = `<section class="capitulo-leitura"><p class="sobretitulo">CAPÍTULO ${indiceCapitulo + 1}</p><h3>${escapar(capitulo.titulo || `Capítulo ${indiceCapitulo + 1}`)}</h3><div class="texto-capitulo" style="text-align: ${capitulo.alinhamento}">${capitulo.conteudo.trim() ? R.formatarTexto(capitulo.conteudo) : "<p>Este capítulo ainda não tem texto.</p>"}</div></section>`;
      for (const nome of ["leituraInteracoes", "leituraComentarios"]) {
        const elemento = document.getElementById(nome);
        elemento.setAttribute("obra", `${livro.id}::${capitulo.id}`);
        elemento.atualizar();
      }
      document.getElementById("btnLido").textContent = R.ehLido(livro.id) ? "✓ Lido" : "Marcar como lido";
      indicadorCapitulo.textContent = `Capítulo ${indiceCapitulo + 1} de ${livro.capitulos.length}`;
      // Sinopse e autor só na abertura da obra; nos demais capítulos, apenas o texto
      abertura.hidden = indiceCapitulo > 0;
      navegacao.hidden = livro.capitulos.length < 2;
      anterior.disabled = indiceCapitulo === 0;
      proximo.disabled = indiceCapitulo === livro.capitulos.length - 1;
      R.salvarProgresso(livro.id, { indice: indiceCapitulo, capituloId: capitulo.id, posicao });
      requestAnimationFrame(() => {
        painelLeitura.scrollTop = posicao * rolagemMaxima();
        painelLeitura.focus({ preventScroll: true }); // setas e barra de espaço rolam o texto
      });
    }

    function atualizarBotaoFavorito() {
      const favorito = R.ehFavorito(livroAberto);
      btnFavoritar.setAttribute("aria-pressed", favorito);
      btnFavoritar.firstElementChild.textContent = favorito ? "♥" : "♡";
      btnFavoritar.lastElementChild.textContent = favorito ? "Favoritado" : "Favoritar";
    }

    // Abre a leitura de uma história publicada (de qualquer conta)
    function abrirLeitura(id, { externa = false, retomar = true, capitulo = "" } = {}) {
      const livro = R.obter(id);
      if (!livro || !livro.publicada) return;

      const meu = livro.autorId === R.idUsuario();
      const autor = R.autorDe(livro);

      // Conta como visualização (o autor não conta)
      R.registrarVisualizacao(livro.id);
      livroAberto = livro.id;

      document.getElementById("leituraBarraTitulo").textContent = livro.titulo || "História sem título";
      document.getElementById("leituraGenero").textContent = R.textoGeneros(livro);
      document.getElementById("leituraTags").innerHTML = R.tagsHTML(livro.tags);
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
      btnFechar.textContent = btnFechar.dataset.destino ? "← Explorar" : "✕ Fechar";
      btnFechar.setAttribute("aria-label", btnFechar.dataset.destino ? "Voltar para o Explorar" : "Fechar leitura e voltar para a biblioteca");

      const escolhido = livro.capitulos.findIndex(c => c.id === capitulo);
      const progresso = retomar && escolhido < 0 ? R.progressoDe(livro.id) : null;
      const indiceSalvo = progresso ? livro.capitulos.findIndex(c => c.id === progresso.capituloId) : -1;

      if (!externa) {
        window.history.scrollRestoration = "manual";
        window.history.pushState({ leitura: true }, "");
        entradaNoHistorico = true;
      }
      document.documentElement.classList.add("lendo");
      fundo.forEach(elemento => { elemento.inert = true; });
      painelLeitura.hidden = false;
      renderizarCapitulo(livro, escolhido >= 0 ? escolhido : indiceSalvo >= 0 ? indiceSalvo : (progresso?.indice || 0), progresso?.posicao || 0);
    }

    function fecharLeitura() {
      if (!livroAberto) return;
      salvarPosicao();
      painelLeitura.hidden = true;
      livroAberto = null;
      entradaNoHistorico = false;
      fechando = false;
      document.documentElement.classList.remove("lendo");
      fundo.forEach(elemento => { elemento.inert = false; });
      // Tira o ?ler= da URL para não reabrir ao recarregar
      window.history.replaceState(null, "", window.location.pathname);
      window.history.scrollRestoration = "auto";

      carregarBiblioteca(); // atualiza estatísticas e "Em andamento"
      restaurarPosicao();
    }

    // Devolve o card clicado ao mesmo ponto da tela, mesmo se "Em andamento" mudou de tamanho
    function restaurarPosicao() {
      if (!posicaoBiblioteca) return;
      const { atributo, id, topo, rolagem } = posicaoBiblioteca;
      const botao = document.querySelector(`[${atributo}="${CSS.escape(id)}"].btn-principal`);
      const destino = atributo === "data-ler" && botao
        ? window.scrollY + botao.getBoundingClientRect().top - topo
        : rolagem;
      window.scrollTo({ top: destino, behavior: "instant" });
      botao?.focus({ preventScroll: true });
      posicaoBiblioteca = null;
    }

    function abrirPeloBotao(botao, atributo) {
      const id = botao.getAttribute(atributo);
      // A capa também abre a obra: a referência é sempre o botão "Ler" do mesmo card
      const referencia = botao.closest("article").querySelector(".btn-principal");
      posicaoBiblioteca = { atributo, id, topo: referencia.getBoundingClientRect().top, rolagem: window.scrollY };
      abrirLeitura(id);
    }

    function pedirFechamento() {
      if (btnFechar.dataset.destino) {
        salvarPosicao();
        window.location.href = btnFechar.dataset.destino;
      } else if (entradaNoHistorico) {
        if (fechando) return; // evita voltar duas vezes num clique duplo
        fechando = true;
        window.history.back();
      } else fecharLeitura();
    }

    // Filtros
    btnFiltros.addEventListener("click", () => {
      painelFiltros.hidden = !painelFiltros.hidden;
      btnFiltros.setAttribute("aria-expanded", String(!painelFiltros.hidden));
    });
    painelFiltros.addEventListener("keydown", evento => {
      if (evento.key !== "Escape") return;
      painelFiltros.hidden = true;
      btnFiltros.setAttribute("aria-expanded", "false");
      btnFiltros.focus();
    });
    filtrosGenero.addEventListener("click", evento => {
      const botao = evento.target.closest("[data-genero]");
      if (botao) alternar(generosAtivos, botao.dataset.genero);
    });
    filtrosTags.addEventListener("click", evento => {
      const botao = evento.target.closest("[data-tag]");
      if (botao) alternar(tagsAtivas, botao.dataset.tag);
    });
    buscaTags.addEventListener("input", filtrarListaTags);
    filtrosAtivos.addEventListener("click", evento => {
      const botao = evento.target.closest("button");
      if (!botao) return;
      if (botao.classList.contains("limpar-tudo")) {
        limparFiltros();
        mostrarObras();
      } else {
        alternar(botao.dataset.tipo === "genero" ? generosAtivos : tagsAtivas, botao.dataset.valor);
      }
      (filtrosAtivos.querySelector("button") || btnFiltros).focus();
    });

    // Botão "Ler" dos cards
    listaLivros.addEventListener("click", evento => {
      const tag = evento.target.closest("[data-tag]");
      if (tag) {
        const chave = tag.dataset.tag;
        const id = tag.closest("article").querySelector("[data-ler]").dataset.ler;
        alternar(tagsAtivas, chave);
        // Os cards são redesenhados: devolve o foco à mesma etiqueta
        listaLivros.querySelector(`[data-ler="${CSS.escape(id)}"]`)?.closest("article").querySelector(`[data-tag="${CSS.escape(chave)}"]`)?.focus({ preventScroll: true });
        return;
      }
      const botao = evento.target.closest("[data-ler]");
      if (botao) abrirPeloBotao(botao, "data-ler");
    });
    listaEmAndamento.addEventListener("click", evento => {
      const botao = evento.target.closest("[data-retomar]");
      if (botao) abrirPeloBotao(botao, "data-retomar");
    });
    anterior.addEventListener("click", () => { if (livroAberto && indiceCapitulo > 0) renderizarCapitulo(R.obter(livroAberto), indiceCapitulo - 1); });
    proximo.addEventListener("click", () => { const livro = R.obter(livroAberto); if (livro && indiceCapitulo < livro.capitulos.length - 1) renderizarCapitulo(livro, indiceCapitulo + 1); });
    painelLeitura.addEventListener("scroll", () => {
      clearTimeout(timerProgresso);
      timerProgresso = setTimeout(salvarPosicao, 350);
    }, { passive: true });
    window.addEventListener("pagehide", salvarPosicao);

    btnFechar.addEventListener("click", pedirFechamento);
    document.addEventListener("keydown", evento => {
      if (evento.key === "Escape" && livroAberto) pedirFechamento();
    });
    window.addEventListener("popstate", fecharLeitura);

    // Pesquisa em tempo real
    campoBusca.addEventListener("input", mostrarObras);
    document.getElementById("formBusca").addEventListener("submit", evento => {
      evento.preventDefault();
      campoBusca.blur(); // recolhe o teclado do celular
    });
    btnLimparTexto.addEventListener("click", () => {
      campoBusca.value = "";
      mostrarObras();
      campoBusca.focus();
    });
    btnLimparBusca.addEventListener("click", () => {
      campoBusca.value = "";
      limparFiltros();
      mostrarObras();
      campoBusca.focus();
    });

    // Favoritar o livro aberto
    btnFavoritar.addEventListener("click", () => {
      if (!livroAberto) return;
      R.alternarFavorito(livroAberto);
      atualizarBotaoFavorito();
    });

    const btnLido = document.getElementById("btnLido");
    const marcarLido = () => { btnLido.textContent = R.ehLido(livroAberto) ? "✓ Lido" : "Marcar como lido"; };
    btnLido.addEventListener("click", () => { R.alternarLido(livroAberto); marcarLido(); });
    listaEmAndamento.addEventListener("click", evento => {
      const botao = evento.target.closest("[data-lido]");
      if (!botao) return;
      R.alternarLido(botao.dataset.lido);
      carregarBiblioteca();
    });

    carregarBiblioteca();

    // Abre direto a leitura quando vem de outra página (biblioteca.html?ler=ID)
    const idLeitura = new URLSearchParams(window.location.search).get("ler");
    if (idLeitura) abrirLeitura(idLeitura, { externa: true, capitulo: new URLSearchParams(window.location.search).get("cap") });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", iniciar);
  else iniciar();
})();
