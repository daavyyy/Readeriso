// pastas-tela.js — interface de pastas.html
document.addEventListener("DOMContentLoaded", () => {
  "use strict";
  const R = window.Readeriso, P = window.ReaderisoPastas, e = R.escaparHTML;
  const q = new URLSearchParams(location.search), raiz = document.getElementById("pastas");
  const ICONE = { publica: "Pública", privada: "Privada", compartilhada: "Compartilhada" };
  let aberta = q.get("p"), achados = [];
  const botao = (acao, rotulo, dado = "") => `<button type="button" class="btn-secundario" data-acao="${acao}" data-v="${e(dado)}">${rotulo}</button>`;

  const cartao = p => `<article class="card-historia">
    <p class="genero">${ICONE[p.visibilidade]}</p><h3>${e(p.nome)}</h3>
    <p class="info-livro">${e(p.categoria || "Sem categoria")} · ${p.livros.length} item(ns)</p>
    ${botao("abrir", "Abrir", p.id)}</article>`;
  const secao = (titulo, lista, vazio) => `<h2>${titulo}</h2><div class="lista-historias">${lista.map(cartao).join("") || `<p class="sem-resultado">${vazio}</p>`}</div>`;

  // Volta para o perfil de quem é a pasta
  let perfilDeVolta = "perfil.html";
  // Janela no estilo do Readeriso (no lugar das caixas brancas do navegador)
  function janela(titulo, corpo, rotulo, aoConfirmar) {
    const d = document.createElement("dialog");
    d.className = "rd-janela";
    d.innerHTML = `<form><h2 class="fs-5">${titulo}</h2>${corpo}<div class="janela-acoes"><button type="button" class="btn-secundario">Cancelar</button><button class="btn-principal">${rotulo}</button></div></form>`;
    d.querySelector("[type=button]").onclick = () => d.close();
    d.querySelector("form").onsubmit = ev => { ev.preventDefault(); aoConfirmar(ev.target); d.close(); };
    d.onclose = () => d.remove();
    document.body.append(d);
    d.showModal();
  }

  function detalhe(p) {
    perfilDeVolta = p.papel === "dono" ? "perfil.html" : `perfil.html?usuario=${encodeURIComponent(p.dono)}`;
    const dono = p.papel === "dono", edita = dono || p.papel === "colaborar";
    const dentro = new Set(p.livros.map(l => l.id));
    const opcoes = [...R.listar(), ...R.listarPublicadas().filter(l => l.autorId !== R.idUsuario())]
      .filter(l => !dentro.has(l.id) && (dono || l.publicada));
    const tipo = l => l.autorId === R.idUsuario() ? "Minha obra" : "Livro";
    return `${botao("voltar", "← Voltar ao perfil")}
      <div class="painel"><h2>${e(p.nome)}</h2><p class="info-livro">${ICONE[p.visibilidade]} · ${e(p.categoria)}</p>
      ${dono ? `<div class="linha">
        <label>Privacidade <select class="campo" data-muda="vis">${Object.keys(ICONE).map(v => `<option value="${v}" ${v === p.visibilidade ? "selected" : ""}>${ICONE[v]}</option>`).join("")}</select></label>
        ${botao("renomear", "Editar nome")} ${botao("excluir", "Excluir pasta")}</div>` : ""}</div>
      ${edita && opcoes.length ? `<div class="linha"><select class="campo" id="novoLivro" aria-label="Livro ou obra">${opcoes.map(l => `<option value="${e(l.id)}">${tipo(l)}: ${e(l.titulo || "Sem título")}</option>`).join("")}</select>${botao("adicionar", "Adicionar livro")}</div>` : ""}
      <div class="lista-historias">${p.livros.map(l => `<article class="card-historia">
        <p class="genero">${tipo(l)}</p><h3>${e(l.titulo || "Sem título")}</h3><p class="info-livro">${e(R.textoGeneros(l))}${l.publicada ? "" : " · Rascunho (só você vê)"}</p>
        <a class="btn-principal" href="${l.publicada ? "biblioteca.html?ler=" : "editor.html?id="}${encodeURIComponent(l.id)}">Abrir</a>
        ${edita ? botao("remover", "Remover", l.id) : ""}</article>`).join("") || `<p class="sem-resultado">Pasta vazia.</p>`}</div>
      ${dono ? `<h3>Compartilhar</h3>
        <div class="linha">${p.segredo ? botao("copiar", "Copiar link") + botao("semLink", "Desativar link") : botao("comLink", p.visibilidade === "publica" ? "Gerar link" : "Gerar link de visualização")}</div>
        <div class="linha"><input class="campo" id="busca" placeholder="Nome ou @username" aria-label="Buscar pessoa">${botao("buscar", "Buscar")}</div>
        ${achados.map(u => `<div class="linha">${e(u.nome)} @${e(u.username)} ${botao("ver", "Só visualizar", u.ref)} ${botao("colaborar", "Colaborar", u.ref)}</div>`).join("")}
        <h3>Pessoas com acesso</h3>${p.visibilidade === "privada" && p.membros.length ? "<p>Acesso suspenso enquanto a pasta for privada.</p>" : ""}
        ${p.membros.map(m => `<div class="linha">${e(m.nome)}: ${m.permissao === "ver" ? "visualiza" : "colabora"} ${botao("revogar", "Revogar", m.ref)}</div>`).join("") || "<p>Só você.</p>"}` : ""}`;
  }

  function render() {
    if (aberta) {
      const p = P.obter(aberta, q.get("k"));
      raiz.innerHTML = p ? detalhe(p) : `${botao("voltar", "← Voltar ao perfil")}<p class="sem-resultado">Pasta não encontrada ou sem acesso.</p>`;
    } else if (q.get("usuario")) {
      raiz.innerHTML = secao("Pastas públicas", P.publicasDe(R.idPerfilPublico(q.get("usuario"))), "Nenhuma pasta pública.");
    } else {
      raiz.innerHTML = `<form class="linha" id="nova"><input class="campo" name="nome" placeholder="Nome da pasta" maxlength="60" required aria-label="Nome da pasta"><input class="campo" name="categoria" placeholder="Categoria ou interesse" maxlength="40" aria-label="Categoria"><button class="btn-principal">+ Criar pasta</button></form>
        ${secao("Minhas pastas", P.minhas(), "Crie sua primeira pasta acima.")}${secao("Compartilhadas comigo", P.comigo(), "Nada por aqui ainda.")}`;
    }
  }
  const avisar = ok => { document.getElementById("aviso").textContent = ok ? "" : "Não foi possível concluir a ação."; };

  raiz.addEventListener("submit", ev => {
    ev.preventDefault();
    avisar(P.criar(ev.target.nome.value, ev.target.categoria.value)); render();
  });
  raiz.addEventListener("change", ev => {
    if (ev.target.dataset.muda) { avisar(P.privacidade(aberta, ev.target.value)); render(); }
  });
  raiz.addEventListener("click", ev => {
    const b = ev.target.closest("[data-acao]");
    if (!b) return;
    const { acao, v } = b.dataset;
    let ok = true;
    if (acao === "abrir") aberta = v;
    if (acao === "voltar") { location.href = perfilDeVolta; return; }
    if (acao === "adicionar") ok = P.adicionar(aberta, document.getElementById("novoLivro").value);
    if (acao === "remover") ok = P.remover(aberta, v);
    if (acao === "renomear") {
      const p = P.obter(aberta);
      janela("Editar pasta", `<input class="campo" name="nome" maxlength="60" required aria-label="Nome" value="${e(p.nome)}"><input class="campo mt-2" name="categoria" maxlength="40" placeholder="Categoria" aria-label="Categoria" value="${e(p.categoria)}">`, "Salvar",
        form => { avisar(P.renomear(aberta, form.nome.value, form.categoria.value)); render(); });
      return;
    }
    if (acao === "excluir") {
      janela("Excluir esta pasta?", "<p>Os livros continuam salvos.</p>", "Excluir", () => { if (P.excluir(aberta)) location.href = "perfil.html"; else avisar(false); });
      return;
    }
    if (acao === "buscar") achados = R.pesquisarUsuarios(document.getElementById("busca").value);
    if (acao === "ver" || acao === "colaborar") { ok = P.convidar(aberta, v, acao); achados = []; }
    if (acao === "revogar") ok = P.revogar(aberta, v);
    if (acao === "comLink" || acao === "semLink") ok = P.link(aberta, acao === "comLink");
    if (acao === "copiar") {
      const url = `${location.href.split("?")[0]}?p=${encodeURIComponent(aberta)}&k=${P.obter(aberta).segredo}`;
      janela("Link da pasta", `<input class="campo" readonly aria-label="Link" value="${e(url)}" onfocus="this.select()">`, "Fechar", () => {});
      return;
    }
    avisar(ok); render();
  });
  // Mudanças feitas em outra aba (ex.: acesso revogado) valem na hora
  addEventListener("storage", render);
  render();
});
