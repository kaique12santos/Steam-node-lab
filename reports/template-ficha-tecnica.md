# Ficha Técnica — `<Nome da Stack>`

> Copie este template para `implementations/<level>/<nome-da-stack>/README.md` e preencha após executar os testes de contrato, benchmarks e coleta de métricas.

## 1. Stack & Runtime

| Item | Especificação |
| :--- | :--- |
| **Level** | `lvX` |
| **Runtime** | ex: Node.js 22 (V8) / Bun 1.x / Deno 2.x |
| **Linguagem** | JavaScript / TypeScript |
| **Framework HTTP** | ex: `node:http` / Fastify / Hono / Elysia |
| **Driver SQLite** | ex: `better-sqlite3` / `node:sqlite` / `bun:sqlite` |
| **Validação** | ex: Manual / Zod / TypeBox |
| **Imagem Docker Base** | ex: `node:22-alpine` |

---

## 2. Métricas Obtidas

> Ambiente de execução: container Docker travado em **1 vCPU** (`--cpus="1.0"`) e **512 MB RAM** (`--memory="512m"`).

| Métrica | Valor | Observações |
| :--- | :--- | :--- |
| **Testes de Contrato** | `PASS / FAIL` | `verification-lab/01-contract-tests` |
| **Throughput Leitura (RPS)** | `- req/s` | `GET /games?genre=RPG&limit=20&page=1` |
| **Latência p50 (ms)** | `- ms` | |
| **Latência p95 (ms)** | `- ms` | |
| **Latência p99 (ms)** | `- ms` | |
| **RAM RSS Repouso (MB)** | `- MB` | Container ocioso após boot |
| **RAM RSS Sob Carga (MB)** | `- MB` | Pico durante benchmark |
| **Cold Start (ms)** | `- ms` | Tempo até `/health` retornar `200` |
| **Quantidade de Arquivos** | `-` | Apenas código-fonte da implementação |
| **Linhas de Código (LOC)** | `-` | Sem comentários/linhas em branco |
| **Pacotes (`dependencies`)** | `-` | Diretos no `package.json` |

---

## 3. Trade-offs Observados na Prática

### Onde brilhou
- ...
- ...

### Onde doeu
- ...
- ...

---

## 4. Veredito Técnico

- **Quando eu usaria em produção:** ...
- **Quando eu evitaria:** ...
