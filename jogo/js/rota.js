/* Solara Rota 5D · principal: mapa 3D (MapLibre), modos carro/avião, câmera, laço do jogo, menu, offline, passaporte. */
(function () {
  "use strict";
  var R = window.Rota, D = document, W = window, K = R.carro, A = R.aviao, N = R.narra, ctl = R.ctl;
  var J = R.jogo = { modo: "carro", rodando: false, ultT: 0, tSalvar: 0, tLinha: 0, camH: 0, camHa: 0, pausaCam: false };
  /* Edição Miami Beach (Solara GPS · Águia Primordial English): só a região de Miami / Miami Beach */
  var MIA = [25.7959, -80.2870];
  var LUGARES = [
    { n: "South Beach · Ocean Drive", p: [25.7779, -80.1309], h: 8, ap: MIA },
    { n: "Lincoln Road · Collins Ave", p: [25.7906, -80.1302], h: 0, ap: MIA },
    { n: "South Pointe Park", p: [25.7688, -80.1347], h: 0, ap: MIA },
    { n: "Mid-Beach · Fontainebleau", p: [25.8170, -80.1232], h: 5, ap: MIA },
    { n: "North Beach · 71st St", p: [25.8560, -80.1215], h: 0, ap: MIA },
    { n: "Brickell", p: [25.7617, -80.1920], h: 0, ap: MIA },
    { n: "Downtown · Bayside", p: [25.7765, -80.1880], h: 0, ap: MIA },
    { n: "Wynwood", p: [25.8008, -80.1990], h: 0, ap: MIA },
    { n: "Key Biscayne · Crandon", p: [25.7060, -80.1590], h: 180, ap: MIA },
    { n: "Watson Island · heliponto", p: [25.7792, -80.1718], h: 90, ap: MIA },
    { n: "Aeroporto MIA", p: [25.7940, -80.2790], h: 90, ap: MIA }
  ];
  R.LUGARES = LUGARES;
  /* aeródromos da região (a pista e os portões vêm do próprio mapa) */
  var AEROS = [
    { c: "MIA", n: "Miami Internacional", p: MIA }, { c: "FLL", n: "Fort Lauderdale", p: [26.0726, -80.1527] },
    { c: "OPF", n: "Opa-locka", p: [25.9070, -80.2784] }, { c: "TMB", n: "Kendall-Tamiami", p: [25.6479, -80.4328] }
  ];
  R.AEROS = AEROS;
  /* área do jogo: de Key Biscayne/Kendall até Fort Lauderdale */
  var LIM = R.LIM = { s: 25.60, n: 26.16, o: -80.47, l: -79.97, c: [25.84, -80.20] };
  R.dentro = function (p, folga) { var f = folga || 0; return p[0] > LIM.s - f && p[0] < LIM.n + f && p[1] > LIM.o - f && p[1] < LIM.l + f; };
  /* celular fraco: menos pixels e menos cache (evita travar e o mapa piscar) */
  J.fraco = (navigator.hardwareConcurrency || 4) <= 4 || (navigator.deviceMemory || 4) <= 3;
  J.pixelRatio = function () { var d = W.devicePixelRatio || 1; return J.fraco ? Math.min(d, 1.25) : Math.min(d, 1.75); };
  if (W.maplibregl && maplibregl.setMaxParallelImageRequests) maplibregl.setMaxParallelImageRequests(J.fraco ? 8 : 12);
  function q() { var Q = R.salvo.qual || (R.salvo.qual = { sat: true, relevo: true, predios: true }); if (!Q.nit || !Q.nitV2) { Q.nit = "alta"; Q.nitV2 = 1; } /* t204u: "ultra" automático (4x mais pedaços) fazia o mapa piscar nos celulares; agora só se o jogador escolher */ if (!Q.luz) Q.luz = "auto"; return Q; }

  /* ---------- textos ---------- */
  function textos() {
    D.documentElement.lang = R.bcp; D.body.className = "rota-" + R.lang;
    D.querySelectorAll("[data-t]").forEach(function (e) { e.textContent = R.t(e.getAttribute("data-t")); });
    var sel = R.$("ab-lugar"); sel.textContent = "";
    var o0 = R.el("option", null, R.t("minhaLoc")); o0.value = "gps"; sel.appendChild(o0);
    if (R.salvo.pos) { var oc = R.el("option", null, "↺ " + (R.salvo.posNome || "…")); oc.value = "salvo"; sel.appendChild(oc); }
    LUGARES.forEach(function (l, i) { var o = R.el("option", null, l.n); o.value = String(i); sel.appendChild(o); });
    var o1 = R.el("option", null, "— " + R.t("cidades") + " —"); o1.value = ""; sel.insertBefore(o1, sel.firstChild);
    R.$("ab-q").setAttribute("placeholder", R.t("buscaPh"));
    R.$("olhar").setAttribute("aria-label", R.t("olharAria")); R.$("ha-dirigir").setAttribute("aria-label", R.t("dirigirAria")); R.$("ha-dirigir").title = R.t("dirigirAria"); ["ha-decolar", "ha-teto", "ha-orbita", "ha-radical"].forEach(function (id, i) { R.$(id).setAttribute("aria-label", R.t("acoesAria")[i]); R.$(id).title = R.t("acoesAria")[i]; });
    var box = R.$("ab-aeros"); box.textContent = "";
    AEROS.forEach(function (a) { var b = R.el("button", "ab-a"); b.type = "button"; b.setAttribute("role", "radio"); b.dataset.ap = a.c; b.id = "ab-ap-" + a.c; b.appendChild(R.el("b", null, a.c)); b.appendChild(D.createTextNode(a.n)); box.appendChild(b); });
    abSync();
  }
  /* ---------- abertura: veículo + lugar (lembra a última escolha, também offline) ---------- */
  J.ini = R.salvo.ini || { v: "carro", lugar: { tipo: "cidade", i: 0 }, pos: "pista" };
  if (J.ini.lugar && J.ini.lugar.p && !R.dentro(J.ini.lugar.p)) J.ini.lugar = { tipo: "cidade", i: 0 };
  function abLugar() {
    var L = J.ini.lugar || {};
    if (L.tipo === "aero") { var a = AEROS.filter(function (x) { return x.c === L.c; })[0] || AEROS[2]; return { n: a.c + " · " + a.n, p: a.p.slice(), ap: a.p.slice(), aero: a.c, h: 0 }; }
    if (L.tipo === "busca") return { n: L.n, p: L.p.slice(), ap: L.p.slice(), h: 0 };
    if (L.tipo === "salvo" && R.salvo.pos && R.dentro(R.salvo.pos)) return { n: "↺ " + (R.salvo.posNome || ""), p: R.salvo.pos.slice(), ap: R.salvo.pos.slice(), h: R.salvo.h || 0, salvo: true };
    if (L.tipo === "gps") return null;
    var c = LUGARES[L.i || 0] || LUGARES[0]; return { n: c.n, p: c.p.slice(), ap: c.ap.slice(), h: c.h };
  }
  function abSync() {
    var I = J.ini, L = I.lugar || {};
    D.querySelectorAll(".ab-v").forEach(function (b) { b.setAttribute("aria-checked", String(b.dataset.v === I.v)); });
    D.querySelectorAll(".ab-a").forEach(function (b) { b.setAttribute("aria-checked", String(L.tipo === "aero" && b.dataset.ap === L.c)); });
    D.querySelectorAll(".ab-p").forEach(function (b) { b.setAttribute("aria-checked", String(b.dataset.p === (I.pos || "pista"))); });
    R.$("ab-pos").hidden = !(L.tipo === "aero" && I.v !== "carro");
    var sel = R.$("ab-lugar"); sel.value = L.tipo === "cidade" ? String(L.i || 0) : L.tipo === "gps" ? "gps" : L.tipo === "salvo" ? "salvo" : "";
    var l = abLugar(), nomeV = R.t({ carro: "vCarro", caca: "vCaca", rapido: "vRapido", jato: "vJato", heli: "vHeli" }[I.v] || "vCarro");
    R.$("ab-esc").textContent = nomeV + " · " + (l ? l.n : R.t("minhaLoc")) + (L.tipo === "aero" && I.v !== "carro" ? " · " + R.t(I.pos === "portao" ? "noPortaoT" : "naPistaT") : "");
  }
  function abGuardar() { R.salvo.ini = J.ini; R.guardar(); abSync(); }
  function abLigar() {
    R.$("ab-veics").addEventListener("click", function (ev) { var b = ev.target.closest(".ab-v"); if (!b) return; J.ini.v = b.dataset.v; abGuardar(); });
    R.$("ab-aeros").addEventListener("click", function (ev) { var b = ev.target.closest(".ab-a"); if (!b) return; J.ini.lugar = { tipo: "aero", c: b.dataset.ap }; abGuardar(); });
    R.$("ab-pos").addEventListener("click", function (ev) { var b = ev.target.closest(".ab-p"); if (!b) return; J.ini.pos = b.dataset.p; abGuardar(); });
    R.$("ab-lugar").addEventListener("change", function () { var v = R.$("ab-lugar").value; if (!v) return; J.ini.lugar = v === "gps" ? { tipo: "gps" } : v === "salvo" ? { tipo: "salvo" } : { tipo: "cidade", i: +v }; abGuardar(); });
    R.$("ab-busca").addEventListener("submit", function (ev) {
      ev.preventDefault(); var q = R.$("ab-q").value.trim(), res = R.$("ab-res"); if (q.length < 2) return;
      res.hidden = false; res.textContent = ""; res.appendChild(R.el("p", "ab-r", "…"));
      fetch("https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&bounded=1&viewbox=" + LIM.o + "," + LIM.n + "," + LIM.l + "," + LIM.s + "&accept-language=" + R.bcp + "&q=" + encodeURIComponent(q), { credentials: "omit" })
        .then(function (r) { return r.ok ? r.json() : []; }).then(function (lista) {
          res.textContent = "";
          if (!lista.length) { res.appendChild(R.el("p", "ab-r", R.t("buscaNada"))); return; }
          lista.forEach(function (x) {
            var nome = String(x.display_name || "").split(",").slice(0, 3).join(",");
            var b = R.el("button", "ab-r", "📍 " + nome); b.type = "button"; b.setAttribute("role", "option");
            b.addEventListener("click", function () { J.ini.lugar = { tipo: "busca", n: nome, p: [+x.lat, +x.lon] }; res.querySelectorAll(".ab-r").forEach(function (o) { o.setAttribute("aria-selected", String(o === b)); }); abGuardar(); });
            res.appendChild(b);
          });
        }).catch(function () { res.textContent = ""; res.appendChild(R.el("p", "ab-r", R.t("semRede"))); });
    });
    R.$("ab-ir").addEventListener("click", function () { comecar(); });
  }

  /* ---------- mapa ---------- */
  function criarMapa(p) {
    var m = R.map = new maplibregl.Map({
      container: "mapa", style: new URL("estilo.json?v=mb3", location.href).href, center: [p[1], p[0]], zoom: 15.5, pitch: 60, maxPitch: 85, maxZoom: 24, interactive: false,
      attributionControl: false, pixelRatio: J.pixelRatio(), fadeDuration: 0, centerClampedToGround: false, maxTileCacheSize: J.fraco ? 260 : 520, cancelPendingTileRequestsWhileZooming: false, refreshExpiredTiles: false
    });
    var cv = m.getCanvas(); cv.addEventListener("webglcontextlost", function (ev) { ev.preventDefault(); J.ctxPerdido = Date.now(); R.toast(R.t("ctxPerdido"), 3000); });
    cv.addEventListener("webglcontextrestored", function () { try { m.resize(); aplicarQualidade(); m.triggerRepaint(); } catch (x) {} R.toast(R.t("ctxVoltou"), 2000); });
    m.on("load", function () { aplicarQualidade(); J.mapaPronto = true; R.$("ab-status").textContent = ""; });
    m.on("error", function (e) { if (e && e.error && !/aborted|AbortError/i.test(String(e.error.message || e.error))) console.warn("mapa:", e.error && e.error.message); });
    /* carro (vista de cima, deitado no mapa) */
    var ce = R.el("div", "m-carro"); var ci = R.el("img"); ci.src = "img/carro-topo.webp"; ci.alt = ""; ce.appendChild(ci);
    J.mCarro = new maplibregl.Marker({ element: ce, rotationAlignment: "map", pitchAlignment: "map" }).setLngLat([p[1], p[0]]).addTo(m);
    /* sombra do avião no chão */
    var se = R.el("div", "m-sombra");
    J.mSombra = new maplibregl.Marker({ element: se, rotationAlignment: "map", pitchAlignment: "map" }).setLngLat([p[1], p[0]]);
    return m;
  }
  function aplicarQualidade() {
    var m = R.map, Q = q(); if (!m || !m.isStyleLoaded()) return;
    m.getStyle().layers.forEach(function (l) {
      var t = l.metadata && l.metadata.rota; if (!t) return;
      var vis = t === "sat" ? Q.sat : t === "mapa" ? !Q.sat : t === "predios" ? Q.predios : true;
      m.setLayoutProperty(l.id, "visibility", vis ? "visible" : "none");
      if (t === "linha") m.setPaintProperty(l.id, "line-opacity", Q.sat ? 0.45 : 1);
    });
    if (m.getLayer("building-3d")) { m.setPaintProperty("building-3d", "fill-extrusion-color", Q.sat ? ["interpolate", ["linear"], ["coalesce", ["get", "render_height"], 0], 0, "#efe5d3", 25, "#e4d8c6", 70, "#cfd6dc", 160, "#b9c7d4"] : "#d8cbb7"); m.setPaintProperty("building-3d", "fill-extrusion-opacity", 0.92); }
    try { m.setPaintProperty("background", "background-color", Q.sat ? "#1d2a22" : "#f8f4f0"); } catch (e) {} /* t205u: o fundo branco aparecia nos buracos de pedaços ainda não carregados */
    nitidez(); luz(true);
    try { if (m.getLayer("sat")) { m.setPaintProperty("sat", "raster-fade-duration", 0); } } catch (e) {}
    try { m.setTerrain(Q.relevo ? { source: "dem", exaggeration: 1 } : null); } catch (e) {}
    if (!m.getLayer("rua-asfalto") && m.getLayer("building")) { /* t206u: asfalto nítido em largura real (metros) nas câmeras de rua: o satélite fica borrado rente ao chão */
      var fl = ["match", ["get", "class"], ["minor", "service", "secondary", "tertiary", "primary", "trunk", "motorway"], true, false];
      m.addLayer({ id: "rua-asfalto", type: "line", source: "openmaptiles", "source-layer": "transportation", minzoom: 15, filter: ["all", ["match", ["geometry-type"], ["LineString", "MultiLineString"], true, false], fl], layout: { "line-cap": "round", "line-join": "round", visibility: "none" }, paint: { "line-color": "#3d4045", "line-opacity": 0.86, "line-width": 6 } }, "building");
      m.addLayer({ id: "rua-faixa", type: "line", source: "openmaptiles", "source-layer": "transportation", minzoom: 16, filter: ["all", ["match", ["geometry-type"], ["LineString", "MultiLineString"], true, false], ["match", ["get", "class"], ["secondary", "tertiary", "primary", "trunk", "motorway", "minor"], true, false]], layout: { "line-join": "round", visibility: "none" }, paint: { "line-color": "#f3d36b", "line-opacity": 0.8, "line-width": 0.2, "line-dasharray": [14, 10] } }, "building");
      J.estRua = null;
    }
    if (!m.getSource("afrente")) {
      m.addSource("afrente", { type: "geojson", data: { type: "Feature", geometry: { type: "LineString", coordinates: [] } } });
      m.addLayer({ id: "afrente-brilho", type: "line", source: "afrente", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": "#ff2e88", "line-width": 12, "line-opacity": 0.35, "line-blur": 6 } });
      m.addLayer({ id: "afrente", type: "line", source: "afrente", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": "#ffb02e", "line-width": 4 } });
    }
  }
  /* nitidez do satélite: "ultra" pede ladrilhos Esri de 1 nível acima (tileSize 128 = o dobro de detalhe na tela HiDPI) */
  function nitidez() {
    var m = R.map, Q = q(), src = m.getSource("sat"); if (!src) return;
    var quer = Q.nit === "ultra" ? 128 : 256; if (src.tileSize === quer) return;
    var ls = m.getStyle().layers, i = ls.findIndex(function (l) { return l.id === "sat"; }); if (i < 0) return;
    var lay = ls[i], antes = ls[i + 1] && ls[i + 1].id, def = m.getStyle().sources.sat;
    m.removeLayer("sat"); m.removeSource("sat");
    def.tileSize = quer; m.addSource("sat", def); m.addLayer(lay, antes);
  }
  /* dia e noite pela hora real: elevação do sol no lugar onde você está (fórmula NOAA simplificada) */
  function solElev(p, d) {
    var rad = Math.PI / 180, n = d.getTime() / 864e5 + 2440587.5 - 2451545, L = (280.46 + 0.9856474 * n) % 360, g = (357.528 + 0.9856003 * n) % 360 * rad;
    var lam = (L + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * rad, eps = 23.439 * rad, dec = Math.asin(Math.sin(eps) * Math.sin(lam));
    var ra = Math.atan2(Math.cos(eps) * Math.sin(lam), Math.cos(lam)) / rad, gmst = (280.46061837 + 360.98564736629 * n) % 360, H = (gmst + p[1] - ra) * rad, la = p[0] * rad;
    return Math.asin(Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(H)) / rad;
  }
  function mist(a, b, t) { var x = function (h, i) { return parseInt(h.substr(1 + i * 2, 2), 16); }; return "#" + [0, 1, 2].map(function (i) { return Math.round(x(a, i) + (x(b, i) - x(a, i)) * t).toString(16).padStart(2, "0"); }).join(""); }
  function luz(forcar) {
    var m = R.map, Q = q(); if (!m || !m.isStyleLoaded()) return;
    var p = J.modo === "carro" ? K.p : A.p, el = Q.luz === "dia" ? 50 : Q.luz === "noite" ? -25 : solElev(p || [0, 0], new Date());
    var nv = R.clima && R.clima.d ? R.clamp(R.clima.d.nuvens / 100, 0, 1) : 0;
    var dia = R.clamp((el + 8) / 16, 0, 1), crep = R.clamp(1 - Math.abs(el) / 8, 0, 1), k = Math.round(dia * 20) + "/" + Math.round(crep * 10) + "/" + Math.round(nv * 10);
    if (!forcar && k === J.luzK) return; J.luzK = k; J.solEl = el;
    try {
      m.setSky({ "sky-color": mist(mist("#0a1033", "#6fa8dc", dia), "#8e99a6", nv * 0.55 * dia), "horizon-color": mist(mist(mist("#1a1f4a", "#f6d7a7", dia), "#ff9a52", crep * 0.6), "#c3c8cf", nv * 0.5 * dia), "fog-color": mist(mist("#101632", "#9db4cb", dia), "#a3a9b1", nv * 0.5 * dia),
        "sky-horizon-blend": 0.5 + 0.15 * nv, "horizon-fog-blend": 0.25 + 0.2 * nv, "fog-ground-blend": 0.3 - 0.1 * nv, /* t205u: neblina forte (0,85) cobria o chão de branco/cinza em pitch alto */ "atmosphere-blend": ["interpolate", ["linear"], ["zoom"], 0, 1, 10, 1, 12, 0] });
      if (m.getLayer("sat-base")) { m.setPaintProperty("sat-base", "raster-brightness-max", 0.5 + 0.5 * dia); m.setPaintProperty("sat-base", "raster-saturation", -0.25 + 0.32 * dia); }
      if (m.getLayer("sat")) { m.setPaintProperty("sat", "raster-brightness-max", 0.5 + 0.5 * dia); m.setPaintProperty("sat", "raster-saturation", -0.25 + 0.32 * dia - 0.12 * nv); m.setPaintProperty("sat", "raster-contrast", 0.08); }
      if (m.getLayer("building-3d")) m.setPaintProperty("building-3d", "fill-extrusion-color", dia < 0.5 ? "#3a3550" : Q.sat ? "#e9dfcf" : "#d8cbb7");
    } catch (e) {}
    D.body.classList.toggle("noite", dia < 0.4);
  }
  J.luz = luz; J.solElev = solElev;
  function chao(p) {
    if (!q().relevo || !R.map) return 0;
    var e = null; try { e = R.map.queryTerrainElevation([p[1], p[0]]); } catch (x) {}
    if (e == null || !isFinite(e)) return null;
    return e;
  }

  /* ---------- modos ---------- */
  function mostrarHUD() {
    var c = J.modo === "carro";
    R.$("hud-carro").hidden = !c; R.$("hud-aviao").hidden = c; R.$("hud").hidden = c; R.$("aviao-img").hidden = c || A.cam === 1 || A.cam === 3; R.$("bussola").hidden = false;
    R.$("joy").hidden = false; R.$("topo").hidden = false; R.$("cred").hidden = false;
    R.$("t-carro").setAttribute("aria-pressed", String(c)); R.$("t-aviao").setAttribute("aria-pressed", String(!c));
    D.body.classList.toggle("modo-carro", c); D.body.classList.toggle("modo-aviao", !c);
    D.body.classList.toggle("cabine", !c && A.cam === 1); D.body.classList.toggle("heli", !c && !!A.P().heli);
    var im = R.$("aviao-img"), src = "img/" + (A.P().heli ? "heli" : A.tipo === "caca" ? "caca" : "aviao") + "-traseira.webp";
    if (im.getAttribute("src") !== src) im.setAttribute("src", src); im.classList.toggle("heli", !!A.P().heli); im.classList.toggle("caca", A.tipo === "caca");
    R.$("t-aviao").textContent = A.P().heli ? "🚁" : "✈️";
    R.$("ha-radical").setAttribute("aria-pressed", String(!!A.radical));
    var mc = camModoCarro(); D.body.classList.toggle("carro1p", c && mc === 1); D.body.classList.toggle("carro-real", c && mc === 3); if (!(c && mc === 3) && J.sv && J.sv.on) J.svParar(); D.body.classList.toggle("carro3p", c && mc === 0);
    R.$("hc-cam-n").textContent = R.t("camCarroCurto")[mc]; R.$("hc-cam").setAttribute("aria-label", R.t("camera") + ": " + R.t("camCarro")[mc]);
    if (!c && R.map) estiloRua(false); if (!c) { R.$("carro-img").hidden = true; if (R.map) { if (R.map.getVerticalFieldOfView() !== 36.87) R.map.setVerticalFieldOfView(36.87); if (R.map.getMaxPitch() !== 85) R.map.setMaxPitch(85); } }
    if (R.map && R.map.getLayer("building-3d")) R.map.setPaintProperty("building-3d", "fill-extrusion-opacity", c && mc !== 2 ? 1 : 0.92);
    J.linhasRua();
    if (J.mCarro) { if (c) J.mCarro.addTo(R.map); else J.mCarro.remove(); }
    if (J.mSombra) { if (!c) J.mSombra.addTo(R.map); else J.mSombra.remove(); }
    if (c && R.olho && R.olho.on) R.olho.ligar(false);
    R.$("ha-vista").textContent = A.cam === 1 ? "🛩️" : "🧑‍✈️";
    if (!c) A.hudTam();
    layoutHUD();
  }
  J.paraCarro = function (p, h) {
    J.modo = "carro"; R.salvo.modo = "carro"; mostrarHUD();
    K.v = 0; return K.comecar(p || A.p, h == null ? A.h : h);
  };
  J.paraAviao = function (como) {
    J.modo = "aviao"; R.salvo.modo = "aviao"; mostrarHUD();
    var p = J.modoAnteriorP || K.p;
    if (como && como.pista) return J.naPista(como.pista);
    var c0 = chao(p); A.noAr(p, K.h, A.tipo === "leve" ? 450 : 700, c0 == null ? 0 : c0);
    return Promise.resolve();
  };
  /* portão: um "gate" (ou o pátio) real do aeroporto no mapa; o avião fica parado, de frente para a pista mais próxima */
  J.noPortao = function (ap) {
    var m = R.map; A.noAr(ap, A.h, 700, 0); J.esperandoPista = true;
    m.jumpTo({ center: [ap[1], ap[0]], zoom: 14, pitch: 0, bearing: 0, roll: 0 });
    return new Promise(function (ok) {
      var t0 = Date.now(), feito = false;
      function tenta() {
        if (feito) return; var fs = []; try { fs = m.querySourceFeatures("openmaptiles", { sourceLayer: "aeroway" }); } catch (e) {}
        var gate = null, pista = null;
        fs.forEach(function (f) {
          var pr = f.properties || {}, gm = f.geometry, cl = pr["class"];
          if (cl === "gate" && gm.type === "Point") { var q = [gm.coordinates[1], gm.coordinates[0]], d = R.dist(ap, q); if (d < 5000 && (!gate || d < gate.d)) gate = { p: q, d: d, ref: pr.ref || "" }; }
          if (cl === "apron" && !gate && (gm.type === "Polygon" || gm.type === "MultiPolygon")) { var cs = gm.type === "Polygon" ? gm.coordinates[0] : gm.coordinates[0][0], sx = 0, sy = 0; cs.forEach(function (c) { sx += c[1]; sy += c[0]; }); var qa = [sx / cs.length, sy / cs.length], da = R.dist(ap, qa); if (da < 4000 && (!J._pat || da < J._pat.d)) J._pat = { p: qa, d: da }; }
          if (cl === "runway" && (gm.type === "LineString" || gm.type === "MultiLineString")) { var ln = gm.type === "LineString" ? gm.coordinates : gm.coordinates[0], mid = ln[Math.floor(ln.length / 2)], qm = [mid[1], mid[0]]; if (!pista || R.dist(ap, qm) < R.dist(ap, pista)) pista = qm; }
        });
        var alvo = gate || J._pat;
        if (alvo || Date.now() - t0 > 9000) {
          feito = true; J.esperandoPista = false; J._pat = null;
          if (!alvo) { ok(J.naPista(ap)); return; }
          var h = pista ? R.rumo(alvo.p, pista) : 0, c0 = chao(alvo.p);
          A.naPista(alvo.p, h, c0 == null ? 0 : c0); A.flap = 0; J.camH = h;
          R.toast(R.fmt(A.P().heli ? "heliDica" : "portaoOk", { g: alvo.ref || "" }), 7000); ok(true); return;
        }
        setTimeout(tenta, 500);
      }
      m.once("idle", tenta); setTimeout(tenta, 1500);
    });
  };
  /* pista real: lida da camada "aeroway" do próprio mapa, perto do aeroporto */
  J.naPista = function (ap) {
    var m = R.map; A.noAr(ap, A.h, 700, 0); J.esperandoPista = true;
    m.jumpTo({ center: [ap[1], ap[0]], zoom: 13.5, pitch: 0, bearing: 0, roll: 0 });
    return new Promise(function (ok) {
      var feito = false, t0 = Date.now();
      function tenta() {
        if (feito) return;
        var fs = []; try { fs = m.querySourceFeatures("openmaptiles", { sourceLayer: "aeroway" }); } catch (e) {}
        var melhor = null;
        fs.forEach(function (f) {
          if ((f.properties || {})["class"] !== "runway") return;
          var g = f.geometry, linhas = g.type === "LineString" ? [g.coordinates] : g.type === "MultiLineString" ? g.coordinates : [];
          linhas.forEach(function (cs) {
            if (cs.length < 2) return; var a = [cs[0][1], cs[0][0]], b = [cs[cs.length - 1][1], cs[cs.length - 1][0]], L = R.dist(a, b);
            if (R.dist(ap, a) < 6000 && (!melhor || L > melhor.L)) melhor = { a: a, b: b, L: L, ref: (f.properties || {}).ref || "" };
          });
        });
        if (melhor && melhor.L > 600) {
          feito = true; J.esperandoPista = false;
          var h = R.rumo(melhor.a, melhor.b), ini = R.destino(melhor.a, h, 80), c0 = chao(ini);
          A.naPista(ini, h, c0 == null ? 0 : c0); J.camH = h;
          R.toast(A.P().heli ? R.t("heliDica") : R.fmt("pistaOk", { n: melhor.ref || Math.round(h / 10), v: Math.round(A.P().vr * 1.944) }), A.P().heli ? 7000 : 5000); ok(true); return;
        }
        if (Date.now() - t0 > 9000) { feito = true; J.esperandoPista = false; var c1 = chao(ap); A.noAr(ap, 90, 700, c1 == null ? 0 : c1); R.toast(R.t("pistaSem"), 4000); ok(false); return; }
        setTimeout(tenta, 500);
      }
      m.once("idle", tenta); setTimeout(tenta, 1500);
    });
  };

  /* ---------- câmera ---------- */
  /* câmeras do carro (t203u): 0 = 3ª pessoa baixa (estilo videogame), 1 = 1ª pessoa (de dentro, olhos a 1,2 m), 2 = alta (a de antes).
     O analógico direito gira o olhar ±120° e inclina para cima/baixo; ao soltar, volta para a frente. */
  J.olhar = { yaw: 0, pit: 0 };
  function camModoCarro() { var v = R.salvo.camCarro; return v === 1 || v === 2 || v === 3 ? v : 0; }
  J.camModoCarro = camModoCarro;
  function camCarro(dt) {
    var m = R.map, H = m.getContainer().clientHeight, md0 = camModoCarro(), md = md0 === 3 ? 1 : md0, o = R.ctl.olhar, L = J.olhar; /* Realidade (3) = mesma câmera da 1ª pessoa no mapa; o Street View cobre por cima */
    J.camH = R.lerpAng(J.camH, K.h, Math.min(1, dt * (md === 1 ? 6 : 3)));
    var ty = o.ativo ? o.x * 120 : 0, tp = o.ativo ? o.y * 28 : 0, kk = Math.min(1, dt * (o.ativo ? 7 : 3.5));
    L.yaw += (ty - L.yaw) * kk; L.pit += (tp - L.pit) * kk;
    var vk = Math.abs(K.v) * 3.6, fx = R.clamp((vk - 60) / 240, 0, 1), fov = (md === 1 ? 64 : md === 0 ? 52 : 36.87) + (md === 2 ? 4 : 16) * fx;
    if (Math.abs(m.getVerticalFieldOfView() - fov) > 0.1) m.setVerticalFieldOfView(fov);
    var mp = md === 2 ? 85 : J.fraco ? 86.5 : 89; if (m.getMaxPitch() !== mp) m.setMaxPitch(mp); /* celular fraco: horizonte um pouco mais baixo = menos pedaços lá longe */
    var b = R.norm(J.camH + L.yaw), img = R.$("carro-img");
    if (md === 2) {
      var z = 17.9 - R.clamp(Math.abs(K.v) / 30, 0, 1.4);
      m.jumpTo({ center: [K.p[1], K.p[0]], bearing: b, pitch: R.clamp(64 + L.pit * 0.6, 20, 80), zoom: z, roll: 0, padding: { top: H * 0.34, bottom: 0, left: 0, right: 0 } });
      img.hidden = true;
    } else {
      var el = chao(K.p) || 0, from, altFrom, to, altTo;
      if (md === 1) {
        from = R.destino(K.p, K.h, 0.4); altFrom = el + 1.2;
        to = R.destino(K.p, b, 90); altTo = altFrom + Math.tan((L.pit - 1.2) * R.RAD) * 90;
      } else {
        var atras = 9 + R.clamp(vk / 40, 0, 4);
        from = R.destino(K.p, b + 180, atras); altFrom = Math.max(el, chao(from) || el) + 3.6 - 0.6 * fx; /* mais veloz = câmera mais baixa e mais atrás */
        to = R.destino(K.p, b, 8); altTo = el + 1.0 + Math.tan(L.pit * R.RAD) * (atras + 8);
      }
      try {
        var c = m.calculateCameraOptionsFromTo(new maplibregl.LngLat(from[1], from[0]), altFrom, new maplibregl.LngLat(to[1], to[0]), altTo);
        if (md === 0 && c.pitch > 74) c.pitch = 74; /* pitch ≤ 74 na 3ª pessoa (t206u: menos horizonte esticado) */
        c.roll = 0; c.padding = { top: 0, bottom: 0, left: 0, right: 0 }; m.jumpTo(c);
      } catch (e) {}
      img.hidden = md !== 0;
      if (md === 0) { /* carro visto de trás, do tamanho certo na tela (1,8 m de largura) */
        var pc = m.project([K.p[1], K.p[0]]), lado = R.destino(K.p, b + 90, 0.9), pl = m.project([lado[1], lado[0]]);
        var w = R.clamp(Math.hypot(pl.x - pc.x, pl.y - pc.y) * 2.25, 40, 420), giro = R.clamp(R.rel(K.h, b), -60, 60);
        img.style.width = w.toFixed(0) + "px";
        img.style.transform = "translate(" + (pc.x - w / 2).toFixed(1) + "px," + (pc.y - w * 0.96 * 0.78).toFixed(1) + "px) rotate(" + (giro * 0.08).toFixed(1) + "deg) scaleX(" + (1 - Math.abs(giro) / 220).toFixed(3) + ")";
      }
    }
    J.mCarro.setLngLat([K.p[1], K.p[0]]).setRotation(K.h - 0);
    J.mCarro.getElement().classList.toggle("esconde", md !== 2);
    if (md0 === 3) svTick(b, L.pit); else if (SV.on) svParar();
    estiloRua(md0 !== 2);
    olharFalar(b);
    var fxE = R.$("vel-fx"); if (fxE) { var op = md === 2 ? 0 : fx * (md === 1 ? 0.8 : 0.6); fxE.style.opacity = op.toFixed(2); fxE.style.animationDuration = (0.9 - 0.6 * fx).toFixed(2) + "s"; fxE.classList.toggle("on", op > 0.04); }
    var kk2 = R.$("hc-kmh"); if (kk2) kk2.classList.toggle("rapido", vk > 150);
  }
  /* narradora: o que você está olhando (lojas e lugares dos rótulos do mapa; senão Nominatim), sem pressa */
  function olharFalar(b) {
    var L = J.olhar, agora = Date.now();
    if (Math.abs(L.yaw) < 35 || !R.ctl.olhar.ativo) { L.falado = null; return; }
    if (agora - (J.tOlhar || 0) < 4500) return;
    J.tOlhar = agora;
    var melhor = null;
    try {
      R.map.querySourceFeatures("openmaptiles", { sourceLayer: "poi" }).forEach(function (f) {
        var pr = f.properties || {}, g = f.geometry, nome = pr["name:" + R.lang] || pr.name; if (!nome || !g || g.type !== "Point") return;
        var q = [g.coordinates[1], g.coordinates[0]], d = R.dist(K.p, q); if (d > 160 || d < 3) return;
        var dr = Math.abs(R.rel(R.rumo(K.p, q), b)); if (dr > 32) return;
        var nota = d + dr * 3; if (!melhor || nota < melhor.nota) melhor = { nome: nome, nota: nota };
      });
    } catch (e) {}
    var lado = R.t(R.rel(b, K.h) < 0 ? "olharEsq" : "olharDir");
    if (melhor) { if (L.falado !== melhor.nome) { L.falado = melhor.nome; N.mostrar(R.fmt("olhando", { l: melhor.nome, lado: lado }), true); } return; }
    if (!R.online() || agora - (J.tOlharNom || 0) < 9000) return;
    J.tOlharNom = agora;
    var p = R.destino(K.p, b, 35);
    fetch("https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&accept-language=" + R.bcp + "&lat=" + p[0].toFixed(5) + "&lon=" + p[1].toFixed(5), { credentials: "omit" })
      .then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
        if (!d || J.modo !== "carro") return;
        var a = d.address || {}, nome = d.name || a.shop || a.amenity || a.building || a.road; if (!nome || L.falado === nome) return;
        L.falado = nome; N.mostrar(R.fmt("olhando", { l: nome, lado: lado }), true);
      }).catch(function () {});
  }
  /* Realidade (t206u): fotos reais da rua (Street View, embed do Google sem chave, como o Mapa-Mundo). Dois iframes com troca suave:
     o próximo quadro carrega escondido e só aparece depois de desenhar. Atualiza a cada ~20 m ou ao virar; não dá para controlar o iframe de fora (só pela URL). */
  var SV = J.sv = { on: false, ult: null, ultH: 0, t: 0, ocup: false, n: 0, falhas: 0 };
  function svUrl(p, h, pit) { return "https://www.google.com/maps/embed?pb=!6m7!1m6!2m2!1d" + p[0].toFixed(6) + "!2d" + p[1].toFixed(6) + "!3f" + Math.round(R.norm(h)) + "!4f" + Math.round(R.clamp(pit, -30, 40)) + "!5f0.78"; }
  function svTick(b, pit) {
    if (!R.online()) { R.salvo.camCarro = 0; R.guardar(); mostrarHUD(); R.toast(R.t("svSem"), 2500); return; }
    SV.on = true;
    var agora = Date.now(), vk = Math.abs(K.v) * 3.6, d = SV.ult ? R.dist(K.p, SV.ult) : 1e9, dh = SV.ult ? Math.abs(R.rel(b, SV.ultH)) : 999;
    if (SV.ocup || agora - SV.t < 900) return;
    if (d < 16 + vk * 0.05 && dh < 18 && Math.abs(pit - (SV.ultP || 0)) < 12) return;
    var f1 = R.$("sv1"), f2 = R.$("sv2"), fr = f1.classList.contains("frente") ? f1 : f2, tr = fr === f1 ? f2 : f1, url = svUrl(K.p, b, pit);
    SV.t = agora; SV.ult = K.p.slice(); SV.ultH = b; SV.ultP = pit; SV.n++;
    if (!fr.getAttribute("src")) { fr.onload = null; fr.src = url; fr.classList.add("frente"); return; }
    SV.ocup = true; var fim = false;
    function acaba(ok) { if (fim) return; fim = true; tr.onload = null; SV.ocup = false; SV.falhas = ok ? 0 : SV.falhas + 1; if (SV.falhas >= 3) { SV.falhas = 0; R.salvo.camCarro = 0; R.guardar(); mostrarHUD(); R.toast(R.t("svSem"), 2500); } }
    tr.onload = function () { setTimeout(function () { if (fim) return; tr.classList.add("frente"); fr.classList.remove("frente"); acaba(true); }, 600); };
    setTimeout(function () { acaba(false); }, 9000); tr.src = url;
  }
  function svParar() { SV.on = false; SV.ult = null; ["sv1", "sv2"].forEach(function (i) { var e = R.$(i); e.onload = null; e.classList.remove("frente"); e.removeAttribute("src"); }); SV.ocup = false; }
  J.svParar = svParar;
  /* estilo de rua (câmeras 0/1/3 do carro): asfalto em metros, sem escudos de rodovia empilhados */
  var ESCUDOS = ["road_shield_us", "highway-shield-non-us", "highway-shield-us-interstate", "road_one_way_arrow", "road_one_way_arrow_opposite"];
  function estiloRua(on) {
    var m = R.map; if (!m || !m.getLayer("rua-asfalto")) return;
    on = !!on && q().sat; var lat = Math.round(K.p[0] * 20) / 20, k = on + "|" + lat;
    if (J.estRua === k) return; J.estRua = k;
    ESCUDOS.forEach(function (id) { if (m.getLayer(id)) m.setLayoutProperty(id, "visibility", on ? "none" : "visible"); });
    m.setLayoutProperty("rua-asfalto", "visibility", on ? "visible" : "none"); m.setLayoutProperty("rua-faixa", "visibility", on ? "visible" : "none");
    if (!on) return;
    var cs = Math.cos(lat * R.RAD), mpp = function (z) { return 78271.517 * cs / Math.pow(2, z); };
    var larg = function (cls, met) { return ["interpolate", ["exponential", 2], ["zoom"], 10, ["match", ["get", "class"], cls[0], met[0] / mpp(10), cls[1], met[1] / mpp(10), cls[2], met[2] / mpp(10), met[3] / mpp(10)], 24, ["match", ["get", "class"], cls[0], met[0] / mpp(24), cls[1], met[1] / mpp(24), cls[2], met[2] / mpp(24), met[3] / mpp(24)]]; };
    m.setPaintProperty("rua-asfalto", "line-width", larg(["motorway", ["primary", "trunk"], ["secondary", "tertiary"]], [13, 11, 8.5, 6.2]));
    m.setPaintProperty("rua-faixa", "line-width", larg(["motorway", ["primary", "trunk"], ["secondary", "tertiary"]], [0.2, 0.2, 0.2, 0]));
  }
  function trocarCamCarro() {
    var md = (camModoCarro() + 1) % 4; if (md === 3 && !R.online()) { R.toast(R.t("svSem"), 2500); md = 0; } R.salvo.camCarro = md; R.guardar(); mostrarHUD();
    R.toast("🎥 " + R.t("camCarro")[md], 1500); if (md === 3) setTimeout(function () { R.toast(R.t("svNota"), 5200); }, 1600);
  }
  J.trocarCamCarro = trocarCamCarro;
  /* linhas (rota do GPS e "à frente") finas nas câmeras de rua: em perspectiva, perto da câmera elas viram uma faixa enorme */
  J.linhasRua = function () {
    var m = R.map; if (!m) return;
    var md = J.modo === "carro" ? camModoCarro() : 2, f = md === 1 || md === 3 ? 0.18 : md === 0 ? 0.4 : 1;
    var L = { "afrente": 4, "afrente-brilho": 12, "gps-rota-l": ["interpolate", ["linear"], ["zoom"], 10, 3, 16, 7, 20, 16], "gps-rota-borda": ["interpolate", ["linear"], ["zoom"], 10, 5, 16, 12, 20, 26] };
    Object.keys(L).forEach(function (id) {
      if (!m.getLayer(id)) return; var v = L[id];
      var w = typeof v === "number" ? v * f : f === 1 ? v : ["interpolate", ["linear"], ["zoom"], 10, v[4] * f, 16, v[6] * f, 20, v[8] * f];
      try { m.setPaintProperty(id, "line-width", w); } catch (e) {}
    });
  };
  /* “Descer e dirigir”: do avião/helicóptero direto para a rua mais próxima embaixo, com uma transição curta */
  J.descerDirigir = function () {
    if (J.modo === "carro") return Promise.resolve(false);
    var p = A.p.slice(), h = A.h;
    D.body.classList.remove("fade-dirigir"); void D.body.offsetWidth; D.body.classList.add("fade-dirigir");
    setTimeout(function () { D.body.classList.remove("fade-dirigir"); }, 1300);
    R.toast(R.t("descendo"), 2200);
    A.V = 0; J.modo = "carro"; R.salvo.modo = "carro"; if (R.salvo.camCarro == null) R.salvo.camCarro = 0; mostrarHUD();
    K.v = 0; K.p = p; K.h = h; J.camH = h;
    return K.comecar(p, h, 30000).then(function (ok) { if (ok) { K.nivel = Math.max(K.nivel, 2); R.toast(R.t("naRua"), 2000); } return ok; });
  };
  /* ---------- Órbita / ver o mundo: sobe até o planeta inteiro aparecer (globo do MapLibre 5) e depois desce de volta ---------- */
  J.orbita = null;
  J.alternarOrbita = function () {
    if (J.modo === "carro" || !R.map) return;
    var m = R.map;
    if (!J.orbita) {
      J.orbita = { fase: "sobe", t: 0, z0: m.getZoom(), p0: m.getPitch() };
      D.body.classList.add("orbita"); R.$("ha-orbita").setAttribute("aria-pressed", "true"); R.$("ha-orbita").textContent = "⬇";
      R.toast(R.t("orbitaSobe"), 2600); N.mostrar(R.t("orbitaFala"), true);
    } else if (J.orbita.fase !== "desce") {
      var c = m.getCenter(); J.orbita.fase = "desce"; J.orbita.t = 0; J.orbita.zTopo = m.getZoom(); J.orbita.c0 = [c.lat, c.lng]; J.orbita.p0b = m.getPitch(); J.orbita.b0 = m.getBearing();
      R.$("ha-orbita").setAttribute("aria-pressed", "false"); R.toast(R.t("orbitaDesce"), 2200);
    }
  };
  function suave(k) { return k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; }
  function camOrbita(dt) {
    var O = J.orbita, m = R.map; O.t += dt;
    var k = Math.min(1, O.t / 6), e = suave(k), zg = W.innerWidth < 500 ? 9.4 : 10.2;
    if (O.fase === "sobe") {
      var z = O.z0 + (zg - O.z0) * e;
      /* Miami Beach: sobe até ver a região inteira (da baía ao oceano), sem sair para o globo */
      var cl = [A.p[0] + (LIM.c[0] - A.p[0]) * e, A.p[1] + (LIM.c[1] - A.p[1]) * e];
      if (k < 1) m.jumpTo({ center: [cl[1], cl[0]], zoom: z, pitch: O.p0 * (1 - e) + 25 * e, bearing: J.camH * (1 - e), roll: 0, padding: { top: 0, bottom: 0, left: 0, right: 0 } });
      else { O.b = (O.b || 0) + dt * 3; m.jumpTo({ center: [LIM.c[1], LIM.c[0]], zoom: zg, pitch: 25, bearing: O.b % 360, roll: 0 }); }
    } else {
      var z2 = O.zTopo + (O.z0 - O.zTopo) * e, lat = O.c0[0] + (A.p[0] - O.c0[0]) * e, dl = R.rel(A.p[1], O.c0[1]), lon = O.c0[1] + dl * e;
      if (z2 > 6 && O.globo) { O.globo = false; try { m.setProjection({ type: "mercator" }); } catch (x) {} try { m.setTerrain(q().relevo ? { source: "dem", exaggeration: 1 } : null); } catch (x) {} }
      m.jumpTo({ center: [lon, lat], zoom: z2, pitch: (O.p0b || 0) + (O.p0 - (O.p0b || 0)) * e, bearing: R.lerpAng(O.b0 || 0, J.camH, e), roll: 0 });
      if (k >= 1) { J.orbita = null; D.body.classList.remove("orbita"); R.$("ha-orbita").textContent = "🌴"; J.ultT = 0; }
    }
  }
  function camAviao(dt) {
    var m = R.map, P = A.P();
    J.camH = R.lerpAng(J.camH, A.h, Math.min(1, dt * (A.solo ? 6 : 2.2)));
    var to, from, altFrom, altTo, roll = 0;
    if (A.cam === 1) { /* cabine */
      from = A.p; altFrom = A.alt + P.alt * 0.25 + 2;
      to = R.destino(A.p, A.h, 2000); altTo = altFrom + Math.tan(A.th - R.clamp((A.alt - A.terreno) / 260, 0, 17) * R.RAD) * 2000; /* lá no alto, olha um pouco para baixo: a cidade aparece na janela */ roll = A.ph / R.RAD; J.camH = A.h;
    } else if (A.cam === 2) { /* lateral */
      from = R.destino(A.p, A.h + 90, P.cauda * 1.3); altFrom = A.alt + P.alt * 0.6; to = A.p; altTo = A.alt + P.alt * 0.2;
    } else if (A.cam === 3) { /* alto: olha o chão à frente — imagem nítida mesmo a 10 km de altura */
      var agl3 = Math.max(60, A.alt - A.terreno);
      from = R.destino(A.p, J.camH + 180, P.cauda * 1.2); altFrom = A.alt + P.alt; to = R.destino(A.p, J.camH, Math.max(250, agl3 * 0.85)); altTo = A.terreno;
    } else { /* perseguição: quanto mais alto, mais a câmera olha para baixo (o chão fica no lugar do céu vazio) */
      /* câmera atrás NA LINHA DE VOO (acompanha a subida/descida) e olhando ~15° para baixo: o avião fica nivelado, o nariz não "sobe" na tela */
      var dd = P.cauda * (A.solo ? 1.25 : 1.6); J.camGa = (J.camGa || 0) + ((A.solo ? 0 : A.ga) - (J.camGa || 0)) * Math.min(1, dt * 1.6);
      from = R.destino(A.p, J.camH + 180, dd); altFrom = A.alt - dd * Math.sin(J.camGa) * 0.9 + dd * 0.27 + P.alt * 0.4; to = A.p; altTo = A.alt + P.alt * 0.55; roll = A.ph / R.RAD * 0.18;
    }
    try {
      var c = m.calculateCameraOptionsFromTo(new maplibregl.LngLat(from[1], from[0]), altFrom, new maplibregl.LngLat(to[1], to[0]), altTo);
      if (A.cam !== 1 && c.pitch > 78) c.pitch = 78; /* pitch ≤ 78: menos chão distante, menos pedaços em branco */
      c.roll = roll; c.padding = { top: 0, bottom: A.cam === 1 && J.layout && J.layout.painel ? (m.getContainer().clientHeight - J.layout.painel) * 0.9 : 0, left: 0, right: 0 }; m.jumpTo(c);
    } catch (e) {}
    /* avião na tela: inclina com a rolagem relativa à câmera */
    var im = R.$("aviao-img");
    if (A.cam !== 1) {
      var rel = (A.ph / R.RAD) - roll + R.rel(A.h, J.camH) * 0.4, pit = R.clamp(-A.pRate / R.RAD * 1.5, -14, 14);
      /* o sprite mostra só a arfagem real: trajetória menos a da câmera, mais o ângulo de ataque acima do de cruzeiro (~3°) */
      var relP = A.solo ? 0 : R.clamp((A.ga - (J.camGa || 0)) / R.RAD + Math.max(0, A.aoa / R.RAD - 3) * 0.5, -25, 25);
      im.style.transform = "translate(-50%,-50%) translateY(" + (pit - relP * 0.8).toFixed(1) + "px) rotate(" + rel.toFixed(1) + "deg) scaleY(" + (1 - relP * 0.008).toFixed(3) + ")" + (A.cam === 2 ? " scaleX(.55)" : "");
    }
    var sp = R.destino(A.p, A.h, 0); J.mSombra.setLngLat([sp[1], sp[0]]).setRotation(A.h);
    J.mSombra.getElement().classList.toggle("longe", A.alt - A.terreno > 300);
  }

  /* ---------- laço ---------- */
  function laco(t) {
    if (!J.rodando) return;
    requestAnimationFrame(laco);
    var dtB = J.ultT ? (t - J.ultT) / 1000 : 0.016; /* BP-22: tempo real do quadro, sem o teto de 0,5 s (avião/helicóptero) */
    var dtR = J.ultT ? Math.min(0.5, (t - J.ultT) / 1000) : 0.016, dt = Math.min(0.25, dtR) * (J.escala || 1); J.ultT = t; /* celular fraco (poucos fps): o carro usa o tempo real em passos, para a velocidade mostrada ser a do mapa */ /* J.escala: só os testes aceleram o tempo */
    if (!R.map || !J.mapaPronto) return;
    var e = ctl.eixos();
    if (J.modo === "carro") {
      var dtC = Math.min(0.5, dtR) * (J.escala || 1), nP = Math.ceil(dtC / 0.1); for (var si = 0; si < nP; si++) K.tick(dtC / nP, e); camCarro(dt);
      R.$("hc-kmh").textContent = String(Math.round(Math.abs(K.v) * 3.6));
      if (K.manual) { var rm = "🕹️ " + R.dirNome(K.h); if (R.$("hc-rua").textContent !== rm) R.$("hc-rua").textContent = rm; }
      R.$("hc-nivel").textContent = K.VELS[K.nivel] + " km/h · " + R.fmt("velN", { n: K.nivel + 1 });
      var rua = K.manual ? "🕹️ " + R.dirNome(K.h) : K.livre ? "🧭 " + R.dirNome(K.h) : (K.rua ? "🛣️ " + K.rua : ""); if (R.$("hc-rua").textContent !== rua) R.$("hc-rua").textContent = rua;
      var it = R.$("hc-int"), txt = K.intent ? (K.intent === "esq" ? "↰" : K.intent === "dir" ? "↱" : "↑") + (K.prox ? " " + N.km(Math.max(0, K.prox.d - K.s)) : "") : "";
      it.hidden = !txt; if (txt && it.textContent !== txt) it.textContent = txt;
      ["hc-esq", "hc-dir", "hc-frente"].forEach(function (id) { R.$(id).classList.toggle("on", K.intent === { "hc-esq": "esq", "hc-dir": "dir", "hc-frente": "frente" }[id]); });
      if (t - J.tLinha > 400) { J.tLinha = t; var pts = K.aFrente(); var s = R.map.getSource("afrente"); if (s) s.setData({ type: "Feature", geometry: { type: "LineString", coordinates: pts.map(function (x) { return [x[1], x[0]]; }) } }); }
      N.ciclo(K.p, K.h, false, Math.abs(K.v));
    } else {
      if (J.esperandoPista) return;
      var c0 = chao(A.p);
      if (ctl.teclas["+"] || ctl.teclas["="] || ctl.teclas.shift) { ctl.setAcel(ctl.acel + dt * 0.5); A.ap.spd = false; }
      if (ctl.teclas["-"] || ctl.teclas.control) { ctl.setAcel(ctl.acel - dt * 0.5); A.ap.spd = false; }
      if (J.orbita) { camOrbita(dt / (J.escala || 1)); return; }
      A.tick(Math.min(3, dtB) * (J.escala || 1), e, c0); /* BP-22: antes usava dt cortado em 0,25 s: abaixo de 4 fps o avião/heli andava em câmera lenta */ camAviao(dt); A.hud(J.layout);
      if (A.ap.spd) ctl.setAcel(ctl.acel);
      if (R.olho) R.olho.tick();
      if (t - (J.tAP || 0) > 250) { J.tAP = t; painelAP(); }
      var av = A.avisoAtual(); if (av !== J.ultAviso) { J.ultAviso = av; R.aviso(av); }
      N.ciclo(A.p, A.h, !A.solo, A.V);
    }
    if (R.gps && t - (J.tGps || 0) > 250) { J.tGps = t; R.gps.tick(); }
    if (t - (J.tBus || 0) > 120) { J.tBus = t; desenharBussola(); verMissao(); if (R.som) R.som.tick(J.modo, A, K, ctl.acel); }
    if (t - (J.tClima || 0) > 30000) { J.tClima = t; if (R.clima) R.clima.atualizar(J.modo === "carro" ? K.p : A.p); }
    if (t - (J.tLuz || 0) > 60000) { J.tLuz = t; luz(false); }
    if (t - J.tSalvar > 5000) { J.tSalvar = t; salvarPosicao(); }
  }
  /* ---------- piloto automático: painel ---------- */
  function painelAP() {
    var ap = A.ap, ft = Math.round((ap.alt ? ap.altAlvo : A.alt) * 3.28084 / 100) * 100;
    var ta = (ap.alt ? "AP " : "") + (ft >= 10000 ? "FL" + Math.round(ft / 100) : ft + " ft"), tv = (ap.spd ? "SPD " : "") + Math.round((ap.spd ? ap.spdAlvo : A.V) * 1.94384) + " kt";
    if (R.$("ha-alt-v").textContent !== ta) R.$("ha-alt-v").textContent = ta;
    if (R.$("ha-spd-v").textContent !== tv) R.$("ha-spd-v").textContent = tv;
    var on = ap.alt && ap.hdg; R.$("ha-ap").setAttribute("aria-pressed", String(on));
  }
  /* ---------- bússola de cidades ---------- */
  function desenharBussola() {
    var cv = R.$("bus-cv"); if (!cv || R.$("bussola").hidden) return;
    var dpr = Math.min(2, W.devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight; if (!w) return;
    if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    var c = cv.getContext("2d"); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, h);
    var carro = J.modo === "carro", p = carro ? K.p : A.p, hd = carro ? K.h : A.h, faixa = 200, px = w / faixa, cx0 = w / 2;
    var nomes = R.lang === "pt" ? ["N", "NE", "L", "SE", "S", "SO", "O", "NO"] : R.lang === "es" ? ["N", "NE", "E", "SE", "S", "SO", "O", "NO"] : ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
    c.strokeStyle = "rgba(246,231,184,.7)"; c.fillStyle = "#f6e7b8"; c.textAlign = "center"; c.lineWidth = 1;
    for (var d = Math.ceil((hd - faixa / 2) / 15) * 15; d <= hd + faixa / 2; d += 15) {
      var x = cx0 + R.rel(R.norm(d), hd) * px, dn = R.norm(d), card = dn % 45 === 0;
      c.beginPath(); c.moveTo(x, h); c.lineTo(x, h - (card ? 9 : 5)); c.stroke();
      if (card) { c.font = (dn % 90 ? "600 9px" : "800 11px") + " system-ui,sans-serif"; c.fillStyle = dn === 0 ? "#ff8f8f" : "#f6e7b8"; c.fillText(nomes[dn / 45], x, h - 11); }
    }
    /* cidades: posição pelo rumo real até elas (recalculado a cada quadro) */
    var lug = (R.narra.bus || []).map(function (l) { return { nome: l.nome, d: R.dist(p, l.p), r: R.rel(R.rumo(p, l.p), hd), peso: l.peso }; })
      .filter(function (l) { return Math.abs(l.r) < faixa / 2; }).sort(function (a, b) { return b.peso - a.peso || a.d - b.d; });
    var ocup = []; c.font = "700 10px system-ui,sans-serif";
    lug.forEach(function (l) {
      var x = cx0 + l.r * px, txt = l.nome + " " + R.narra.km(l.d), tw = c.measureText(txt).width + 6, x0 = R.clamp(x - tw / 2, 1, w - tw - 1);
      if (ocup.some(function (o) { return x0 < o[1] && x0 + tw > o[0]; })) return; ocup.push([x0, x0 + tw]);
      c.fillStyle = l.peso >= 3 ? "rgba(255,46,136,.22)" : "rgba(255,255,255,.1)"; c.fillRect(x0, 2, tw, 14);
      c.fillStyle = l.peso >= 3 ? "#ffb02e" : "#efe8ff"; c.textAlign = "left"; c.fillText(txt, x0 + 3, 13);
      c.fillRect(x - 0.5, 16, 1, 5);
    });
    /* alvo da missão */
    if (R.missao) {
      var rm = R.rel(R.rumo(p, R.missao.alvo.p), hd), xm = cx0 + R.clamp(rm, -faixa / 2 + 3, faixa / 2 - 3) * px;
      c.fillStyle = "#c58bff"; c.beginPath(); c.moveTo(xm, h - 2); c.lineTo(xm - 6, h - 14); c.lineTo(xm + 6, h - 14); c.closePath(); c.fill();
    }
    if (R.gps && R.gps.on && R.gps.dest) { /* destino do GPS */
      var rg = R.rel(R.rumo(p, R.gps.dest.p), hd), xg = cx0 + R.clamp(rg, -faixa / 2 + 3, faixa / 2 - 3) * px;
      c.fillStyle = "#5fb8ff"; c.beginPath(); c.arc(xg, h - 9, 5, 0, Math.PI * 2); c.fill(); c.fillStyle = "#fff"; c.fillRect(xg - 1, h - 11, 2, 4);
    }
    c.fillStyle = "#ff2e88"; c.beginPath(); c.moveTo(cx0, h - 1); c.lineTo(cx0 - 5, h - 8); c.lineTo(cx0 + 5, h - 8); c.closePath(); c.fill();
    c.font = "800 10px system-ui,sans-serif"; c.textAlign = "center"; c.fillStyle = "#fff"; c.fillText(String(Math.round(hd) % 360).padStart(3, "0") + "°", cx0, h - 11);
  }
  /* ---------- missões (waypoints): chegue a uma cidade/bairro real ---------- */
  /* carreira (como no MSFS 2024): no avião, passeio aéreo (sobrevoar), carga (pousar perto) ou resgate aeromédico (pousar perto, contra o relógio) */
  var TIPOS_M = ["passeio", "carga", "resgate"];
  function novaMissao(tipoForcado) {
    if (R.missao && !tipoForcado) { R.missao = null; R.$("bus-missao").classList.remove("on"); if (J.mAlvo) J.mAlvo.remove(); R.toast(R.t("missaoFim")); return; }
    var carro = J.modo === "carro", p = carro ? K.p : A.p, h = carro ? K.h : A.h, min = carro ? 700 : 8000, max = carro ? 4500 : 70000;
    var c = R.narra.lugaresDoMapa(p).filter(function (l) { return l.d > min && l.d < max && (carro || l.peso >= 2); });
    if (!c.length) c = R.narra.lugaresDoMapa(p).filter(function (l) { return l.d > min * 0.5; });
    if (!c.length) { R.toast(R.t("missaoSem"), 4000); return; }
    c.sort(function (a, b) { return Math.abs(R.rel(a.rumo, h)) - Math.abs(R.rel(b.rumo, h)) + (Math.random() - 0.5) * 90; });
    var l = c[0];
    var tipo = carro ? "chegar" : (tipoForcado || TIPOS_M[(R.salvo.pass.missoes || 0) % 3]);
    R.missao = { alvo: { nome: l.nome, p: l.p }, modo: J.modo, d0: l.d, t0: Date.now(), tipo: tipo, pouso: tipo === "carga" || tipo === "resgate", limite: tipo === "resgate" ? Math.round(l.d / (A.P().vr * 1.5) * 2.2 + 240) : 0 };
    R.$("bus-missao").classList.add("on");
    if (!J.mAlvo) { var el = R.el("div", "m-alvo", "🎯"); J.mAlvo = new maplibregl.Marker({ element: el, anchor: "bottom" }); }
    J.mAlvo.setLngLat([l.p[1], l.p[0]]).addTo(R.map);
    var f = R.fmt(carro ? "missaoNova" : "missao_" + tipo, { l: l.nome, d: R.narra.km(l.d), r: R.dirNome(l.rumo), m: Math.ceil(R.missao.limite / 60) }); R.toast(f, 6000); R.narra.mostrar(f, true);
  }
  J.novaMissao = novaMissao;
  function verMissao() {
    var M = R.missao; if (!M) return;
    if (M.limite && (Date.now() - M.t0) / 1000 > M.limite) { R.missao = null; R.$("bus-missao").classList.remove("on"); if (J.mAlvo) J.mAlvo.remove(); R.toast(R.t("missaoTempo"), 5000); R.narra.mostrar(R.t("missaoTempo"), true); return; }
    if (M.pouso) return; /* carga e resgate terminam no pouso (R.evento "pousou") */
    var carro = J.modo === "carro", p = carro ? K.p : A.p, d = R.dist(p, M.alvo.p);
    if (d > (carro ? 160 : 2500)) return;
    var seg = (Date.now() - M.t0) / 1000, pts = Math.round(M.d0 / (carro ? 20 : 200) + Math.max(0, 300 - seg / (carro ? 2 : 4)) / 3) + 10;
    var ps = R.salvo.pass; ps.pontos = (ps.pontos || 0) + pts; ps.missoes = (ps.missoes || 0) + 1; R.guardar();
    R.missao = null; R.$("bus-missao").classList.remove("on"); if (J.mAlvo) J.mAlvo.remove();
    var f = R.fmt("missaoOk", { l: M.alvo.nome, p: pts }); R.toast(f, 6000); R.narra.mostrar(f, true); R.passaporte(M.alvo.nome);
  }
  function salvarPosicao() {
    var c = J.modo === "carro", p = c ? K.p : A.p;
    R.salvo.pos = [+p[0].toFixed(5), +p[1].toFixed(5)]; R.salvo.h = Math.round(c ? K.h : A.h); R.salvo.modo = J.modo;
    R.salvo.posNome = N.aqui ? [N.aqui.bairro, N.aqui.cidade].filter(Boolean).join(", ") : R.salvo.posNome;
    R.salvo.tipo = A.tipo; R.salvo.assist = A.assist; R.salvo.inverter = A.inverter;
    R.salvo.pass.kmCarro = Math.round((R.salvo.pass.kmCarroBase || 0) + K.km); R.salvo.pass.kmVoo = Math.round((R.salvo.pass.kmVooBase || 0) + A.km);
    R.guardar();
  }
  W.addEventListener("pagehide", function () { if (J.rodando) salvarPosicao(); });

  /* ---------- eventos do voo e passaporte ---------- */
  R.evento = function (n, d) {
    if (n === "decolou") R.toast(R.t("decolou"), 3500);
    if (n === "pousou" && R.missao && R.missao.pouso && R.dist(A.p, R.missao.alvo.p) < 7000) {
      var M = R.missao, seg = (Date.now() - M.t0) / 1000, pts = Math.round(M.d0 / 300 + d.nota * 12 + (M.limite ? Math.max(0, M.limite - seg) / 6 : 0)) + 20;
      var pm = R.salvo.pass; pm.pontos = (pm.pontos || 0) + pts; pm.missoes = (pm.missoes || 0) + 1; R.guardar();
      R.missao = null; R.$("bus-missao").classList.remove("on"); if (J.mAlvo) J.mAlvo.remove();
      var fm = R.fmt("missaoOkPouso", { t: R.t("missao_" + M.tipo + "_n"), l: M.alvo.nome, n: String(d.nota).replace(".", R.lang === "en" ? "." : ","), p: pts }); setTimeout(function () { R.toast(fm, 7000); R.narra.mostrar(fm, true); }, 5200); R.passaporte(M.alvo.nome);
    }
    if (n === "pousou") {
      var ps = R.salvo.pass; ps.pousos++; ps.melhorPouso = Math.max(ps.melhorPouso || 0, d.nota); ps.pontos = (ps.pontos || 0) + Math.round(d.nota * 10); R.guardar();
      R.toast(R.fmt("pousou", { n: String(d.nota).replace(".", R.lang === "en" ? "." : ","), f: d.fpm }), 5000);
    }
    if (n === "bateu") {
      R.aviso(R.fmt("bateu", { f: d.fpm }), 3000);
      setTimeout(function () { var c0 = chao(A.p); A.noAr(A.p, A.h, 600, c0 == null ? A.terreno : c0); }, 1200);
    }
  };
  R.passaporte = function (cidade) {
    var ps = R.salvo.pass; if (!cidade || ps.cidades.indexOf(cidade) >= 0) return;
    ps.cidades.push(cidade); if (ps.cidades.length > 500) ps.cidades.shift(); R.guardar();
    if (ps.cidades.length > 1) R.toast(ps.cidades.length % 5 === 0 ? R.fmt("selo5", { n: ps.cidades.length }) : R.fmt("novaCidade", { c: cidade, n: ps.cidades.length }), 4000);
  };

  /* ---------- offline ---------- */
  J.salvarArea = function () {
    var m = R.map; if (!m) return;
    var b = m.getBounds(), z = Math.min(16, Math.floor(m.getZoom())) /* câmeras de rua chegam a z21: salva até z17 */, bb = [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()];
    var c = m.getCenter(), lim = 0.03; /* no máximo ~3 km em volta do centro */
    if (J.modo === "carro" && camModoCarro() !== 2) { var cc = K.p; c = { lng: cc[1], lat: cc[0] }; bb = [cc[1] - 0.015, cc[0] - 0.015, cc[1] + 0.015, cc[0] + 0.015]; } /* câmeras de rua: getBounds em perspectiva quase horizontal não serve */
    bb = [Math.max(bb[0], c.lng - lim), Math.max(bb[1], c.lat - lim), Math.min(bb[2], c.lng + lim), Math.min(bb[3], c.lat + lim)];
    var src = m.getSource("openmaptiles"), vt = (src && src.tiles && src.tiles[0]) || "", urls = [];
    vt = vt.replace("rc://", "https://");
    for (var zz = Math.max(5, z - 2); zz <= Math.min(17, z + 1); zz++) {
      R.tilesDaArea(bb, zz).forEach(function (t) {
        if (q().sat) urls.push("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/" + t[0] + "/" + t[2] + "/" + t[1]);
        if (vt && t[0] <= 14) urls.push(vt.replace("{z}", t[0]).replace("{x}", t[1]).replace("{y}", t[2]));
        if (q().relevo && t[0] <= 13) urls.push("https://s3.amazonaws.com/elevation-tiles-prod/terrarium/" + t[0] + "/" + t[1] + "/" + t[2] + ".png");
      });
    }
    var vistos = {}; urls = urls.filter(function (u) { if (vistos[u]) return false; vistos[u] = 1; return true; }).slice(0, 800);
    var feitos = 0, erros = 0, i = 0, total = urls.length;
    R.$("t-offline").classList.add("on");
    return new Promise(function (ok) {
      function prox() {
        if (i >= total) { if (feitos + erros === total) fim(); return; }
        var u = urls[i++];
        R.pegar(u, { tempo: 15000 }).then(function (r) { if (r && r.ok) feitos++; else erros++; }, function () { erros++; }).then(function () {
          if ((feitos + erros) % 20 === 0) R.toast(R.fmt("salvando", { p: Math.round((feitos + erros) / total * 100) }), 4000);
          if (feitos + erros === total) fim(); else prox();
        });
      }
      function fim() { R.$("t-offline").classList.remove("on"); R.salvo.areas = (R.salvo.areas || 0) + 1; R.guardar(); R.toast(erros > total * 0.2 ? R.fmt("salvoErro", { n: feitos }) : R.fmt("salvo", { n: feitos }), 6000); ok({ feitos: feitos, erros: erros, total: total }); }
      R.toast(R.fmt("salvando", { p: 0 }), 4000);
      for (var k = 0; k < 6; k++) prox();
    });
  };

  /* ---------- menu ---------- */
  function linhaOp(titulo, ops, atual, aoEscolher) {
    var d = R.el("div", "mn-l"); d.appendChild(R.el("b", null, titulo)); var g = R.el("div", "mn-g");
    ops.forEach(function (o) { var b = R.el("button", "mn-b", o[1]); b.type = "button"; b.setAttribute("aria-pressed", String(o[0] === atual)); b.addEventListener("click", function () { aoEscolher(o[0]); montarMenu(); }); g.appendChild(b); });
    d.appendChild(g); return d;
  }
  function montarMenu() {
    var mn = R.$("menu"); mn.textContent = "";
    var top = R.el("div", "mn-topo"); top.appendChild(R.el("h2", null, R.t("menuT"))); var x = R.el("button", "mn-x", "✕"); x.type = "button"; x.setAttribute("aria-label", R.t("fechar")); x.addEventListener("click", function () { abrirMenu(false); }); top.appendChild(x); mn.appendChild(top);
    var Q = q();
    mn.appendChild(linhaOp(R.t("mapa"), [[true, R.t("satelite")], [false, R.t("ruas")]], Q.sat, function (v) { Q.sat = v; R.guardar(); aplicarQualidade(); }));
    mn.appendChild(linhaOp(R.t("nitidez"), [["alta", R.t("nitAlta")], ["ultra", R.t("nitUltra")]], Q.nit, function (v) { Q.nit = v; R.guardar(); aplicarQualidade(); }));
    mn.appendChild(linhaOp(R.t("sons"), [[true, "🔊 " + R.t("ligado")], [false, "🔇 " + R.t("desligado")]], !!(R.som && R.som.on), function (v) { if (R.som && R.som.on !== v) R.som.alternar(); }));
    if (R.clima && R.clima.d) { var tp = R.el("div", "mn-l"); tp.appendChild(R.el("b", null, "🌦️ " + R.t("tempo"))); tp.appendChild(R.el("small", "mn-n", R.clima.descricao() + " · " + R.t("nuvens") + " " + Math.round(R.clima.d.nuvens) + "% (Open-Meteo)")); mn.appendChild(tp); }
    mn.appendChild(linhaOp(R.t("luz"), [["auto", "🕒 " + R.t("luzAuto")], ["dia", "☀️ " + R.t("luzDia")], ["noite", "🌙 " + R.t("luzNoite")]], Q.luz, function (v) { Q.luz = v; R.guardar(); luz(true); }));
    mn.appendChild(linhaOp("3D", [["relevo", (Q.relevo ? "✓ " : "") + R.t("relevo")], ["predios", (Q.predios ? "✓ " : "") + R.t("predios")]], null, function (v) { Q[v] = !Q[v]; R.guardar(); aplicarQualidade(); }));
    if (J.modo === "aviao") {
      mn.appendChild(linhaOp(R.t("aeronave"), [["caca", "🛩️ " + R.t("vCaca")], ["rapido", "💨 " + R.t("vRapido")], ["jato", "✈️ A320"], ["leve", "Leve"], ["heli", "🚁 " + R.t("vHeli")]], A.tipo, function (v) { A.tipo = v; R.salvo.tipo = v; if (J.ini) { J.ini.v = v; R.salvo.ini = J.ini; } R.guardar(); mostrarHUD(); var c0 = chao(A.p); if (A.solo) A.naPista(A.p, A.h, c0 == null ? A.terreno : c0); else A.noAr(A.p, A.h, Math.max(300, A.alt - A.terreno), c0 == null ? A.terreno : c0); }));
      mn.appendChild(linhaOp(R.t("assist"), [[true, R.t("assistida")], [false, R.t("realista")]], A.assist, function (v) { A.assist = v; R.salvo.assist = v; R.guardar(); }));
      mn.appendChild(linhaOp(R.t("camera"), R.t("camNomes").map(function (n, i) { return [i, n]; }), A.cam, function (v) { A.cam = v; mostrarHUD(); }));
      mn.appendChild(linhaOp(R.t("inverter"), [[true, R.t("joyJogo")], [false, R.t("joyAviao")]], A.inverter, function (v) { A.inverter = v; R.salvo.inverter = v; R.guardar(); }));
      mn.appendChild(linhaOp(R.t("manobras"), [[false, R.t("manNormal")], [true, R.t("manRadical")]], A.radical, function (v) { A.radical = v; R.salvo.radical = v; R.guardar(); mostrarHUD(); }));
    }
    var ir = R.el("div", "mn-l"); ir.appendChild(R.el("b", null, R.t("irPara"))); var gi = R.el("div", "mn-g mn-lugares");
    var bl = R.el("button", "mn-b", R.t("minhaLoc")); bl.type = "button"; bl.addEventListener("click", function () { abrirMenu(false); irGPS(); }); gi.appendChild(bl);
    LUGARES.forEach(function (l) {
      var b = R.el("button", "mn-b", (J.modo === "aviao" ? "🛫 " : "🚗 ") + l.n); b.type = "button";
      b.addEventListener("click", function () { abrirMenu(false); irPara(l); }); gi.appendChild(b);
    });
    ir.appendChild(gi); mn.appendChild(ir);
    var of = R.el("div", "mn-l"); of.appendChild(R.el("b", null, R.t("offline"))); var go = R.el("div", "mn-g");
    var bs = R.el("button", "mn-b", R.t("salvarArea")); bs.type = "button"; bs.id = "mn-salvar"; bs.addEventListener("click", function () { abrirMenu(false); J.salvarArea(); }); go.appendChild(bs);
    var bx = R.el("button", "mn-b", R.t("limpar")); bx.type = "button"; bx.addEventListener("click", function () { R.limparCache().then(montarMenu); }); go.appendChild(bx);
    of.appendChild(go); var cn = R.el("small", "mn-n", "…"); of.appendChild(cn); R.contarCache().then(function (n) { cn.textContent = R.fmt("cacheN", { n: n }); }); mn.appendChild(of);
    var ps = R.salvo.pass, pa = R.el("div", "mn-l mn-pass"); pa.appendChild(R.el("b", null, "🏅 " + R.t("pass")));
    pa.appendChild(R.el("p", null, R.fmt("passTxt", { c: ps.cidades.length, kc: Math.round((ps.kmCarroBase || 0) + K.km), kv: Math.round((ps.kmVooBase || 0) + A.km), p: ps.pousos, m: ps.melhorPouso || "–" })));
    var sh = R.el("button", "mn-b mn-share", "↗ " + R.t("compartilhar")); sh.type = "button";
    sh.addEventListener("click", function () { var u = location.href.split(/[?#]/)[0], t = R.t("shareTxt"); if (navigator.share) navigator.share({ title: "Solara GPS · Miami Beach", text: t, url: u }).catch(function () {}); else if (navigator.clipboard) navigator.clipboard.writeText(t + " " + u).then(function () { R.toast("✓"); }); });
    pa.appendChild(sh); mn.appendChild(pa);
    var cl = R.el("div", "mn-l"); cl.appendChild(R.el("b", null, R.t("classico")));
    var gc = R.el("div", "mn-g"); [["https://solara-gps-miami-beach.conhecimento-solar.workers.dev/#mapa", "🗺️ Solara GPS: Miami Beach"], ["../#miami", "🦅 Águia Primordial English"]].forEach(function (o) { var a = R.el("a", "mn-b", o[1]); a.href = o[0]; gc.appendChild(a); });
    cl.appendChild(gc); mn.appendChild(cl);
    mn.appendChild(R.el("p", "mn-teclas", R.t("teclas")));
    mn.appendChild(R.el("p", "mn-cred", "Mapa: © OpenStreetMap, OpenFreeMap/OpenMapTiles · Imagens: Esri, Maxar · Relevo: Mapzen/AWS · Rotas: OSRM · Lugares: Nominatim e Solara GPS"));
  }
  function abrirMenu(v) { var mn = R.$("menu"); var ab = v == null ? mn.hidden : v; if (ab) montarMenu(); mn.hidden = !ab; R.$("t-menu").setAttribute("aria-expanded", String(ab)); }
  function irPara(l) {
    N.ultLugar = ""; N.ultTempo = 0;
    if (J.modo === "aviao") return J.naPista(l.ap);
    return K.comecar(l.p, l.h);
  }
  function irGPS() {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(function (ps) { var pg = [ps.coords.latitude, ps.coords.longitude]; if (!R.dentro(pg)) { R.toast(R.t("foraMiami"), 4000); return; } irPara({ p: pg, h: 0, ap: pg }); }, function () { R.toast("GPS ✕"); }, { enableHighAccuracy: false, timeout: 10000 });
  }

  /* ---------- layout do HUD (sem sobreposição) ---------- */
  function layoutHUD() {
    var Wd = W.innerWidth, H = W.innerHeight, top = R.$("topo").getBoundingClientRect(), na = R.$("narra").getBoundingClientRect();
    var bu = R.$("bussola").getBoundingClientRect();
    var baseTopo = Math.max(top.bottom + 62, na.height ? na.bottom + 8 : 0, bu.height ? bu.bottom + 26 : 0); /* reserva narradora + bússola */
    var joy = R.$("joy").getBoundingClientRect(), bts = R.$("hud-aviao").getBoundingClientRect(), al = R.$("ha-alt").getBoundingClientRect(), sp = R.$("ha-spd").getBoundingClientRect(), vi = R.$("ha-vis").getBoundingClientRect();
    var baixo = Math.min(joy.top || H - 150, al.height ? al.top - 22 : H, sp.height ? sp.top - 22 : H, vi.height ? vi.top - 22 : H, H - 150);
    var adiR = R.clamp(Math.min(Wd * 0.11, 44), 30, 44);
    J.layout = { esq: 6, dir: Wd - 6, topoBus: null, topoAP: baseTopo - 6, meio: (baseTopo + 24 + baixo) / 2, altFita: R.clamp(baixo - baseTopo - 70, 110, 260), adiY: H - adiR - 70, adiR: adiR };
    J.layout.adiY = Math.min(J.layout.adiY, baixo + 40);
    J.layout.painel = Math.round(Math.min(sp.height ? sp.top : H, vi.height ? vi.top : H) - A.painelAltura(H) - 8); /* topo do painel G1000: telas acima dos controles da esquerda */
    void bts;
  }
  W.addEventListener("resize", function () { layoutHUD(); });

  /* ---------- teclado ---------- */
  R.aoTecla = function (k) {
    if (!J.rodando) return false;
    if (k === "v") { R.$("narra-voz").click(); return true; }
    if (k === "m") { novaMissao(); return true; }
    if (J.modo === "carro") {
      if (k === "arrowleft" || k === "a") { K.virar("esq"); return true; }
      if (k === "arrowright" || k === "d") { K.virar("dir"); return true; }
      if (k === "r") { K.retorno(); return true; }
      if (k === "l") { R.$("hc-modo").click(); return true; }
      if (k === "+" || k === "=") { K.mudarNivel(1); return true; }
      if (k === "-") { K.mudarNivel(-1); return true; }
      return false;
    }
    if (k === "f") { R.$("ha-flap").click(); return true; }
    if (k === "g") { R.$("ha-trem").click(); return true; }
    if (k === "b") { R.$("ha-freio").click(); return true; }
    if (k === "c") { if (J.modo === "carro") trocarCamCarro(); else R.$("ha-cam").click(); return true; }
    if (k === "g" && J.modo !== "carro") { J.descerDirigir(); return true; }
    if (k === "pageup") { R.$("ha-subir").click(); return true; }
    if (k === "pagedown") { R.$("ha-descer").click(); return true; }
    if (k === "p") { R.$("ha-ap").click(); return true; }
    if (k === "i") { R.$("ha-vista").click(); return true; }
    if (k === "o") { R.$("ha-olho").click(); return true; }
    return false;
  };

  /* ---------- botões ---------- */
  function ligar() {
    R.$("hc-esq").addEventListener("click", function () { K.virar("esq"); });
    R.$("hc-dir").addEventListener("click", function () { K.virar("dir"); });
    R.$("hc-frente").addEventListener("click", function () { K.virar("frente"); });
    R.$("hc-volta").addEventListener("click", function () { K.retorno(); });
    R.$("hc-cam").addEventListener("click", function () { trocarCamCarro(); });
    R.$("ha-decolar").addEventListener("click", function () {
      if (J.orbita) return; var ok = A.decolarRapido();
      R.toast(R.t(A.P().heli ? "decolarHeli" : ok ? "decolarRap" : "potMax"), 2600); painelAP();
    });
    R.$("ha-teto").addEventListener("click", function () {
      if (J.orbita) return; if (A.solo && !A.P().heli) { A.decolarRapido(); }
      var a = A.subirTeto(); if (A.solo && A.P().heli) R.ctl.setAcel(0.85);
      R.toast(R.fmt("subindoTeto", { a: Math.round(a * 3.28084 / 100) * 100 }), 2600); painelAP();
    });
    R.$("ha-orbita").addEventListener("click", function () { J.alternarOrbita(); });
    R.$("ha-radical").addEventListener("click", function () { A.radical = !A.radical; R.salvo.radical = A.radical; R.guardar(); mostrarHUD(); R.toast(R.t(A.radical ? "radicalOn" : "radicalOff"), 2400); });
    if (R.gps) R.gps.ligar();
    R.$("ha-dirigir").addEventListener("click", function () { J.descerDirigir(); });
    R.$("hc-mais").addEventListener("click", function () { K.mudarNivel(1); });
    R.$("hc-menos").addEventListener("click", function () { K.mudarNivel(-1); });
    R.$("t-carro").addEventListener("click", function () { if (J.modo !== "carro") J.paraCarro(A.p, A.h); });
    R.$("t-aviao").addEventListener("click", function () { if (J.modo !== "aviao") J.paraAviao(); });
    R.$("t-menu").addEventListener("click", function () { abrirMenu(); });
    R.$("t-offline").addEventListener("click", function () { J.salvarArea(); });
    var voz = function () { var v = N.alternarVoz(); ["narra-voz", "bus-voz"].forEach(function (id) { R.$(id).textContent = v ? "🔊" : "🔇"; R.$(id).setAttribute("aria-pressed", String(v)); }); R.toast(v ? "🔊" : "🔇", 900); };
    R.$("narra-voz").addEventListener("click", voz); R.$("bus-voz").addEventListener("click", voz);
    R.$("bus-missao").addEventListener("click", function () { novaMissao(); });
    R.$("hc-modo").addEventListener("click", function () { var on = K.alternarManual(); botaoModo(); R.toast(R.t(on ? "manualOn" : "manualOff"), 3000); });
    /* ALT ▲▼ e SPD −/+: um toque = um passo; segurando, repete (como o seletor de altitude do Infinite Flight) */
    var repetir = function (id, fn) {
      var b = R.$(id), tm = null, ult = 0, para = function () { clearTimeout(tm); tm = null; b.classList.remove("on"); };
      b.addEventListener("pointerdown", function (ev) { ev.preventDefault(); b.classList.add("on"); ult = Date.now(); fn(); var vai = function () { fn(); tm = setTimeout(vai, 260); }; tm = setTimeout(vai, 450); try { b.setPointerCapture(ev.pointerId); } catch (x) {} });
      ["pointerup", "pointercancel", "lostpointercapture"].forEach(function (n) { b.addEventListener(n, para); });
      b.addEventListener("click", function () { if (Date.now() - ult > 600) fn(); }); /* teclado / leitor de tela */
    };
    repetir("ha-subir", function () { if (A.solo) return R.toast(R.t("dicaDecolar"), 4000); var a = A.mudarAlt(1); R.toast(R.fmt("altAlvo", { a: Math.round(a * 3.28084 / 100) * 100 }), 1100); painelAP(); });
    repetir("ha-descer", function () { if (A.solo) return; var a = A.mudarAlt(-1); R.toast(R.fmt("altAlvo", { a: Math.round(a * 3.28084 / 100) * 100 }), 1100); painelAP(); });
    repetir("ha-vmais", function () { var v = A.mudarVel(1); R.toast(R.fmt("velAlvo", { v: Math.round(v * 1.94384) }), 1100); painelAP(); });
    repetir("ha-vmenos", function () { var v = A.mudarVel(-1); R.toast(R.fmt("velAlvo", { v: Math.round(v * 1.94384) }), 1100); painelAP(); });
    R.$("ha-ap").addEventListener("click", function () { if (A.solo) return R.toast(R.t("dicaDecolar"), 4000); var on = A.alternarAP(); R.toast(R.t(on ? "apOn" : "apOff"), 3500); painelAP(); });
    R.$("ha-acel").addEventListener("pointerdown", function () { A.ap.spd = false; });
    R.$("ha-vista").addEventListener("click", function () { A.cam = A.cam === 1 ? 0 : 1; mostrarHUD(); R.toast(R.t(A.cam === 1 ? "dentro" : "fora"), 1800); });
    R.$("narra").addEventListener("click", function (ev) { if (ev.target.id !== "narra-voz") { var f = N.frase(true); if (f) N.mostrar(f, true); } });
    R.$("ha-flap").addEventListener("click", function () { A.flap = (A.flap + 1) % 3; R.$("ha-flap").textContent = "FLAP " + A.flap; });
    R.$("ha-trem").addEventListener("click", function () { if (!A.solo) A.trem = !A.trem; R.$("ha-trem").textContent = (R.lang === "en" ? "GEAR " : R.lang === "es" ? "TREN " : "TREM ") + (A.trem ? "▼" : "▲"); R.$("ha-trem").classList.toggle("on", A.trem); });
    R.$("ha-freio").addEventListener("click", function () { A.freio = !A.freio; R.$("ha-freio").classList.toggle("on", A.freio); });
    R.$("ha-cam").addEventListener("click", function () { A.cam = (A.cam + 1) % 4; mostrarHUD(); R.toast("🎥 " + R.t("camNomes")[A.cam], 1200); });
    W.addEventListener("offline", function () { R.toast(R.t("semRede"), 4000); });
    R.$("cred").addEventListener("click", function () { abrirMenu(true); });
  }
  function botaoModo() { var b = R.$("hc-modo"); b.textContent = K.manual ? "🕹️" : "🛣️"; b.setAttribute("aria-pressed", String(K.manual)); }
  function atualizarBotoesAviao() {
    R.$("ha-flap").textContent = "FLAP " + A.flap;
    R.$("ha-trem").textContent = (R.lang === "en" ? "GEAR " : R.lang === "es" ? "TREN " : "TREM ") + (A.trem ? "▼" : "▲"); R.$("ha-trem").classList.toggle("on", A.trem);
    R.$("ha-freio").classList.toggle("on", A.freio);
  }

  /* ---------- início ---------- */
  function comecar(modoForcado) {
    var I = J.ini; if (modoForcado === "aviao" && I.v === "carro") I.v = "jato"; if (modoForcado === "carro") I.v = "carro";
    var carro = I.v === "carro", l = abLugar();
    if (!carro) { A.tipo = I.v; R.salvo.tipo = I.v; }
    R.salvo.ini = I; R.guardar();
    R.$("ab-status").textContent = R.t("carregando"); if (R.som) R.som.iniciar();
    if (W.speechSynthesis) { try { speechSynthesis.cancel(); speechSynthesis.speak(new SpeechSynthesisUtterance("")); } catch (e) {} } /* libera a voz com o toque */
    var go = function (L) {
      R.salvo.pass.kmCarroBase = R.salvo.pass.kmCarro || 0; R.salvo.pass.kmVooBase = R.salvo.pass.kmVoo || 0;
      K.p = L.p.slice(); K.h = L.h || 0; A.p = L.p.slice(); A.h = L.h || 0;
      if (!R.map) criarMapa(L.p);
      R.$("abertura").hidden = true; D.body.classList.add("jogando");
      J.rodando = true; requestAnimationFrame(laco);
      var pronto = function () {
        if (!carro) {
          J.modo = "aviao"; mostrarHUD();
          var pr;
          if (L.aero) pr = I.pos === "portao" ? J.noPortao(L.ap) : J.naPista(L.ap);
          else if (A.P().heli) { var c0 = chao(L.p); A.naPista(L.p, L.h || 0, c0 == null ? 0 : c0); pr = Promise.resolve(); R.toast(R.t("heliDica"), 7000); }
          else pr = Promise.resolve(A.noAr(L.p, L.h || 0, 600, chao(L.p) || 0));
          pr.then(atualizarBotoesAviao);
        } else { J.modo = "carro"; mostrarHUD(); K.comecar(L.p, L.h); }
        layoutHUD();
      };
      if (J.mapaPronto) pronto(); else R.map.once("load", pronto);
    };
    if (l) go(l);
    else if (navigator.geolocation) navigator.geolocation.getCurrentPosition(function (ps) { var p = [ps.coords.latitude, ps.coords.longitude]; if (!R.dentro(p)) { R.toast(R.t("foraMiami"), 4000); go({ n: LUGARES[0].n, p: LUGARES[0].p, ap: LUGARES[0].ap, h: LUGARES[0].h }); return; } go({ p: p, h: 0, ap: p }); }, function () { go({ n: LUGARES[0].n, p: LUGARES[0].p, ap: LUGARES[0].ap, h: LUGARES[0].h }); }, { timeout: 8000 });
    else go({ p: LUGARES[0].p, ap: LUGARES[0].ap, h: LUGARES[0].h });
  }
  function iniciar() {
    textos(); ctl.iniciar(); A.hudIniciar(); R.chat.iniciar(); ligar();
    K.nivel = R.salvo.nivelCarro == null ? 2 : R.salvo.nivelCarro; A.tipo = R.salvo.tipo || "jato"; A.assist = R.salvo.assist !== false; if (!R.salvo.joyV2) { R.salvo.joyV2 = 1; R.salvo.inverter = true; } A.inverter = !!R.salvo.inverter; A.radical = !!R.salvo.radical; /* t204u: no celular, joystick para cima = subir (como nos jogos) */
    R.$("narra-voz").textContent = R.$("bus-voz").textContent = N.voz ? "🔊" : "🔇"; botaoModo();
    abLigar(); abSync();
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("../sw.js").catch(function () {});
    var m = /[?&]auto=(carro|aviao)/.exec(location.search); if (m) comecar(m[1]);
  }
  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", iniciar); else iniciar();
})();
