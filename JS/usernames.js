// usernames.js — regras de @username sobre as contas já existentes (localStorage)
window.ReaderisoUsernames = (() => {
  "use strict";
  const CHAVE = "readerisoUsuarios";
  const PADRAO = /^[A-Za-z0-9_]{3,20}$/;
  const RESERVADO = "readeriso"; // conta predefinida

  function ler() {
    try {
      const lista = JSON.parse(localStorage.getItem(CHAVE));
      return Array.isArray(lista) ? lista : [];
    } catch { return []; }
  }

  const emUso = (nome, lista = ler()) => {
    const alvo = String(nome).toLowerCase();
    return alvo === RESERVADO || lista.some(c => String(c?.username || "").toLowerCase() === alvo);
  };

  // Contas antigas ganham um username único; nenhum outro campo é alterado
  function atribuirAntigos() {
    const lista = ler();
    const usados = new Set([RESERVADO]);
    const pendentes = lista.filter(conta => {
      if (!conta) return false;
      const atual = String(conta.username || "");
      if (PADRAO.test(atual) && !usados.has(atual.toLowerCase())) {
        usados.add(atual.toLowerCase());
        return false;
      }
      return true;
    });
    if (!pendentes.length) return;

    for (const conta of pendentes) {
      // Um nome em formato de e-mail nunca vira username
      const origem = String(conta.usuario || "");
      let base = (origem.includes("@") ? "" : origem)
        .normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
        .replace(/[^a-z0-9_]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 20);
      if (base.length < 3) base = "leitor";
      let nome = base;
      for (let n = 2; usados.has(nome); n++) nome = `${base.slice(0, 19 - String(n).length)}_${n}`;
      usados.add(nome);
      conta.username = nome;
    }
    try { localStorage.setItem(CHAVE, JSON.stringify(lista)); }
    catch (erro) { console.error("Não foi possível salvar os usernames:", erro); }
  }

  atribuirAntigos();
  return { PADRAO, emUso };
})();
