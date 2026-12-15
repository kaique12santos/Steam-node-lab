# `lv2-typescript-ecosystems/02-hono-ts`

Implementação da Steam Store API utilizando **Node.js 26 LTS**, **Hono v4** (`@hono/node-server`), **TypeScript** (`strict: true`, ESM `NodeNext`), **Zod** para validação em runtime e **`node:sqlite`** nativo.

## Variável Isolada

Avaliar o custo e a ergonomia de um framework moderno baseado em **Web Standards (`Request`/`Response`)** rodando sobre Node.js, preparando uma base de código agnóstica de runtime (`src/app.ts`) para comparação direta no Level 3 (`02-bun-hono` e `04-deno-hono`).

## Resultados Oficiais (Docker `--cpus="1.0" --memory="512m"`)

- **Contrato (`01-contract-tests`):** 100% aprovado (0 erros)
- **Cenário de Carga (`02-load-benchmarks`):** `GET /games?genre=RPG&limit=20&page=1` (50 conexões, 15s)

| Métrica | Valor | Comparativo vs. `lv2/01-fastify-ts` |
| :--- | :---: | :---: |
| **Throughput Médio** | **284.74 req/s** | +4,17% |
| **Total de Requisições (15s)** | 4.271 | +171 reqs |
| **Latência Média** | 174.46 ms | -6,96 ms |
| **Latência p50** | 152 ms | -5 ms |
| **Latência p97.5** | 318 ms | -29 ms |
| **Latência p99** | 471 ms | +78 ms |
| **Erros / Timeouts / Non-2xx** | 0 / 0 / 0 | — |

## Métricas de DX (`04-dx-metrics`)

| Métrica | Valor | Comparativo vs. `lv2/01-fastify-ts` |
| :--- | :---: | :---: |
| **Arquivos de Código** | 7 | +1 arquivo (`app.ts` separado de `server.ts`) |
| **SLOC (Linhas Efetivas)** | 405 | -133 (-24,7%) |
| **Linhas Totais** | 494 | -131 |
| **Dependências Diretas / Dev** | 3 / 2 | Igual |
| **Pacotes no Lockfile** | 6 | -47 (-88,7%) |
| **Arquivos de Config** | 4 | Igual (`tsconfig.json`, `Dockerfile`, `.dockerignore`, `package.json`) |

## Trade-offs Observados

- **Árvore de dependências minimalista:** Hono e Zod têm zero dependências transitivas pesadas — o lockfile inteiro fecha em apenas **6 pacotes**, reduzindo drasticamente superfície de ataque e tempo de build da imagem Docker.
- **Performance próxima do metal:** mesmo passando pelo adaptador `@hono/node-server` (traduzindo `IncomingMessage` para `Request` Web Standard), superou Fastify JS/TS em throughput e ficou a 1,77% do `node:http` puro.
- **Código mais enxuto que JSON Schema:** com Zod, não foi necessário declarar schemas de resposta (`response: { 200: ... }`) em todas as rotas, cortando ~25% de SLOC em relação ao `01-fastify-ts` — em troca de não ter serialização pré-compilada (`fast-json-stringify`) nem validação automática de saída.
- **Portabilidade real:** isolar `src/app.ts` de `src/server.ts` deixa a aplicação pronta para rodar em Bun, Deno ou Cloudflare Workers alterando apenas o bootstrap e o driver de banco.

## Veredito de Produção

Excelente escolha para APIs TypeScript modernas, serverless/edge ou times que valorizam simplicidade, baixo acoplamento a runtime e árvore de dependências ultraleve sem abrir mão de performance.