// Gerado por scripts/gerar-arquivo-testes.mjs a partir do backup do feed de produção
// (testes feitos antes da festa). Não edite à mão: rode o script de novo.
import type { ItemFeed } from "./stats";
import type { TipoReacao } from "./types";

type CopoArquivado = Omit<Extract<ItemFeed, { tipo: "copo" }>, "contagens"> & {
  contagens: Partial<Record<TipoReacao, number>>;
};

export const ARQUIVO_TESTES: CopoArquivado[] = [
  {
    "tipo": "copo",
    "id": "fb0e0d64769c01042483ae1b654331eb2187fce76d645f51a4eb9acc9c29889e",
    "participanteId": "d99d492a-c297-4ccb-935d-293d884e9abc",
    "nome": "M. Rosa",
    "area": "TDByMercado",
    "avatar": "/arquivo-testes/1797627539456-2e516f9c-67ac-48fa-83c8-91e0e2d8517e.jpg",
    "n": 1,
    "foto": "/arquivo-testes/1797627539456-2e516f9c-67ac-48fa-83c8-91e0e2d8517e.jpg",
    "legenda": "Saúde!",
    "criadoEm": "2026-12-18T20:59:00.560Z",
    "contagens": {
      "saude": 0,
      "gelada": 0,
      "fogo": 0,
      "coroa": 0,
      "risada": 0,
      "sino": 0,
      "amei": 0
    },
    "minhasReacoes": [],
    "comentarios": []
  },
  {
    "tipo": "copo",
    "id": "62a74e62a05b52eb6eafdb0575b4ef13fa1f3c2b15a4398a7cbe7de7fa434db9",
    "participanteId": "3cb3f07b-06ec-402f-af9c-9cdac21a9221",
    "nome": "Soutes",
    "area": "BI",
    "avatar": "/arquivo-testes/1797626563505-2a039c73-7877-4a48-882b-40ecd0408827.jpg",
    "n": 1,
    "foto": "/arquivo-testes/1797626563505-2a039c73-7877-4a48-882b-40ecd0408827.jpg",
    "legenda": null,
    "criadoEm": "2026-12-18T20:42:44.686Z",
    "contagens": {
      "saude": 0,
      "gelada": 1,
      "fogo": 0,
      "coroa": 0,
      "risada": 0,
      "sino": 0,
      "amei": 0
    },
    "minhasReacoes": [],
    "comentarios": []
  },
  {
    "tipo": "copo",
    "id": "ffc27fb33649586c5b61c9ae3f99360f7f0e48f1abe716c407a3c373cf970d6f",
    "participanteId": "3ff8a1ca-bc14-4844-bf89-2fe2d609e2f4",
    "nome": "Gragas",
    "area": "Faz tudo",
    "avatar": "/arquivo-testes/1797611499328-fa2d2651-3b29-4ac6-ad21-ee8ee7fc8f9c.jpg",
    "n": 1,
    "foto": "/arquivo-testes/1797611499328-fa2d2651-3b29-4ac6-ad21-ee8ee7fc8f9c.jpg",
    "legenda": "Cadê o líder?",
    "criadoEm": "2026-12-18T16:31:40.275Z",
    "contagens": {
      "saude": 0,
      "gelada": 0,
      "fogo": 1,
      "coroa": 0,
      "risada": 0,
      "sino": 0,
      "amei": 0
    },
    "minhasReacoes": [],
    "comentarios": [
      {
        "id": "af6d3dda-63ab-4739-91a6-8ba6f254aa05",
        "participanteId": "d99d492a-c297-4ccb-935d-293d884e9abc",
        "nome": "M. Rosa",
        "area": "TDByMercado",
        "avatar": "/arquivo-testes/1797627539456-2e516f9c-67ac-48fa-83c8-91e0e2d8517e.jpg",
        "texto": "Faz nada",
        "criadoEm": "2026-12-18T17:16:03.323Z"
      }
    ]
  },
  {
    "tipo": "copo",
    "id": "423f973966e72bc34c388538c02af21186b7347b46bdbc6db3ff9171e646c3d9",
    "participanteId": "49bdc93c-1431-4d66-af9b-187681cb1ff0",
    "nome": "Math",
    "area": "BI",
    "avatar": "/arquivo-testes/1797606472342-b3d92bf5-d3a4-47ae-a566-9de20fb9c9f7.jpg",
    "n": 1,
    "foto": "/arquivo-testes/1797606472342-b3d92bf5-d3a4-47ae-a566-9de20fb9c9f7.jpg",
    "legenda": null,
    "criadoEm": "2026-12-18T15:07:52.941Z",
    "contagens": {
      "saude": 0,
      "gelada": 0,
      "fogo": 0,
      "coroa": 0,
      "risada": 0,
      "sino": 1,
      "amei": 0
    },
    "minhasReacoes": [],
    "comentarios": []
  },
  {
    "tipo": "copo",
    "id": "bc0952b2b8cb479c581ab072d764e107e7e7971a8f06112595ace561222d7df1",
    "participanteId": "344395a8-9977-479f-b661-743593ec2bc9",
    "nome": "Matheus Rosa",
    "area": "Tecnologia",
    "avatar": "/arquivo-testes/1797604686702-267c28ea-8087-462c-ac8d-a0a30b7fac8d.jpg",
    "n": 2,
    "foto": "/arquivo-testes/1797604686702-267c28ea-8087-462c-ac8d-a0a30b7fac8d.jpg",
    "legenda": "Mais uma!",
    "criadoEm": "2026-12-18T14:38:07.631Z",
    "contagens": {
      "saude": 0,
      "gelada": 1,
      "fogo": 0,
      "coroa": 2,
      "risada": 0,
      "sino": 0,
      "amei": 0
    },
    "minhasReacoes": [],
    "comentarios": []
  },
  {
    "tipo": "copo",
    "id": "60473918cea797e7dab26bd5fbac7900c772c3b29e6c746161a166e218eff596",
    "participanteId": "344395a8-9977-479f-b661-743593ec2bc9",
    "nome": "Matheus Rosa",
    "area": "Tecnologia",
    "avatar": "/arquivo-testes/1797604686702-267c28ea-8087-462c-ac8d-a0a30b7fac8d.jpg",
    "n": 1,
    "foto": "/arquivo-testes/1797602303003-5b020ae9-0bca-45b2-af62-388ce2599fcf.jpg",
    "legenda": "Mais uma!",
    "criadoEm": "2026-12-18T13:58:23.851Z",
    "contagens": {
      "saude": 0,
      "gelada": 1,
      "fogo": 0,
      "coroa": 0,
      "risada": 0,
      "sino": 0,
      "amei": 0
    },
    "minhasReacoes": [],
    "comentarios": []
  },
  {
    "tipo": "copo",
    "id": "7b9f234ad011628e59500c269fa2807e4fad70a074d499042de5a141b1450e2c",
    "participanteId": "324c4814-940c-4778-9c40-f3a6fb14d4d6",
    "nome": "Heber",
    "area": "BI",
    "avatar": "/arquivo-testes/1797600907676-55c1d9be-a7f3-4da7-88b4-9ef1da194a56.jpg",
    "n": 1,
    "foto": "/arquivo-testes/1797600907676-55c1d9be-a7f3-4da7-88b4-9ef1da194a56.jpg",
    "legenda": null,
    "criadoEm": "2026-12-18T13:35:08.392Z",
    "contagens": {
      "saude": 1,
      "gelada": 0,
      "fogo": 0,
      "coroa": 0,
      "risada": 0,
      "sino": 0,
      "amei": 0
    },
    "minhasReacoes": [],
    "comentarios": [
      {
        "id": "0d9011c9-5afb-4be0-b722-8301cf423e6b",
        "participanteId": "324c4814-940c-4778-9c40-f3a6fb14d4d6",
        "nome": "Heber",
        "area": "BI",
        "avatar": "/arquivo-testes/1797600907676-55c1d9be-a7f3-4da7-88b4-9ef1da194a56.jpg",
        "texto": "Nossa cruz credo",
        "criadoEm": "2026-12-18T13:35:44.493Z"
      }
    ]
  },
  {
    "tipo": "copo",
    "id": "b6de64607432b856840316ecd623ec270df75266edf0e4d4c219e3ad0740249c",
    "participanteId": "1799b43d-f19d-4618-a5ce-a25ea49df947",
    "nome": "Billy the COO",
    "area": "Operacoes",
    "avatar": "/arquivo-testes/1797595589620-0b8e0064-ac33-4d64-a085-2c1eae578d21.jpg",
    "n": 1,
    "foto": "/arquivo-testes/1797596254241-895c7a22-6ec3-4bd5-9f39-bcbff4052226.jpg",
    "legenda": "Primeira água quente do dia",
    "criadoEm": "2026-12-18T12:17:35.294Z",
    "contagens": {
      "saude": 0,
      "gelada": 1,
      "fogo": 0,
      "coroa": 0,
      "risada": 0,
      "sino": 0,
      "amei": 0
    },
    "minhasReacoes": [],
    "comentarios": []
  },
  {
    "tipo": "copo",
    "id": "a2c73a88-7e74-4b91-9d11-f6054253bca3",
    "participanteId": "169efcd7-eed2-48a5-b0e5-5091bf5bbd2c",
    "nome": "Matheus Rosa",
    "area": "BI",
    "avatar": "/arquivo-testes/1797563575741-8a0aa6e0-e9c5-4861-9422-c6877523ff08.jpg",
    "n": 1,
    "foto": "/arquivo-testes/1797563575741-8a0aa6e0-e9c5-4861-9422-c6877523ff08.jpg",
    "legenda": "Trincando!",
    "criadoEm": "2026-12-18T03:12:56.359Z",
    "contagens": {
      "saude": 0,
      "gelada": 1,
      "fogo": 0,
      "coroa": 0,
      "risada": 1,
      "sino": 0,
      "amei": 0
    },
    "minhasReacoes": [],
    "comentarios": [
      {
        "id": "1207ad9a-9d57-4522-8447-834050929571",
        "participanteId": "169efcd7-eed2-48a5-b0e5-5091bf5bbd2c",
        "nome": "Matheus Rosa",
        "area": "BI",
        "avatar": "/arquivo-testes/1797563575741-8a0aa6e0-e9c5-4861-9422-c6877523ff08.jpg",
        "texto": "Top",
        "criadoEm": "2026-12-18T03:13:28.029Z"
      }
    ]
  },
  {
    "tipo": "copo",
    "id": "7e927d2a-68c5-4174-bb23-09dd60fbcd89",
    "participanteId": "d6a3d29c-c1b1-4ce6-84fd-8331d3a51b08",
    "nome": "Luiz",
    "area": "Tecnologia",
    "avatar": "/arquivo-testes/1797537617412-37db6d18-b34b-48a7-8e8d-5eed7734c2e2.jpg",
    "n": 1,
    "foto": "/arquivo-testes/1797537617412-37db6d18-b34b-48a7-8e8d-5eed7734c2e2.jpg",
    "legenda": null,
    "criadoEm": "2026-12-17T20:00:18.245Z",
    "contagens": {
      "saude": 0,
      "gelada": 0,
      "fogo": 0,
      "coroa": 0,
      "risada": 0,
      "sino": 0,
      "amei": 0
    },
    "minhasReacoes": [],
    "comentarios": []
  }
];
