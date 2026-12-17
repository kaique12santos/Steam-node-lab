# `lv3-runtimes/01-bun-native`

Implementação da Steam Store API utilizando **Bun 1** (`oven/bun:1-slim`, motor **JavaScriptCore**), **`Bun.serve`** nativo, **`bun:sqlite`** e **TypeScript** executado diretamente sem etapa de transpilação nem dependências externas.

## Variável Isolada (Duelo Direto contra `lv1-node-js/01-node-http`)

Trocar o runtime e o driver nativo de SQLite (**V8 + `node:http` + `node:sqlite`** -> **JavaScriptCore + `Bun.serve` + `bun:sqlite`**), mantendo a mesma abordagem sem frameworks externos para medir o novo teto físico da matriz.

## Resultados Oficiais (Docker `--cpus="1.0" --memory="512m"`)

- **Contrato (`01-contract-tests`):** 100% aprovado (0 erros)
- **Cenário de Carga (`02-load-benchmarks`):** `GET /games?genre=RPG&limit=20&page=1` (50 conexões, 15s)

| Métrica | Valor | Comparativo vs. `lv1/01-node-http` |
| :--- | :---: | :---: |
| **Throughput Médio** | **308.74 req/s** | +6,51% (novo recorde) |
| **Total de Requisições (15s)** | 4.631 | — |
| **Latência Média** | 163.87 ms | — |
| **Latência p50** | 152 ms | +1 ms |
| **Latência p97.5** | 295 ms | — |
| **Latência p99** | 324 ms | -65 ms (-16,7%) |
| **Latência Máxima** | 491 ms | Cauda estável, sem spikes |
| **Erros / Timeouts / Non-2xx** | 0 / 0 / 0 | — |

## Perfil de Recursos (`03-resource-profiler`)

| Métrica | Valor | Comparativo vs. `lv1/01-node-http` |
| :--- | :---: | :---: |
| **Cold Start** | 5.211 ms* | +3.790 ms *(ruído de startup do container/bind-mount no Docker Desktop)* |
| **RAM em Repouso (Idle)** | **3.87 MB** | 4,9x menor |
| **RAM Média sob Carga** | **5.31 MB** | 5,0x menor |
| **RAM Pico sob Carga** | **6.01 MB** | 5,3x menor (-81,1%) |
| **Tamanho da Imagem Docker** | **270.4 MB** | -80,6 MB (-23,0%) |

## Métricas de DX (`04-dx-metrics`)

| Métrica | Valor | Comparativo vs. `lv1/01-node-http` |
| :--- | :---: | :---: |
| **Arquivos de Código** | 7 | -1 arquivo |
| **SLOC (Linhas Efetivas)** | 403 | +52 (+14,8%, inclui tipagem TS) |
| **Linhas Totais** | 489 | +62 |
| **Dependências Diretas / Dev** | 0 / 0 | Igual (zero deps) |
| **Pacotes no Lockfile** | 0 | Igual |
| **Arquivos de Config** | 3 | +1 (`.dockerignore`) |

## Trade-offs Observados

- **Eficiência extrema de memória:** o motor JavaScriptCore + `bun:sqlite` operou sob 50 conexões simultâneas consumindo apenas **6.01 MB** de pico — menos de um quinto do `node:http` puro e um décimo do NestJS.
- **TypeScript zero-config:** sem `tsconfig.json`, sem `tsc`, sem `Dockerfile` multi-stage e com `0` pacotes no `node_modules`, reduzindo drasticamente o atrito de setup em comparação ao Level 2.
- **Teto de I/O compartilhado:** como o gargalo principal do ambiente local é o I/O do SQLite em bind-mount no Docker Desktop, o ganho em RPS (+6,5%) é moderado, mas a estabilidade na cauda (`p99` 324ms, `max` 491ms) foi a melhor de todo o laboratório.
- **Roteamento manual continua custoso:** assim como no `01-node-http`, escrever roteamento e parsing na mão mantém o código mais verboso e sujeito a erro do que usar um micro-framework como Hono ou Elysia.

## Veredito de Produção

Excelente demonstrador de eficiência de runtime (especialmente para containers de baixíssima memória e alta densidade), mas em produção raramente compensa manter roteamento manual — o próximo passo natural (`02-bun-hono` e `03-bun-elysia`) preserva a base do Bun eliminando o boilerplate HTTP.
