// classificacao.js — campos de gêneros e tags usados no editor e no modal "Nova história"
(() => {
  "use strict";

  // Botões de marcar/desmarcar; a obra sempre fica com pelo menos um gênero quando "minimo" é 1
  function seletorGeneros(raiz, { aoMudar = () => {}, minimo = 0 } = {}) {
    const R = window.Readeriso;
    let escolhidos = [];

    raiz.innerHTML = `<div class="opcoes-genero"></div><p class="ajuda-campo" aria-live="polite"></p>`;
    const [opcoes, ajuda] = raiz.children;
    const textoAjuda = "Marque um ou mais gêneros. Toque de novo para remover.";

    function desenhar() {
      // Gêneros antigos fora da lista predefinida continuam disponíveis
      const todos = [...new Set([...R.GENEROS, ...escolhidos])];
      opcoes.innerHTML = todos.map(g => {
        const ativo = escolhidos.includes(g);
        return `<button type="button" class="filtro${ativo ? " ativo" : ""}" data-genero="${R.escaparHTML(g)}" aria-pressed="${ativo}">${R.escaparHTML(g)}</button>`;
      }).join("");
    }

    opcoes.addEventListener("click", evento => {
      const botao = evento.target.closest("[data-genero]");
      if (!botao) return;
      const genero = botao.dataset.genero;
      const marcado = escolhidos.includes(genero);
      if (marcado && escolhidos.length <= minimo) {
        ajuda.textContent = "A obra precisa de pelo menos um gênero. Marque outro antes de remover este.";
        return;
      }
      escolhidos = marcado ? escolhidos.filter(g => g !== genero) : [...escolhidos, genero];
      ajuda.textContent = textoAjuda;
      desenhar();
      [...opcoes.children].find(b => b.dataset.genero === genero)?.focus();
      aoMudar();
    });

    return {
      obter: () => [...escolhidos],
      definir(lista) {
        escolhidos = [...lista];
        ajuda.textContent = textoAjuda;
        desenhar();
      }
    };
  }

  // Tags somente da lista predefinida (ninguém digita texto livre)
  function editorTags(raiz, { aoMudar = () => {} } = {}) {
    const R = window.Readeriso;
    let tags = [];
    raiz.innerHTML = '<div class="opcoes-genero"></div><p class="ajuda-campo" aria-live="polite"></p>';
    const [opcoes, ajuda] = raiz.children;
    const desenhar = () => {
      opcoes.innerHTML = R.TAGS.map(t => `<button type="button" class="filtro${tags.includes(t) ? " ativo" : ""}" data-tag-opcao="${t}" aria-pressed="${tags.includes(t)}">#${t}</button>`).join("");
      ajuda.textContent = `Toque para marcar. Máximo de ${R.MAX_TAGS}.`;
    };
    opcoes.addEventListener("click", ev => {
      const t = ev.target.closest("[data-tag-opcao]")?.dataset.tagOpcao;
      if (!t || (!tags.includes(t) && tags.length >= R.MAX_TAGS)) return;
      tags = tags.includes(t) ? tags.filter(x => x !== t) : [...tags, t];
      desenhar();
      opcoes.querySelector(`[data-tag-opcao="${t}"]`).focus();
      aoMudar();
    });
    return { confirmar: () => false, obter: () => [...tags], definir(novas) { tags = R.normalizarTags(novas); desenhar(); } };
  }

  window.ReaderisoCampos = { seletorGeneros, editorTags };
})();
