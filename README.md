# Portfólio de Luiza Sena

Publicado em https://luizasenacafe.github.io/ pelo GitHub Pages, a partir da raiz da branch `main`.

## A ideia

O site é uma noite de observação em Viçosa, Minas Gerais.

- **Página inicial (`index.html`)**: o céu verdadeiro sobre Viçosa no minuto da visita, com Sol, Lua, fases e planetas. As cores acompanham a altura do Sol. Dá para arrastar e olhar em volta, e adiantar o relógio em até 24 horas.
- **Portfólio (`portfolio.html`)**: a rolagem aponta o telescópio. Cada seção tem um alvo real:

| Seção | Alvo | Por quê |
| --- | --- | --- |
| Sobre | Cruzeiro do Sul | Na bandeira do Brasil, a Pálida (Delta do Cruzeiro) representa Minas Gerais |
| Habilidades | Sirius | As habilidades são linhas de absorção de um espectro |
| Projetos | Betelgeuse e Órion | A estrela que deu nome à Betelgeuse A.I. |
| Trajetória | Alfa Centauri | Formação e experiência num cone de luz: futuro em cima, passado embaixo |
| Canal | Híades | O campo de estrelas do eclipse de Sobral, em 1919 |
| Jogo | Centro da Via Láctea | Corrida: o jogo do carro, com placas de fórmulas do movimento |
| Contato | Amanhecer | Os morros de novo, agora com o dia nascendo |

O cursor é uma lente gravitacional: cada estrela é desenhada duas vezes, nas posições dadas pela equação da lente pontual, θ± = (β ± √(β² + 4θE²)) / 2, com a ampliação correspondente.

## Arquivos

- `assets/noite.css`: visual das duas páginas.
- `assets/ceu.js`: o motor do céu (WebGL, projeção estereográfica, lente, Betelgeuse, morros).
- `assets/ceu-dados.js`: 5.044 estrelas até magnitude 6 e as linhas das 88 constelações.
- `assets/via-lactea.webp`: brilho da Via Láctea em coordenadas equatoriais.
- `assets/inicio.js`: astronomia da página inicial (tempo sideral, precessão, planetas, Lua).
- `assets/portfolio.js`: `ALVOS` define para onde o céu aponta em cada seção; também traz as figuras dos projetos.
- `assets/letras.js`: anima os títulos letra por letra.
- `assets/jogo.js`: a corrida de três faixas; o carro é um SVG em `portfolio.html`.
- `assets/previa.jpg`: imagem mostrada ao compartilhar o link.

Não há dependências nem compilação. Para ver localmente: `python -m http.server 8765` na raiz.

Ao mudar um arquivo de `assets/`, aumente o `?v=` nas duas páginas para que o navegador não use a versão antiga.

As posições de Sol, planetas e Betelgeuse foram comparadas com a biblioteca astronomy-engine em quatro datas: diferença abaixo de 0,1 grau, e de até 0,2 grau para a Lua.

Sem WebGL, o fundo vira um degradê. As estrelas estão em posições reais; a textura da Via Láctea, os meteoros, a névoa e as luzes nos morros são gerados por código, só pelo efeito.

Com "reduzir movimento" ativado, somem os meteoros, a animação das letras, a lente, a cintilação e a inércia da rolagem.

## Créditos

- Estrelas, constelações e contornos da Via Láctea: [d3-celestial](https://github.com/ofrohn/d3-celestial), de Olaf Frohn, licença BSD de 3 cláusulas (`assets/LICENCA-d3-celestial.txt`).
- Elementos orbitais: JPL, "Approximate Positions of the Planets".
- Fonte: Sora, licença SIL Open Font (`assets/fonts/OFL-sora.txt`).

Os demais arquivos de imagem e as outras fontes em `assets/` são de versões anteriores e não são usados por estas páginas. O conteúdo profissional segue `assets/curriculo-luiza-sena.pdf`.
