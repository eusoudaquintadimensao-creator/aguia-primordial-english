/* Teste do Jogo Miami Beach (Águia Primordial English / Solara GPS). Uso: node teste.js BASE_URL_DO_JOGO [tag] */
"use strict";
const p = require("puppeteer-core"), fs = require("fs"), path = require("path");
const URL0 = process.argv[2], TAG = process.argv[3] || "local";
const DIR = "/var/tmp/nb58/prints"; fs.mkdirSync(DIR, { recursive: true });
let ok = 0; const falhas = [];
function checa(n, c, x) { if (c) { ok++; console.log("  ✔", n); } else { falhas.push(n); console.log("  ✘", n, x === undefined ? "" : JSON.stringify(x)); } }
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
const d = (a, c) => { const r = Math.PI / 180, x = (c[1] - a[1]) * r * Math.cos((a[0] + c[0]) / 2 * r), y = (c[0] - a[0]) * r; return Math.sqrt(x * x + y * y) * 6371000; };
function sobrepoe(a, b) { return a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1; }
async function semSobreposicao(pg, ids, rot) {
  const rs = await pg.evaluate((ids) => ids.map((id) => { const e = document.getElementById(id); if (!e || e.hidden || (e.offsetParent === null && getComputedStyle(e).position !== "fixed")) return null; const r = e.getBoundingClientRect(); if (!r.width || !r.height) return null; return { id, left: r.left, right: r.right, top: r.top, bottom: r.bottom }; }).filter(Boolean), ids);
  const ruins = []; for (let i = 0; i < rs.length; i++) for (let j = i + 1; j < rs.length; j++) if (sobrepoe(rs[i], rs[j])) ruins.push(rs[i].id + "×" + rs[j].id);
  const W = await pg.evaluate(() => [innerWidth, innerHeight]); const fora = rs.filter((r) => r.left < -1 || r.right > W[0] + 1 || r.bottom > W[1] + 1).map((r) => r.id);
  checa(rot + ": nada sobreposto nem fora da tela", !ruins.length && !fora.length, { ruins, fora });
}
const st = (pg) => pg.evaluate(() => { const R = Rota; return { modo: R.jogo.modo, cp: R.carro.p, cv: R.carro.v, ch: R.carro.h, rua: R.carro.rua, livre: R.carro.livre, temT: !!R.carro.T, ap: R.aviao.p, alt: R.aviao.alt, agl: R.aviao.alt - R.aviao.terreno, V: R.aviao.V, solo: R.aviao.solo, h: R.aviao.h, pista: !R.jogo.esperandoPista, narra: document.getElementById("narra-t").textContent }; });
(async () => {
  const b = await p.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", protocolTimeout: 400000, args: ["--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"] });
  const ctx = await b.createBrowserContext(); const pg = await ctx.newPage(); const erros = [];
  pg.on("pageerror", (e) => erros.push(e.message));
  pg.on("console", (m) => { const t = m.text(); if (m.type() === "error" && !/favicon|net::ERR|Failed to load resource|AJAXError|aborted/i.test(t)) erros.push(t); });
  await pg.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
  console.log("=== abertura");
  await pg.goto(URL0, { waitUntil: "domcontentloaded" }); await esperar(2000);
  const ab = await pg.evaluate(() => ({ t: document.getElementById("ab-t").textContent, aeros: [...document.querySelectorAll(".ab-a b")].map((x) => x.textContent), lug: [...document.querySelectorAll("#ab-lugar option")].map((o) => o.textContent), sel: document.querySelector(".ab-selo").textContent, capa: document.querySelector(".ab-capa").naturalWidth }));
  checa("abertura Miami Beach Drive & Fly, selo Águia/Solara GPS, capa carregada", /Miami Beach/.test(ab.t) && /SOLARA GPS/.test(ab.sel) && ab.capa > 100, ab);
  checa("só aeródromos da região (MIA, FLL, OPF, TMB)", ab.aeros.join() === "MIA,FLL,OPF,TMB", ab.aeros);
  checa("lugares de Miami Beach (Ocean Drive, Lincoln Road, MIA, heliponto) e nada fora", /Ocean Drive/.test(ab.lug.join()) && /Lincoln Road/.test(ab.lug.join()) && /heliponto/.test(ab.lug.join()) && !/Rio de Janeiro|Londrina|Lisboa/.test(ab.lug.join()), ab.lug);
  await pg.screenshot({ path: path.join(DIR, TAG + "-abertura-390.png") });
  await pg.click('.ab-l[data-l="en"]'); await esperar(2500);
  checa("botão EN troca o jogo para inglês", await pg.evaluate(() => /Drive the real streets of Miami Beach/.test(document.querySelector(".ab-sub").textContent) && document.documentElement.lang === "en-US"));
  await pg.screenshot({ path: path.join(DIR, TAG + "-abertura-en-390.png") });
  await pg.click('.ab-l[data-l="pt"]'); await esperar(2500);
  checa("volta ao português", await pg.evaluate(() => document.documentElement.lang === "pt-BR"));
  await pg.type("#ab-q", "Fontainebleau"); await pg.click("#ab-buscar");
  let nRes = []; for (let i = 0; i < 12 && !nRes.length; i++) { await esperar(1000); nRes = await pg.evaluate(() => [...document.querySelectorAll("#ab-res button.ab-r")].map((x) => x.textContent)); }
  checa("busca da abertura limitada a Miami lista resultados", nRes.length > 0, nRes);
  await pg.evaluate(() => { document.getElementById("ab-res").hidden = true; });

  console.log("=== carro em Ocean Drive");
  await pg.select("#ab-lugar", "0"); await pg.click("#ab-carro"); await pg.click("#ab-ir");
  let s = null; for (let i = 0; i < 40; i++) { await esperar(1000); s = await st(pg); if (s.temT || s.livre) break; }
  checa("carro encaixou numa rua real perto de Ocean Drive", s.temT && !s.livre && d(s.cp, [25.7779, -80.1309]) < 400, s);
  const p0 = s.cp; for (let i = 0; i < 25; i++) { await esperar(1000); s = await st(pg); if (d(p0, s.cp) > 40 && s.rua) break; }
  checa("carro andou (> 40 m) e mostra o nome da rua", d(p0, s.cp) > 40 && !!s.rua, { m: d(p0, s.cp), rua: s.rua });
  for (let i = 0; i < 25 && !s.narra; i++) { await esperar(1000); s = await st(pg); }
  checa("narradora falou (lugar do Solara GPS ou bairro)", s.narra.length > 5, s.narra); console.log("    narra:", s.narra);
  checa("lugares do Solara GPS entram na bússola/missões", await pg.evaluate(() => Rota.narra.lugaresDoMapa(Rota.carro.p).some((l) => l.poi)));
  for (let i = 0; i < 15; i++) { if (await pg.evaluate(() => Rota.map.areTilesLoaded())) break; await esperar(1000); }
  await esperar(1500);
  await semSobreposicao(pg, ["topo", "narra", "bussola", "hc-vel", "hc-setas", "joy", "cred", "olhar", "hc-cam", "hc-modo"], "carro 390");
  await pg.screenshot({ path: path.join(DIR, TAG + "-carro-ocean-drive-390.png") });
  await pg.click("#hc-cam"); await esperar(2500); await pg.screenshot({ path: path.join(DIR, TAG + "-carro-cam2-390.png") });
  await pg.evaluate(() => Rota.jogo.novaMissao && Rota.jogo.novaMissao()); await esperar(500);
  checa("missão do carro aponta um lugar de Miami", await pg.evaluate(() => !!Rota.missao && Rota.dentro(Rota.missao.alvo.p)), await pg.evaluate(() => Rota.missao && Rota.missao.alvo));
  await pg.click("#bus-gps"); await esperar(400); await pg.type("#gps-dq", "Lincoln"); await pg.click("#gps-dbusca");
  let gr = []; for (let i = 0; i < 10 && !gr.length; i++) { await esperar(800); gr = await pg.evaluate(() => [...document.querySelectorAll("#gps-dres .gps-r")].map((x) => x.textContent)); }
  checa("GPS acha Lincoln Road nos lugares do Solara GPS", gr.some((t) => /Lincoln Road.*Solara GPS/.test(t)), gr);
  await pg.click("#gps-x");
  await pg.evaluate(() => { Rota.carro.livre = true; Rota.carro.T = null; Rota.carro.p = [26.40, -80.10]; });
  for (let i = 0; i < 12; i++) { await esperar(1000); s = await st(pg); if (Rota_dentro(s.cp)) break; }
  checa("carro fora da área volta para South Beach", Rota_dentro(s.cp), s.cp);

  console.log("=== avião");
  await pg.click("#t-aviao"); await esperar(800);
  await pg.click("#t-menu"); await esperar(300);
  await pg.evaluate(() => [...document.querySelectorAll("#menu .mn-b")].find((x) => /Aeroporto MIA/.test(x.textContent)).click());
  for (let i = 0; i < 25; i++) { await esperar(1000); s = await st(pg); if (s.pista && s.solo) break; }
  checa("avião numa pista real do MIA, parado", s.solo && s.V < 1 && d(s.ap, [25.7959, -80.2870]) < 4000, s);
  await pg.click("#ha-decolar"); let maxAgl = 0;
  for (let i = 0; i < 60; i++) { await esperar(1000); s = await st(pg); maxAgl = Math.max(maxAgl, s.agl); if (!s.solo && s.agl > 150) break; }
  checa("🚀 decolagem rápida: decolou e subiu (> 100 m)", !s.solo && maxAgl > 100, { maxAgl, s });
  await pg.evaluate(() => { const A = Rota.aviao; A.noAr([25.770, -80.128], 355, 700, 0); A.ap.alt = true; A.ap.altAlvo = A.alt; A.ap.hdg = true; A.ap.hdgAlvo = 355; A.ap.spd = true; A.ap.spdAlvo = 110; });
  await esperar(5000); for (let i = 0; i < 20; i++) { if (await pg.evaluate(() => Rota.map.areTilesLoaded())) break; await esperar(1000); }
  await esperar(1500);
  s = await st(pg); checa("avião voando sobre Miami Beach", !s.solo && s.agl > 400 && Rota_dentro(s.ap), s);
  await semSobreposicao(pg, ["topo", "narra", "bussola", "ha-acel", "joy", "cred", "ha-alt", "ha-spd", "ha-vis", "ha-acoes"], "avião 390");
  await pg.screenshot({ path: path.join(DIR, TAG + "-aviao-miami-beach-390.png") });
  await pg.click("#ha-orbita"); for (let i = 0; i < 45; i++) { await esperar(1000); if (await pg.evaluate(() => Rota.jogo.orbita && Rota.jogo.orbita.t >= 6)) break; }
  const ob = await pg.evaluate(() => ({ z: Rota.map.getZoom(), proj: (Rota.map.getProjection && Rota.map.getProjection() || {}).type || "mercator", c: Rota.map.getCenter() }));
  checa("🌴 ver Miami inteira: sobe até a região (zoom 9–10,5), sem globo do mundo", ob.z > 8.8 && ob.z < 10.6 && ob.proj !== "globe" && Math.abs(ob.c.lat - 25.84) < 0.1, ob);
  for (let i = 0; i < 15; i++) { if (await pg.evaluate(() => Rota.map.areTilesLoaded())) break; await esperar(1000); }
  await pg.screenshot({ path: path.join(DIR, TAG + "-miami-inteira-390.png") });
  await pg.click("#ha-orbita"); for (let i = 0; i < 45; i++) { await esperar(1000); if (await pg.evaluate(() => !Rota.jogo.orbita)) break; }
  checa("⬇ volta para o avião", await pg.evaluate(() => !Rota.jogo.orbita));
  await pg.evaluate(() => { const A = Rota.aviao; A.p = [26.25, -80.10]; A.ap.hdg = false; });
  await esperar(2500);
  const lim = await pg.evaluate(() => ({ hdg: Rota.aviao.ap.hdg, alvo: Rota.aviao.ap.hdgAlvo, p: Rota.aviao.p }));
  checa("avião fora da área: piloto automático vira de volta para Miami", lim.hdg && Math.abs(((lim.alvo - 190 + 540) % 360) - 180) < 40, lim);
  await pg.evaluate(() => { const A = Rota.aviao; A.tipo = "heli"; A.noAr([25.7792, -80.1718], 90, 150, 0); });
  await esperar(3000); s = await st(pg);
  await pg.screenshot({ path: path.join(DIR, TAG + "-heli-pre.png") });
  checa("helicóptero disponível e voando sobre Watson Island", await pg.evaluate(() => Rota.aviao.P().heli) && !s.solo, s);
  await pg.screenshot({ path: path.join(DIR, TAG + "-heli-390.png") });
  checa("sem erros no console", !erros.length, erros.slice(0, 6));
  console.log(`\n${ok} ok, ${falhas.length} falhas`); if (falhas.length) console.log(falhas.join("\n"));
  await b.close(); process.exit(falhas.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
function Rota_dentro(p) { return p && p[0] > 25.60 && p[0] < 26.16 && p[1] > -80.47 && p[1] < -79.97; }
