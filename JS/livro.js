// livro.js — página do livro: capa, curtida, nota, capítulos, comentários e pastas
(() => {
  "use strict";
  const R = window.Readeriso, S = window.ReaderisoSocial, P = window.ReaderisoPastas, e = R.escaparHTML;
  const raiz = document.getElementById("livro");
  const livro = R.obter(new URLSearchParams(location.search).get("id"));
  if (!livro?.publicada) {
    raiz.innerHTML = '<p class="sem-resultado">Livro não encontrado. <a href="biblioteca.html">Voltar à Biblioteca</a></p>';
    return;
  }
  const id = encodeURIComponent(livro.id), autor = R.autorDe(livro), meu = livro.autorId === R.idUsuario();
  document.title = `Readeriso | ${livro.titulo}`;
  raiz.innerHTML = `
    <section class="ficha">
      <div class="ficha-capa">${livro.capa ? `<img src="${e(livro.capa)}" alt="Capa de ${e(livro.titulo)}">` : `<strong>${e(livro.titulo)}</strong>`}</div>
      <div>
        <p class="genero">${e(R.textoGeneros(livro))}</p>
        <h1>${e(livro.titulo)}</h1>
        <p>por <a href="perfil.html?usuario=${encodeURIComponent(R.referenciaPerfilPublico(livro.autorId))}">${e(autor.nome)}</a></p>
        <p>${e(livro.descricao)}</p>
        ${R.tagsHTML(livro.tags)}
        <div class="ficha-acoes">
          <a class="btn-principal" href="biblioteca.html?ler=${id}">Ler</a>
          ${meu ? "" : '<button type="button" class="btn-secundario" id="favoritar"></button>'}
          <button type="button" class="btn-secundario" id="lido"></button>
          <button type="button" class="btn-secundario" id="guardar">Adicionar à pasta</button>
        </div>
        <rd-interacoes completo obra="${e(livro.id)}"></rd-interacoes>
      </div>
    </section>
    <h2>Capítulos<span>.</span></h2>
    <ol class="indice" id="indice"></ol>
    <rd-comentarios obra="${e(livro.id)}"></rd-comentarios>`;

  const indice = () => {
    document.getElementById("indice").innerHTML = livro.capitulos.map((c, i) => {
      const chave = `${livro.id}::${c.id}`, nota = S.avaliacoes(chave);
      return `<li><a href="biblioteca.html?ler=${id}&cap=${encodeURIComponent(c.id)}">
        <span>${i + 1}. ${e(c.titulo || `Capítulo ${i + 1}`)}</span>
        <small>${nota.total ? `★ ${nota.media.toFixed(1).replace(".", ",")}` : "Sem nota"} · ${S.totalComentarios(chave)} comentário(s)</small></a></li>`;
    }).join("");
  };
  indice();
  addEventListener("pageshow", indice);

  const favoritar = document.getElementById("favoritar");
  const marcar = () => { if (favoritar) favoritar.textContent = R.ehFavorito(livro.id) ? "♥ Favoritado" : "♡ Favoritar"; };
  marcar();
  favoritar?.addEventListener("click", () => { R.alternarFavorito(livro.id); marcar(); });

  const lido = document.getElementById("lido");
  const marcarLido = () => { lido.textContent = R.ehLido(livro.id) ? "✓ Lido" : "Marcar como lido"; lido.setAttribute("aria-pressed", R.ehLido(livro.id)); };
  marcarLido();
  lido.addEventListener("click", () => { R.alternarLido(livro.id); marcarLido(); });
  addEventListener("pageshow", marcarLido);

  document.getElementById("guardar").addEventListener("click", () => window.abrirJanelaPastas(livro.id));
})();
