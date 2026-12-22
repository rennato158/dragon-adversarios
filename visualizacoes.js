/* DRAGON Adversários — visualizações de vídeo: registro (cliques e tempo com o vídeo aberto) e página de ranking.
   Cada conta guarda o próprio contador em dragon/vis-<e-mail>. */
window.DRAGON_VIS = (function () {
  const D = DRAGON, esc = D.esc;
  const TIPOS = ["Atleta", "Comissão", "Diretoria"];
  const docDe = (email) => "vis-" + D.slug(D.normalizarEmail(email));
  const vazio = (e) => e && (e.codigo === "NOT_FOUND" || e.message === "Documento vazio.");

  /* ---------- registro ---------- */
  let meu = null, ativo = null, pendente = false, ultimoEnvio = 0, semPermissao = false, enviando = false;

  async function carregar() {
    const s = D.conectado() && D.sessao(); if (!s || !s.email) return null;
    const email = D.normalizarEmail(s.email);
    if (meu && meu.email === email) return meu;
    let d = null;
    try { d = await D.lerDoc(docDe(email), true); } catch (e) { if (!vazio(e)) throw e; }
    meu = d && d.videos ? d : { n: 0, seg: 0, videos: {} };
    meu.email = email; semPermissao = false;
    return meu;
  }
  async function enviar() {
    if (!meu || !pendente || semPermissao || enviando) return;
    pendente = false; enviando = true; ultimoEnvio = Date.now(); meu.atualizadoEm = new Date().toISOString();
    try { await D.gravarDoc(docDe(meu.email), meu); }
    catch (e) { if (e.codigo === "PERMISSION_DENIED") semPermissao = true; else pendente = true; }
    finally { enviando = false; }
  }
  async function iniciar(embed, titulo, modo) {
    try {
      if (!(await carregar())) return;
      const k = D.slug(embed).slice(-90), agora = new Date().toISOString();
      const v = meu.videos[k] || (meu.videos[k] = { titulo: titulo, n: 0, seg: 0 });
      v.titulo = titulo || v.titulo; v.n += 1; v.ultimo = agora; meu.n = (meu.n || 0) + 1; meu.ultimo = agora;
      ativo = { k, embed, modo }; pendente = true; enviar();
    } catch (e) { /* sem registro desta vez */ }
  }
  const aberto = () => {
    if (!ativo) return false;
    if (ativo.modo === "abrir") { const j = document.querySelector("#janela"); return !!j && j.classList.contains("aberta"); }
    return [...document.querySelectorAll(".video iframe")].some((f) => f.getAttribute("src") === ativo.embed);
  };
  setInterval(() => {
    if (!ativo || !meu) return;
    if (!aberto()) { ativo = null; enviar(); return; }
    if (document.visibilityState !== "visible") return;
    const v = meu.videos[ativo.k]; if (!v) return;
    v.seg = (v.seg || 0) + 1; meu.seg = (meu.seg || 0) + 1; pendente = true;
    if (Date.now() - ultimoEnvio > 30000) enviar();
  }, 1000);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") enviar(); });
  window.addEventListener("pagehide", enviar);

  // Clique em "Assistir vídeo" (ficha do atleta) ou em um material em vídeo da equipe.
  document.addEventListener("click", (ev) => {
    const el = ev.target.closest && ev.target.closest("[data-tocar],[data-abrir]"); if (!el) return;
    if (el.dataset.tocar) {
      const nome = (document.querySelector(".ficha-id h2") || {}).textContent || "Atleta";
      const equipe = (document.querySelector(".ficha-id p span:last-child") || {}).textContent || "";
      iniciar(el.dataset.tocar, nome.trim() + (equipe ? " — " + equipe.trim() : ""), "tocar");
    } else {
      const titulo = el.dataset.titulo || "Vídeo";
      if (/^relat/i.test(titulo)) return; // relatório é documento, não vídeo
      iniciar(el.dataset.abrir, titulo, "abrir");
    }
  }, true);

  /* ---------- página (só administradores) ---------- */
  const tipoDaFuncao = (f) => (/atleta|jogador/i.test(f || "") ? "Atleta" : /diret|presid|conselh/i.test(f || "") ? "Diretoria" : "Comissão");
  const tipoDe = (u) => (TIPOS.includes(u.tipo) ? u.tipo : tipoDaFuncao(u.funcao));
  const minutos = (seg) => { const m = (seg || 0) / 60; return (m >= 10 ? Math.round(m) : Math.round(m * 10) / 10).toLocaleString("pt-BR") + " min"; };
  const iniciais = (nome) => String(nome).trim().split(/\s+/).filter(Boolean).map((p) => p[0]).slice(0, 2).join("").toUpperCase();
  const ordem = (a, b) => (b.n - a.n) || (b.seg - a.seg) || String(a.nome).localeCompare(String(b.nome), "pt-BR");
  let filtro = "";

  async function tela(alvo) {
    alvo.innerHTML = '<div class="cabecalho"><h1 class="titulo">Visualizações</h1><small id="vis-total"></small></div><div class="vazio">Carregando…</div>';
    let pessoas, fotos = {};
    try {
      const usuarios = await D.lerAcesso();
      const admins = ((window.DRAGON_CONFIG || {}).ADMINS || []).map((e) => ({ email: D.normalizarEmail(e), nome: "", tipo: "Comissão", admin: true }));
      pessoas = admins.concat(usuarios.filter((u) => !admins.some((a) => a.email === D.normalizarEmail(u.email))));
      try { const f = await D.lerDoc("fotos-usuarios", true); fotos = (f && f.fotos) || {}; } catch (e) { /* sem fotos */ }
      await enviar();
      pessoas = await Promise.all(pessoas.map(async (u) => {
        let d = null;
        try { d = await D.lerDoc(docDe(u.email), true); } catch (e) { if (!vazio(e)) throw e; }
        const videos = Object.values((d && d.videos) || {}).map((v) => ({ nome: v.titulo || "Vídeo", n: v.n || 0, seg: v.seg || 0, ultimo: v.ultimo || "" })).sort(ordem);
        return { email: D.normalizarEmail(u.email), nome: u.nome || u.email, tipo: tipoDe(u), videos, n: videos.reduce((s, v) => s + v.n, 0), seg: videos.reduce((s, v) => s + v.seg, 0), ultimo: (d && d.ultimo) || "" };
      }));
    } catch (e) { alvo.querySelector(".vazio").textContent = "Não foi possível ler as visualizações: " + e.message; return; }
    desenhar(alvo, pessoas, fotos);
  }

  function desenhar(alvo, pessoas, fotos) {
    const lista = pessoas.filter((p) => !filtro || p.tipo === filtro);
    const totalN = lista.reduce((s, p) => s + p.n, 0), totalSeg = lista.reduce((s, p) => s + p.seg, 0), assistiram = lista.filter((p) => p.n).length;
    const maxN = Math.max(1, ...lista.map((p) => p.n));
    const cartao = (v, r) => "<div><b>" + v + "</b><span>" + r + "</span></div>";
    const linha = (p, pos) => {
      const f = fotos[p.email], pct = totalN ? Math.round((p.n / totalN) * 100) : 0;
      const detalhe = p.videos.length ? '<div class="vis-videos">' + p.videos.map((v) => '<div><span class="vis-v-nome">' + esc(v.nome) + '</span><span class="vis-v-num">' + v.n + " × · " + minutos(v.seg) + "</span></div>").join("") + "</div>" : "";
      return '<details class="vis-linha"' + (p.videos.length ? "" : ' data-vazio="1"') + '><summary><span class="vis-pos">' + pos + '</span><span class="avatar">' + (f ? '<img src="' + esc(f) + '" alt="">' : esc(iniciais(p.nome))) + "</span>" +
        '<span class="vis-quem"><b>' + esc(p.nome) + "</b><span>" + esc(p.tipo) + " · " + (p.videos.length === 1 ? "1 vídeo" : p.videos.length + " vídeos") + "</span></span>" +
        '<span class="vis-barra"><i style="width:' + Math.round((p.n / maxN) * 100) + '%"></i></span>' +
        '<span class="vis-num"><b>' + p.n + "</b><small>" + minutos(p.seg) + " · " + pct + "%</small></span></summary>" + detalhe + "</details>";
    };
    const grupos = (filtro ? [filtro] : TIPOS).map((t) => {
      const g = lista.filter((p) => p.tipo === t).sort(ordem);
      return '<h3 class="secao">' + esc(t) + "<span>" + g.length + '</span></h3><div class="lista vis-lista">' + (g.length ? g.map((p, i) => linha(p, i + 1)).join("") : '<div class="vazio">Nenhum usuário neste grupo.</div>') + "</div>";
    }).join("");
    const porVideo = {};
    lista.forEach((p) => p.videos.forEach((v) => { const x = porVideo[v.nome] || (porVideo[v.nome] = { nome: v.nome, n: 0, seg: 0, quem: 0 }); x.n += v.n; x.seg += v.seg; x.quem += 1; }));
    const videos = Object.values(porVideo).sort(ordem), maxV = Math.max(1, ...videos.map((v) => v.n));
    alvo.innerHTML = '<div class="cabecalho"><h1 class="titulo">Visualizações</h1><small>' + (lista.length === 1 ? "1 usuário" : lista.length + " usuários") + "</small></div>" +
      '<p class="suave usuarios-intro">Cada clique em um vídeo conta uma visualização. O tempo é o período com o vídeo aberto na tela, em minutos.</p>' +
      '<div class="vis-filtros">' + [""].concat(TIPOS).map((t) => '<button type="button" class="botao contorno mini" data-vis-filtro="' + esc(t) + '" aria-pressed="' + (filtro === t) + '">' + esc(t || "Todos") + "</button>").join("") + "</div>" +
      '<div class="numeros vis-resumo">' + cartao(totalN, "Visualizações") + cartao(minutos(totalSeg), "Tempo") + cartao(assistiram + " de " + lista.length, "Assistiram") + cartao(videos.length, "Vídeos vistos") + "</div>" +
      grupos +
      '<h3 class="secao">Por vídeo<span>' + videos.length + '</span></h3><div class="lista vis-lista">' + (videos.length ? videos.map((v, i) =>
        '<div class="vis-linha"><div class="vis-topo"><span class="vis-pos">' + (i + 1) + '</span><span class="vis-quem"><b>' + esc(v.nome) + "</b><span>" + (v.quem === 1 ? "1 usuário" : v.quem + " usuários") + "</span></span>" +
        '<span class="vis-barra"><i style="width:' + Math.round((v.n / maxV) * 100) + '%"></i></span><span class="vis-num"><b>' + v.n + "</b><small>" + minutos(v.seg) + "</small></span></div></div>").join("") : '<div class="vazio">Nenhum vídeo assistido ainda.</div>') + "</div>";
    alvo.querySelectorAll("[data-vis-filtro]").forEach((b) => { b.onclick = () => { filtro = b.dataset.visFiltro; desenhar(alvo, pessoas, fotos); }; });
  }

  return { tela, TIPOS, tipoDe, tipoDaFuncao };
})();
