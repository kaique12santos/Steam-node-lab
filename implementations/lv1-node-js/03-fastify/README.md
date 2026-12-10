# Ficha Técnica — `03-fastify` (Level 1.3)

## Stack & Runtime
- **Runtime:** Node.js 22 (`node:22-slim` / V8)
- **Framework HTTP:** Fastify
- **Base de Dados / Driver:** SQLite via `node:sqlite` (`DatabaseSync` nativo, modo WAL)
- **Dependência direta:** `fastify`

## Métricas Obtidas
*Cenário: `GET /games?genre=RPG&limit=20&page=1` | 50 ligações simultâneas | 15s | Docker `1 vCPU / 512MB RAM`.*

| Métrica | Valor |
| :--- | :--- |
| **Throughput (RPS médio)** | 195.14 req/s |
| **Total de pedidos (15s)** | 2.927 (100% `200 OK`, 0 erros/timeouts) |
| **Latência média** | 255.33 ms |
| **Latência p50** | 159 ms |
| **Latência p97.5** | 933 ms |
| **Latência p99** | 1677 ms |
| **Latência máxima** | 6194 ms |
| **RAM RSS (repouso / carga)** | *Pendente (`03-resource-profiler`)* |
| **Cold Start** | *Pendente (`03-resource-profiler`)* |
| **Arquivos (`src/`) / SLOC** | 7 arquivos / 365 SLOC (439 linhas totais) |
| **Dependências / Pacotes (Lock)** | 1 direta / 48 pacotes |
| **Arquivos de Config** | 3 |

## Trade-offs Observados na Prática
- **Onde brilhou:**
  - Melhor relação entre produtividade e desempenho no Level 1: +14,7% de RPS face ao Express e melhor latência mediana (`p50` de 159 ms) de todas as stacks em Node.js puro.
  - Validação declarativa de entrada (`schema.body`) e serialização acelerada de saída (`fast-json-stringify`) nativas, reduzindo código manual de validação.
  - Encapsulamento por plugins (`app.register`) facilita o isolamento de rotas e contextos.
- **Onde doeu:**
  - Escrever JSON Schemas manualmente em JavaScript puro torna o código mais verboso em rotas com respostas grandes.
  - Latência de cauda (`p99` de 1.677 ms) ligeiramente mais alta do que o `node:http` e o Express sob picos de contenção de I/O no ambiente Docker local.
  - Exige atenção explícita ao `host: '0.0.0.0'` para funcionar corretamente dentro de contentores Docker.

## Veredito Técnico
É o ponto de equilíbrio mais forte do Level 1 em Node.js puro: mantém uma DX moderna com validação e serialização integradas enquanto recupera grande parte do *throughput* perdido no Express. Para equipas que já trabalham em JavaScript/Node e procuram desempenho próximo do nativo sem abdicar de estrutura, é a escolha mais consistente antes de introduzir TypeScript ou novos runtimes.