// pastas-janela.js — janela "Adicionar à pasta" (página do livro e editor)
window.abrirJanelaPastas = idLivro => {
  "use strict";
  const P = window.ReaderisoPastas, e = window.Readeriso.escaparHTML;
    const janela = document.createElement("dialog");
    janela.className = "rd-janela";
    const desenhar = (aviso = "") => {
      const pastas = [...P.minhas(), ...P.comigo().filter(p => p.papel === "colaborar")];
      janela.innerHTML = `<h2 class="fs-5">Adicionar à pasta</h2><p role="status">${aviso}</p>
        ${pastas.map(p => `<label class="d-block py-2"><input type="checkbox" value="${e(p.id)}" ${p.livros.some(l => l.id === idLivro) ? "checked" : ""}> ${e(p.nome)}</label>`).join("") || "<p>Você ainda não tem pastas.</p>"}
        <form><input class="campo" name="nome" placeholder="Nova pasta" maxlength="60" required aria-label="Nova pasta">
        <div class="janela-acoes"><button class="btn-secundario">Criar pasta</button><button type="button" class="btn-principal">Pronto</button></div></form>`;
    };
    janela.addEventListener("change", ev => {
      if (ev.target.type !== "checkbox") return;
      const ok = P[ev.target.checked ? "adicionar" : "remover"](ev.target.value, idLivro);
      desenhar(ok ? "" : "Não foi possível concluir.");
    });
    janela.addEventListener("submit", ev => { ev.preventDefault(); desenhar(P.criar(ev.target.nome.value, "") ? "" : "Não foi possível criar."); });
    janela.addEventListener("click", ev => { if (ev.target.matches("button[type=button]")) janela.close(); });
    janela.onclose = () => janela.remove();
    desenhar();
    document.body.append(janela);
    janela.showModal();
};
