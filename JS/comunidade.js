/* comunidade.js — componentes reutilizáveis da comunidade. Basta escrever no HTML:
   <rd-interacoes obra="ID" [completo]>   curtida, nota média e comentários
   <rd-comentarios obra="ID">             lista e formulário de comentários
   <rd-seguidores perfil="REF">           botão seguir, contagens e listas
   Os dados e as permissões ficam em social.js. */
(() => {
  "use strict";

  const R = window.Readeriso;
  const S = window.ReaderisoSocial;
  const e = R.escaparHTML;
  const plural = (n, um, varios) => `${n.toLocaleString("pt-BR")} ${n === 1 ? um : varios}`;
  const POLEGAR = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M7 10v11H3V10zM7 10l5-8a3 3 0 0 1 2 3l-1 4h6a2 2 0 0 1 2 2.4l-1.6 8A2 2 0 0 1 17.4 21H7"/></svg>';

  // ===== Mensagens e confirmação =====
  let temporizador;
  function avisar({ ok, mensagem }) {
    let aviso = document.getElementById("rdAviso");
    if (!aviso) {
      aviso = document.createElement("p");
      aviso.id = "rdAviso";
      aviso.setAttribute("role", "status");
    }
    // Com uma janela aberta, o aviso precisa estar dentro dela para aparecer
    (document.querySelector("dialog[open]") || document.body).append(aviso);
    aviso.className = `rd-aviso mensagem${ok ? " sucesso" : ""}`;
    aviso.textContent = mensagem;
    clearTimeout(temporizador);
    temporizador = setTimeout(() => aviso.remove(), 4000);
  }

  function abrirJanela(classe, html) {
    const janela = document.createElement("dialog");
    janela.className = `rd-janela ${classe}`;
    janela.innerHTML = html;
    // Esc fecha só a janela, sem fechar também o leitor que está atrás
    janela.addEventListener("keydown", ev => { if (ev.key === "Escape") ev.stopPropagation(); });
    janela.addEventListener("click", ev => {
      if (ev.target === janela || ev.target.closest("[data-fechar]")) janela.close();
    });
    janela.addEventListener("close", () => janela.remove());
    document.body.append(janela);
    janela.showModal();
    return janela;
  }

  const confirmar = (pergunta, acao) => new Promise(resolver => {
    const janela = abrirJanela("rd-confirmacao", `
      <p>${e(pergunta)}</p>
      <div class="janela-acoes">
        <button type="button" class="btn-secundario" data-fechar autofocus>Cancelar</button>
        <button type="button" class="btn-principal" data-ok>${e(acao)}</button>
      </div>`);
    janela.querySelector("[data-ok]").addEventListener("click", () => janela.close("ok"));
    janela.addEventListener("close", () => resolver(janela.returnValue === "ok"));
  });

  // Base: monta uma vez e atualiza quando os dados mudam (nesta aba ou em outra)
  const vivos = new Set();
  class Componente extends HTMLElement {
    connectedCallback() {
      if (!this.montado) {
        this.montado = true;
        this.montar();
      }
      vivos.add(this);
      this.atualizar();
    }
    disconnectedCallback() { vivos.delete(this); }
  }
  const atualizarTodos = () => vivos.forEach(c => c.atualizar());
  window.addEventListener(S.EVENTO, atualizarTodos);
  window.addEventListener("storage", atualizarTodos);
  window.addEventListener("pageshow", ev => { if (ev.persisted) atualizarTodos(); });

  // ===== Curtida + avaliação =====
  customElements.define("rd-interacoes", class extends Componente {
    montar() {
      const completo = this.hasAttribute("completo");
      this.innerHTML = `
        <div class="rd-linha">
          <button type="button" class="rd-curtir">${POLEGAR}<span></span><b></b></button>
          <span class="rd-nota"></span>
          ${completo ? "" : '<span class="rd-total-comentarios"></span><a class="rd-ver-livro">Ver livro</a>'}
        </div>
        ${completo ? `
        <div class="rd-avaliar">
          <span class="rd-rotulo">Sua avaliação</span>
          <div class="rd-estrelas" role="group" aria-label="Sua avaliação, de 1 a 5 estrelas">
            ${[1, 2, 3, 4, 5].map(n => `<button type="button" data-nota="${n}" aria-label="Dar ${plural(n, "estrela", "estrelas")}">★</button>`).join("")}
          </div>
          <button type="button" class="rd-texto-botao rd-remover-nota">Remover avaliação</button>
        </div>
        <p class="rd-propria">Esta obra é sua: leitores podem curtir e avaliar.</p>` : ""}`;

      this.addEventListener("click", async ev => {
        const botao = ev.target.closest("button");
        if (!botao) return;
        const id = this.getAttribute("obra");
        if (botao.classList.contains("rd-curtir")) {
          avisar(S.definirCurtida(id, botao.getAttribute("aria-pressed") !== "true"));
        } else if (botao.dataset.nota) {
          avisar(S.definirAvaliacao(id, Number(botao.dataset.nota)));
        } else if (botao.classList.contains("rd-remover-nota")) {
          if (await confirmar("Remover a sua avaliação desta obra?", "Remover")) {
            avisar(S.definirAvaliacao(id, null));
            this.querySelector("[data-nota]")?.focus();
          }
        }
        this.atualizar(); // cobre o caso de a ação ter sido recusada
      });
    }

    atualizar() {
      const id = this.getAttribute("obra");
      const livro = id && S.obraPublicada(id);
      this.hidden = !livro;
      if (!livro) return;
      const propria = livro.autorId === S.sessao();
      const { total, curtiu } = S.curtidas(id);
      const nota = S.avaliacoes(id);

      const curtir = this.querySelector(".rd-curtir");
      curtir.setAttribute("aria-pressed", String(curtiu));
      curtir.disabled = propria;
      curtir.hidden = id.includes("::"); // a curtida é só do livro
      const ver = this.querySelector(".rd-ver-livro");
      if (ver) ver.href = `livro.html?id=${encodeURIComponent(id)}`;
      curtir.title = propria ? "Você não pode curtir a própria obra" : "";
      curtir.querySelector("span").textContent = propria ? "Curtidas" : curtiu ? "Curtido" : "Curtir";
      curtir.querySelector("b").textContent = total.toLocaleString("pt-BR");

      this.querySelector(".rd-nota").innerHTML = nota.total
        ? `<i aria-hidden="true">★</i> <strong>${nota.media.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}</strong> <span class="visually-hidden">de 5, </span>(${plural(nota.total, "avaliação", "avaliações")})`
        : "Sem avaliações";

      const comentarios = this.querySelector(".rd-total-comentarios");
      if (comentarios) comentarios.textContent = plural(S.totalComentarios(id), "comentário", "comentários");

      if (!this.hasAttribute("completo")) return;
      this.querySelector(".rd-avaliar").hidden = propria;
      this.querySelector(".rd-propria").hidden = !propria;
      this.querySelectorAll("[data-nota]").forEach(b => {
        b.classList.toggle("cheia", Number(b.dataset.nota) <= nota.minha);
        b.setAttribute("aria-pressed", String(Number(b.dataset.nota) === nota.minha));
      });
      this.querySelector(".rd-remover-nota").hidden = !nota.minha;
    }
  });

  // ===== Comentários =====
  const data = ms => new Date(ms).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
  const linkPerfil = ref => `perfil.html?usuario=${encodeURIComponent(ref)}`;
  const avatar = p => `<span class="rd-avatar" aria-hidden="true">${R.avatarHTML(p.nome, p.foto)}</span>`;
  const campoTexto = (rotulo, valor = "") => `
    <textarea class="campo" maxlength="${S.MAX_COMENTARIO}" rows="3" aria-label="${rotulo}" placeholder="O que você achou desta história?">${e(valor)}</textarea>
    <span class="rd-contagem">${valor.length}/${S.MAX_COMENTARIO}</span>`;

  customElements.define("rd-comentarios", class extends Componente {
    static observedAttributes = ["obra"];

    // Trocou de obra: o rascunho e a edição da anterior não podem passar para esta
    attributeChangedCallback() {
      if (!this.montado) return;
      this.montar();
      this.atualizar();
    }

    montar() {
      this.editando = null;
      this.respondendo = null;
      this.limite = 20;
      this.innerHTML = `
        <h3>${this.getAttribute("obra")?.includes("::") ? "Comentários do capítulo" : "Comentários do livro"} <span class="rd-qtd"></span></h3>
        <form class="rd-novo" novalidate>
          ${campoTexto("Escreva um comentário")}
          <button type="submit" class="btn-principal">Comentar</button>
        </form>
        <ul class="rd-lista"></ul>
        <p class="rd-vazio">Nenhum comentário ainda. Seja a primeira pessoa a comentar.</p>
        <button type="button" class="btn-secundario rd-mais">Ver comentários mais antigos</button>`;
      if (this.ligado) return;
      this.ligado = true;

      this.addEventListener("input", ev => {
        if (ev.target.matches("textarea")) ev.target.nextElementSibling.textContent = `${ev.target.value.length}/${S.MAX_COMENTARIO}`;
      });

      // Esc no meio de um texto não deve fechar o leitor e perder o que foi escrito
      this.addEventListener("keydown", ev => {
        if (ev.key !== "Escape" || !ev.target.matches("textarea")) return;
        ev.stopPropagation();
        if (ev.target.closest(".rd-edicao")) this.encerrarEdicao();
        else ev.target.blur();
      });

      this.addEventListener("submit", ev => {
        ev.preventDefault();
        const id = this.getAttribute("obra");
        const texto = ev.target.querySelector("textarea").value;
        const edicao = ev.target.classList.contains("rd-edicao");
        const pai = ev.target.dataset.pai || null;
        const resultado = edicao ? S.editarComentario(id, this.editando, texto) : S.comentar(id, texto, pai);
        avisar(resultado);
        if (!resultado.ok) return;
        if (edicao) this.encerrarEdicao();
        else if (pai) { this.respondendo = null; ev.target.remove(); this.atualizar(); }
        else {
          ev.target.reset();
          ev.target.querySelector(".rd-contagem").textContent = `0/${S.MAX_COMENTARIO}`;
        }
      });

      this.addEventListener("click", async ev => {
        const botao = ev.target.closest("button");
        if (!botao) return;
        const id = this.getAttribute("obra");
        const item = botao.closest("[data-comentario]");
        if (botao.classList.contains("rd-mais")) {
          this.limite += 20;
          this.atualizar();
        } else if (botao.dataset.acao === "curtir") {
          avisar(S.curtirComentario(id, item.dataset.comentario, botao.getAttribute("aria-pressed") !== "true"));
        } else if (botao.dataset.acao === "responder") {
          this.respondendo = this.respondendo === item.dataset.comentario ? null : item.dataset.comentario;
          this.atualizar();
          this.querySelector(".rd-resposta textarea")?.focus();
        } else if (botao.dataset.acao === "editar") {
          this.editando = item.dataset.comentario;
          this.atualizar();
          const campo = this.querySelector(".rd-edicao textarea");
          campo.focus();
          campo.setSelectionRange(campo.value.length, campo.value.length);
        } else if (botao.dataset.acao === "cancelar") {
          this.encerrarEdicao();
        } else if (botao.dataset.acao === "excluir") {
          if (await confirmar("Excluir este comentário? Não dá para desfazer.", "Excluir")) {
            avisar(S.excluirComentario(id, item.dataset.comentario));
            this.querySelector(".rd-novo textarea").focus();
          }
        }
      });
    }

    encerrarEdicao() {
      const id = this.editando;
      this.editando = null;
      this.atualizar();
      this.querySelector(`[data-comentario="${CSS.escape(id)}"] [data-acao="editar"]`)?.focus();
    }

    atualizar() {
      const id = this.getAttribute("obra");
      if (!id) return;
      const todos = S.comentarios(id);
      const respostas = todos.flatMap(c => S.comentarios(id, c.id));
      const lista = this.querySelector(".rd-lista");
      // Preserva o que está sendo digitado quando a lista é redesenhada
      const rascunho = lista.querySelector(".rd-edicao textarea")?.value;
      const resposta = lista.querySelector(".rd-resposta textarea")?.value;
      const paiDaResposta = lista.querySelector(".rd-resposta")?.dataset.pai;
      if (![...todos, ...respostas].some(c => c.id === this.editando && c.meu)) this.editando = null;

      this.querySelector(".rd-qtd").textContent = `(${todos.length + respostas.length})`;
      this.querySelector(".rd-vazio").hidden = todos.length > 0;
      this.querySelector(".rd-mais").hidden = todos.length <= this.limite;

      const botaoTexto = (acao, rotulo, extra = "") => `<button type="button" class="rd-texto-botao" data-acao="${acao}" ${extra}>${rotulo}</button>`;
      const item = (c, filho) => {
        const autor = S.perfilResumido(c.autorId);
        const curtidas = c.curtidas || {};
        const curtiu = Object.hasOwn(curtidas, S.sessao());
        const antes = c.id === this.editando && lista.querySelector(`[data-comentario="${CSS.escape(c.id)}"] > .rd-corpo > .rd-edicao`);
        const corpo = c.id === this.editando
          ? `<form class="rd-edicao" novalidate>${campoTexto("Editar comentário", antes ? rascunho : c.texto)}
              <button type="submit" class="btn-principal">Salvar</button>
              <button type="button" class="btn-secundario" data-acao="cancelar">Cancelar</button></form>`
          : `<p class="rd-texto">${e(c.texto)}</p><p>
              ${botaoTexto("curtir", `${curtiu ? "Curtido" : "Curtir"} (${Object.keys(curtidas).length})`, `aria-pressed="${curtiu}"`)}
              ${filho ? "" : botaoTexto("responder", "Responder")}
              ${c.meu ? botaoTexto("editar", "Editar") + botaoTexto("excluir", "Excluir") : ""}</p>`;
        const filhos = filho ? "" : S.comentarios(id, c.id).reverse().map(r => item(r, true)).join("");
        const form = this.respondendo === c.id
          ? `<form class="rd-novo rd-resposta" data-pai="${e(c.id)}" novalidate>${campoTexto("Escreva uma resposta", paiDaResposta === c.id ? resposta : "")}<button type="submit" class="btn-principal">Responder</button></form>` : "";
        return `<li data-comentario="${e(c.id)}">
          <a href="${linkPerfil(autor.ref)}" tabindex="-1" aria-hidden="true">${avatar(autor)}</a>
          <div class="rd-corpo">
            <p class="rd-meta"><a href="${linkPerfil(autor.ref)}">${e(autor.nome)}</a>
              <time datetime="${new Date(c.criadoEm).toISOString()}">${data(c.criadoEm)}</time>
              ${c.editadoEm ? "(editado)" : ""}</p>
            ${corpo}${form}${filhos ? `<ul class="rd-respostas">${filhos}</ul>` : ""}
          </div></li>`;
      };
      lista.innerHTML = todos.slice(0, this.limite).map(c => item(c, false)).join("");
    }
  });

  // ===== Seguir e listas de seguidores =====
  customElements.define("rd-seguidores", class extends Componente {
    static observedAttributes = ["perfil"];
    attributeChangedCallback() { if (this.montado) this.atualizar(); }

    montar() {
      this.innerHTML = `
        <div class="rd-contagens">
          <button type="button" data-lista="seguidores"><b></b> <span></span></button>
          <button type="button" data-lista="seguindo"><b></b> <span>seguindo</span></button>
        </div>
        <button type="button" class="btn-principal rd-seguir"></button>`;

      this.addEventListener("click", ev => {
        const botao = ev.target.closest("button");
        if (!botao) return;
        const ref = this.getAttribute("perfil");
        if (botao.dataset.lista) return this.abrirLista(botao.dataset.lista);
        avisar(S.definirSeguir(ref, botao.getAttribute("aria-pressed") !== "true"));
        this.atualizar();
      });
    }

    abrirLista(tipo) {
      const pessoas = S.listaDeSeguimento(this.getAttribute("perfil"), tipo);
      abrirJanela("rd-pessoas", `
        <div class="rd-janela-topo">
          <h2>${tipo === "seguidores" ? "Seguidores" : "Seguindo"}</h2>
          <button type="button" class="btn-close btn-close-white" data-fechar aria-label="Fechar"></button>
        </div>
        ${pessoas.length ? `<ul>${pessoas.map(p => `
          <li><a href="${linkPerfil(p.ref)}">${avatar(p)}
            <span><strong>${e(p.nome)}</strong>${p.username ? `<small>@${e(p.username)}</small>` : ""}</span>
          </a></li>`).join("")}</ul>`
          : `<p class="rd-vazio">${tipo === "seguidores" ? "Ainda não há seguidores." : "Ainda não segue ninguém."}</p>`}`);
    }

    atualizar() {
      const ref = this.getAttribute("perfil");
      const dados = ref ? S.seguimento(ref) : { existe: false };
      this.hidden = !dados.existe;
      if (!dados.existe) return;
      const [seguidores, seguindo] = this.querySelectorAll("[data-lista]");
      seguidores.querySelector("b").textContent = dados.seguidores.toLocaleString("pt-BR");
      seguidores.querySelector("span").textContent = dados.seguidores === 1 ? "seguidor" : "seguidores";
      seguindo.querySelector("b").textContent = dados.seguindo.toLocaleString("pt-BR");
      const botao = this.querySelector(".rd-seguir");
      botao.hidden = dados.proprio;
      botao.classList.toggle("btn-principal", !dados.sigo);
      botao.classList.toggle("btn-secundario", dados.sigo);
      botao.setAttribute("aria-pressed", String(dados.sigo));
      botao.textContent = dados.sigo ? "Deixar de seguir" : "Seguir";
    }
  });
})();
