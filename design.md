# CHOPP BI

Especificação de design mobile-first para a confraternização (*Business Intelligence aplicado à confraternização*). A jornada principal começa pelo link enviado no grupo, passa pelo cadastro persistente no navegador (`localStorage` + cookie) e permite registrar um copo com selfie em um toque. O painel mostra os números ao vivo e em telão 16:9, o `/feed` reúne fotos, emoticons e recados, a aba `Evolução` mostra as selfies por participante e `/perfil` concentra placar e selfies pessoais.

## Direção visual

- Use o tema escuro atual, com superfícies foscas e um único acento âmbar. No cadastro, o destaque é o botão de entrada. No registro, é a ação de captura ou a prévia da selfie com o botão animado de chopp (`BotaoChopp`). No painel, os totais e o gráfico acumulado conduzem a leitura.
- Use o logo da marca `LogoChoppBi` ([`public/logo-chopp-bi.png`](public/logo-chopp-bi.png), caneca de chopp com gráfico e seta de crescimento) no cabeçalho, nos ícones do aplicativo ([`src/app/icon.png`](src/app/icon.png), [`src/app/apple-icon.png`](src/app/apple-icon.png) e [`src/app/favicon.ico`](src/app/favicon.ico)) e na imagem Open Graph de compartilhamento ([`src/app/opengraph-image.tsx`](src/app/opengraph-image.tsx)).
- Use Geist, já carregada no projeto, com `tabular-nums` para contagens, litros, horários e valores dos rankings. Geist Mono fica reservada a URLs ou códigos quando a distinção entre caracteres ajudar.
- Use os ícones ilustrados temáticos do conjunto `CHOPP BI` (`public/icones/*.png`, renderizados por `src/components/IconesChopp.tsx` e `src/components/IconesReacoes.tsx`) nos KPIs, no card de insights, no estado vazio de captura, nas reações do feed e nas medalhas 1º–3º do ranking, combinados com ícones Lucide para controles e navegação. Mantenha rótulos visíveis nas ações principais e dê um nome acessível aos botões que usam apenas ícone.
- As selfies são o conteúdo visual da plataforma. Use proporção de 3:4 nas miniaturas, com dimensões reservadas antes do carregamento, e preserve as fotos reais nos avatares do ranking e dos últimos registros (com iniciais apenas quando a foto estiver ausente). Na prévia e na visualização ampliada, mostre a imagem inteira.
- Escreva em português do Brasil, com frases curtas e tom bem-humorado leve no painel (como o card *“Insights gerados por IA\*”* com a nota *“\*não, é só um sort() mesmo.”*). Use “Registrar copo”, “Tirar selfie” e “Copo registrado”. Formate números e horários em `pt-BR`, por exemplo `12,5 L` e `21:40`.

## Tokens

