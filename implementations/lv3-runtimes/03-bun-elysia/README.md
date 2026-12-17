# `lv3-runtimes/03-bun-elysia`

Implementação da Steam Store API utilizando **Bun 1** (`oven/bun:1-slim`, motor **JavaScriptCore**), **ElysiaJS** (validação integrada via TypeBox `t` + compilação AOT) e **`bun:sqlite`**.

## Variável Isolada (Comparação Direta contra `lv3-runtimes/02-bun-hono`)

Avaliar se um framework desenhado exclusivamente para o Bun (ElysiaJS com compilação AOT e TypeBox embutido) supera um micro-framework agnóstico de runtime (Hono + Zod) no mesmo motor JavaScriptCore e mesmo driver `bun:sqlite`.

## Resultados Oficiais (Docker `--cpus="1.0" --memory="512m"`)

- **Contrato (`01-contract-tests`):** 100% aprovado (0 erros)
- **Cenário de Carga (`02-load-benchmarks`):** `GET /games?genre=RPG&limit=20&page=1` (50 conexões, 15s)

| Métrica | Valor | Comparativo vs. `lv3/02-bun-hono` |
| :--- | :---: | :---: |
| **Throughput Médio** | **203.47 req/s** | -35,99% |
| **Total de Requisições (15s)** | 3.052 | -1.716 reqs |
| **Latência Média** | 244.35 ms | +85,51 ms |
| **Latência p50** | 185 ms | +48 ms |
| **Latência p97.5** | 872 ms | +501 ms |
| **Latência p99** | 1.115 ms | +544 ms |
| **Latência Máxima** | 1.431 ms | +545 ms |
| **Erros / Timeouts / Non-2xx** | 0 / 0 / 0 | — |

## Perfil de Recursos (`03-resource-profiler`)

| Métrica | Valor | Comparativo vs. `lv3/02-bun-hono` |
| :--- | :---: | :---: |
| **Cold Start** | 1.365 ms | +248 ms |
| **RAM em Repouso (Idle)** | 11.57 MB | +4,82 MB (1,71x) |
| **RAM Média sob Carga** | 16.48 MB | +7,41 MB (1,82x) |
| **RAM Pico sob Carga** | 18.10 MB | +8,16 MB (1,82x) |
| **Tamanho da Imagem Docker** | 281.8 MB | +0,1 MB (empate) |

## Métricas de DX (`04-dx-metrics`)

| Métrica | Valor | Comparativo vs. `lv3/02-bun-hono` |
| :--- | :---: | :---: |
| **Arquivos de Código** | 6 | -1 arquivo |
| **SLOC (Linhas Efetivas)** | 408 | +11 (+2,8%) |
| **Linhas Totais** | 473 | -15 |
| **Dependências Diretas / Dev** | 1 / 0 | -1 direta (`t` já vem embutido) |
| **Pacotes no Lockfile** | 17 | +15 (8,5x maior) |
| **Arquivos de Config** | 3 | Igual |

## Trade-offs Observados

- **Picos altos, média instável sob I/O:** o Elysia chegou a bater `321 req/s` no melhor segundo (mesmo patamar do `02-bun-hono`), mas sofreu quedas até `28 req/s` (`stddev: 83.14`) sob 50 conexões e 1 vCPU com validação de query (`t.Numeric`) + SQLite, derrubando a média para `203.47 req/s`.
- **Mais pesado que Hono dentro do Bun:** embora continue bem abaixo das stacks Node em memória (`18.10 MB` vs. `31.86 MB` do `node:http`), consumiu quase o dobro da RAM do `02-bun-hono` (`9.94 MB`) e puxou 17 pacotes transitivos.
- **Gotchas de compilação AOT:** o uso de `t.Numeric()` em parâmetros de rota gerou erro `500` interno nos testes de contrato, exigindo troca para `t.String({ pattern: '^[1-9]\\d*$' })`, além de `onError` global para converter erros de validação de `422` (padrão Elysia) para `400` (contrato OpenAPI).
- **Acoplamento ao runtime:** diferentemente do Hono, o código Elysia fica preso ao ecossistema Bun.

## Veredito de Produção

Entrega uma DX atraente de "tudo em um" (roteamento + validação + tipagem end-to-end com 1 única dependência direta), mas nos testes sob carga real com banco de dados e limite de 1 vCPU o `02-bun-hono` se mostrou superior em throughput, estabilidade de latência, RAM, árvore de dependências e portabilidade entre runtimes.
