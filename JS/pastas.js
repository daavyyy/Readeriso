/* pastas.js — dados e permissões das pastas (localStorage).
   Toda leitura/escrita passa por aqui; num backend, as mesmas regras vão para o servidor.
   Guarda só IDs de livros, então nada é duplicado. */
window.ReaderisoPastas = (() => {
  "use strict";
  const R = window.Readeriso, CHAVE = "readeriso:pastas";
  const VIS = ["privada", "publica", "compartilhada"], PERM = ["ver", "colaborar"];
  const eu = () => localStorage.getItem("readerisoLogado") === "true" ? R.idUsuario() : "";
  // JSON corrompido lança erro, para nunca gravar por cima
  const ler = () => JSON.parse(localStorage.getItem(CHAVE) || "[]");

  function papel(p, segredo) {
    const u = eu();
    if (!u || !p) return "";
    if (p.dono === u) return "dono";
    if (p.visibilidade === "privada") return "";
    if (p.membros[u]) return p.membros[u];
    if (p.visibilidade === "publica" || (p.segredo && p.segredo === segredo)) return "ver";
    return "";
  }
  // Terceiros nunca recebem rascunhos, e-mails, membros nem o segredo do link
  function visao(p, segredo) {
    const meu = papel(p, segredo);
    if (!meu) return null;
    const livros = p.itens.map(R.obter).filter(l => l && (l.publicada || l.autorId === eu()));
    return { id: p.id, nome: p.nome, categoria: p.categoria, visibilidade: p.visibilidade, papel: meu, livros, dono: R.referenciaPerfilPublico(p.dono),
      segredo: meu === "dono" ? p.segredo : "",
      membros: meu !== "dono" ? [] : Object.entries(p.membros).map(([id, permissao]) =>
        ({ ref: R.referenciaPerfilPublico(id), nome: R.autorDe({ autorId: id }).nome, permissao })) };
  }
  function alterar(id, papeis, acao, segredo) {
    const lista = ler(), p = lista.find(x => x.id === id);
    if (!papeis.includes(papel(p, segredo))) return false;
    if (acao(p, lista) === false) return false;
    try { localStorage.setItem(CHAVE, JSON.stringify(lista)); return true; } catch { return false; }
  }
  const texto = (t, n) => String(t ?? "").trim().slice(0, n);

  return {
    obter: (id, segredo) => visao(ler().find(p => p.id === id), segredo),
    minhas: () => ler().filter(p => p.dono === eu()).map(p => visao(p)),
    comigo: () => ler().filter(p => p.dono !== eu() && p.visibilidade !== "privada" && p.membros[eu()]).map(p => visao(p)),
    publicasDe: dono => ler().filter(p => p.dono === dono && p.visibilidade === "publica").map(p => visao(p)).filter(Boolean),
    criar(nome, categoria) {
      if (!eu() || !texto(nome, 60)) return false;
      const lista = ler();
      lista.push({ id: R.gerarId(), dono: eu(), nome: texto(nome, 60), categoria: texto(categoria, 40),
        visibilidade: "privada", itens: [], membros: {}, segredo: "" });
      try { localStorage.setItem(CHAVE, JSON.stringify(lista)); return true; } catch { return false; }
    },
    renomear: (id, nome, categoria) => alterar(id, ["dono"], p => {
      if (!texto(nome, 60)) return false;
      p.nome = texto(nome, 60); p.categoria = texto(categoria, 40);
    }),
    excluir: id => alterar(id, ["dono"], (p, l) => { l.splice(l.indexOf(p), 1); }),
    privacidade: (id, v) => alterar(id, ["dono"], p => {
      if (!VIS.includes(v)) return false;
      p.visibilidade = v;
      if (v === "privada") p.segredo = ""; // links antigos deixam de valer
    }),
    adicionar: (id, livro) => alterar(id, ["dono", "colaborar"], p => {
      const l = R.obter(livro), u = eu();
      const meu = l && l.autorId === u, salvo = l && l.publicada; // qualquer livro publicado
      if (!(meu || salvo) || (p.dono !== u && !l.publicada) || p.itens.includes(l.id)) return false;
      p.itens.push(l.id);
    }),
    remover: (id, livro) => alterar(id, ["dono", "colaborar"], p => { p.itens = p.itens.filter(i => i !== livro); }),
    convidar: (id, ref, permissao) => alterar(id, ["dono"], p => {
      const u = R.idPerfilPublico(ref);
      if (!u || u === p.dono || !PERM.includes(permissao)) return false;
      p.membros[u] = permissao;
      if (p.visibilidade === "privada") p.visibilidade = "compartilhada";
    }),
    revogar: (id, ref) => alterar(id, ["dono"], p => { delete p.membros[R.idPerfilPublico(ref)]; }),
    link: (id, ativo) => alterar(id, ["dono"], p => {
      p.segredo = ativo ? window.crypto.getRandomValues(new Uint32Array(3)).join("-") : "";
      if (ativo && p.visibilidade === "privada") p.visibilidade = "compartilhada";
    })
  };
})();
