# Ficha Técnica — `02-express` (Level 1.2)

## Stack & Runtime
- **Runtime:** Node.js 22 (`node:22-slim` / V8)
- **Framework HTTP:** Express 5
- **Base de Dados / Driver:** SQLite via `node:sqlite` (`DatabaseSync` nativo, modo WAL)
- **Dependência direta:** `express`

## Métricas Obtidas
*Cenário: `GET /games?genre=RPG&limit=20&page=1` | 50 ligações simultâneas | 15s | Docker `1 vCPU / 512MB RAM`.*

| Métrica | Valor |
| :--- | :--- |
| **Throughput (RPS médio)** | 170.2 req/s |
| **Total de pedidos (15s)** | 2.553 (100% `200 OK`, 0 erros/timeouts) |
| **Latência média** | 291.91 ms |
| **Latência p50** | 216 ms |
| **Latência p97.5** | 675 ms |
| **Latência p99** | 1442 ms |
| **Latência máxima** | 7619 ms |
| **RAM RSS (repouso / carga)** | *Pendente (`03-resource-profiler`)* |
| **Cold Start** | *Pendente (`03-resource-profiler`)* |
| **Arquivos (`src/`) / SLOC** | 7 arquivos / 318 SLOC (394 linhas totais) |
| **Dependências / Pacotes (Lock)** | 1 direta / 65 pacotes |
| **Arquivos de Config** | 3 |

## Trade-offs Observados na Prática
- **Onde brilhou:**
  - Salto claro em DX face ao `node:http`: roteamento modular com `Router({ mergeParams: true })`, `req.query` e `req.params` prontos a usar, parsing de JSON via `express.json()` e tratamento centralizado de erros.
  - Menos código *boilerplate* e manutenção muito mais simples à medida que o número de rotas cresce.
- **Onde doeu:**
  - Perda de ~21,3% em RPS médio (170,2 vs. 216,4 req/s) e p99 mais elevado (1.442 ms vs. 1.012 ms) em comparação com o Node HTTP puro, devido ao *overhead* da pipeline de middlewares.
  - Validação de payload e de parâmetros numéricos continua a ter de ser feita manualmente (ou com bibliotecas externas).

## Veredito Técnico
Continua a ser uma escolha sólida pela familiaridade do ecossistema e rapidez de desenvolvimento em APIs de tráfego moderado. No entanto, quando a latência de cauda (p99) e o *throughput* por vCPU passam a ser críticos, o custo da abstração do Express começa a pesar — o que prepara o terreno para testar o **Fastify** na próxima etapa.