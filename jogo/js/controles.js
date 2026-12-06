/* Solara Rota 5D · controles: joystick analógico (toque/mouse, multitoque), acelerador deslizante e teclado. */
(function () {
  "use strict";
  var R = window.Rota, D = document;
  var C = R.ctl = { x: 0, y: 0, ativo: false, acel: 0, teclas: {}, leme: 0, olhar: { x: 0, y: 0, ativo: false } };

  /* joystick: x,y em -1..1 (y positivo = para cima), zona morta + curva suave para precisão no centro */
  function joystick(idBase, idPino, alvo) {
    var base = R.$(idBase), pino = R.$(idPino), id = null, cx = 0, cy = 0, raio = 50;
    function curva(v) { var a = Math.abs(v); a = a < 0.08 ? 0 : (a - 0.08) / 0.92; return (v < 0 ? -1 : 1) * (0.35 * a + 0.65 * a * a); }
    function mover(ev) {
      var dx = ev.clientX - cx, dy = ev.clientY - cy, d = Math.sqrt(dx * dx + dy * dy);
      if (d > raio) { dx *= raio / d; dy *= raio / d; }
      pino.style.transform = "translate(" + dx.toFixed(1) + "px," + dy.toFixed(1) + "px)";
      alvo.x = curva(dx / raio); alvo.y = curva(-dy / raio); alvo.ativo = true;
    }
    function solta() { id = null; alvo.x = 0; alvo.y = 0; alvo.ativo = false; pino.style.transform = ""; base.classList.remove("on"); }
    base.addEventListener("pointerdown", function (ev) {
      if (id !== null) return; id = ev.pointerId; base.setPointerCapture(id);
      var r = base.querySelector(".joy-base").getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2; raio = r.width * 0.36;
      base.classList.add("on"); mover(ev); ev.preventDefault();
    });
    base.addEventListener("pointermove", function (ev) { if (ev.pointerId === id) mover(ev); });
    base.addEventListener("pointerup", function (ev) { if (ev.pointerId === id) solta(); });
    base.addEventListener("pointercancel", function (ev) { if (ev.pointerId === id) solta(); });
    base.addEventListener("lostpointercapture", function (ev) { if (ev.pointerId === id) solta(); });
  }

  /* acelerador: arrastar na vertical (0 embaixo, 100% em cima); fica onde soltou, como num avião */
  function acelerador() {
    var a = R.$("ha-acel"), tri = a.querySelector(".ha-trilho"), id = null;
    function por(ev) { var r = tri.getBoundingClientRect(); C.setAcel(1 - (ev.clientY - r.top) / r.height); }
    a.addEventListener("pointerdown", function (ev) { id = ev.pointerId; a.setPointerCapture(id); por(ev); ev.preventDefault(); });
    a.addEventListener("pointermove", function (ev) { if (ev.pointerId === id) por(ev); });
    a.addEventListener("pointerup", function () { id = null; });
    a.addEventListener("pointercancel", function () { id = null; });
    a.addEventListener("keydown", function (ev) { if (ev.key === "ArrowUp") { C.setAcel(C.acel + 0.05); ev.preventDefault(); } if (ev.key === "ArrowDown") { C.setAcel(C.acel - 0.05); ev.preventDefault(); } });
  }
  C.setAcel = function (v) {
    C.acel = R.clamp(v, 0, 1);
    var p = Math.round(C.acel * 100);
    R.$("ha-cheio").style.height = p + "%"; R.$("ha-alavanca").style.bottom = "calc(" + p + "% - 14px)";
    R.$("ha-pct").textContent = p + "%"; R.$("ha-acel").setAttribute("aria-valuenow", p);
  };

  /* botões de segurar (leme) */
  function segurar(id, v) {
    var b = R.$(id);
    b.addEventListener("pointerdown", function (ev) { C.leme = v; b.setPointerCapture(ev.pointerId); ev.preventDefault(); });
    ["pointerup", "pointercancel", "lostpointercapture"].forEach(function (n) { b.addEventListener(n, function () { if (C.leme === v) C.leme = 0; }); });
  }

  /* teclado: setas/WASD, Q/E leme, +/- ou Shift/Ctrl acelerador */
  D.addEventListener("keydown", function (ev) {
    if (ev.target && /INPUT|TEXTAREA|SELECT/.test(ev.target.tagName)) return;
    C.teclas[ev.key.toLowerCase()] = true;
    if (R.aoTecla && R.aoTecla(ev.key.toLowerCase(), ev)) ev.preventDefault();
    if (/^arrow/.test(ev.key.toLowerCase())) ev.preventDefault();
  });
  /* celular: segurar um botão não abre "copiar/colar" nem seleciona texto (só nos campos de texto) */
  function campo(t) { return t && t.closest && t.closest("input,textarea,[contenteditable],#chat-msgs"); }
  D.addEventListener("contextmenu", function (ev) { if (!campo(ev.target)) ev.preventDefault(); });
  D.addEventListener("selectstart", function (ev) { if (!campo(ev.target)) ev.preventDefault(); });
  D.addEventListener("keyup", function (ev) { C.teclas[ev.key.toLowerCase()] = false; });
  window.addEventListener("blur", function () { C.teclas = {}; });
  /* eixo combinado: joystick + teclado */
  C.eixos = function () {
    var t = C.teclas, kx = (t.arrowright || t.d ? 1 : 0) - (t.arrowleft || t.a ? 1 : 0), ky = (t.arrowup || t.w ? 1 : 0) - (t.arrowdown || t.s ? 1 : 0);
    var lm = (t.e ? 1 : 0) - (t.q ? 1 : 0);
    return { x: R.clamp(C.x + kx, -1, 1), y: R.clamp(C.y + ky, -1, 1), leme: R.clamp(C.leme + lm, -1, 1), teclado: !!(kx || ky) };
  };

  C.iniciar = function () { joystick("joy", "joy-pino", C); joystick("olhar", "olhar-pino", C.olhar); acelerador(); segurar("ha-leme-e", -1); segurar("ha-leme-d", 1); C.setAcel(0); };
})();
