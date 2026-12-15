# `lv2-typescript-ecosystems/03-nestjs`

Implementação da Steam Store API utilizando **Node.js 26 LTS**, **NestJS v11** (`@nestjs/platform-express`), **TypeScript** (CommonJS com `experimentalDecorators` e `emitDecoratorMetadata`), **`class-validator`** + **`class-transformer`** (`ValidationPipe`) e **`node:sqlite`** nativo.

## Variável Isolada

Avaliar o custo real de uma arquitetura corporativa opinativa (OOP, módulos, Injeção de Dependência, decorators e DTOs com reflexão em runtime) mantendo o mesmo banco e SQL puro das stacks anteriores, permitindo comparação direta contra o Express puro (`lv1/02-express`) e contra alternativas TS mais leves (`lv2/01-fastify-ts` e `lv2/02-hono-ts`).

## Resultados Oficiais (Docker `--cpus="1.0" --memory="512m"`)

- **Contrato (`01-contract-tests`):** 100% aprovado (0 erros)
- **Cenário de Carga (`02-load-benchmarks`):** `GET /games?genre=RPG&limit=20&page=1` (50 conexões, 15s)

| Métrica | Valor | Comparativo vs. `lv1/02-express` | Comparativo vs. `lv2/02-hono-ts` |
| :--- | :---: | :---: | :---: |
| **Throughput Médio** | **167.74 req/s** | -32,53% | -41,09% |
| **Total de Requisições (15s)** | 2.516 | — | -1.755 reqs |
| **Latência Média** | 296.09 ms | — | +121,63 ms |
| **Latência p50** | 180 ms | +21 ms | +28 ms |
| **Latência p97.5** | 1.411 ms | — | +1.093 ms |
| **Latência p99** | 2.021 ms | +1.336 ms | +1.550 ms |
| **Erros / Timeouts / Non-2xx** | 0 / 0 / 0 | — | — |

## Métricas de DX (`04-dx-metrics`)

| Métrica | Valor | Comparativo vs. `lv2/02-hono-ts` |
| :--- | :---: | :---: |
| **Arquivos de Código** | 16 | +9 arquivos (módulos, controllers, services e DTOs) |
| **SLOC (Linhas Efetivas)** | 501 | +96 (+23,7%) |
| **Linhas Totais** | 589 | +95 |
| **Dependências Diretas / Dev** | 7 / 2 | +4 diretas |
| **Pacotes no Lockfile** | 105 | +99 (17,5x maior) |
| **Arquivos de Config** | 5 | +1 (`nest-cli.json`) |

## Trade-offs Observados

- **Custo de abstração mensurável:** rodando sobre o mesmo Express do Level 1 (`@nestjs/platform-express`), a camada do NestJS (DI + `ValidationPipe` com `transform: true` + `class-validator`/`class-transformer`) custou **-32,5% de throughput** e quase triplicou o `p99` sob contenção de 1 vCPU.
- **Explosão de arquivos e dependências:** 16 arquivos para o mesmo domínio e 105 pacotes no lockfile — a maior árvore de dependências e de configuração (5 arquivos) do laboratório até agora.
- **Padronização e previsibilidade em times grandes:** apesar do custo em throughput bruto, a estrutura forçada (`Controller` -> `Service` -> `DTO` + exceções HTTP tipadas e DI nativa) elimina decisões arquiteturais repetitivas e reduz atrito de onboarding em equipes maiores.

## Veredito de Produção

Faz sentido quando o gargalo principal é **governança, padronização de equipe grande e manutenção de longo prazo** (e não extrair o máximo de req/s por vCPU). Em cenários de alta densidade de requisições ou orçamento apertado de compute, Fastify TS ou Hono TS entregam 60–70% mais throughput com uma fração das dependências.