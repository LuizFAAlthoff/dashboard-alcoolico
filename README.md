# Dashboard Alcoólico 🍺

Business Intelligence aplicado à confraternização: um dashboard ao vivo do consumo de cerveja da festa.
Cada pessoa escaneia um QR code, se cadastra com nome e área, e a cada copo tira uma selfie pelo celular.
No fim da festa, a linha do tempo mostra a "evolução facial" de cada um, copo a copo.

## Status atual (17/12/2026)

- ✅ Código completo e testado localmente: cadastro, registro de copo com selfie, dashboard, linha do tempo, QR e admin.
- ✅ Deploy na Vercel feito, com o **Postgres (Neon) conectado e funcionando**.
- ✅ Blob privado conectado e testado em produção (projeto no time **LuluDev** da Vercel).
- ❌ **Falta definir `ADMIN_KEY`**. Sem ela, o `/admin` fica desligado em produção.

### Próximos passos (no painel da Vercel)

1. Projeto (time **LuluDev**) → **Settings → Environment Variables** → criar `ADMIN_KEY` com uma senha.
2. **Deployments** → **Redeploy** do último deploy.
3. Abrir `/api/saude`: `adminAtivo` deve aparecer como `true`.
4. Testar no celular: abrir o site, se cadastrar, registrar um copo com selfie e ver aparecer no `/dashboard`.
5. Imprimir o cartaz em `/qr`. No telão, abrir `/dashboard`.
6. Antes da festa, entrar no `/admin` e apagar os dados de teste, incluindo o participante "Teste Claude" (**Apagar todos os dados**). Ajustar também o tamanho do copo e o estoque.

## Páginas

| Rota | Para quê |
|---|---|
| `/` | **Cadastro** (destino do QR code): nome, área/time e aceite do aviso de uso das fotos. O cadastro fica salvo no celular (localStorage, sem login); quem já está cadastrado é levado direto para o `/dashboard`. |
| `/dashboard` | Dashboard do telão: KPIs, consumo acumulado, previsão de fim do estoque, rankings por pessoa e por área, feed dos últimos copos e QR code de entrada. Atualiza a cada 5 s. No celular de quem está cadastrado, aparece o botão flutuante "Peguei mais uma!". |
| `/copo` | Abre a câmera frontal, reduz a foto no celular (~900 px, JPEG) e registra o copo. Intervalo mínimo de 45 s entre copos. |
| `/linha-do-tempo` | Selfies de cada pessoa em ordem. Tem um **modo apresentação** em tela cheia (← → navegam, espaço pausa, Esc sai). |
| `/qr` | Cartaz com QR code para imprimir e colar perto do barril. |
| `/admin` | Ajustar o tamanho do copo e o estoque total (usados nos litros e na previsão), apagar copos indevidos e **apagar tudo** depois da festa. |

O endereço antigo `/entrar` redireciona para `/`.

## Rodando localmente

```bash
npm install
npm run dev
```

As variáveis de ambiente estão documentadas em [`.env.example`](.env.example). Copie esse arquivo para `.env.local` e preencha.
O jeito mais fácil de pegar os valores reais é `npx vercel link` (time **LuluDev**) seguido de `npx vercel env pull .env.local`.

Sem variáveis de ambiente, os dados ficam em `.data/` (um `db.json` e a pasta de fotos), que fica fora do Git.
A senha do `/admin` em desenvolvimento é `cerveja`.

Para testar pelo celular na mesma rede Wi-Fi, acesse `http://<ip-do-computador>:3000`.
A câmera só abre direto em HTTPS ou `localhost`. Em HTTP pela rede, o celular oferece a galeria/câmera normalmente pelo seletor de arquivo.

## Publicando na Vercel

1. Importe o repositório na Vercel (framework: Next.js, sem configuração extra).
2. Em **Storage**, crie e conecte ao projeto:
   - um banco **Postgres (Neon)**, que define `DATABASE_URL`; as tabelas são criadas sozinhas no primeiro acesso;
   - um **Blob store com acesso privado**, que define `BLOB_READ_WRITE_TOKEN`. As fotos são servidas pela rota `/api/fotos/...`, então não ficam públicas no Blob.
3. Em **Environment Variables**, defina `ADMIN_KEY` com uma senha para o `/admin`. Sem ela, o admin fica desativado em produção.
4. Faça o deploy, abra `/qr` e imprima o cartaz. No telão, abra `/dashboard`.

### Algo deu errado?

Abra `/api/saude` no site publicado. Ele mostra se o banco e as fotos estão configurados (sem expor segredos):
`"bancoConfigurado": false` indica que falta conectar o Postgres, e `"fotosConfiguradas": false` indica que falta o Blob.
Depois de conectar algo em **Storage**, faça **Redeploy** para o projeto pegar as variáveis novas.
O Blob pode ser privado (recomendado) ou público: o app detecta qual e se adapta.

## Depois da festa

As selfies são dados pessoais. O cadastro avisa que tudo será apagado alguns dias depois. Para cumprir isso,
use **Apagar todos os dados** no `/admin`, que remove participantes, copos e fotos do banco e do Blob.

## Estrutura

- `src/lib/db.ts`: camada de dados (Postgres/Neon ou arquivo JSON local)
- `src/lib/fotos.ts`: armazenamento das selfies (Vercel Blob privado ou disco local)
- `src/lib/stats.ts`: cálculo dos KPIs, rankings, série temporal e linha do tempo
- `src/lib/config.ts`: valores padrão (copo de 300 ml, estoque de 100 L, intervalo entre copos)
- `src/app/api/*`: rotas de API usadas pelas páginas

Beba com moderação. Se for dirigir, chame um carro. 🚕
