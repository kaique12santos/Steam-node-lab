# `steam-node-lab`

Laboratório de engenharia de software e pesquisa de trade-offs baseado em evidências para o ecossistema JavaScript/TypeScript.

O objetivo é implementar **a mesma API de referência** (um domínio simplificado estilo **Steam**: catálogo de jogos, carteira digital, carrinho e checkout transacional) em diferentes frameworks, linguagens (JS/TS) e runtimes (Node.js V8, Bun, Deno, Next.js), submetendo todas as implementações exatamente à mesma régua automatizada de **contrato**, **carga**, **consumo de recursos** e **complexidade (DX)**.

---

## Proposta de Valor

Em vez de benchmarks sintéticos de *"Hello World"*, todas as stacks compartilham:
- O mesmo contrato formal ([`spec/openapi.yaml`](spec/openapi.yaml)).
- O mesmo banco SQLite determinístico (10 usuários e 1.000 jogos com integridade referencial e `CHECK` constraints no banco).
- A mesma suíte caixa-preta de testes funcionais e transacionais.
- A mesma infraestrutura isolada de execução.

---

## Metodologia de Isolamento

Para garantir comparações justas e reproduzíveis:

1. **Recursos Travados em Container:** Toda implementação roda via Docker limitada a **1 vCPU** (`--cpus="1.0"`) e **512 MB de RAM** (`--memory="512m"`).
2. **Isolamento Total de Dependências:** A raiz do repositório **não** usa monorepo/workspaces. Cada implementação dentro de `implementations/` possui seu próprio `package.json` e `Dockerfile`, evitando conflitos entre Node, Bun, Deno e bindings nativos.
3. **Banco Determinístico e Descartável:** Antes de cada bateria (`test` ou `bench`), o orquestrador apaga qualquer arquivo `.db` anterior e recria `database/.data/steam.db` a partir de `database/schema.sql` e `database/seed.sql`.
4. **Modelo Híbrido (CI vs. Local):**
   - **GitHub Actions (CI):** Garante conformidade funcional executando os testes de contrato a cada alteração ou sob demanda (`workflow_dispatch`).
   - **Docker Local:** Executa os benchmarks de carga e perfilamento de recursos em hardware dedicado, evitando ruído de vizinhos ruidosos (*noisy neighbors*) de máquinas compartilhadas na nuvem.

---

## Plano de Evolução

| Level | Foco da Pesquisa | Pasta |
| :--- | :--- | :--- |
| **Level 0** | Fundação: schema SQLite, seed determinístico, contrato OpenAPI, orquestrador Docker, suíte de contrato, CI e documentação | Raiz / `database` / `spec` / `verification-lab` |
| **Level 1** | Fundamentos Node.js em JavaScript puro (`node:http`, Express, Fastify, etc.) | `implementations/lv1-node-js/` |
| **Level 2** | Ecossistemas TypeScript (Fastify + TS, NestJS, Hono, tRPC/ORMs, etc.) | `implementations/lv2-typescript-ecosystems/` |
| **Level 3** | Runtimes alternativos (Bun, Deno, Node.js com `--experimental-strip-types` / `node:sqlite`) | `implementations/lv3-runtimes/` |
| **Level 4** | Full-stack & Edge (Next.js Route Handlers, Nitro, adaptadores edge) | `implementations/lv4-fullstack-and-edge/` |

---

## Como Rodar Localmente

### Pré-requisitos
- **Node.js 20+** (testado em Node 22)
- **Docker** (em execução no host)

### Instalação das ferramentas de verificação
Instale as dependências apenas nas ferramentas que for executar:

```bash
# Testes de contrato (Vitest)
npm --prefix verification-lab/01-contract-tests install

# Benchmarks de carga (Autocannon)
npm --prefix verification-lab/02-load-benchmarks install
```

### Comandos do Orquestrador

```bash
# Gerar/atualizar o arquivo database/seed.sql determinístico
npm run seed:generate

# Recriar manualmente database/.data/steam.db limpo
npm run lab:reset-db

# Buildar a stack em Docker (1 vCPU / 512MB) e rodar testes de contrato
npm run lab -- test <caminho-stack>
# Exemplo: npm run lab -- test lv1-node-js/01-node-http

# Buildar a stack em Docker (1 vCPU / 512MB) e rodar benchmark de leitura
npm run lab -- bench <caminho-stack>
```

---

## Placar Geral Consolidado

> Resultados serão preenchidos conforme as implementações dos Levels 1 a 4 forem concluídas e auditadas localmente. Use [`reports/template-ficha-tecnica.md`](reports/template-ficha-tecnica.md) como base para cada ficha. *(Coluna `RAM (MB)` refere-se ao pico sob carga coletado pelo `03-resource-profiler`.)*

