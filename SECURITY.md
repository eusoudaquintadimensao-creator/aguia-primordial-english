# Segurança · Águia Primordial English

Política pública (sem segredos). Revisão de 13/12/2026.

- A IA Águia Primordial (/ia/) roda **no aparelho**: busca só na base do próprio site (`ia/kb.json`) e no vocabulário do feed. Não existe servidor, modelo de linguagem, banco de dados, login nem chave de API, então não há prompt nem código interno para "arrancar" conversando com ela. Pedidos fora da base recebem "não sei" com temas próximos.
- Todo texto digitado e toda resposta vão para a tela como texto puro (`textContent`) ou escapados; links da base só aceitam endereços http(s) ou relativos.
- A página /ia/ tem Content-Security-Policy estrita (só scripts do próprio site, sem scripts inline, sem plugins) e Referrer-Policy.
- Varredura gitleaks do histórico do repositório: nenhum segredo.

Limites honestos: o GitHub Pages não permite cabeçalhos HTTP próprios (HSTS, frame-ancestors, X-Content-Type-Options); por isso a CSP vai em meta tag, que não protege contra moldura (clickjacking). O domínio eusoudaquintadimensao-creator.github.io é compartilhado com os outros sites do autor (mesma origem, mesmo localStorage). A solução definitiva é servir o site por um Worker da Cloudflare ou domínio próprio.
