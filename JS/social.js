/* social.js — dados de comunidade (curtidas, avaliações, comentários e seguidores).
   Mesmo princípio do livros.js: toda leitura/escrita passa por aqui, para que um
   backend possa substituir o localStorage sem mudar as telas.

   Tabelas simuladas (a chave do objeto impede registros duplicados):
   - readeriso:curtidas     -> { idLivro: { idUsuario: criadoEm } }
   - readeriso:avaliacoes   -> { idLivro: { idUsuario: nota } }
   - readeriso:comentarios  -> { idLivro: [ { id, autorId, texto, criadoEm, editadoEm, respostaA } ] }
   - readeriso:seguindo     -> { idSeguidor: { idSeguido: criadoEm } }
*/
window.ReaderisoSocial = (() => {
  "use strict";

  const R = window.Readeriso;
  const CHAVES = {
    curtidas: "readeriso:curtidas",
    avaliacoes: "readeriso:avaliacoes",
    comentarios: "readeriso:comentarios",
    seguindo: "readeriso:seguindo"
  };
  const MAX_COMENTARIO = 1000;
  const EVENTO = "readeriso:social";

  // Dados corrompidos lançam erro: gravar por cima apagaria as interações de todos
  function ler(chave) {
    const dados = JSON.parse(localStorage.getItem(chave) || "{}");
    if (!dados || typeof dados !== "object" || Array.isArray(dados)) throw new Error(`Dados inválidos em ${chave}`);
    return dados;
  }
  // Versão para exibição: um problema nos dados não pode quebrar a página
  function consultar(chave) {
    try { return ler(chave); } catch (erro) { console.warn(erro); return {}; }
  }

  const falha = mensagem => ({ ok: false, mensagem });
  const sucesso = mensagem => ({ ok: true, mensagem });

  function sessao() {
    try { return localStorage.getItem("readerisoLogado") === "true" ? R.idUsuario() : ""; }
    catch { return ""; }
  }

  // Executa uma alteração já com a conta conferida e avisa a tela
  function alterar(chave, acao) {
    const usuario = sessao();
    if (!usuario) return falha("Entre na sua conta para interagir.");
    try {
      const dados = ler(chave);
      const resultado = acao(dados, usuario);
      if (!resultado.ok) return resultado;
      localStorage.setItem(chave, JSON.stringify(dados));
      window.dispatchEvent(new CustomEvent(EVENTO));
      return resultado;
    } catch (erro) {
      console.error("Erro ao salvar interação:", erro);
      return falha("Não foi possível salvar. O armazenamento do navegador pode estar cheio ou indisponível.");
    }
  }

  function obraPublicada(idLivro) {
    const [id, capitulo] = String(idLivro).split("::"); // "livro::capitulo" = um capítulo
    const livro = R.obter(id);
    if (!livro?.publicada || (capitulo && !livro.capitulos.some(c => c.id === capitulo))) return null;
    return capitulo ? { ...livro, id: idLivro } : livro;
  }
  const INDISPONIVEL = "Esta obra não está mais disponível.";

  // ===== Curtidas =====
  function curtidas(idLivro) {
    const lista = consultar(CHAVES.curtidas)[idLivro] || {};
    return { total: Object.keys(lista).length, curtiu: Object.hasOwn(lista, sessao()) };
  }

  // Recebe o estado desejado (e não "inverter"), para uma aba desatualizada não desfazer a ação
  function definirCurtida(idLivro, curtir) {
    return alterar(CHAVES.curtidas, (dados, usuario) => {
      const livro = obraPublicada(idLivro);
      if (!livro) return falha(INDISPONIVEL);
      if (livro.autorId === usuario) return falha("Você não pode curtir a própria obra.");
      const lista = dados[livro.id] || {};
      if (curtir) lista[usuario] ||= Date.now();
      else delete lista[usuario];
      dados[livro.id] = lista;
      return sucesso(curtir ? "Obra curtida." : "Curtida removida.");
    });
  }

  // ===== Avaliações =====
  const notaValida = nota => Number.isInteger(nota) && nota >= 1 && nota <= 5;

  function avaliacoes(idLivro) {
    const lista = consultar(CHAVES.avaliacoes)[idLivro] || {};
    const notas = Object.values(lista).filter(notaValida);
    return {
      total: notas.length,
      media: notas.length ? notas.reduce((a, b) => a + b, 0) / notas.length : 0,
      minha: notaValida(lista[sessao()]) ? lista[sessao()] : 0
    };
  }

  // nota null remove a avaliação
  function definirAvaliacao(idLivro, nota) {
    return alterar(CHAVES.avaliacoes, (dados, usuario) => {
      const livro = obraPublicada(idLivro);
      if (!livro) return falha(INDISPONIVEL);
      if (livro.autorId === usuario) return falha("Você não pode avaliar a própria obra.");
      if (nota !== null && !notaValida(nota)) return falha("A nota precisa ser de 1 a 5 estrelas.");
      const lista = dados[livro.id] || {};
      const existia = Object.hasOwn(lista, usuario);
      if (nota === null) delete lista[usuario];
      else lista[usuario] = nota;
      dados[livro.id] = lista;
      return sucesso(nota === null ? "Avaliação removida." : existia ? "Avaliação atualizada." : "Avaliação registrada.");
    });
  }

  // ===== Comentários =====
  const limparTexto = texto => String(texto ?? "")
    .replace(/\r\n?/g, "\n")
    .replace(/[\u200B-\u200D\u2060\uFEFF]/g, "") // caracteres invisíveis
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  function erroNoTexto(texto) {
    if (!texto) return "Escreva algo antes de enviar.";
    if (texto.length > MAX_COMENTARIO) return `O comentário pode ter no máximo ${MAX_COMENTARIO} caracteres.`;
    return "";
  }

  // Mais recentes primeiro. respostaA guarda o id do comentário-pai (respostas futuras).
  function comentarios(idLivro, respostaA = null) {
    const lista = consultar(CHAVES.comentarios)[idLivro];
    const usuario = sessao();
    return (Array.isArray(lista) ? lista : [])
      .filter(c => (c.respostaA || null) === respostaA)
      .map(c => ({ ...c, meu: c.autorId === usuario }))
      .reverse() // em empate de horário, o último gravado vem primeiro
      .sort((a, b) => b.criadoEm - a.criadoEm);
  }

  function totalComentarios(idLivro) {
    const lista = consultar(CHAVES.comentarios)[idLivro];
    return Array.isArray(lista) ? lista.length : 0;
  }

  function comentar(idLivro, textoBruto, respostaA = null) {
    return alterar(CHAVES.comentarios, (dados, usuario) => {
      const livro = obraPublicada(idLivro);
      if (!livro) return falha(INDISPONIVEL);
      const texto = limparTexto(textoBruto);
      if (erroNoTexto(texto)) return falha(erroNoTexto(texto));
      const lista = Array.isArray(dados[livro.id]) ? dados[livro.id] : [];
      const agora = Date.now();
      if (lista.some(c => c.autorId === usuario && c.texto === texto && (c.respostaA || null) === respostaA && agora - c.criadoEm < 60000)) {
        return falha("Você acabou de enviar esse mesmo comentário.");
      }
      lista.push({ id: `com-${R.gerarId().slice(5)}`, autorId: usuario, texto, criadoEm: agora, editadoEm: null, respostaA });
      dados[livro.id] = lista;
      return sucesso("Comentário publicado.");
    });
  }

  // Edição e exclusão: somente o autor do comentário
  function doAutor(idLivro, idComentario, acao) {
    return alterar(CHAVES.comentarios, (dados, usuario) => {
      if (!obraPublicada(idLivro)) return falha(INDISPONIVEL);
      const lista = Array.isArray(dados[idLivro]) ? dados[idLivro] : [];
      const comentario = lista.find(c => c.id === idComentario);
      if (!comentario) return falha("Este comentário já não existe.");
      if (comentario.autorId !== usuario) return falha("Só o autor pode alterar este comentário.");
      return acao(comentario, lista, dados);
    });
  }

  function editarComentario(idLivro, idComentario, textoBruto) {
    return doAutor(idLivro, idComentario, comentario => {
      const texto = limparTexto(textoBruto);
      if (erroNoTexto(texto)) return falha(erroNoTexto(texto));
      if (texto !== comentario.texto) Object.assign(comentario, { texto, editadoEm: Date.now() });
      return sucesso("Comentário atualizado.");
    });
  }

  function excluirComentario(idLivro, idComentario) {
    return doAutor(idLivro, idComentario, (comentario, lista, dados) => {
      dados[idLivro] = lista.filter(c => c.id !== comentario.id && c.respostaA !== comentario.id);
      return sucesso("Comentário excluído.");
    });
  }

  function curtirComentario(idLivro, idComentario, curtir) {
    return alterar(CHAVES.comentarios, (dados, usuario) => {
      const c = obraPublicada(idLivro) && (dados[idLivro] || []).find(x => x.id === idComentario);
      if (!c) return falha("Este comentário já não existe.");
      c.curtidas ||= {};
      if (curtir) c.curtidas[usuario] = Date.now();
      else delete c.curtidas[usuario];
      return sucesso(curtir ? "Comentário curtido." : "Curtida removida.");
    });
  }

  // ===== Seguidores =====
  // As telas só conhecem a referência pública do perfil; o id interno (e-mail) não sai daqui
  function idDoPerfil(ref) {
    return R.obterPerfilPublico(ref) ? R.idPerfilPublico(ref) : "";
  }

  function idsSeguidores(id, mapa) {
    return Object.keys(mapa).filter(seguidor => Object.hasOwn(mapa[seguidor] || {}, id));
  }

  function seguimento(ref) {
    const id = idDoPerfil(ref);
    const mapa = consultar(CHAVES.seguindo);
    const usuario = sessao();
    return {
      existe: !!id,
      proprio: !!id && id.toLowerCase() === usuario.toLowerCase(),
      sigo: Object.hasOwn(mapa[usuario] || {}, id),
      seguidores: id ? idsSeguidores(id, mapa).length : 0,
      seguindo: Object.keys(mapa[id] || {}).length
    };
  }

  // tipo: "seguidores" ou "seguindo". Os mais recentes aparecem primeiro.
  function listaDeSeguimento(ref, tipo) {
    const id = idDoPerfil(ref);
    if (!id) return [];
    const mapa = consultar(CHAVES.seguindo);
    const pares = tipo === "seguidores"
      ? idsSeguidores(id, mapa).map(seguidor => [seguidor, mapa[seguidor][id]])
      : Object.entries(mapa[id] || {});
    return pares.sort((a, b) => b[1] - a[1]).map(([pessoa]) => perfilResumido(pessoa));
  }

  function definirSeguir(ref, seguir) {
    return alterar(CHAVES.seguindo, (dados, usuario) => {
      const id = idDoPerfil(ref);
      if (!id) return falha("Este perfil não está disponível.");
      if (id.toLowerCase() === usuario.toLowerCase()) return falha("Você não pode seguir o próprio perfil.");
      const lista = dados[usuario] || {};
      if (seguir) lista[id] ||= Date.now();
      else delete lista[id];
      dados[usuario] = lista;
      const { nome } = perfilResumido(id);
      return sucesso(seguir ? `Agora você segue ${nome}.` : `Você deixou de seguir ${nome}.`);
    });
  }

  // Nome, foto e link de uma conta, sem expor o identificador interno
  function perfilResumido(id) {
    const { nome, username, foto } = R.autorDe({ autorId: id });
    return { nome, username, foto, ref: R.referenciaPerfilPublico(id) };
  }

  return {
    CHAVES, EVENTO, MAX_COMENTARIO, sessao, obraPublicada,
    curtidas, definirCurtida,
    avaliacoes, definirAvaliacao,
    comentarios, totalComentarios, comentar, editarComentario, excluirComentario, curtirComentario, perfilResumido,
    seguimento, listaDeSeguimento, definirSeguir
  };
})();
