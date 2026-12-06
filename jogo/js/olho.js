/* Solara Rota 5D · Olho de Lourdes: lupa circular que olha o chão de cima, com satélite em zoom maior (2º mapa, só imagem).
   Por padrão segue o ponto do chão à frente do avião; arraste para mirar onde quiser; toque duplo volta a seguir. A narradora diz o lugar em foco. */
(function () {
  "use strict";
  var R = window.Rota, W = window, J = R.jogo, A = R.aviao, N = R.narra;
  var O = R.olho = { on: false, auto: true, x: 0, y: 0, mapa: null, foco: null, nome: "", ultGeo: null, tGeo: 0 };
  function tam() { var e = R.$("olho"); return e.offsetWidth || 160; }
  function criar() {
    var est = R.map.getStyle(), s = JSON.parse(JSON.stringify(est.sources.sat)); s.tileSize = 256;
    O.mapa = new maplibregl.Map({
      container: "olho-mapa", interactive: false, attributionControl: false, pixelRatio: Math.min(W.devicePixelRatio || 1, 2), fadeDuration: 0,
      style: { version: 8, sources: { sat: s }, layers: [{ id: "fundo", type: "background", paint: { "background-color": "#0d1530" } }, { id: "sat", type: "raster", source: "sat", paint: { "raster-contrast": 0.1, "raster-saturation": 0.08 } }] },
      center: [A.p[1], A.p[0]], zoom: 15
    });
  }
  O.ligar = function (v) {
    O.on = v == null ? !O.on : v; var e = R.$("olho"); e.hidden = !O.on;
    R.$("ha-olho").setAttribute("aria-pressed", String(O.on));
    if (O.on) { if (!O.mapa) criar(); else O.mapa.resize(); O.auto = true; O.nome = ""; O.ultGeo = null; R.$("olho-nome").textContent = "…"; }
    return O.on;
  };
  /* posição automática: o ponto do chão à frente do avião, projetado na tela */
  function posAuto() {
    var m = R.map, agl = Math.max(80, A.alt - A.terreno), d = R.clamp(agl * 1.2, 400, 25000), Wd = W.innerWidth, H = W.innerHeight;
    var g = R.destino(A.p, A.h, A.cam === 1 ? d * 1.6 : d), sp = null;
    try { sp = m.project([g[1], g[0]]); } catch (e) {}
    var r = tam() / 2, cx = Wd / 2, cy = H * 0.36;
    if (sp && isFinite(sp.x) && sp.y > H * 0.2 && sp.y < H * 0.62) { cx = sp.x; cy = sp.y; }
    var yMax = H - r - 230; if (document.body.classList.contains("cabine") && R.jogo.layout && R.jogo.layout.painel) yMax = Math.min(yMax, R.jogo.layout.painel - r - 6); /* na cabine, a lente não cobre o G1000 */
    O.x = R.clamp(cx, r + 6, Wd - r - 6); O.y = R.clamp(cy, r + 150, Math.max(r + 150, yMax));
  }
  function metrosPorPx(z, lat) { return 156543.03392 * Math.cos(lat * Math.PI / 180) / Math.pow(2, z); }
  O.tick = function () {
    if (!O.on || !O.mapa || !R.map) return;
    if (O.auto) posAuto();
    var e = R.$("olho"), r = tam() / 2;
    e.style.transform = "translate(" + (O.x - r).toFixed(1) + "px," + (O.y - r).toFixed(1) + "px)";
    /* o que está sob o centro da lente (no mapa principal) */
    var ll = null; try { ll = R.map.unproject([O.x, O.y]); } catch (x) {}
    var foco = ll ? [ll.lat, ll.lng] : A.p;
    if (!ll || R.dist(A.p, foco) > 90000) foco = R.destino(A.p, A.h, R.clamp((A.alt - A.terreno) * 1.2, 400, 25000));
    O.foco = foco;
    /* zoom: a lente mostra ~7% da altura de voo de lado a lado, vista de cima → 3–5× mais detalhe que a vista inclinada */
    var agl = Math.max(60, A.alt - A.terreno), lado = R.clamp(agl * 0.07, 60, 3500), z = Math.log2(156543.03392 * Math.cos(foco[0] * Math.PI / 180) / (lado / (r * 2)));
    O.z = R.clamp(z, 10, 19.6);
    O.mapa.jumpTo({ center: [foco[1], foco[0]], zoom: O.z, bearing: R.map.getBearing(), pitch: 0 });
    R.$("olho-esc").textContent = (lado >= 1000 ? (lado / 1000).toFixed(lado < 9500 ? 1 : 0) + " km" : Math.round(lado / 10) * 10 + " m");
    /* nome do lugar em foco: Nominatim (com cache) quando o foco anda > 400 m; senão o rótulo de cidade mais perto */
    var agora = Date.now();
    if ((!O.ultGeo || R.dist(O.ultGeo, foco) > 400) && agora - O.tGeo > 2500) {
      O.tGeo = agora; var pf = foco.slice();
      var perto = N.lugaresDoMapa(pf).sort(function (a, b) { return a.d - b.d; })[0];
      if (perto && !O.nome) mostrarNome(perto.nome, false);
      N.ondeEstou(pf, 16).then(function (o) {
        if (!o) return; O.ultGeo = pf;
        var n = o.agua ? R.t("sobreAgua") : [o.bairro, o.cidade].filter(Boolean).join(", ");
        if (n) mostrarNome(n, O.falarProx);
      });
    }
  };
  function mostrarNome(n, falar) {
    if (n === O.nome) return; O.nome = n; R.$("olho-nome").textContent = "📍 " + n;
    if (falar) { O.falarProx = false; N.mostrar(R.fmt("olhoFoco", { l: n }), true); }
  }
  /* arrastar a lente (mira); toque duplo = volta a seguir o avião */
  function arrastar() {
    var e = R.$("olho"), id = null, dx = 0, dy = 0, ultToque = 0;
    e.addEventListener("pointerdown", function (ev) {
      ev.preventDefault(); ev.stopPropagation(); var agora = Date.now();
      if (agora - ultToque < 320) { O.auto = true; O.falarProx = true; O.nome = ""; R.toast(R.t("olhoAuto"), 1500); ultToque = 0; return; }
      ultToque = agora; id = ev.pointerId; dx = ev.clientX - O.x; dy = ev.clientY - O.y; e.classList.add("arrastando");
      try { e.setPointerCapture(id); } catch (x) {}
    });
    e.addEventListener("pointermove", function (ev) {
      if (ev.pointerId !== id) return; var r = tam() / 2;
      O.auto = false; O.x = R.clamp(ev.clientX - dx, r, W.innerWidth - r); O.y = R.clamp(ev.clientY - dy, r + 60, W.innerHeight - r);
    });
    var solta = function (ev) { if (ev.pointerId !== id) return; id = null; e.classList.remove("arrastando"); if (!O.auto) { O.falarProx = true; O.nome = ""; O.ultGeo = null; O.tGeo = 0; } };
    e.addEventListener("pointerup", solta); e.addEventListener("pointercancel", solta);
  }
  O.iniciar = function () {
    arrastar();
    R.$("ha-olho").addEventListener("click", function () { var on = O.ligar(); R.toast(R.t(on ? "olhoOn" : "olhoOff"), 2600); if (on) O.falarProx = true; });
    W.addEventListener("resize", function () { if (O.mapa) O.mapa.resize(); });
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", O.iniciar); else O.iniciar();
})();
