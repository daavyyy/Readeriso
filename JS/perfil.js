// perfil.js — dados do usuário, foto, estatísticas e favoritos
(() => {
  "use strict";

  const TAMANHO_FOTO = 256; // a foto é reduzida para 256x256 para caber no localStorage

  // Corta a imagem em quadrado, reduz e devolve um texto (data URL) para guardar
  function prepararFoto(arquivo) {
    return new Promise((resolver, rejeitar) => {
      const leitor = new FileReader();
      leitor.onerror = () => rejeitar(new Error("leitura"));
      leitor.onload = () => {
        const imagem = new Image();
        imagem.onerror = () => rejeitar(new Error("imagem"));
        imagem.onload = () => {
          const lado = Math.min(imagem.width, imagem.height);
          const canvas = document.createElement("canvas");
          canvas.width = TAMANHO_FOTO;
          canvas.height = TAMANHO_FOTO;
          canvas.getContext("2d").drawImage(
            imagem,
            (imagem.width - lado) / 2, (imagem.height - lado) / 2, lado, lado,
            0, 0, TAMANHO_FOTO, TAMANHO_FOTO
          );
          resolver(canvas.toDataURL("image/jpeg", 0.85));
        };
        imagem.src = leitor.result;
      };
      leitor.readAsDataURL(arquivo);
    });
  }

  function iniciar() {
    const R = window.Readeriso;
    const escapar = R.escaparHTML;
    const doisDigitos = numero => String(numero).padStart(2, "0");
    const usuarioSolicitado = new URLSearchParams(window.location.search).get("usuario");
    if (usuarioSolicitado && R.idPerfilPublico(usuarioSolicitado) !== R.idUsuario()) {
      mostrarPerfilPublico(usuarioSolicitado);
      return;
    }

    function mostrarPerfilPublico(id) {
      const perfilPublico = R.obterPerfilPublico(id);
      const historias = R.historiasPublicasDoAutor(id);
      if (!perfilPublico) {
        document.querySelector("main").innerHTML = '<section class="secao sem-resultado"><h1>Perfil indisponível</h1><p>Este perfil não está disponível.</p><a class="btn-principal" href="explorar.html">Voltar ao Explorar</a></section>';
        return;
      }

      document.title = `Readeriso | ${perfilPublico.nome}`;
      document.getElementById("nomeUsuario").textContent = perfilPublico.nome;
      document.getElementById("avatar").innerHTML = R.avatarHTML(perfilPublico.nome, perfilPublico.foto);
      document.getElementById("bioUsuario").textContent = perfilPublico.bio;
      // Identificador secundário do perfil
      const arroba = document.getElementById("usernameUsuario");
      arroba.textContent = perfilPublico.username ? `@${perfilPublico.username}` : "";
      arroba.hidden = !perfilPublico.username;
      document.getElementById("modalPerfil").remove();
      document.querySelector(".hero-acoes").hidden = true;
      document.getElementById("secaoDestaques").hidden = true;
      document.getElementById("favoritos").hidden = true;
      document.getElementById("secaoHistoriasAutor").hidden = false;
      document.getElementById("nomeAutorSecao").textContent = perfilPublico.nome;

      // Números públicos consideram somente histórias publicadas.
      const visualizacoes = historias.reduce((soma, livro) => soma + R.contarVisualizacoes(livro.id), 0);
      const favoritos = historias.reduce((soma, livro) => soma + R.contarFavoritos(livro.id), 0);
      document.getElementById("totalHistorias").textContent = doisDigitos(historias.length);
      document.getElementById("totalPublicadas").textContent = doisDigitos(historias.length);
      document.getElementById("totalVisualizacoes").textContent = visualizacoes.toLocaleString("pt-BR");
      document.getElementById("totalFavoritosRecebidos").textContent = favoritos.toLocaleString("pt-BR");
      document.getElementById("totalPalavras").parentElement.hidden = true;
      document.getElementById("totalFavoritos").parentElement.hidden = true;

      const grade = document.getElementById("gradeHistoriasAutor");
      grade.innerHTML = historias.map(livro => `
        <article class="card-historia">
          <a class="capa-historia${livro.capa ? "" : " sem-capa"}" href="biblioteca.html?ler=${encodeURIComponent(livro.id)}" aria-label="Ler ${escapar(livro.titulo)}">
            ${livro.capa ? `<img src="${escapar(livro.capa)}" alt="Capa de ${escapar(livro.titulo)}" loading="lazy">` : "<span aria-hidden=\"true\">▧</span>"}
          </a>
          <p class="genero">${escapar(livro.genero.toUpperCase())}</p>
          <h3><a href="biblioteca.html?ler=${encodeURIComponent(livro.id)}">${escapar(livro.titulo)}</a></h3>
          <p class="descricao-historia">${escapar(livro.descricao || "Sem descrição.")}</p>
          <p class="stats-livro">${R.textoEstatisticas(livro.id)}</p>
          <a href="biblioteca.html?ler=${encodeURIComponent(livro.id)}" class="link-ver-todas">Ler ↗</a>
        </article>`).join("");
      document.getElementById("semHistoriasAutor").hidden = historias.length > 0;
    }

    // ===== Dados do usuário (guardados por conta) =====
    const usuario = R.usuarioAtual();
    const perfil = {
      nome: usuario.usuario,
      bio: "Apaixonado por livros, histórias e novos mundos.",
      foto: "",
      ...R.obterPerfil()
    };
    if (perfil.nome.includes("@")) perfil.nome = R.autorDe({ autorId: R.idUsuario() }).nome;

    function mostrarPerfil() {
      document.getElementById("nomeUsuario").textContent = perfil.nome;
      document.getElementById("avatar").innerHTML = R.avatarHTML(perfil.nome, perfil.foto);
      const username = R.autorDe({ autorId: R.idUsuario() }).username;
      document.getElementById("usernameUsuario").textContent = username ? `@${username}` : "";
      document.getElementById("bioUsuario").textContent = perfil.bio;
    }

    // ===== Estatísticas =====
    function mostrarEstatisticas(totalFavoritos) {
      const historias = R.listar(); // só as desta conta
      const publicadas = historias.filter(livro => livro.publicada);
      const palavras = historias
        .flatMap(livro => livro.capitulos)
        .reduce((soma, capitulo) => soma + (capitulo.conteudo.trim() ? capitulo.conteudo.trim().split(/\s+/).length : 0), 0);

      const visualizacoes = publicadas.reduce((soma, livro) => soma + R.contarVisualizacoes(livro.id), 0);
      const favoritosRecebidos = publicadas.reduce((soma, livro) => soma + R.contarFavoritos(livro.id), 0);

      document.getElementById("totalHistorias").textContent = doisDigitos(historias.length);
      document.getElementById("totalPublicadas").textContent = doisDigitos(publicadas.length);
      document.getElementById("totalPalavras").textContent = palavras.toLocaleString("pt-BR");
      document.getElementById("totalVisualizacoes").textContent = visualizacoes.toLocaleString("pt-BR");
      document.getElementById("totalFavoritosRecebidos").textContent = favoritosRecebidos.toLocaleString("pt-BR");
      document.getElementById("totalFavoritos").textContent = doisDigitos(totalFavoritos);
    }

    // ===== Cards e favoritos =====
    function criarCard(livro) {
      const favorito = R.ehFavorito(livro.id);

      return `
        <article class="card-historia">
          <div class="capa-historia${livro.capa ? "" : " sem-capa"}">
            ${livro.capa
              ? `<img src="${escapar(livro.capa)}" alt="Capa de ${escapar(livro.titulo)}" loading="lazy">`
              : `<span aria-hidden="true">▧</span>`}
            <button type="button" class="btn-favorito" data-favorito="${escapar(livro.id)}"
              aria-pressed="${favorito}" aria-label="${favorito ? "Remover dos" : "Adicionar aos"} favoritos">
              ${favorito ? "♥" : "♡"}
            </button>
          </div>
          <p class="genero">${escapar(livro.genero.toUpperCase())}</p>
          <h3>${escapar(livro.titulo)}</h3>
          <p class="descricao-historia">${escapar(livro.descricao)}</p>
          <p class="autor-historia">${escapar(livro.autor)}${livro.autorUsuario ? `<small class="arroba">@${escapar(livro.autorUsuario)}</small>` : ""}</p>
          <a href="${escapar(livro.link)}" class="link-ver-todas">Ler ↗</a>
        </article>
      `;
    }

    function mostrarLivros() {
      const catalogo = R.catalogo();
      const sugestoes = catalogo.filter(livro => !livro.propria); // não favorita o próprio livro
      const escolhidos = catalogo.filter(livro => R.ehFavorito(livro.id));

      document.getElementById("gradeLivros").innerHTML = sugestoes.length
        ? sugestoes.map(criarCard).join("")
        : `<p class="sem-resultado">Nenhuma história de outros autores por aqui ainda.</p>`;
      document.getElementById("gradeFavoritos").innerHTML = escolhidos.map(criarCard).join("");
      document.getElementById("semFavoritos").hidden = escolhidos.length > 0;
      mostrarEstatisticas(escolhidos.length);
    }

    // Coração: adiciona/remove dos favoritos desta conta
    document.addEventListener("click", evento => {
      const botao = evento.target.closest("[data-favorito]");
      if (!botao) return;

      R.alternarFavorito(botao.dataset.favorito);
      mostrarLivros();
    });

    // ===== Editar perfil =====
    const modal = document.getElementById("modalPerfil");
    const campoNome = document.getElementById("campoNome");
    const campoBio = document.getElementById("campoBio");
    const campoFoto = document.getElementById("campoFoto");
    const previaFoto = document.getElementById("previaFoto");
    const btnRemoverFoto = document.getElementById("btnRemoverFoto");
    const erroFoto = document.getElementById("erroFoto");

    let fotoTemporaria = ""; // só vira definitiva ao clicar em Salvar

    function mostrarPrevia() {
      previaFoto.innerHTML = R.avatarHTML(campoNome.value || perfil.nome, fotoTemporaria);
      btnRemoverFoto.hidden = !fotoTemporaria;
    }

    // Preenche o formulário ao abrir o modal
    modal.addEventListener("show.bs.modal", () => {
      campoNome.value = perfil.nome;
      campoBio.value = perfil.bio;
      fotoTemporaria = perfil.foto;
      erroFoto.textContent = "";
      mostrarPrevia();
    });

    campoNome.addEventListener("input", mostrarPrevia);

    campoFoto.addEventListener("change", async () => {
      const arquivo = campoFoto.files[0];
      if (!arquivo) return;

      erroFoto.textContent = "";
      if (!arquivo.type.startsWith("image/")) {
        erroFoto.textContent = "Escolha um arquivo de imagem.";
      } else {
        try {
          fotoTemporaria = await prepararFoto(arquivo);
          mostrarPrevia();
        } catch {
          erroFoto.textContent = "Não foi possível ler essa imagem.";
        }
      }
      campoFoto.value = "";
    });

    btnRemoverFoto.addEventListener("click", () => {
      fotoTemporaria = "";
      mostrarPrevia();
    });

    document.getElementById("formPerfil").addEventListener("submit", evento => {
      evento.preventDefault();

      const novo = {
        nome: campoNome.value.trim() || usuario.usuario,
        bio: campoBio.value.trim(),
        foto: fotoTemporaria
      };

      if (novo.nome.includes("@")) {
        erroFoto.textContent = "O nome de exibição não pode conter @ nem e-mail.";
        return;
      }

      if (!R.salvarPerfil(novo)) {
        erroFoto.textContent = "Não foi possível salvar. Tente uma foto menor.";
        return;
      }

      Object.assign(perfil, novo);
      mostrarPerfil();
      bootstrap.Modal.getInstance(modal).hide();
    });

    // Sair da conta (função do auth.js)
    document.getElementById("btnSair").addEventListener("click", sairDaConta);

    mostrarPerfil();
    mostrarLivros();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", iniciar);
  else iniciar();
})();
