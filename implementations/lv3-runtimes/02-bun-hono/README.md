# `lv3-runtimes/02-bun-hono`

Implementação da Steam Store API utilizando **Bun 1** (`oven/bun:1-slim`, motor **JavaScriptCore**), **Hono v4**, **Zod** e **`bun:sqlite`**, reutilizando **100% do código de rotas e validação** (`src/app.ts` e `src/routes/*`) do `lv2-typescript-ecosystems/02-hono-ts`.

## Variável Isolada (Comparação Direta contra `lv2-typescript-ecosystems/02-hono-ts`)

Isolar exclusivamente o **runtime e o driver SQLite** (**Node 26 V8 + `@hono/node-server` + `node:sqlite`** -> **Bun 1 JSC + `Bun.serve` + `bun:sqlite`**) mantendo intactas as rotas Hono, os schemas Zod e as queries SQL.

## Resultados Oficiais (Docker `--cpus="1.0" --memory="512m"`)

- **Contrato (`01-contract-tests`):** 100% aprovado (0 erros)
- **Cenário de Carga (`02-load-benchmarks`):** `GET /games?genre=RPG&limit=20&page=1` (50 conexões, 15s)

| Métrica | Valor | Comparativo vs. `lv2/02-hono-ts` (Node 26) |
| :--- | :---: | :---: |
| **Throughput Médio** | **317.87 req/s** | +11,64% (novo recorde geral) |
| **Total de Requisições (15s)** | 4.768 | +497 reqs |
| **Latência Média** | 158.84 ms | -15,62 ms |
| **Latência p50** | **137 ms** | -15 ms (menor do lab) |
| **Latência p97.5** | 371 ms | +53 ms |
| **Latência p99** | 571 ms | +100 ms |
| **Latência Máxima** | 886 ms | -2.447 ms (sem spikes de 3s) |
| **Erros / Timeouts / Non-2xx** | 0 / 0 / 0 | — |

## Perfil de Recursos (`03-resource-profiler`)

| Métrica | Valor | Comparativo vs. `lv2/02-hono-ts` (Node 26) |
| :--- | :---: | :---: |
| **Cold Start** | **1.117 ms** | -56 ms (menor do lab) |
| **RAM em Repouso (Idle)** | **6.75 MB** | 3,46x menor |
| **RAM Média sob Carga** | **9.07 MB** | 3,41x menor |
| **RAM Pico sob Carga** | **9.94 MB** | 3,46x menor (-71,1%) |
| **Tamanho da Imagem Docker** | **281.7 MB** | -86,0 MB (-23,4%) |

## Métricas de DX (`04-dx-metrics`)

| Métrica | Valor | Comparativo vs. `lv2/02-hono-ts` (Node 26) |
| :--- | :---: | :---: |
| **Arquivos de Código** | 7 | Igual (rotas 100% reaproveitadas) |
| **SLOC (Linhas Efetivas)** | 397 | -8 linhas |
| **Linhas Totais** | 488 | -6 linhas |
| **Dependências Diretas / Dev** | 2 / 0 | -1 direta (`@hono/node-server`) / -2 dev (`typescript`, `@types/node`) |
| **Pacotes no Lockfile** | 2 | -4 pacotes (zero transitivos) |
| **Arquivos de Config** | 3 | -1 (`tsconfig.json` dispensado) |

## Trade-offs Observados

- **Portabilidade real comprovada:** bastou trocar `src/db.ts`, `src/server.ts`, `package.json` e `Dockerfile` para migrar toda a API do Node 26 para o Bun 1 sem alterar uma linha de regra de negócio.
- **Fim da camada de adaptação:** no Node, o `@hono/node-server` precisa converter `IncomingMessage`/`ServerResponse` para `Request`/`Response` Web Standard; no Bun, `Bun.serve` já fala Web Standards nativamente, eliminando o overhead de tradução.
- **Eficiência absurda de infraestrutura:** mesmo com framework + Zod, o pico de RAM ficou abaixo de **10 MB** (contra `34.43 MB` no Node Hono e `60.32 MB` no NestJS), com imagem 86 MB menor e sem etapa de transpilação `tsc`.
- **Único ponto de atenção:** o `p99` (`571 ms`) ficou um pouco acima do `01-bun-native` (`324 ms`) e do `02-hono-ts` (`471 ms`), embora com `max` muito mais controlado (`886 ms` vs. `3.333 ms` no Node).

## Veredito de Produção

Melhor equilíbrio geral do laboratório até aqui: combina o código mais limpo e portável (Hono + Zod + Web Standards), apenas 2 pacotes instalados, menos de 10 MB de RAM sob carga e o maior throughput da matriz.
