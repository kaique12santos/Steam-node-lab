# Ficha Técnica — `01-nextjs-route-handlers` (Level 4.1)

## Stack & Runtime
- **Runtime:** Node.js 26 LTS (`node:26-slim` / V8)
- **Linguagem:** TypeScript (build `next build` com `output: 'standalone'`)
- **Meta-framework:** Next.js 16 (App Router / Route Handlers)
- **Banco de Dados / Driver:** SQLite via `node:sqlite` (`DatabaseSync` nativo, modo WAL, inicialização lazy)
- **Dependências diretas:** `next`, `react`, `react-dom` (`devDeps`: `typescript`, `@types/node`, `@types/react`)

## Métricas Obtidas
*Cenário: `GET /games?genre=RPG&limit=20&page=1` | 50 conexões simultâneas | 15s | Docker `1 vCPU / 512MB RAM`.*

| Métrica | Valor |
| :--- | :--- |
| **Throughput (RPS médio)** | 94.80 req/s |
| **Pico de Throughput** | 175 req/s |
| **Total de requisições (15s)** | 1.422 (`200 OK`) + **9 timeouts** (9 erros) |
| **Latência média** | 452.04 ms (stddev: 771.79 ms) |
| **Latência p50** | 288 ms |
| **Latência p97.5** | 1.710 ms |
| **Latência p99** | 4.302 ms |
| **Latência máxima** | 9.607 ms |
| **Cold Start** | 2.733 ms |
| **RAM RSS (Repouso)** | 47.61 MB |
| **RAM RSS (Carga Média / Pico)** | 60.45 MB / 69.38 MB |
| **Tamanho da Imagem Docker** | 388.2 MB |
| **Arquivos (`src/`) / SLOC** | 12 arquivos / 447 SLOC (553 linhas totais) |
| **Dependências / Pacotes (Lock)** | 3 diretas + 3 dev / 71 pacotes |
| **Arquivos de Config** | 5 (`.dockerignore`, `Dockerfile`, `next.config.mjs`, `package.json`, `tsconfig.json`) |

## Trade-offs Observados na Prática
- **Onde brilhou:**
  - **Coesão fullstack (BFF):** ideal quando o frontend já está em Next.js e você quer co-localizar endpoints leves, autenticação ou chamadas a serviços internos no mesmo repositório e deploy, sem subir outro serviço HTTP.
  - **File-based routing previsível:** cada segmento da API mapeia diretamente para uma pasta (`src/app/users/[id]/checkout/route.ts`), facilitando localizar rotas em projetos grandes.
- **Onde doeu:**
  - **Overhead severo sob carga:** usando o mesmo Node 26 + `node:sqlite` do Level 1, o throughput caiu ~65% frente ao Fastify/node:http e foi a única stack a registrar **timeouts (9)** sob 50 conexões simultâneas em 1 vCPU, com latência de cauda chegando a 9,6s.
  - **Peso estrutural e bootstrap:** maior imagem Docker (388,2 MB mesmo em modo `standalone`), maior Cold Start (2,73s) e maior consumo de RAM (~69 MB no pico).
  - **Fricção para API pura:** obriga carregar `react` e `react-dom`, exige `export const dynamic = 'force-dynamic'` e `runtime = 'nodejs'` em cada arquivo, `await context.params` nas rotas dinâmicas e inicialização *lazy* do SQLite para o `next build` não falhar tentando abrir o banco em build-time.

## Veredito Técnico
O Next.js Route Handlers funciona bem como **BFF (Backend-for-Frontend)** acoplado a uma aplicação React/Next existente, mas impõe uma penalidade alta demais para atuar como API REST dedicada sob alta concorrência em containers enxutos (`1 vCPU / 512MB`). Para backends puros, frameworks dedicados no mesmo Node 26 (Fastify, Hono) ou runtimes alternativos (Bun, Deno) entregam ~2,5x a 3x mais throughput com uma fração da RAM e sem timeouts.
