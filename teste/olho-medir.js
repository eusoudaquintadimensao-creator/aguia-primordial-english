/* Mede o Olho da Águia: tempo até aparecer imagem e cobertura durante o voo rápido. node meas.js URL TAG */
"use strict";
const p = require("puppeteer-core"), S = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const URL0 = process.argv[2], TAG = process.argv[3] || "x";
  const b = await p.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", protocolTimeout: 400000, args: ["--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const ctx = await b.createBrowserContext(); const pg = await ctx.newPage(); const errs = [];
  pg.on("pageerror", (e) => errs.push(e.message));
  await pg.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
  const cdp = await pg.target().createCDPSession(); await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 0.75e6 / 8 }); /* ~3G/4G fraco */
  await pg.goto(URL0 + (URL0.includes("?") ? "&" : "?") + "auto=aviao", { waitUntil: "domcontentloaded" });
  for (let i = 0; i < 60; i++) { await S(1000); if (await pg.evaluate(() => window.Rota && Rota.jogo.modo === "aviao" && Rota.jogo.mapaPronto)) break; }
  await pg.evaluate(() => { const A = Rota.aviao; A.tipo = "caca"; A.noAr([25.875, -80.17], 0, 2600, 0); A.ap.alt = true; A.ap.altAlvo = 2600; A.ap.hdg = true; A.ap.hdgAlvo = 0; A.ap.spd = true; A.ap.spdAlvo = 118; });
  for (let i = 0; i < 60; i++) { await S(1000); if (await pg.evaluate(() => Rota.map.areTilesLoaded())) break; }
  await S(1500);
  /* amostra a lente no evento render (lê o canvas WebGL no mesmo quadro) */
  await pg.evaluate(() => {
    window.__olho = { t0: 0, amostras: [], t50: null, t90: null };
    const c = document.createElement("canvas"); c.width = c.height = 24; const g = c.getContext("2d", { willReadFrequently: true });
    window.__amostrar = function () {
      const O = Rota.olho; if (!O.mapa) return;
      try { g.clearRect(0, 0, 24, 24); g.drawImage(O.mapa.getCanvas(), 0, 0, 24, 24); } catch (e) { return; }
      const d = g.getImageData(0, 0, 24, 24).data; let n = 0, tot = 0;
      for (let y = 0; y < 24; y++) for (let x = 0; x < 24; x++) { const dx = x - 11.5, dy = y - 11.5; if (dx * dx + dy * dy > 100) continue; tot++; const i = (y * 24 + x) * 4; if (Math.abs(d[i] - 13) + Math.abs(d[i + 1] - 21) + Math.abs(d[i + 2] - 48) > 30) n++; }
      const f = n / tot, t = performance.now() - window.__olho.t0, o = window.__olho;
      o.amostras.push([t, f]); if (o.t50 == null && f >= 0.5) o.t50 = t; if (o.t90 == null && f >= 0.9) o.t90 = t;
    };
  });
  await pg.evaluate(() => { window.__olho.t0 = performance.now(); document.getElementById("ha-olho").click(); const O = Rota.olho; const hook = () => { if (O.mapa) { if (O.mapa.getCanvas().className === "olho-cv") setInterval(window.__amostrar, 100); else O.mapa.on("render", window.__amostrar); } else setTimeout(hook, 20); }; hook(); setInterval(() => { if (Rota.olho.mapa) { Rota.olho.mapa.triggerRepaint(); } }, 250); });
  await S(30000);
  const r = await pg.evaluate(() => { const o = window.__olho, a = o.amostras, f10 = a.filter((x) => x[0] > 10000); const media = f10.length ? f10.reduce((s, x) => s + x[1], 0) / f10.length : 0; const vazio = f10.length ? f10.filter((x) => x[1] < 0.5).length / f10.length : 1; return { t50_ms: o.t50 && Math.round(o.t50), t90_ms: o.t90 && Math.round(o.t90), cobertura_media_10a30s: +media.toFixed(2), fracao_quadros_vazios_10a30s: +vazio.toFixed(2), amostras: a.length, z: Rota.olho.z && +Rota.olho.z.toFixed(2), alt: Math.round(Rota.aviao.alt), V: Math.round(Rota.aviao.V) }; });
  await pg.screenshot({ path: `/var/tmp/nb58/prints/${TAG}-olho-390.png` });
  console.log(TAG, JSON.stringify(r), "errs", JSON.stringify(errs.slice(0, 3)));
  await b.close();
})().catch((e) => { console.error(e); process.exit(2); });
