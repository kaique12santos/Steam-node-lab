
# Ficha Técnica — `01-node-http` (Level 1.1)

## Stack & Runtime
- **Runtime:** Node.js 22 (`node:22-slim` / V8)
- **Framework HTTP:** Nenhum (`node:http` nativo)
- **Banco de Dados / Driver:** SQLite via `node:sqlite` (`DatabaseSync` nativo, modo WAL)
- **Dependências externas:** `0`

## Métricas Obtidas
*Cenário: `GET /games?genre=RPG&limit=20&page=1` | 50 conexões simultâneas | 15s | Docker `1 vCPU / 512MB RAM`.*

| Métrica | Valor |
| :--- | :--- |
| **Throughput (RPS médio)** | 216.4 req/s |
| **Total de requisições (15s)** | 3.246 (100% `200 OK`, 0 erros/timeouts) |
| **Latência média** | 229.87 ms |
| **Latência p50** | 188 ms |
| **Latência p97.5** | 816 ms |
| **Latência p99** | 1012 ms |
| **Latência máxima** | 4559 ms |
| **RAM RSS (repouso / carga)** | *Pendente (`03-resource-profiler`)* |
| **Cold Start** | *Pendente (`03-resource-profiler`)* |
| **Arquivos (`src/`) / SLOC** | 8 arquivos / 351 SLOC (427 linhas totais) |
| **Dependências / Pacotes (Lock)** | 0 diretas / 0 pacotes |
| **Arquivos de Config** | 2 |

## Trade-offs Observados na Prática
- **Onde brilhou:**
  - Zero dependências externas: imagem Docker enxuta e sem risco de quebra por conflito de pacotes ou compilação nativa C++.
  - Controle total sobre o ciclo HTTP (`Content-Length` explícito, streaming manual de body) e transações atômicas (`BEGIN IMMEDIATE`) direto no SQLite.
- **Onde doeu:**
  - Roteamento manual via regex e extração de parâmetros (`:id`, `:gameId`) fica verboso rapidamente conforme a API cresce.
  - Parsing de JSON, tratamento centralizado de erros e validação de entrada exigem código boilerplate que frameworks resolvem de fábrica.
  - *Nota de ambiente:* rodando via Docker Desktop no Windows com bind mount do `.db` no host, o I/O entre NTFS e Linux impactou a latência mínima (~121 ms), limitando o teto de RPS.

  

## Veredito Técnico
Excelente como **Linha de Base** e para microsserviços minúsculos, scripts internos ou CLIs onde zero dependências é requisito crítico. Para APIs REST com dezenas de rotas, validação complexa e múltiplos desenvolvedores, o custo de manter roteamento e validação na mão não compensa — um framework leve como Fastify ou Express entrega muito mais produtividade.