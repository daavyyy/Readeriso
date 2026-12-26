/* livros.js — armazenamento único do Readeriso (localStorage).
   TODA a leitura/escrita de dados passa por window.Readeriso.
   Quando o banco de dados for ligado, troque só o corpo das funções daqui
   (viram fetch/Supabase) e as páginas continuam iguais.

   Tabelas simuladas:
   - readeriso:livros          -> livros (agora com autorId / autorNome)
   - readeriso:favoritos       -> { idUsuario: [idLivro, ...] }
   - readeriso:visualizacoes   -> { idLivro: [idUsuario, ...] }  (1 por conta)
   - readerisoPerfil           -> { idUsuario: { nome, bio, foto } }
*/
(() => {
  "use strict";

  const CHAVE = "readeriso:livros";
  const CHAVE_FAVORITOS = "readeriso:favoritos";
  const CHAVE_VISUALIZACOES = "readeriso:visualizacoes";
  const CHAVE_PERFIL = "readerisoPerfil";
  const CHAVE_PROGRESSO = "readeriso:progresso";
  const CHAVE_USUARIO = "readerisoUsuarioAtual";
  const CHAVES_ANTIGAS = ["readerisoLivros", "readeriso:livros", "readeriso:historia"];
  const ALINHAMENTOS = ["left", "center", "right"];
  const gerarId = () => `hist-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

  // Os livros de demonstração (.txt) foram removidos. A lista fica vazia para não
  // quebrar páginas que ainda usam Readeriso.livrosDemo. Os livros fixos agora vêm
  // de livros-padrao.js (window.LIVROS_PADRAO).
  const livrosDemo = [];

  // ===== Gêneros e tags =====
  // Lista única de gêneros predefinidos, usada por todas as telas
  const GENEROS = Object.freeze([
    "Fantasia", "Aventura", "Romance", "Ficção científica",
    "Terror", "Drama", "Comédia", "Mistério", "Suspense", "Ação", "Policial",
    "Sobrenatural", "Distopia", "Histórico", "Jovem adulto", "Infantil", "Poesia",
    "Conto", "Crônica", "Fanfic", "Biografia", "Autoajuda", "Religioso", "Outro"
  ]);
  const TAGS = Object.freeze(["magia", "dragões", "reinos", "vampiros", "escola", "amizade", "família",
    "amor proibido", "inimigos a amantes", "primeiro amor", "superação", "viagem no tempo", "espaço",
    "futuro", "apocalipse", "investigação", "segredos", "vingança", "guerra", "mitologia", "heróis", "vida real"]);
  const MAX_TAGS = 15;
  const MAX_TAMANHO_TAG = 30;

  // Comparação de tags sem diferenciar maiúsculas de minúsculas
  const chaveTag = tag => String(tag).toLocaleLowerCase("pt-BR");
  const limparTag = tag => String(tag ?? "").replace(/\s+/g, " ").replace(/^[#\s]+/, "").slice(0, MAX_TAMANHO_TAG).trim();

  function normalizarTags(tags) {
    const unicas = new Map();
    (Array.isArray(tags) ? tags : []).forEach(item => {
      const tag = typeof item === "string" ? limparTag(item) : "";
      if (tag && !unicas.has(chaveTag(tag))) unicas.set(chaveTag(tag), tag);
    });
    return TAGS.filter(t => unicas.has(chaveTag(t))).slice(0, MAX_TAGS);
  }

  // Obras antigas têm só "genero" (texto); as novas têm a lista "generos"
  function normalizarGeneros(generos, genero) {
    const limpar = lista => [...new Set(lista.map(g => String(g ?? "").trim()).filter(Boolean))];
    let lista = limpar(Array.isArray(generos) ? generos : []);
    if (!lista.length) lista = limpar([genero]);
    return lista.length ? lista : ["Outro"];
  }

  function timestamp(valor, padrao) {
    if (typeof valor === "number" && Number.isFinite(valor)) return valor;
    if (typeof valor === "string" && valor.trim()) {
      const numero = Number(valor);
      if (Number.isFinite(numero)) return numero;
      const data = Date.parse(valor);
      if (Number.isFinite(data)) return data;
    }
    return padrao;
  }

  function normalizarCapitulo(capitulo, indice = 0) {
    const c = capitulo && typeof capitulo === "object" ? capitulo : {};
    return {
      id: String(c.id || `cap-${Date.now().toString(36)}-${indice}-${Math.random().toString(36).slice(2, 5)}`),
      titulo: String(c.titulo ?? `Capítulo ${indice + 1}`),
      conteudo: String(c.conteudo ?? c.texto ?? ""),
      alinhamento: ALINHAMENTOS.includes(c.alinhamento) ? c.alinhamento : "left"
    };
  }

  function normalizar(livro) {
    if (!livro || typeof livro !== "object") return null;
    const id = livro.id ?? livro.ID;
    if (id === undefined || id === null || String(id).trim() === "") return null;

    const agora = Date.now();
    const capitulosOriginais = Array.isArray(livro.capitulos) ? livro.capitulos : [];
    const capitulos = capitulosOriginais.map((c, i) => normalizarCapitulo({ ...c, id: c?.id || `cap-p${i}` }, i));

    const generos = normalizarGeneros(livro.generos, livro.genero ?? livro.gênero);

    return {
      id: String(id),
      titulo: String(livro.titulo ?? livro.title ?? "").trim(),
      descricao: String(livro.descricao ?? livro.description ?? ""),
      genero: generos[0], // gênero principal (compatibilidade com dados e telas antigas)
      generos,
      tags: normalizarTags(livro.tags),
      publicada: livro.publicada === true || livro.publicado === true || livro.published === true,
      status: ["em-andamento", "concluida"].includes(livro.status) ? livro.status : "em-andamento",
      capitulos: capitulos.length ? capitulos : [normalizarCapitulo({ titulo: "Capítulo 1" }, 0)],
      autorId: String(livro.autorId ?? ""),
      autorNome: String(livro.autorNome ?? ""),
      capa: typeof livro.capa === "string" && livro.capa.startsWith("data:image/") ? livro.capa : "",
      criadoEm: timestamp(livro.criadoEm ?? livro.criado_em, agora),
      atualizadoEm: timestamp(livro.atualizadoEm ?? livro.atualizado_em, agora)
    };
  }

  function lerJSON(chave) {
    try {
      const valor = localStorage.getItem(chave);
      return valor === null ? null : JSON.parse(valor);
    } catch (erro) {
      console.warn(`Não foi possível ler ${chave} do localStorage.`, erro);
      return null;
    }
  }

  function lerObjeto(chave) {
    const dados = lerJSON(chave);
    return dados && typeof dados === "object" && !Array.isArray(dados) ? dados : {};
  }

  function gravarChave(chave, valor) {
    try {
      localStorage.setItem(chave, JSON.stringify(valor));
      return true;
    } catch (erro) {
      console.error(`Falha ao salvar ${chave} no localStorage:`, erro);
      return false;
    }
  }

  function gravar(lista) {
    return gravarChave(CHAVE, lista);
  }

  // ===== Conta logada (gravada pelo login.js) =====
  function usuarioAtual() {
    const dados = lerJSON(CHAVE_USUARIO);
    return dados && typeof dados === "object" ? dados : { usuario: "Leitor", email: "" };
  }

  // Identificador da conta. No banco de dados vira o id do usuário.
  function idUsuario() {
    const dados = lerJSON(CHAVE_USUARIO);
    return dados && typeof dados === "object" ? String(dados.email || dados.usuario || "") : "";
  }

  function lerBrutoPrincipal() {
    const dados = lerJSON(CHAVE);
    return Array.isArray(dados) ? dados : [];
  }

  function migrarDadosAntigos() {
    const atuais = lerBrutoPrincipal();
    const ids = new Set(atuais.map(item => String(item?.id ?? "")));
    let alterou = false;

    for (const chave of CHAVES_ANTIGAS) {
      if (chave === CHAVE) continue;
      const antigos = lerJSON(chave);
      if (Array.isArray(antigos)) {
        for (const item of antigos) {
          const livro = normalizar(item);
          if (livro && !ids.has(livro.id)) {
            atuais.push(livro);
            ids.add(livro.id);
            alterou = true;
          }
        }
      } else if (chave === "readeriso:historia" && antigos && typeof antigos === "object") {
        // Versões antigas guardavam um único editor em vez de uma lista de histórias.
        const capitulos = Array.isArray(antigos.capitulos)
          ? antigos.capitulos.map(c => ({ ...c, conteudo: c.conteudo ?? c.texto ?? "" }))
          : [];
        const legado = normalizar({
          id: antigos.id || gerarId(),
          titulo: antigos.titulo || "História recuperada",
          descricao: antigos.descricao || "",
          genero: antigos.genero || "Outro",
          publicada: antigos.publicada === true || antigos.publicado === true,
          capitulos,
          criadoEm: antigos.criadoEm || Date.now(),
          atualizadoEm: antigos.atualizadoEm || Date.now()
        });
        if (legado && !ids.has(legado.id)) {
          atuais.push(legado);
          ids.add(legado.id);
          alterou = true;
        }
      }
    }

    const todos = atuais.map(normalizar).filter(Boolean);

    // Livros antigos, criados antes de existir "autor", ficam com a conta que abrir primeiro
    const dono = idUsuario();
    if (dono) {
      const nome = usuarioAtual().usuario;
      for (const livro of todos) {
        if (!livro.autorId) {
          livro.autorId = dono;
          livro.autorNome = nome;
          alterou = true;
        }
      }
    }

    if (alterou || lerJSON(CHAVE) === null) gravar(todos);
  }

  // Favoritos antigos eram globais (uma lista só). Passam para a conta atual, uma única vez.
  function migrarFavoritosAntigos() {
    const dono = idUsuario();
    if (!dono) return;
    const antigos = lerJSON("readerisoFavoritos") ?? lerJSON("crimsonReaderFavorites");
    if (!Array.isArray(antigos)) return;

    const mapa = lerObjeto(CHAVE_FAVORITOS);
    mapa[dono] = [...new Set([...(Array.isArray(mapa[dono]) ? mapa[dono] : []), ...antigos.map(String)])];
    if (gravarChave(CHAVE_FAVORITOS, mapa)) {
      localStorage.removeItem("readerisoFavoritos");
      localStorage.removeItem("crimsonReaderFavorites");
    }
  }

  // Livros fixos (livros-padrao.js): se algum não estiver no localStorage, é recriado
  // exatamente como foi exportado. Nunca sobrescreve um livro que já existe.
  function garantirLivrosPadrao() {
    const padrao = Array.isArray(window.LIVROS_PADRAO) ? window.LIVROS_PADRAO : [];
    if (!padrao.length) return;

    const todos = lerBrutoPrincipal().map(normalizar).filter(Boolean);
    const ids = new Set(todos.map(livro => livro.id));
    let alterou = false;

    for (const item of padrao) {
      const livro = normalizar({
        ...item,
        publicada: true,
        autorId: item?.autorId || "readeriso",
        autorNome: item?.autorNome || "Readeriso"
      });
      if (livro && !ids.has(livro.id)) {
        todos.push(livro);
        ids.add(livro.id);
        alterou = true;
      }
    }

    if (alterou) gravar(todos);
  }

  migrarDadosAntigos();
  migrarFavoritosAntigos();
  garantirLivrosPadrao();

  // ===== Livros =====

  // Todos os livros de todas as contas (uso interno)
  function listarTodos() {
    return lerBrutoPrincipal().map(normalizar).filter(Boolean);
  }

  // Só os livros da conta logada (escritor, biblioteca e estatísticas usam este)
  function listar() {
    const dono = idUsuario();
    return listarTodos().filter(livro => livro.autorId === dono);
  }

  // Livros publicados por qualquer conta (Explorar, leitura e favoritos)
  function listarPublicadas() {
    return listarTodos().filter(livro => livro.publicada);
  }

  function obter(id) {
    if (id === undefined || id === null) return null;
    return listarTodos().find(livro => livro.id === String(id)) || null;
  }

  function gerarCapitulo(titulo = "Capítulo 1", conteudo = "", alinhamento = "left") {
    return normalizarCapitulo({ titulo, conteudo, alinhamento }, 0);
  }

  // ===== Perfil (nome, bio e foto) =====
  function obterPerfil(id = idUsuario()) {
    const perfil = lerObjeto(CHAVE_PERFIL)[id];
    return perfil && typeof perfil === "object" ? perfil : {};
  }

  // Referências aleatórias evitam publicar o identificador interno (que hoje pode ser email).
  function referenciaPerfilPublico(id) {
    if (id === undefined || id === null || !String(id).trim()) return "";
    const mapa = lerObjeto(CHAVE_PERFIL);
    const perfil = mapa[String(id)] && typeof mapa[String(id)] === "object" ? mapa[String(id)] : {};
    if (!perfil.publicId) {
      perfil.publicId = `perfil-${typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`}`;
      mapa[String(id)] = perfil;
      gravarChave(CHAVE_PERFIL, mapa);
    }
    return perfil.publicId;
  }

  function idPerfilPublico(referencia) {
    if (referencia === undefined || referencia === null) return "";
    const mapa = lerObjeto(CHAVE_PERFIL);
    return Object.keys(mapa).find(id => mapa[id]?.publicId === String(referencia)) || "";
  }

  // ===== Contas públicas e pesquisa (nunca expõe e-mail nem senha) =====
  function normalizarTexto(texto) {
    return String(texto ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  }

  // Nome de exibição em formato de e-mail nunca é publicado
  const nomePublico = nome => {
    const texto = String(nome || "").trim();
    return /\S@\S/.test(texto) ? "" : texto;
  };

  // Contas reais: cadastradas, a predefinida e autores de obras publicadas (sem repetir)
  function contas() {
    const mapa = new Map();
    const incluir = (id, nome, username = "") => {
      const chave = String(id || "").toLowerCase();
      if (chave && !mapa.has(chave)) mapa.set(chave, { id: String(id), username, nome: nomePublico(nome) || username || "Autor desconhecido" });
    };
    const cadastradas = lerJSON("readerisoUsuarios");
    (Array.isArray(cadastradas) ? cadastradas : []).forEach(c => incluir(c?.email, c?.usuario, c?.username));
    incluir("readeriso@gmail.com", "Readeriso", "Readeriso");
    // Autores sem conta aparecem só pelo nome, sem @username inventado
    listarPublicadas().filter(l => l.titulo && l.autorId !== "readeriso").forEach(l => incluir(l.autorId, l.autorNome));
    return mapa;
  }

  // Lança erro se os dados salvos estiverem corrompidos ou inacessíveis
  function verificarDados() {
    for (const chave of [CHAVE, CHAVE_PERFIL, "readerisoUsuarios"]) JSON.parse(localStorage.getItem(chave) || "null");
  }

  // Cada palavra digitada precisa aparecer no nome de exibição ou no username
  function pesquisarUsuarios(termo) {
    const palavras = normalizarTexto(termo).split(/\s+/).map(p => p.replace(/^@+/, "")).filter(Boolean);
    if (!palavras.length) return [];
    verificarDados();
    return [...contas().values()]
      .map(conta => {
        const perfil = obterPerfil(conta.id);
        return { ...conta, nome: nomePublico(perfil.nome) || conta.nome, foto: typeof perfil.foto === "string" ? perfil.foto : "" };
      })
      .filter(u => palavras.every(p => [u.nome, u.username].some(v => normalizarTexto(v).includes(p))))
      .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"))
      .map(({ id, nome, username, foto }) => ({ ref: referenciaPerfilPublico(id), nome, username, foto }));
  }

  // Dados explicitamente públicos: nunca retorna email, favoritos ou rascunhos.
  function obterPerfilPublico(id) {
    if (id === undefined || id === null || !String(id).trim()) return null;
    const idInterno = idPerfilPublico(id);
    if (!idInterno) return null;
    const perfil = obterPerfil(idInterno);
    const livro = listarTodos().find(item => item.autorId === idInterno);
    const conta = contas().get(idInterno.toLowerCase());
    if (!conta && !perfil.nome && !perfil.bio && !perfil.foto && !livro) return null;
    return {
      id: String(id),
      nome: nomePublico(perfil.nome) || conta?.nome || nomePublico(livro?.autorNome) || "Autor desconhecido",
      username: conta?.username || "",
      bio: String(perfil.bio || ""),
      foto: typeof perfil.foto === "string" ? perfil.foto : ""
    };
  }

  function historiasPublicasDoAutor(id) {
    if (id === undefined || id === null) return [];
    const idInterno = idPerfilPublico(id);
    if (!idInterno) return [];
    return listarTodos().filter(livro => livro.autorId === idInterno && livro.publicada && livro.titulo);
  }

  function salvarPerfil(dados, id = idUsuario()) {
    const mapa = lerObjeto(CHAVE_PERFIL);
    mapa[id] = { ...(mapa[id] || {}), ...dados };
    return gravarChave(CHAVE_PERFIL, mapa);
  }

  const TEMAS_DISPONIVEIS = new Set(["original", "oceano", "floresta", "lavanda", "rosa", "ambar", "monocromatico", "cereja", "ghost-roxo", "ghost-neon", "ghost-azul", "ghost-vermelho"]);

  function salvarTema(tema) {
    const conta = usuarioAtual();
    let logado = false;
    try { logado = localStorage.getItem("readerisoLogado") === "true"; } catch { return false; }
    if (!logado || !conta.id || !TEMAS_DISPONIVEIS.has(String(tema))) return false;
    const mapa = lerObjeto(CHAVE_PERFIL);
    const atual = mapa[String(conta.id)];
    mapa[String(conta.id)] = { ...(atual && typeof atual === "object" && !Array.isArray(atual) ? atual : {}), tema: String(tema) };
    return gravarChave(CHAVE_PERFIL, mapa);
  }

  // Nome e foto atuais da conta que escreveu o livro
  function autorDe(livro, mapaContas = contas()) {
    const conta = mapaContas.get(String(livro.autorId || "").toLowerCase());
    const perfil = obterPerfil(livro.autorId);
    return {
      nome: nomePublico(perfil.nome) || conta?.nome || nomePublico(livro.autorNome) || "Autor desconhecido",
      username: conta?.username || "",
      foto: perfil.foto || ""
    };
  }

  // ===== Favoritos =====
  function favoritosDe(usuario = idUsuario()) {
    const lista = lerObjeto(CHAVE_FAVORITOS)[usuario];
    return Array.isArray(lista) ? lista : [];
  }

  function ehFavorito(idLivro) {
    return favoritosDe().includes(String(idLivro));
  }

  // Adiciona ou remove. Devolve true se o livro ficou favoritado.
  function alternarFavorito(idLivro) {
    const dono = idUsuario();
    if (!dono) return false;

    const id = String(idLivro);
    const mapa = lerObjeto(CHAVE_FAVORITOS);
    const atuais = new Set(favoritosDe(dono));

    if (atuais.has(id)) atuais.delete(id);
    else atuais.add(id);

    mapa[dono] = [...atuais];
    gravarChave(CHAVE_FAVORITOS, mapa);
    return atuais.has(id);
  }

  function contarFavoritos(idLivro) {
    const id = String(idLivro);
    return Object.values(lerObjeto(CHAVE_FAVORITOS))
      .filter(lista => Array.isArray(lista) && lista.includes(id)).length;
  }

  // ===== Visualizações (1 por conta; o autor não conta) =====
  function registrarVisualizacao(idLivro) {
    const dono = idUsuario();
    const livro = obter(idLivro);
    if (!dono || !livro || livro.autorId === dono) return;

    const id = String(idLivro);
    const mapa = lerObjeto(CHAVE_VISUALIZACOES);
    const lista = Array.isArray(mapa[id]) ? mapa[id] : [];
    if (lista.includes(dono)) return;

    mapa[id] = [...lista, dono];
    gravarChave(CHAVE_VISUALIZACOES, mapa);
  }

  function contarVisualizacoes(idLivro) {
    const lista = lerObjeto(CHAVE_VISUALIZACOES)[String(idLivro)];
    return Array.isArray(lista) ? lista.length : 0;
  }

  // Progresso privado por conta e história. A API permite substituir este
  // armazenamento local por um backend sem alterar o leitor.
  function progressoDe(idLivro, usuario = idUsuario()) {
    const mapa = lerObjeto(CHAVE_PROGRESSO);
    return mapa[usuario]?.[String(idLivro)] || null;
  }

  function salvarProgresso(idLivro, progresso) {
    const usuario = idUsuario();
    if (!usuario || !obter(idLivro)) return false;
    const mapa = lerObjeto(CHAVE_PROGRESSO);
    mapa[usuario] = mapa[usuario] && typeof mapa[usuario] === "object" ? mapa[usuario] : {};
    mapa[usuario][String(idLivro)] = {
      capituloId: String(progresso.capituloId || ""),
      indice: Math.max(0, Number(progresso.indice) || 0),
      posicao: Math.min(1, Math.max(0, Number(progresso.posicao) || 0)),
      atualizadoEm: Date.now()
    };
    return gravarChave(CHAVE_PROGRESSO, mapa);
  }

  const CHAVE_LIDOS = "readeriso:lidos", CHAVE_LIDOS_OCULTOS = "readeriso:lidosOcultos";
  const marcasDe = usuario => lerObjeto(CHAVE_LIDOS)[usuario] || {};
  const ehLido = id => Object.hasOwn(marcasDe(idUsuario()), id);
  function alternarLido(id) {
    const usuario = idUsuario(), mapa = lerObjeto(CHAVE_LIDOS);
    if (!usuario || !obter(id)) return false;
    mapa[usuario] ||= {};
    if (mapa[usuario][id]) delete mapa[usuario][id];
    else mapa[usuario][id] = Date.now();
    return gravarChave(CHAVE_LIDOS, mapa);
  }
  const lidosOcultos = usuario => !!lerObjeto(CHAVE_LIDOS_OCULTOS)[usuario];
  const ocultarLidos = ocultar => gravarChave(CHAVE_LIDOS_OCULTOS, { ...lerObjeto(CHAVE_LIDOS_OCULTOS), [idUsuario()]: ocultar });
  // Mais recentes primeiro; quem ocultou não expõe a lista a outras contas
  function lidosDe(usuario) {
    if (usuario !== idUsuario() && lidosOcultos(usuario)) return [];
    return Object.entries(marcasDe(usuario)).sort((a, b) => b[1] - a[1])
      .map(([id]) => obter(id)).filter(livro => livro?.publicada);
  }

  function leiturasEmAndamento(usuario = idUsuario()) {
    const mapa = lerObjeto(CHAVE_PROGRESSO)[usuario] || {};
    return Object.entries(mapa).map(([id, progresso]) => {
      const livro = obter(id);
      return livro?.publicada && !Object.hasOwn(marcasDe(usuario), id) ? { livro, progresso } : null;
    }).filter(Boolean).sort((a, b) => b.progresso.atualizadoEm - a.progresso.atualizadoEm);
  }

  // Texto de estatísticas mostrado ao autor
  function textoEstatisticas(idLivro) {
    const v = contarVisualizacoes(idLivro);
    const f = contarFavoritos(idLivro);
    return `👁 ${v} ${v === 1 ? "visualização" : "visualizações"} · ♥ ${f} ${f === 1 ? "favorito" : "favoritos"}`;
  }

  // Demonstração + publicadas de todas as contas, no mesmo formato de card
  function catalogo() {
    const dono = idUsuario();
    const usuarios = contas();
    const publicadas = listarPublicadas()
      .filter(livro => livro.titulo)
      .map(livro => ({
        id: livro.id,
        criadoEm: livro.criadoEm,
        autorRef: referenciaPerfilPublico(livro.autorId),
        titulo: livro.titulo,
        genero: livro.genero,
        generos: livro.generos,
        tags: livro.tags,
        status: livro.status,
        descricao: livro.descricao || "Sem descrição.",
        autor: autorDe(livro, usuarios).nome,
        autorUsuario: autorDe(livro, usuarios).username,
        capa: livro.capa || null,
        link: `biblioteca.html?ler=${encodeURIComponent(livro.id)}`,
        demo: false,
        propria: livro.autorId === dono
      }));

    return [...publicadas, ...livrosDemo.map(livro => ({ ...livro, propria: false }))];
  }

    // Reduz uma imagem e devolve um texto (data URL) para guardar no localStorage
  function prepararImagem(arquivo, { larguraMax = 1200, qualidade = 0.9 } = {}) {
    return new Promise((resolver, rejeitar) => {
      if (!arquivo || !arquivo.type.startsWith("image/")) return rejeitar(new Error("tipo"));

      const leitor = new FileReader();
      leitor.onerror = () => rejeitar(new Error("leitura"));
      leitor.onload = () => {
        const imagem = new Image();
        imagem.onerror = () => rejeitar(new Error("imagem"));
        imagem.onload = () => {
          if (!imagem.width || !imagem.height) return rejeitar(new Error("imagem"));
          const escala = Math.min(1, larguraMax / imagem.width);
          const canvas = document.createElement("canvas");
          canvas.width = Math.round(imagem.width * escala);
          canvas.height = Math.round(imagem.height * escala);
          const ctx = canvas.getContext("2d");
          ctx.imageSmoothingQuality = "high";
          ctx.fillStyle = "#ffffff"; // PNG transparente não vira preto
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(imagem, 0, 0, canvas.width, canvas.height);
          resolver(canvas.toDataURL("image/jpeg", qualidade));
        };
        imagem.src = leitor.result;
      };
      leitor.readAsDataURL(arquivo);
    });
  }

  // Só aceita imagens no formato que o próprio editor gera (seguro contra HTML injetado)
  const REGEX_IMAGEM = /!\[img\]\((data:image\/(?:jpeg|png|webp|gif);base64,[A-Za-z0-9+\/=]+)\)/g;
  // Evita que textos digitados pelo usuário virem HTML
  function escaparHTML(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, caractere => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[caractere]);
  }

  // Foto (se houver) ou inicial do nome, para os círculos de avatar
  function avatarHTML(nome, foto) {
    if (foto) return `<img src="${escaparHTML(foto)}" alt="">`;
    return escaparHTML((String(nome || "R").charAt(0) || "R").toUpperCase());
  }

  // Linha de gêneros e etiquetas de tags, iguais em todos os cards
  function textoGeneros(livro) {
    return normalizarGeneros(livro.generos, livro.genero).join(" · ").toLocaleUpperCase("pt-BR");
  }

  // Com "clicavel", cada etiqueta vira um botão que filtra por aquela tag
  function tagsHTML(tags, { clicavel = false } = {}) {
    const lista = normalizarTags(tags);
    if (!lista.length) return "";
    return `<ul class="lista-tags" aria-label="Tags">${lista.map(tag => clicavel
      ? `<li><button type="button" class="tag" data-tag="${escaparHTML(chaveTag(tag))}" aria-label="Filtrar pela tag ${escaparHTML(tag)}">#${escaparHTML(tag)}</button></li>`
      : `<li class="tag">#${escaparHTML(tag)}</li>`).join("")}</ul>`;
  }

  // Converte as marcações do editor (**negrito**, *itálico*, __sublinhado__,
  // ## título, - lista, > citação) em HTML para leitura
  function formatarTexto(texto) {
    const inline = linha => linha
      .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
      .replace(/\*(.+?)\*/g, "<em>$1</em>")
      .replace(/__(.+?)__/g, "<u>$1</u>")
      .replace(REGEX_IMAGEM, '<img src="$1" alt="Imagem do capítulo">');

    const html = [];
    let lista = [];

    // Fecha a lista aberta antes de outro tipo de linha
    const fecharLista = () => {
      if (lista.length) html.push(`<ul>${lista.join("")}</ul>`);
      lista = [];
    };

    escaparHTML(texto).split("\n").forEach(linha => {
      if (/^- /.test(linha)) {
        lista.push(`<li>${inline(linha.slice(2))}</li>`);
        return;
      }

      fecharLista();

      const titulo = linha.match(/^(#{1,3}) (.*)/);
      if (titulo) html.push(`<h4 class="t${titulo[1].length}">${inline(titulo[2])}</h4>`);
      else if (/^&gt; /.test(linha)) html.push(`<blockquote>${inline(linha.slice(5))}</blockquote>`);
      else if (linha.trim()) html.push(`<p>${inline(linha)}</p>`);
      else html.push("<br>");
    });

    fecharLista();
    return html.join("");
  }

  window.Readeriso = {
    CHAVE,
    GENEROS,
    TAGS,
    MAX_TAGS,
    MAX_TAMANHO_TAG,
    chaveTag,
    limparTag,
    normalizarTags,
    textoGeneros,
    tagsHTML,
    gerarId,
    novoCapitulo: gerarCapitulo,
    listar,
    listarPublicadas,
    catalogo,
    pesquisarUsuarios,
    normalizarTexto,
    verificarDados,
    livrosDemo,
    escaparHTML,
    avatarHTML,
    formatarTexto,
    usuarioAtual,
    idUsuario,
    obter,
    obterPerfil,
    obterPerfilPublico,
    historiasPublicasDoAutor,
    referenciaPerfilPublico,
    idPerfilPublico,
    salvarPerfil,
    salvarTema,
    autorDe,
    ehFavorito,
    favoritosDe,
    alternarFavorito,
    contarFavoritos,
    registrarVisualizacao,
    contarVisualizacoes,
    progressoDe,
    salvarProgresso,
    leiturasEmAndamento,
    ehLido, alternarLido, lidosDe, lidosOcultos, ocultarLidos,
    textoEstatisticas,
    prepararImagem,

    criar({ titulo = "", descricao = "", genero = "Outro", generos, tags } = {}) {
      const dono = idUsuario();
      if (!dono) return null;

      const agora = Date.now();
      const livro = normalizar({
        id: gerarId(), titulo, descricao, genero, generos, tags, publicada: false,
        autorId: dono, autorNome: usuarioAtual().usuario,
        capitulos: [gerarCapitulo("Capítulo 1", "")],
        criadoEm: agora, atualizadoEm: agora
      });
      const lista = listarTodos();
      lista.push(livro);
      return gravar(lista) ? livro : null;
    },

    salvar(dados) {
      const livro = normalizar(dados);
      if (!livro) return false;

      const dono = idUsuario();
      const lista = listarTodos();
      const indice = lista.findIndex(item => item.id === livro.id);
      const existente = indice >= 0 ? lista[indice] : null;

      // Só o autor pode editar o próprio livro
      if (existente && existente.autorId && existente.autorId !== dono) return false;

      livro.autorId = existente?.autorId || dono;
      livro.autorNome = existente?.autorNome || usuarioAtual().usuario;
      livro.criadoEm = existente?.criadoEm || livro.criadoEm || Date.now();
      livro.atualizadoEm = Date.now();

      if (indice >= 0) lista[indice] = livro;
      else lista.push(livro);
      return gravar(lista);
    },

    excluir(id) {
      const livro = obter(id);
      if (!livro || livro.autorId !== idUsuario()) return false;

      // Apaga também favoritos e visualizações desse livro
      const favoritos = lerObjeto(CHAVE_FAVORITOS);
      for (const usuario of Object.keys(favoritos)) {
        if (Array.isArray(favoritos[usuario])) favoritos[usuario] = favoritos[usuario].filter(item => item !== livro.id);
      }
      gravarChave(CHAVE_FAVORITOS, favoritos);

      const visualizacoes = lerObjeto(CHAVE_VISUALIZACOES);
      delete visualizacoes[livro.id];
      gravarChave(CHAVE_VISUALIZACOES, visualizacoes);

      // E as interações da comunidade (ver social.js)
      for (const chave of ["readeriso:curtidas", "readeriso:avaliacoes", "readeriso:comentarios"]) {
        const dados = lerObjeto(chave);
        if (dados[livro.id]) {
          delete dados[livro.id];
          gravarChave(chave, dados);
        }
      }

      return gravar(listarTodos().filter(item => item.id !== livro.id));
    }
  };
})();
