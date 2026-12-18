# CHOPP BI (Dashboard Alcoólico)

Painel ao vivo para a confraternização (*Business Intelligence aplicado à confraternização*). Os participantes entram pelo link compartilhado no grupo, informam nome e área uma única vez (salvo no navegador e por cookie) e registram cada copo com uma selfie. O painel acompanha o consumo, os destaques e a previsão do estoque; o feed reúne fotos, emoticons e recados; e a evolução mostra as selfies por participante. A interface prioriza iOS Safari e Android Chrome e inclui modo telão para desktop e TV 16:9.

## Rodar localmente

Use Node.js 22.13 ou superior na linha 22, ou Node.js 24 ou superior, com npm. Rode os comandos na raiz do projeto.

```bash
npm ci
npm run dev -- --hostname 127.0.0.1
```

Abra o [cadastro](http://127.0.0.1:3000), o [painel](http://127.0.0.1:3000/dashboard) ou a [administração](http://127.0.0.1:3000/admin). Em desenvolvimento, a senha do admin é `cerveja` quando `ADMIN_KEY` está ausente.

Com as variáveis de armazenamento em branco, o banco fica em `.data/db.json` e as selfies em `.data/fotos/`. Um checkout novo começa sem registros. O Git ignora `.data/` e `.env.local`. Use o [modelo de ambiente](.env.example) quando precisar configurar algum serviço. Credenciais de produção conectam a instância local aos dados da festa.

Para acessar pelo celular na mesma rede Wi-Fi, inicie o servidor com `npm run dev -- --hostname 0.0.0.0` e abra `http://<IP-do-computador>:3000` no aparelho. O seletor do navegador decide se oferece câmera, galeria ou ambas.

## Páginas

| Rota | O que faz |
| --- | --- |
| `/` | Cadastro rápido por nome e área (chips tocáveis de áreas existentes + `Combobox`) e aceite do aviso sobre exibição das fotos. Fica salvo por `localStorage` e cookie de 30 dias, com retomada sem senha quando o mesmo nome e área já estiverem cadastrados. Suporta `?destino=/copo` para levar direto à câmera. |
| `/dashboard` | Faixa “Sua posição”, 6 KPIs (copos, litros, ritmo, média por bebedor, participantes e previsão de estoque), gráfico acumulado, **Insights gerados por IA\*** (`dados.destaques`) e rankings com medalhas top-3 e selfies reais. Inclui **Modo telão** no desktop e barra fixa no rodapé mobile com o botão principal **Registrar copo** no centro. |
| `/feed` | Feed ao vivo da festa com selfies, registros, legenda opcional, 6 emoticons customizados de chopp (Saúde!, Trincando, Embalado, Lenda, Kkkk, Mais uma!) em linha compacta, composer de mensagens no topo e comentários em cada copo. |
| `/copo` | Quadro central clicável para câmera frontal + opção de galeria, prévia com legenda opcional e chips rápidos de 1 toque, e envio pelo botão animado de chopp integrado à resposta real da API (retornando total e posição no ranking). O navegador reduz a imagem para JPEG com até 900 px no lado maior e libera a memória do canvas no iOS. Intervalo mínimo de 45 segundos entre registros da mesma pessoa. |
| `/linha-do-tempo` | Tela **Evolução**: selfies por participante, com número do copo e horário. As fotos podem ser ampliadas. Na apresentação, use as setas para navegar, espaço para pausar ou continuar e Esc para sair. |
| `/perfil` | Resumo pessoal (copos, litros, ranking geral e da área), compartilhamento do link da festa, carrossel das suas selfies e opção para trocar de participante. |
| `/admin` | Ajustes de volume e estoque, consulta de registros e exclusão de um copo ou de todos os dados, com confirmação. Os padrões são 300 ml por copo e 100 L de estoque. |

Os endereços antigos `/entrar` e `/qr` redirecionam para `/`.

## Verificar mudanças

```bash
npm run lint
npm run build
```

Para revisar o fluxo, faça um cadastro de teste, registre uma foto com legenda e confirme a atualização do painel, sua presença no feed e suas selfies em `/perfil` e `/linha-do-tempo`. Confira os tamanhos de celular e desktop, o gráfico por teclado e a apresentação. Use um banco isolado para testar exclusões na administração.

A revisão de ponta a ponta mais recente usou Playwright com Chromium e WebKit, em larguras de 320 a 1920 px. Incluiu envio de imagem, persistência por cookie, recuperação de conta sem senha, recuperação de conexão, apresentação e operações administrativas em uma cópia com dados de teste. A câmera física pode ser conferida em um aparelho real. Veja os [critérios de revisão visual](design.md#critérios-para-revisar-a-implementação).

## Publicar na Vercel

1. Importe ou abra o projeto `dashboard-alcoolico` no time `LuluDev`, com o framework Next.js.
2. Conecte um Postgres no Neon e disponibilize `DATABASE_URL` ou `POSTGRES_URL`. As tabelas são criadas no primeiro acesso.
3. Conecte um Vercel Blob privado para as selfies. O app aceita `BLOB_READ_WRITE_TOKEN` ou a configuração de OIDC do projeto com `BLOB_STORE_ID`. [Vercel Blob privado](https://vercel.com/docs/vercel-blob/private-storage) · [Autenticação do SDK](https://vercel.com/docs/vercel-blob/using-blob-sdk#authentication)
4. Defina `ADMIN_KEY` no ambiente de produção e faça um novo deploy depois de mudar as variáveis. Sem essa chave, as operações de administração ficam desativadas em produção, inclusive ao executar localmente com `npm start`. [Variáveis de ambiente da Vercel](https://vercel.com/docs/environment-variables)
5. Abra `/api/saude` no endereço publicado e confira `banco`, `bancoConfigurado`, `bancoOk`, `fotos`, `fotosConfiguradas` e `adminAtivo`. Teste um registro com imagem para verificar a leitura e a gravação das selfies. Compartilhe o link principal no grupo e abra `/dashboard` no telão.

### Diagnóstico

| Sinal em `/api/saude` | O que conferir |
| --- | --- |
| `bancoConfigurado: false` | Conexão do Neon e variáveis do ambiente publicado. |
| `bancoOk: false` | Detalhe em `erroBanco` e acesso ao Postgres. |
| `fotosConfiguradas: false` | Conexão e configuração do Vercel Blob. |
| `adminAtivo: false` | `ADMIN_KEY` no ambiente publicado. |

### Depois da festa

O cadastro informa que o nome e as selfies aparecem no telão e na linha do tempo e que os dados serão apagados alguns dias depois. A organização faz a remoção em `/admin`, pela opção **Apagar todos os dados**, confirmada com `APAGAR TUDO`. A ação remove participantes, copos e selfies do armazenamento ativo. As imagens são servidas pela própria aplicação em `/api/fotos/...`.

## Estrutura do projeto

| Caminho | Responsabilidade |
| --- | --- |
| [`src/app/`](src/app) | Páginas e API com o App Router do Next.js. |
| [`src/app/globals.css`](src/app/globals.css) | Tema escuro, tokens de cor e integração com Tailwind CSS 4. |
| [`src/components/ui/`](src/components/ui) | Componentes shadcn/ui com Base UI. A configuração fica em [`components.json`](components.json). |
| [`src/lib/cliente.ts`](src/lib/cliente.ts) | Cadastro salvo no navegador, compressão de fotos e formatação. |
| [`src/lib/db.ts`](src/lib/db.ts) e [`src/lib/fotos.ts`](src/lib/fotos.ts) | Banco e selfies em disco local ou em Neon e Vercel Blob. |
| [`src/lib/stats.ts`](src/lib/stats.ts) e [`src/lib/config.ts`](src/lib/config.ts) | Cálculos do painel, agrupamentos, limites e valores padrão. |
| [`design.md`](design.md) | Especificação mobile-first, componentes, estados e critérios de revisão. |

Beba com moderação. Se for dirigir, chame um carro.