| Level | Stack | Runtime | RPS Leitura | p99 (ms) | RAM (MB) | LOC | Ficha Técnica |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| Level 1 | `01-node-http` | Node 22 (V8) | 216.4 req/s | 1012 ms | — | — | [Ficha](./implementations/lv1-node-js/01-node-http/README.md) |
| Level 1 | `02-express` | Node 22 (V8) | 170.2 req/s | 1442 ms | — | — | [Ficha](./implementations/lv1-node-js/02-express/README.md) |
| Level 1 | `03-fastify` | Node 22 (V8) | 195.14 req/s | 1677 ms | — | — | [Ficha](./implementations/lv1-node-js/03-fastify/README.md) |
| Level 1 | `01-node-http` | Node 26 (V8) | 289.87 req/s | 389 ms | 31.86 MB | 351 | [Ficha](./implementations/lv1-node-js/01-node-http/README.md) |
| Level 1 | `02-express` | Node 26 (V8) | 248.60 req/s | 685 ms | 32.06 MB | 318 | [Ficha](./implementations/lv1-node-js/02-express/README.md) |
| Level 1 | `03-fastify` | Node 26 (V8) | 274.67 req/s | 590 ms | 36.70 MB | 365 | [Ficha](./implementations/lv1-node-js/03-fastify/README.md) |
| Level 2 | `01-fastify-ts` | Node 26 (V8) | 273.34 req/s | 393 ms | 40.12 MB | 538 | [Ficha](./implementations/lv2-typescript-ecosystems/01-fastify-ts/README.md) |
| Level 2 | `02-hono-ts` | Node 26 (V8) | 284.74 req/s | 471 ms | 34.43 MB | 405 | [Ficha](./implementations/lv2-typescript-ecosystems/02-hono-ts/README.md) |
| Level 2 | `03-nestjs` | Node 26 (V8) | 167.74 req/s | 2021 ms | 60.32 MB | 501 | [Ficha](./implementations/lv2-typescript-ecosystems/03-nestjs/README.md) |
| Level 3 | `01-bun-native` | Bun 1 (JSC) | 308.74 req/s | 324 ms | 6.01 MB | 403 | [Ficha](./implementations/lv3-runtimes/01-bun-native/README.md) |
| Level 3 | `02-bun-hono` | Bun 1 (JSC) | 317.87 req/s | 571 ms | 9.94 MB | 397 | [Ficha](./implementations/lv3-runtimes/02-bun-hono/README.md) |
| Level 3 | `03-bun-elysia` | Bun 1 (JSC) | 203.47 req/s | 1115 ms | 18.10 MB | 408 | [Ficha](./implementations/lv3-runtimes/03-bun-elysia/README.md) |
| Level 3 | `04-deno-hono` | Deno 2.9.10 (V8) | 264.87 req/s | 576 ms | 21.41 MB (pico 24.04 MB) | 1146 ms | [Ficha](./implementations/lv3-runtimes/04-deno-hono/README.md) |
| Level 4 | `01-nextjs-route-handlers` | Node 26 + Next.js 16 | 94.80 req/s *(9 timeouts)* | 4302 ms | 60.45 MB (pico 69.38 MB) | 2733 ms | [Ficha](./implementations/lv4-fullstack-and-edge/01-nextjs-route-handlers/README.md) |






## Métricas de DX (`04-dx-metrics`)

| Level | Stack | Arquivos (`src/`) | SLOC | Linhas Totais | Deps | DevDeps | Pacotes (Lock) | Configs |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| Level 1 | `01-node-http` | 8 | 351 | 427 | 0 | 0 | 0 | 2 |
| Level 1 | `02-express` | 7 | 318 | 394 | 1 | 0 | 65 | 3 |
| Level 1 | `03-fastify` | 7 | 365 | 439 | 1 | 0 | 48 | 3 |
| Level 2 | `01-fastify-ts` | 6 | 538 | 625 | 3 | 2 | 53 | 4 |
| Level 2 | `02-hono-ts` | 7 | 405 | 494 | 3 | 2 | 6 | 4 |
| Level 2 | `03-nestjs` | 16 | 501 | 589 | 7 | 2 | 105 | 5 |
| Level 3 | `01-bun-native` | 7 | 403 | 489 | 0 | 0 | 0 | 3 |
| Level 3 | `02-bun-hono` | 7 | 397 | 488 | 2 | 0 | 2 | 3 |
| Level 3 | `03-bun-elysia` | 6 | 408 | 473 | 1 | 0 | 17 | 3 |
| Level 3 | `04-deno-hono` | 7 | 377 | 469 | 0* | 0 | 0* | 3 |
| Level 4 | `01-nextjs-route-handlers` | 12 | 447 | 553 | 3 | 3 | 71 | 5 |





## Perfil de Recursos (`03-resource-profiler`)

> Medido em Docker local com limites fixos (`--cpus="1.0"`, `--memory="512m"`), 50 workers por 10s em `GET /games?genre=RPG&limit=20&page=1`.

| Level | Stack | Cold Start (ms) | Idle RAM (MB) | Load Avg (MB) | Load Peak (MB) | Imagem (MB) |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| Level 1 | `01-node-http` | 1421 | 19.15 | 26.52 | 31.86 | 351.0 |
| Level 1 | `02-express` | 1642 | 22.07 | 27.68 | 32.06 | 361.9 |
| Level 1 | `03-fastify` | 1731 | 32.12 | 35.09 | 36.70 | 375.2 |
| Level 2 | `01-fastify-ts` | 2871 | 35.34 | 37.97 | 40.12 | 382.3 |
| Level 2 | `02-hono-ts` | 1173 | 23.34 | 30.93 | 34.43 | 367.7 |
| Level 2 | `03-nestjs` | 3698 | 45.82 | 52.63 | 60.32 | 418.3 |
| Level 3 | `01-bun-native` | 5211 | 3.87 | 5.31 | 6.01 | 270.4 |
| Level 3 | `02-bun-hono` | 1117 | 6.75 | 9.07 | 9.94 | 281.7 |
| Level 3 | `03-bun-elysia` | 1365 | 11.57 | 16.48 | 18.10 | 281.8 |
| Level 3 | `04-deno-hono` | 1146 ms | 17.63 MB | 21.41 MB | 24.04 MB | 251.3 MB |
| Level 4 | `01-nextjs-route-handlers` | 2733 ms | 47.61 MB | 60.45 MB | 69.38 MB | 388.2 MB |







