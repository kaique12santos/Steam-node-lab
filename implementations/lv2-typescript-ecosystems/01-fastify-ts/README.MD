# `lv2-typescript-ecosystems/01-fastify-ts`

Implementação da Steam Store API utilizando **Node.js 26 LTS**, **Fastify v5**, **TypeScript** (`strict: true`, ESM `NodeNext`), **`@sinclair/typebox`** + **`@fastify/type-provider-typebox`** e **`node:sqlite`** nativo.

## Variável Isolada (Comparação Direta com `lv1-node-js/03-fastify`)

Avaliar o impacto real de introduzir tipagem estática em TypeScript, etapa de compilação (`tsc` em Docker multi-stage) e validação tipada em runtime via TypeBox mantendo o mesmo framework (Fastify) e o mesmo runtime (`node:26-slim`).

## Resultados Oficiais (Docker `--cpus="1.0" --memory="512m"`)

- **Contrato (`01-contract-tests`):** 100% aprovado (0 erros)
- **Cenário de Carga (`02-load-benchmarks`):** `GET /games?genre=RPG&limit=20&page=1` (50 conexões, 15s)

| Métrica | Valor | Comparativo vs. `lv1/03-fastify` |
| :--- | :---: | :---: |
| **Throughput Médio** | **273.34 req/s** | -0,48% (empate técnico) |
| **Total de Requisições (15s)** | 4.100 | — |
| **Latência Média** | 181.42 ms | — |
| **Latência p50** | 157 ms | +7 ms |
| **Latência p97.5** | 347 ms | — |
| **Latência p99** | 393 ms | -197 ms |
| **Erros / Timeouts / Non-2xx** | 0 / 0 / 0 | — |

## Métricas de DX (`04-dx-metrics`)

| Métrica | Valor | Comparativo vs. `lv1/03-fastify` |
| :--- | :---: | :---: |
| **Arquivos de Código** | 6 | -1 arquivo |
| **SLOC (Linhas Efetivas)** | 538 | +173 (+47,4%) |
| **Linhas Totais** | 625 | +186 |
| **Dependências Diretas / Dev** | 3 / 2 | +2 diretas / +2 dev |
| **Pacotes no Lockfile** | 53 | +5 pacotes |
| **Arquivos de Config** | 4 | +1 (`tsconfig.json`) |

## Trade-offs Observados

- **Zero penalidade de runtime:** o TypeScript é removido no build (`tsc`) e o TypeBox gera JSON Schema padrão consumido nativamente pelo Ajv e pelo `fast-json-stringify` do Fastify, mantendo o mesmo teto de throughput do JavaScript puro.
- **Fonte única da verdade:** definir `Type.Object(...)` entrega validação de entrada, serialização rápida de saída e inferência estática no handler (`request.params`, `request.query`, `request.body`) sem duplicar schemas e tipos.
- **Custo de setup e verbosidade:** exigiu `Dockerfile` multi-stage (para não carregar `typescript` e `@types/node` na imagem final), `tsconfig.json`, extensão `.js` explícita nos imports ESM (`NodeNext`) e ~47% mais SLOC por conta das interfaces de retorno do `node:sqlite` e schemas tipados.

## Veredito

Excelente ponto de equilíbrio para APIs Node.js em produção: entrega segurança de tipos ponta a ponta e contratos rígidos com praticamente o mesmo desempenho do Fastify em JS puro, adicionando apenas 5 pacotes transitivos ao lockfile.