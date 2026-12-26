/* Temas visuais Readeriso. A preferência fica no perfil local da conta nesta etapa. */
(() => {
  "use strict";

  const TEMAS = [
    { id: "original", nome: "Original", cores: ["#0a0a0a", "#e50914", "#f5f5f5"] },
    { id: "oceano", nome: "Oceano", cores: ["#071923", "#1684ad", "#69e5ed"] },
    { id: "floresta", nome: "Floresta", cores: ["#0d1711", "#4c9a61", "#b7db91"] },
    { id: "lavanda", nome: "Lavanda", cores: ["#15101e", "#8e69bd", "#d6b7fa"] },
    { id: "rosa", nome: "Rosa", cores: ["#1d1017", "#d34c79", "#ffc0d1"] },
    { id: "ambar", nome: "Âmbar", cores: ["#1b140b", "#bd842e", "#f4d27c"] },
    { id: "monocromatico", nome: "Monocromático", cores: ["#101010", "#bcbcbc", "#ffffff"] },
    { id: "cereja", nome: "Cereja", cores: ["#1a0910", "#9d2047", "#f47a9c"] },
    { id: "ghost-roxo", nome: "Color Ghost Roxo", cores: ["#100b20", "#9b62ff", "#dfcaff"] },
    { id: "ghost-neon", nome: "Color Ghost Neon", cores: ["#07130f", "#31e99a", "#a5ffe0"] },
    { id: "ghost-azul", nome: "Color Ghost Azul", cores: ["#09101f", "#4d8dff", "#c4dbff"] },
    { id: "ghost-vermelho", nome: "Color Ghost Vermelho", cores: ["#170a0c", "#ff4d5e", "#ffc9ce"] }
  ];
  const CHAVE_USUARIO = "readerisoUsuarioAtual";
  const CHAVE_PERFIL = "readerisoPerfil";

  function obterItem(chave) {
    try { return localStorage.getItem(chave); } catch { return null; }
  }

  function json(chave) {
    try { return JSON.parse(obterItem(chave) || "null"); }
    catch { return null; }
  }

  function contaAtual() {
    if (obterItem("readerisoLogado") !== "true") return null;
    const conta = json(CHAVE_USUARIO);
    return conta && typeof conta.id === "string" && conta.id ? conta : null;
  }

  function temaSalvo(conta = contaAtual()) {
    if (!conta) return "original";
    const mapa = json(CHAVE_PERFIL);
    const registro = mapa && typeof mapa === "object" ? mapa[conta.id] : null;
    return TEMAS.some(tema => tema.id === registro?.tema) ? registro.tema : "original";
  }

  function aplicar(id) {
    const tema = TEMAS.find(item => item.id === id) || TEMAS[0];
    document.documentElement.dataset.tema = tema.id;
    document.documentElement.style.colorScheme = "dark";
    const corNavegador = document.querySelector('meta[name="theme-color"]');
    if (corNavegador) corNavegador.content = tema.cores[0];
    return tema.id;
  }

  function renderizarOpcoes() {
    const grade = document.getElementById("gradeTemas");
    if (!grade) return;
    const ativo = temaSalvo();
    grade.innerHTML = TEMAS.map(tema => `
      <article class="cartao-tema${tema.id === ativo ? " tema-ativo" : ""}">
        <div class="previa-tema" style="--previa-fundo:${tema.cores[0]};--previa-acento:${tema.cores[1]};--previa-luz:${tema.cores[2]}" aria-hidden="true"><i></i><i></i><i></i></div>
        <div class="cartao-tema-info"><h3>${tema.nome}</h3><span class="tema-status">${tema.id === ativo ? "Ativo" : ""}</span></div>
        <button type="button" class="btn-secundario" data-aplicar-tema="${tema.id}" ${tema.id === ativo ? "disabled" : ""}>${tema.id === ativo ? "Tema ativo" : "Aplicar"}</button>
      </article>`).join("");
  }

  function iniciar() {
    aplicar(temaSalvo());
    renderizarOpcoes();
    const grade = document.getElementById("gradeTemas");
    if (!grade) return;
    grade.addEventListener("click", evento => {
      const botao = evento.target.closest("[data-aplicar-tema]");
      if (!botao) return;
      const R = window.Readeriso;
      const tema = botao.dataset.aplicarTema;
      if (!R?.salvarTema(tema)) {
        const aviso = document.getElementById("avisoTema");
        if (aviso) aviso.textContent = "Entre na sua conta para salvar uma preferência de tema.";
        return;
      }
      aplicar(tema);
      renderizarOpcoes();
    });
    document.getElementById("restaurarTema")?.addEventListener("click", () => {
      if (window.Readeriso?.salvarTema("original")) {
        document.getElementById("avisoTema").textContent = "Tema Original aplicado.";
        aplicar("original");
        renderizarOpcoes();
      }
    });
  }

  window.ReaderisoTemas = { lista: TEMAS, aplicar, temaSalvo, restaurarOriginal() {
    const R = window.Readeriso;
    if (R?.salvarTema("original")) { aplicar("original"); renderizarOpcoes(); return true; }
    return false;
  } };

  // Aplica antes da primeira pintura para evitar flash do tema padrão.
  aplicar(temaSalvo());
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", iniciar, { once: true });
  else iniciar();
})();
