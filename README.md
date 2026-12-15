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

> Resultados serão preenchidos conforme as implementações dos Levels 1 a 4 forem concluídas e auditadas localmente. Use [`reports/template-ficha-tecnica.md`](reports/template-ficha-tecnica.md) como base para cada ficha.

| Level | Stack | Runtime | RPS Leitura | p99 (ms) | RAM (MB) | LOC | Ficha Técnica |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| Level 1 | `01-node-http` | Node 22 (V8) | 216.4 req/s | 1012 ms | — | — | [Ficha](./implementations/lv1-node-js/01-node-http/README.md) |
| Level 1 | `02-express` | Node 22 (V8) | 170.2 req/s | 1442 ms | — | — | [Ficha](./implementations/lv1-node-js/02-express/README.md) |
| Level 1 | `03-fastify` | Node 22 (V8) | 195.14 req/s | 1677 ms | — | — | [Ficha](./implementations/lv1-node-js/03-fastify/README.md) |
| Level 1 | `01-node-http` | Node 26 (V8) | 289.87 req/s | 389 ms | — | — | [Ficha](./implementations/lv1-node-js/01-node-http/README.md) |
| Level 1 | `02-express` | Node 26 (V8) | 248.60 req/s | 685 ms | — | — | [Ficha](./implementations/lv1-node-js/02-express/README.md) |
| Level 1 | `03-fastify` | Node 26 (V8) | 274.67 req/s | 590 ms | — | — | [Ficha](./implementations/lv1-node-js/03-fastify/README.md) |
| Level 2 | `01-fastify-ts` | Node 26 (V8) | 273.34 req/s | 393 ms | — | — | [Ficha](./implementations/lv2-typescript-ecosystems/01-fastify-ts/README.md) |
| Level 2 | `02-hono-ts` | Node 26 (V8) | 284.74 req/s | 471 ms | — | — | [Ficha](./implementations/lv2-typescript-ecosystems/02-hono-ts/README.md) |
| Level 2 | `03-nestjs` | Node 26 (V8) | 167.74 req/s | 2021 ms | — | — | [Ficha](./implementations/lv2-typescript-ecosystems/03-nestjs/README.md) |

## Métricas de DX (`04-dx-metrics`)

| Level | Stack | Arquivos (`src/`) | SLOC | Linhas Totais | Deps | DevDeps | Pacotes (Lock) | Configs |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| Level 1 | `01-node-http` | 8 | 351 | 427 | 0 | 0 | 0 | 2 |
| Level 1 | `02-express` | 7 | 318 | 394 | 1 | 0 | 65 | 3 |
| Level 1 | `03-fastify` | 7 | 365 | 439 | 1 | 0 | 48 | 3 |
| Level 2 | `01-typescript` | 6 | 538 | 625 | 3 | 2 | 53 | 4 |
| Level 2 | `02-hono-ts` | 7 | 405 | 494 | 3 | 2 | 6 | 4 |
| Level 2 | `03-nestjs` | 16 | 501 | 589 | 7 | 2 | 105 | 5 |