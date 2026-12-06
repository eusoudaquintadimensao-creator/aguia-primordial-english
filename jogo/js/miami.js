/* Solara GPS · Jogo Miami Beach: idioma PT/EN na abertura e limite da área do jogo (Key Biscayne/Kendall até Fort Lauderdale). */
(function () {
  "use strict";
  var R = window.Rota, D = document, LS = window.localStorage;
  D.querySelectorAll(".ab-l").forEach(function (b) {
    b.setAttribute("aria-pressed", String(b.dataset.l === R.lang));
    b.addEventListener("click", function () {
      if (b.dataset.l === R.lang) return;
      try { LS.setItem("aguia.jogo.idioma", b.dataset.l); } catch (e) {}
      location.replace(location.pathname + (location.hash || ""));
    });
  });
  var avisado = 0;
  setInterval(function () {
    var J = R.jogo, L = R.LIM; if (!J || !J.rodando || J.orbita) return;
    if (J.modo === "carro") {
      var K = R.carro; if (!K.p || R.dentro(K.p)) return;
      var c = R.LUGARES[0]; R.toast(R.t("limiteCarro"), 3500); K.v = 0; K.comecar(c.p, c.h);
      return;
    }
    var A = R.aviao; if (!A.p || A.solo || R.dentro(A.p)) return;
    var rumo = R.rumo(A.p, L.c);
    if (!R.dentro(A.p, 0.12)) { A.p = R.destino(L.c, rumo + 180, 12000); A.h = rumo; }
    A.ap.hdg = true; A.ap.hdgAlvo = rumo;
    if (Date.now() - avisado > 15000) { avisado = Date.now(); R.toast(R.t("limite"), 3500); if (R.narra) R.narra.mostrar(R.t("limite"), true); }
  }, 700);
})();
