# Águia Primordial English — site

Site estático (pt-BR, leve, mobile-first) do aplicativo **Águia Primordial English** (https://zippy-pilot-pine-lotus.grok.me), da rede **homemcinza.com**.

**No ar:** https://eusoudaquintadimensao-creator.github.io/aguia-primordial-english/

## Organização do conteúdo
1. **Hero** — a Águia sobre Miami neon; *Começar a estudar* (feed) e *Entrar no aplicativo*; o acervo em números.
2. **Comece por aqui** — o ensinamento mais importante primeiro: *propósito e data*; depois 10 palavras por dia, Ninho, Histórias, Revisão/Progresso.
3. **Toque e ouça** — amostra interativa (voz do aparelho, inglês e depois português): Dia a dia, Em Miami, Aeroporto, Comida.
4. **Trilhas de inglês** — temas, biblioteca, super inteligência, conversa, escuta guiada, chaves, treino, dança, material; Escola de Inglês Cinza e Histórias.
5. **Miami** — *Solara GPS: Miami Beach* + kit de vocabulário de viagem + MIAMI DRIVE SOLARA 2088 e SOLARA SKY 2088.
   - **Jogo Miami Beach** (`jogo/`, botão 🎮 Jogar no cartão do Solara GPS): carro pelas ruas reais (OSRM) e avião/helicóptero sobre Miami Beach, só na região de Key Biscayne a Fort Lauderdale. Motor do Solara Rota 5D (MapLibre 3D, satélite Esri) com os lugares e bairros do Solara GPS (`jogo/js/pois.js`, gerado do `js/data.js` do GPS), narradora PT/EN (frases de inglês de viagem ditas com voz americana). Teste: `NODE_PATH=… node teste/jogo-miami.js URL_DO_JOGO` (puppeteer-core + Chrome).
6. **Essência da Águia** — Espelho, Co-criar, Salto quântico, 5 níveis, Tesla 3·6·9, Artes, Músicas, Guia do Cinza.
7. **Rede de App Cinza** — Glicemia, Cinza 2.0/3.0, Engenharia, Inteligências, Radar, homemcinza.com, Portal Solar.
8. **Apoia-se** — gratuito e sem obrigação; para onde vai o apoio; Mercado Pago; formas de apoiar sem dinheiro.

## Arquivos
`index.html`, `style.css`, `app.js` (sem dependências), `sw.js` (cache offline), `manifest.webmanifest`, `img/` (WebP).
Teste: `python3 -m http.server 8805` e `cd teste && node site.js 390 844 i` (puppeteer-core + Chrome).
Plano do dia 19/11: `PLANO-VIRAL-GTA.md`.

Imagens do hero e de Miami: arte original gerada para este site. Fotos da Águia e da Mira: do próprio aplicativo. Projeto independente, sem vínculo com marcas de terceiros.
