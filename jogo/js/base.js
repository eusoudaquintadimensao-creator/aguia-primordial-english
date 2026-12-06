/* Solara Rota 5D · base: geografia, idioma, estado salvo, cache offline (protocolo rc://) e avisos. Sem estilos inline (CSP). */
(function () {
  "use strict";
  var W = window, D = document, LS = W.localStorage;
  var R = W.Rota = {};
  var RAD = Math.PI / 180, RT = 6371008.8;
  R.RAD = RAD;
  R.norm = function (b) { b %= 360; return b < 0 ? b + 360 : b; };
  R.rel = function (a, b) { var d = R.norm(a - b); return d > 180 ? d - 360 : d; }; /* a relativo a b, -180..180 */
  R.dist = function (a, b) { /* [lat,lon] -> metros */
    var f1 = a[0] * RAD, f2 = b[0] * RAD, df = f2 - f1, dl = (b[1] - a[1]) * RAD;
    var h = Math.sin(df / 2) * Math.sin(df / 2) + Math.cos(f1) * Math.cos(f2) * Math.sin(dl / 2) * Math.sin(dl / 2);
    return 2 * RT * Math.asin(Math.min(1, Math.sqrt(h)));
  };
  R.rumo = function (a, b) {
    var f1 = a[0] * RAD, f2 = b[0] * RAD, dl = (b[1] - a[1]) * RAD;
    return R.norm(Math.atan2(Math.sin(dl) * Math.cos(f2), Math.cos(f1) * Math.sin(f2) - Math.sin(f1) * Math.cos(f2) * Math.cos(dl)) / RAD);
  };
  R.destino = function (p, b, d) {
    var f1 = p[0] * RAD, l1 = p[1] * RAD, t = b * RAD, dr = d / RT;
    var f2 = Math.asin(Math.sin(f1) * Math.cos(dr) + Math.cos(f1) * Math.sin(dr) * Math.cos(t));
    var l2 = l1 + Math.atan2(Math.sin(t) * Math.sin(dr) * Math.cos(f1), Math.cos(dr) - Math.sin(f1) * Math.sin(f2));
    return [f2 / RAD, ((l2 / RAD + 540) % 360) - 180];
  };
  R.clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  R.lerpAng = function (a, b, k) { return R.norm(a + R.rel(b, a) * k); };

  /* idioma: o mesmo da Lourdes */
  /* Miami Beach (Águia Primordial English): português por padrão, inglês no botão EN */
  var mq = /[?&]lang=(pt|en)/.exec(location.search);
  var L = (mq && mq[1]) || (LS && LS.getItem("aguia.jogo.idioma")) || "pt";
  R.lang = ["pt", "en"].indexOf(L) >= 0 ? L : "pt";
  R.bcp = { pt: "pt-BR", en: "en-US", es: "es-ES" }[R.lang];
  R.T = {};
  R.t = function (k) { var x = R.T[R.lang] && R.T[R.lang][k]; return x == null ? (R.T.pt[k] == null ? k : R.T.pt[k]) : x; };
  R.fmt = function (k, o) { return String(R.t(k)).replace(/\{(\w+)\}/g, function (_, n) { return o[n] == null ? "" : o[n]; }); };
  R.dirNome = function (b) { var n = R.t("dirs"); return n[Math.round(R.norm(b) / 45) % 8]; };

  /* estado salvo */
  var CH = "aguia-miami-jogo.v1";
  R.salvo = (function () { try { return JSON.parse(LS.getItem(CH) || "{}") || {}; } catch (e) { return {}; } })();
  R.guardar = function () { try { LS.setItem(CH, JSON.stringify(R.salvo)); } catch (e) {} };
  R.salvo.pass = R.salvo.pass || { cidades: [], kmCarro: 0, kmVoo: 0, pousos: 0, melhorPouso: 0 };

  /* elementos e avisos */
  R.$ = function (id) { return D.getElementById(id); };
  R.el = function (tag, cls, txt) { var e = D.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  var tt = 0;
  R.toast = function (msg, ms) { var t = R.$("toast"); t.textContent = msg; t.hidden = false; clearTimeout(tt); tt = setTimeout(function () { t.hidden = true; }, ms || 2800); };
  var ta = 0;
  R.aviso = function (msg, ms) { var t = R.$("aviso"); if (!msg) { t.hidden = true; return; } t.textContent = msg; t.hidden = false; clearTimeout(ta); if (ms) ta = setTimeout(function () { t.hidden = true; }, ms); };

  /* ---------- cache offline ---------- */
  var CACHE = "solara-rota-mapa-v1", LIMITE = 9000, novos = 0;
  R.CACHE = CACHE;
  R.online = function () { return navigator.onLine !== false; };
  function abre() { return W.caches ? caches.open(CACHE) : Promise.reject(new Error("sem-cache")); }
  function aparar() {
    abre().then(function (c) { return c.keys().then(function (ks) { var n = ks.length - LIMITE; for (var i = 0; i < n; i++) c.delete(ks[i]); }); }).catch(function () {});
  }
  function comTempo(p, ms, ctl) { return new Promise(function (ok, no) { var t = setTimeout(function () { if (ctl) ctl.abort(); no(new Error("tempo")); }, ms); p.then(function (v) { clearTimeout(t); ok(v); }, function (e) { clearTimeout(t); no(e); }); }); }
  /* rede primeiro para JSON que muda (TileJSON, rotas); cache primeiro para pedaços de mapa */
  R.pegar = function (url, opt) {
    opt = opt || {};
    var redePrimeiro = !!opt.redePrimeiro;
    function rede() {
      var ctl = W.AbortController ? new AbortController() : null;
      if (opt.signal && ctl) opt.signal.addEventListener("abort", function () { ctl.abort(); });
      return comTempo(fetch(url, { signal: ctl && ctl.signal, credentials: "omit", referrerPolicy: "strict-origin-when-cross-origin" }), opt.tempo || 12000, ctl).then(function (res) {
        if (res.ok && opt.guardar !== false) {
          var cp = res.clone();
          abre().then(function (c) { return c.put(url, cp); }).then(function () { if (++novos % 300 === 0) aparar(); }).catch(function () {});
        }
        return res;
      });
    }
    function doCache() { return abre().then(function (c) { return c.match(url); }); }
    /* t212u: pedaço já sendo baixado pela pré-carga do Olho da Águia → espera esse download em vez de baixar de novo */
    if (!redePrimeiro && R.emVoo[url]) return R.emVoo[url].then(function (r) { return r.clone(); }, function () { return doCache().catch(function () { return null; }).then(function (h) { return h || rede(); }); });
    if (redePrimeiro) return rede().catch(function (e) { return doCache().then(function (h) { if (h) return h; throw e; }); });
    return doCache().catch(function () { return null; }).then(function (h) { return h || rede(); });
  };
  /* pré-carga: baixa e guarda no cache sem cancelar (o mapa pode pedir o mesmo pedaço e reaproveita) */
  R.emVoo = {};
  R.preBaixar = function (url) {
    if (R.emVoo[url]) return R.emVoo[url];
    var pr = abre().then(function (c) { return c.match(url); }).catch(function () { return null; }).then(function (h) {
      if (h) return h;
      return comTempo(fetch(url, { credentials: "omit", referrerPolicy: "strict-origin-when-cross-origin" }), 20000).then(function (res) {
        if (res.ok) { var cp = res.clone(); return abre().then(function (c) { return c.put(url, cp); }).catch(function () {}).then(function () { if (++novos % 300 === 0) aparar(); return res; }); }
        return res;
      });
    });
    R.emVoo[url] = pr;
    pr.then(function () { delete R.emVoo[url]; }, function () { delete R.emVoo[url]; });
    return pr;
  };
  R.contarCache = function () { return abre().then(function (c) { return c.keys(); }).then(function (k) { return k.length; }).catch(function () { return 0; }); };
  R.limparCache = function () { return W.caches ? caches.delete(CACHE) : Promise.resolve(); };

  if (W.maplibregl) {
    maplibregl.setWorkerUrl(new URL("lib/maplibre-gl-csp-worker.js?v=mb3", location.href).href);
    maplibregl.addProtocol("rc", function (params, abort) {
      var url = "https://" + params.url.slice(5);
      var json = params.type === "json" || /\/planet$|\.json$/.test(url);
      return R.pegar(url, { redePrimeiro: /\/planet$/.test(url), signal: abort && abort.signal }).then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        if (json) return res.json().then(function (j) { if (j && j.tiles) j.tiles = j.tiles.map(function (t) { return t.replace("https://", "rc://"); }); return { data: j }; });
        return res.arrayBuffer().then(function (b) {
          var mz = /World_Imagery\/MapServer\/tile\/(\d+)\/(\d+)\/(\d+)/.exec(url);
          if (!mz || +mz[1] < 19 || b.byteLength > 3600 || b.byteLength < 1800) return { data: b }; /* o quadro "sem dados" da Esri tem ~2,5 kB */
          /* a Esri devolve um quadro cinza "sem dados" onde não há zoom 19: usa o pedaço do zoom 18 ampliado (nítido onde existe, sem buraco onde não) */
          return semDados(b).then(function (vazio) { return vazio ? doPai(url, +mz[1], +mz[2], +mz[3], abort) : { data: b }; });
        });
      });
    });
  }
  function semDados(b) {
    if (!W.createImageBitmap || !W.OffscreenCanvas) return Promise.resolve(false);
    return createImageBitmap(new Blob([b])).then(function (im) {
      var c = new OffscreenCanvas(32, 32), x = c.getContext("2d"); x.drawImage(im, 0, 0, 32, 32);
      var d = x.getImageData(0, 0, 32, 32).data, cinza = 0;
      for (var i = 0; i < d.length; i += 4) if (d[i] > 190 && Math.abs(d[i] - d[i + 1]) < 6 && Math.abs(d[i] - d[i + 2]) < 6) cinza++;
      return cinza > 900;
    }).catch(function () { return false; });
  }
  function doPai(url, z, y, x, abort) {
    var pu = url.replace(/tile\/\d+\/\d+\/\d+/, "tile/" + (z - 1) + "/" + (y >> 1) + "/" + (x >> 1));
    return R.pegar(pu, { signal: abort && abort.signal }).then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.blob(); }).then(createImageBitmap).then(function (im) {
      var c = new OffscreenCanvas(256, 256), g = c.getContext("2d"); g.imageSmoothingQuality = "high";
      g.drawImage(im, (x & 1) * im.width / 2, (y & 1) * im.height / 2, im.width / 2, im.height / 2, 0, 0, 256, 256);
      return c.convertToBlob({ type: "image/jpeg", quality: 0.9 });
    }).then(function (bl) { return bl.arrayBuffer(); }).then(function (ab) { return { data: ab }; });
  }

  /* pedaços (x,y) de uma área, para "Salvar área" */
  R.tilesDaArea = function (bb, z) {
    function tx(lon) { return Math.floor((lon + 180) / 360 * Math.pow(2, z)); }
    function ty(lat) { var r = lat * RAD; return Math.floor((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * Math.pow(2, z)); }
    var out = [], x0 = tx(bb[0]), x1 = tx(bb[2]), y0 = ty(bb[3]), y1 = ty(bb[1]);
    for (var x = x0; x <= x1; x++) for (var y = y0; y <= y1; y++) out.push([z, x, y]);
    return out;
  };
})();
