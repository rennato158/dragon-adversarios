/* DRAGON Adversários — convite para instalar o app na tela inicial (iPhone, iPad, Android e computador). */
(function () {
  const instalado = () => (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) || window.navigator.standalone === true;
  if (instalado()) return;

  const ua = navigator.userAgent || "";
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1); // iPad novo se apresenta como Mac
  const android = /Android/.test(ua);
  const CHAVE = "dragon.instalar.fechado";
  let convite = null; // evento do navegador que permite instalar com um toque (Android e computador)
  let faixa = null;

  const fechado = () => { try { return localStorage.getItem(CHAVE) === "1"; } catch (e) { return false; } };

  const IC_COMPARTILHAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3M8 7l4-4 4 4M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1"/></svg>';
  const IC_MAIS = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8.5v7M8.500 12h7"/></svg>';

  function passos() {
    if (ios) return "<ol><li>Abra esta página no <b>Safari</b>.</li><li>Toque em <b>Compartilhar</b> " + IC_COMPARTILHAR + ".</li>" +
      "<li>Escolha <b>Adicionar à Tela de Início</b> " + IC_MAIS + ".</li><li>Toque em <b>Adicionar</b>.</li></ol>" +
      "<p>O ícone do DRAGON aparece na tela inicial e o app abre em tela cheia.</p>";
    if (android) return "<ol><li>Abra esta página no <b>Chrome</b>.</li><li>Toque no menu <b>⋮</b>, no canto superior.</li>" +
      "<li>Escolha <b>Instalar aplicativo</b> ou <b>Adicionar à tela inicial</b>.</li><li>Confirme em <b>Instalar</b>.</li></ol>";
    return "<ol><li>Abra esta página no <b>Chrome</b> ou no <b>Edge</b>.</li><li>Clique no ícone de instalar, no fim da barra de endereço, ou abra o menu do navegador.</li>" +
      "<li>Escolha <b>Instalar DRAGON Adversários</b>.</li></ol>";
  }

  function mostrarPassos() {
    const d = document.createElement("div"); d.className = "instalar-fundo";
    d.innerHTML = '<div class="instalar-janela" role="dialog" aria-modal="true" aria-label="Como instalar o app"><h3>Instalar o app</h3>' + passos() +
      '<button type="button" class="botao" data-instalar-ok>Entendi</button></div>';
    d.addEventListener("click", (ev) => { if (ev.target === d || ev.target.closest("[data-instalar-ok]")) d.remove(); });
    document.body.appendChild(d);
  }

  async function instalar() {
    if (convite) {
      const c = convite; convite = null;
      try { c.prompt(); const r = await c.userChoice; if (r && r.outcome === "accepted") esconder(); } catch (e) { mostrarPassos(); }
    } else mostrarPassos();
  }

  function esconder() { if (faixa) { faixa.remove(); faixa = null; } }

  function mostrarFaixa() {
    if (faixa || instalado() || fechado()) return;
    faixa = document.createElement("div"); faixa.className = "instalar-faixa"; faixa.setAttribute("role", "region"); faixa.setAttribute("aria-label", "Instalar o app");
    faixa.innerHTML = '<img src="icone-180.png" alt="" width="40" height="40"><span class="instalar-txt"><b>Instale o DRAGON Adversários</b><span>' +
      (ios ? "No iPhone e iPad, direto na tela inicial." : "Abre em tela cheia, como um aplicativo.") + "</span></span>" +
      '<button type="button" class="botao" data-instalar>' + (convite ? "Instalar" : "Como instalar") + "</button>" +
      '<button type="button" class="instalar-fechar" data-instalar-fechar aria-label="Fechar">×</button>';
    document.body.appendChild(faixa);
  }

  document.addEventListener("click", (ev) => {
    const t = ev.target.closest && ev.target.closest("[data-instalar],[data-instalar-fechar]"); if (!t) return;
    if (t.hasAttribute("data-instalar-fechar")) { try { localStorage.setItem(CHAVE, "1"); } catch (e) { /* sem armazenamento */ } esconder(); }
    else instalar();
  });

  window.addEventListener("beforeinstallprompt", (ev) => {
    ev.preventDefault(); convite = ev;
    const b = faixa && faixa.querySelector("[data-instalar]"); if (b) b.textContent = "Instalar";
    mostrarFaixa();
  });
  window.addEventListener("appinstalled", () => { convite = null; esconder(); });

  // No iPhone, iPad e Android a faixa aparece logo depois da abertura; no computador, só se o navegador permitir instalar.
  if (ios || android) setTimeout(mostrarFaixa, 4500);

  // O link "Instalar o app" da tela de entrada funciona sempre, mesmo depois de fechar a faixa.
  document.addEventListener("DOMContentLoaded", () => { document.querySelectorAll("[data-instalar][hidden]").forEach((b) => { b.hidden = false; }); });
})();
