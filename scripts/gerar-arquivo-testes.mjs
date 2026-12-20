// Gera o arquivo fixo do feed de testes a partir do backup de produção.
//
// Entrada:  backup-producao/feed.json e backup-producao/fotos/ (fora do git)
// Saída:    public/arquivo-testes/*.jpg (fotos reduzidas para 1080 px)
//           src/lib/arquivo-testes.ts (posts, reações e comentários)
//
// Uso: node scripts/gerar-arquivo-testes.mjs
import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const raiz = process.cwd();
const backup = path.join(raiz, "backup-producao");
const destinoFotos = path.join(raiz, "public", "arquivo-testes");
const destinoDados = path.join(raiz, "src", "lib", "arquivo-testes.ts");

const feed = JSON.parse(await fs.readFile(path.join(backup, "feed.json"), "utf8"));
await fs.rm(destinoFotos, { recursive: true, force: true });
await fs.mkdir(destinoFotos, { recursive: true });

const IGNORAR = new Set(["Teste Claude"]);
const convertidas = new Map();
async function foto(url) {
  if (!url) return null;
  const nome = path.basename(url.split("?")[0]);
  if (!convertidas.has(nome)) {
    await sharp(path.join(backup, "fotos", nome))
      .rotate()
      .resize({ width: 1080, height: 1440, fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: 80, mozjpeg: true })
      .toFile(path.join(destinoFotos, nome));
    convertidas.set(nome, `/arquivo-testes/${nome}`);
  }
  return convertidas.get(nome);
}

const itens = [];
for (const item of feed.itens) {
  if (item.tipo !== "copo") continue;
  // A conta "Teste Claude" foi um teste automático com imagem de câmera falsa: fica só no backup.
  if (IGNORAR.has(item.nome)) continue;
  itens.push({
    tipo: "copo",
    id: item.id,
    participanteId: item.participanteId,
    nome: item.nome,
    area: item.area,
    avatar: await foto(item.avatar),
    n: item.n,
    foto: await foto(item.foto),
    legenda: item.legenda ?? null,
    criadoEm: item.criadoEm,
    contagens: item.contagens ?? {},
    minhasReacoes: [],
    comentarios: await Promise.all(
      (item.comentarios ?? []).map(async (c) => ({ ...c, avatar: await foto(c.avatar) })),
    ),
  });
}
itens.sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));

const conteudo = `// Gerado por scripts/gerar-arquivo-testes.mjs a partir do backup do feed de produção
// (testes feitos antes da festa). Não edite à mão: rode o script de novo.
import type { ItemFeed } from "./stats";
import type { TipoReacao } from "./types";

type CopoArquivado = Omit<Extract<ItemFeed, { tipo: "copo" }>, "contagens"> & {
  contagens: Partial<Record<TipoReacao, number>>;
};

export const ARQUIVO_TESTES: CopoArquivado[] = ${JSON.stringify(itens, null, 2)};
`;
await fs.writeFile(destinoDados, conteudo);
console.log(`${itens.length} posts e ${convertidas.size} fotos no arquivo de testes.`);