Declare as variáveis semânticas do shadcn/ui em [`src/app/globals.css`](src/app/globals.css) e exponha-as ao Tailwind 4 com `@theme inline`. Os valores abaixo definem o tema padrão. [Temas do shadcn/ui](https://ui.shadcn.com/docs/theming)

| Token | Valor | Uso |
| --- | --- | --- |
| `--background` | `#0B0D12` | Fundo da aplicação |
| `--foreground`, `--card-foreground`, `--popover-foreground`, `--secondary-foreground` | `#E8EAF0` | Texto principal |
| `--card`, `--popover` | `#141821` | Painéis, diálogos e sugestões |
| `--secondary`, `--muted`, `--accent` | `#1B202B` | Ação secundária, fundos neutros e itens realçados |
| `--accent-foreground` | `#E8EAF0` | Texto dos itens realçados |
| `--muted-foreground` | `#A0A8BA` | Metadados, ajuda e eixos |
| `--primary`, `--ring` | `#F5B82E` | Ação principal e foco visível |
| `--primary-foreground` | `#0B0D12` | Texto e ícones sobre âmbar |
| `--border` | `#252B38` | Separadores e contornos de painéis |
| `--input` | `#707A8E` | Contorno dos campos e controles sem preenchimento |
| `--chart-1` | `#C88A1A` | Série principal do gráfico |
| `--destructive`, `--destructive-foreground` | `#B4233A`, `#FFFFFF` | Botão de exclusão |
| `--success`, `--error` | `#73D6AC`, `#FFA4AF` | Texto e ícones de confirmação e erro |

| Elemento | Tamanho / altura de linha | Peso |
| --- | --- | --- |
| Título de tela | 28 / 34 px | 650 |
| Título de seção | 18 / 24 px | 600 |
| Corpo, campo e botão principal | 16 / 24 px | 400 no texto e 600 na ação |
| Rótulo e texto auxiliar | 14 / 20 px | 400–500 |
| Valor principal | 36 / 40 px | 600 |

Use espaçamentos de 4, 8, 12, 16, 24 e 32 px. Nos formulários, use 16 px entre campos e 24 px entre grupos. Use raios de 8 px em miniaturas, 12 px em controles e 16 px em cartões ou diálogos. Reserve sombra discreta para superfícies sobrepostas.

## Movimento e resposta ao toque

| Interação | Comportamento |
| --- | --- |
| Toque no botão principal | Feedback imediato pela cor de fundo e escala visual de `0.98` por 100 ms. Preserve a posição do rótulo e a área de toque. |
| Sugestões de área | Abra em 150 ms com `ease-out`, usando o campo como origem visual. A digitação e a seleção por teclado funcionam durante a abertura. |
| Foto ampliada | Use a transição do `Dialog` centralizado, com entrada de 180 ms em `ease-out` e saída de 120 ms. O gesto da faixa de fotos acompanha o dedo e os botões permitem avançar ou voltar. |
| Confirmação do registro | Mostre “Copo registrado” no aviso de status e no `BotaoChopp` (`pouring` → `done` com espuma, bolhas e brilho no vidro → retorno suave `draining` → `idle`) apenas após a confirmação real da API. Em erro ou `429`, volte imediatamente para `idle` preservando a foto. |
| Botão `BotaoChopp` | Em estado cheio (`pouring` / `done` / `:active`), troque o texto para `#0b0d12` sobre o líquido dourado para manter contraste mínimo AA, mantendo a badge numérica em fundo escuro translúcido. Ondas e bolhas animam somente durante interação ou envio. |
| Atualização do painel | Atualize valores, rankings e gráfico diretamente. Mantenha o espaço das métricas estável e use números tabulares para facilitar a leitura. |

Para deslocamento e escala, use `transform`. Para aparecimento e saída, use `opacity`. Declare as propriedades animadas explicitamente. Respeite `prefers-reduced-motion: reduce` com mudanças imediatas, feedback de toque pela cor e apresentação inicialmente pausada. O foco visível deve aparecer de imediato. Valide que fechar, reabrir ou avançar durante uma transição responde ao último comando. [Transitions.dev](https://github.com/Jakubantalik/transitions.dev) · [Guia de desempenho de animações de Emil Kowalski](https://github.com/emilkowalski/skills/blob/main/performance-cheatsheet.md)

## Estrutura responsiva e navegação

| Largura | Composição |
| --- | --- |
| 320–639 px | Uma coluna com margens de 16 px. Faixa pessoal “Sua posição” (quando logado), copos e litros no topo antes do gráfico; ritmo, média, participantes e previsão formam um bloco 2×2 compacto abaixo do gráfico, seguidos por insights e rankings em abas. Cadastro e registro têm até 512 px de largura útil. |
| 640–1023 px | Margens de 24 px no painel. Os 4 KPIs complementares formam grade 4×1 abaixo do gráfico antes dos insights e rankings em abas. |
| A partir de 1024 px | `Copos por área` e `Insights gerados por IA*` dividem a linha abaixo do gráfico, ao lado do `Ranking individual`. O botão “Modo telão” e o CTA `LinkBotaoChopp` (“Registrar copo”, quando cadastrado) ficam no cabeçalho. A partir de 1280 px (`xl+`), os 6 KPIs formam a faixa superior. Os registros recentes ficam centralizados em `/feed`. |

- No celular, mantenha a navegação principal em uma barra fixa no rodapé (`BarraInferior`), com 5 abas (`Painel`, `Feed`, botão central elevado **Registrar** → `/copo` ou `/?destino=/copo`, `Evolução` e `Perfil`), `aria-current="page"` com pílula Material 3 sobre o ícone ativo (sem caixas com borda ao redor do item inteiro) e `env(safe-area-inset-bottom)` + `scroll-padding-bottom` para não cobrir elementos em foco. No desktop (`lg+`), exiba `NavegacaoEvento` em barra capsulada com pílulas uniformes no cabeçalho. A página de cadastro tem um fluxo direto, com chips clicáveis de áreas existentes (pílula invertida clara `#eef1f7` com visto ao selecionar) e recuperação sem senha em conflitos de nome+área.
- Na barra fixa inferior mobile, destaque o botão central **Registrar copo** como FAB circular dourado flutuante elevado (`size-12`, gradiente âmbar, caneca escura `#0b0d12` e rótulo alinhado na linha de base das demais abas). Em `/copo`, use o espaço inferior para a ação do passo atual (`BotaoChopp`). Nos seletores segmentados (`Tudo | Fotos | Mensagens` em `/feed` e `Pessoas | Áreas` no painel mobile), use trilha capsulada com pílula deslizante clara (`#eef1f7`) em texto `#0b0d12` e emoticons com hierarquia de três estados (quieto em 0, neutro quando marcado por outros e âmbar ativo quando marcado pela pessoa).
- Mantenha alvos de toque de pelo menos 44 × 44 px e o botão principal com pelo menos 48 px de altura. Permita zoom, quebra de nomes longos e navegação por teclado. A rolagem horizontal fica restrita à faixa de fotos, que também tem controles de avanço e retorno.

## Telas e componentes

Use componentes do catálogo oficial do shadcn/ui. A composição da página, os textos e o fluxo de câmera pertencem ao produto. [Repositório shadcn/ui](https://github.com/shadcn-ui/ui) · [Catálogo de componentes](https://ui.shadcn.com/docs/components)

| Rota | Ordem e comportamento no celular | Componentes shadcn/ui |
| --- | --- | --- |
| `/` | Título, nome, chips clicáveis de áreas existentes + `Combobox`, aceite explícito do aviso sobre exibição e remoção das fotos, botão “Entrar na dinâmica”. Cadastro válido neste dispositivo abre `?destino=` (padrão `/dashboard`). Se já houver cadastro com mesmo nome+área (`409`), oferece retomar a conta sem senha. | `Field`, `Input`, `Combobox`, `Checkbox`, `Button`, `Alert` |
| `/dashboard` | Cabeçalho `CHOPP BI`, conexão, CTA `LinkBotaoChopp` (no desktop quando cadastrado), faixa “Sua posição”, 2 KPIs principais (copos e litros), gráfico “Consumo acumulado”, 4 KPIs complementares (agrupados 2×2 no celular), `Insights gerados por IA*` e rankings (`Tabs` Pessoas/Áreas no mobile; `Copos por área` + `Insights` + `Ranking individual` com medalhas top-3, destaque `você` e link para fotos no desktop). | `Card`, `Progress`, `Chart`, `Tabs` para rankings “Pessoas” e “Áreas”, `Avatar`, `Skeleton`, `Empty`, `Alert`, `BotaoChopp`, `BarraInferior` |
| `/feed` | Feed ao vivo da festa com composer compacto de 1 linha no topo, filtros (`Tudo`, `Fotos`, `Mensagens`), pílula “Novos registros” quando rolado, cards de selfies/registros com legenda opcional, ampliação em `Dialog`, 6 emoticons ilustrados com legenda visível (`IconeReacao`: Saúde!, Trincando, Embalado, Lenda, Kkkk, Mais uma!) com pílula de contagem e comentários inline nos copos. | `Card`, `Avatar`, `Aspect Ratio`, `Dialog`, `Input`, `Button`, `Skeleton`, `Empty`, `Alert`, `BarraInferior` |
| `/copo` | Identidade e total pessoal, quadro central inteiro clicável para abrir a câmera frontal + opção de galeria, prévia com legenda opcional e chips rápidos de 1 toque e confirmação com `BotaoChopp` integrado à API. Após a confirmação, mostra total e posição atual no ranking, com atalhos para `/feed` e `/dashboard`. | `Button`, `BotaoChopp`, `Input`, `Alert`, `Spinner` |
| `/linha-do-tempo` | Tela “Evolução”: agrupa por participante, com nome, área e âncora `#participante-{id}`. Ordene as fotos por copo e exiba número e hora. Toque abre a foto ampliada. “Modo apresentação” tem anterior, próximo, pausar e sair. | `Carousel`, `Aspect Ratio`, `Dialog`, `Button`, `Skeleton`, `Empty`, `Alert`, `BarraInferior` |
| `/perfil` | Resumo pessoal (avatar, nome, área, copos, litros, posição geral e da área), botão nativo de compartilhar/copiar link da festa, carrossel “Suas selfies” com ampliação e opção “Trocar participante” com confirmação. | `Card`, `Avatar`, `Carousel`, `Aspect Ratio`, `Dialog`, `Button`, `Alert`, `Alert Dialog`, `BarraInferior` |
| `/admin` | Senha, ajustes de volume e estoque, lista dos copos recentes e área de exclusão. Mostre a unidade nos campos. Ao excluir um copo, identifique o registro. Ao apagar todos os dados, explicite o alcance da exclusão e mantenha “Cancelar” disponível. | `Field`, `Input`, `Button`, `Card`, `Alert`, `Alert Dialog` |

No gráfico, combine `ChartContainer` e `ChartTooltipContent` com o Recharts existente. Use altura mínima de 220 px no celular, unidade e horários legíveis, leitura por toque e teclado e um resumo textual com o total mais recente. Mantenha os números principais fora do tooltip. No telão, exiba ambos os rankings lado a lado quando couberem. [Chart do shadcn/ui](https://ui.shadcn.com/docs/components/chart)

## Registro e estados

1. **Captura.** “Tirar selfie” aciona o seletor nativo com preferência pela câmera frontal. “Escolher foto” abre o seletor de imagens. Se a pessoa cancelar, volte ao estado anterior sem mensagem de erro.
2. **Prévia.** Mostre a foto e deixe claro que “Registrar copo” envia a imagem junto com o registro. Durante a preparação, mostre “Preparando foto…”. Durante o envio, use “Registrando…” e bloqueie um segundo envio.
3. **Confirmação.** Após o retorno da API, mostre “Copo registrado” e o total. Use a espera de 45 segundos definida em [`src/lib/config.ts`](src/lib/config.ts). Se a API devolver `429`, mantenha a prévia e mostre o tempo informado antes de permitir uma nova tentativa.
4. **Recuperação.** Em falhas de rede ou upload, preserve a foto e informe como tentar de novo. Antes de repetir um envio cujo resultado ficou incerto, consulte o último registro para evitar duplicação. Em erro de arquivo, permita escolher outra imagem. Se o cadastro local tiver expirado ou for inválido, encaminhe ao cadastro com uma mensagem clara.

O painel mantém os últimos dados carregados quando uma atualização a cada 5 segundos falha. Mostre “Reconectando” e a hora da última atualização. Na falha inicial, ofereça “Tentar novamente”. Use `Skeleton` apenas durante o primeiro carregamento e `Empty` quando a consulta retornar sem registros. Aplique o mesmo tratamento de carregamento, erro e vazio à linha do tempo.

Mostre erros junto da ação ou do campo correspondente, preservando os valores já preenchidos. Associe ajuda e erros aos campos e anuncie confirmações em uma região de status. Informe mudanças de conectividade sem anunciar cada atualização do painel ou segundo de espera. Use foco visível e indique os estados com texto além da cor. Ao abrir um diálogo, mova o foco para dentro dele. Ao fechar, retorne o foco ao botão que o abriu ou ao próximo controle equivalente. Adote contraste mínimo de 4,5:1 para texto comum e 3:1 para texto grande e elementos visuais necessários para reconhecer controles. [Contraste de texto, WCAG](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) · [Contraste de controles, WCAG](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html)

## Aplicação no projeto

- O App Router usa o preset `base-nova` do shadcn/ui com Base UI. A configuração fica em [`components.json`](components.json) e os componentes em [`src/components/ui`](src/components/ui), disponíveis pelo alias `@/components/ui`. Use as variantes de botão para ação primária, secundária e destrutiva. [shadcn/ui no Next.js](https://ui.shadcn.com/docs/installation/next)
- A navegação desktop fica em [`NavegacaoEvento.tsx`](src/components/NavegacaoEvento.tsx) e a barra fixa mobile do rodapé em [`BarraInferior.tsx`](src/components/BarraInferior.tsx).
- O botão animado de registro fica em [`BotaoChopp.tsx`](src/components/BotaoChopp.tsx) (com estilos e suporte a movimento reduzido e `forced-colors` em [`globals.css`](src/app/globals.css)), os ícones vetoriais em [`IconesChopp.tsx`](src/components/IconesChopp.tsx) e os 6 emoticons do feed em [`IconesReacoes.tsx`](src/components/IconesReacoes.tsx) e [`reacoes.ts`](src/lib/reacoes.ts).
- A persistência dupla (`localStorage` + cookie `chopp_bi_token`) e a compressão com liberação de memória de canvas para iOS Safari ficam em [`cliente.ts`](src/lib/cliente.ts). O painel, o feed e a evolução recebem dados calculados por [`stats.ts`](src/lib/stats.ts).

## Referências de design

- **Ledger Design System, da pasta `developer-monetizati-design-system`.** Os exemplos de tipografia, KPIs, gráfico e lista de atividade no `design-system.html` servem de referência para números tabulares, painéis escuros e alinhamento das listas. O verde financeiro, a navegação lateral e os efeitos de luz do material ficam fora da direção visual deste produto.
- **Unslop, de Damir Sokolovsky.** A revisão prioriza um foco por tela. No registro, a selfie e o botão principal ganham destaque. No painel, o gráfico e os totais conduzem a leitura. [Unslop](https://github.com/heydamir/unslop)
- **Transitions.dev.** Os exemplos de abertura de menu, diálogo e confirmação ajudam a escolher a origem e a duração das transições. Aplique esses princípios ao `Combobox`, ao `Dialog` e ao aviso de registro. [Catálogo de transições](https://github.com/Jakubantalik/transitions.dev)
- **Taste Skill.** Aproveite a revisão no navegador com os rótulos em português, textos ampliados e diferentes recortes de imagem. Use fotos de teste com enquadramentos variados para revisar as miniaturas. A direção visual continua baseada na festa e nas selfies da plataforma. [Taste Skill](https://github.com/Leonxlnx/taste-skill)
- **React Bits.** O `Carousel` serve de referência para o gesto na faixa de selfies. Implemente a interação com o `Carousel` do shadcn/ui previsto para a linha do tempo. Os totais do painel são leituras ao vivo e aparecem com seu valor final assim que chegam. [Carousel do React Bits](https://reactbits.dev/components/carousel) · [Count Up](https://reactbits.dev/text-animations/count-up)
- **Skills de Emil Kowalski.** Use `mobile-native` como referência para teclado, altura visível e áreas seguras e `interrupt-ui` para testar interações rápidas. Use `break-ui` e `fix-layout-shift` ao testar nomes longos, contagens grandes, conexão lenta e fotos que carregam depois do texto. [Repositório de Emil Kowalski](https://github.com/emilkowalski/skills)

## Critérios para revisar a implementação

- Confira 320, 390 e 768 px com nomes longos e zoom de 200%. Valide a navegação por teclado, foco visível, contraste e alvos de toque.
- Em Safari no iPhone e Chrome no Android, faça o percurso link compartilhado → cadastro → painel → captura → prévia → confirmação → feed → perfil. Teste cancelamento, troca de foto, perda de conexão, persistência via cookie, recuperação de conta e teclado aberto.
- Confira painel vazio, painel com atualização interrompida, foto ausente, evolução com fotos e apresentação com movimento reduzido. Confirme que controles fixos não cobrem conteúdo.
- Abra e feche uma foto rapidamente, percorra várias selfies em sequência e teste o painel com rede lenta e contagens longas. Confira se o foco acompanha a interação e se os controles ficam na mesma posição quando chegam imagens ou dados.
- Revise a composição em 1920 × 1080. No admin, verifique confirmação e cancelamento de exclusões com dados de teste.
