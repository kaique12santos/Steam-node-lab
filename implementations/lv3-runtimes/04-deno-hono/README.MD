# Ficha Técnica — `04-deno-hono` (Level 3.4)

## Stack & Runtime
- **Runtime:** Deno 2 (`denoland/deno:2.9.10` / V8 + Rust)
- **Linguagem:** TypeScript nativo (sem etapa de build/transpilação)
- **Framework HTTP:** Hono (`jsr:@hono/hono@^4.6.0`)
- **Banco de Dados / Driver:** SQLite via `node:sqlite` (`DatabaseSync` nativo em compatibilidade Node, modo WAL)
- **Dependência direta:** `hono` via JSR (`deno.json`) — sem `package.json` nem `node_modules`

## Métricas Obtidas
*Cenário: `GET /games?genre=RPG&limit=20&page=1` | 50 conexões simultâneas | 15s | Docker `1 vCPU / 512MB RAM`.*

| Métrica | Valor |
| :--- | :--- |
| **Throughput (RPS médio)** | 264.87 req/s |
| **Pico de Throughput** | 349 req/s |
| **Total de requisições (15s)** | 3.973 (100% `200 OK`, 0 erros/timeouts) |
| **Latência média** | 187.29 ms (stddev: 80.30 ms) |
| **Latência p50** | 156 ms |
| **Latência p97.5** | 413 ms |
| **Latência p99** | 576 ms |
| **Latência máxima** | 741 ms |
| **Cold Start** | 1.146 ms |
| **RAM RSS (Repouso)** | 17.63 MB |
| **RAM RSS (Carga Média / Pico)** | 21.41 MB / 24.04 MB |
| **Tamanho da Imagem Docker** | 251.3 MB |
| **Arquivos (`src/`) / SLOC** | 7 arquivos / 377 SLOC (469 linhas totais) |
| **Dependências / Pacotes** | 1 via JSR (`deno.json`) / 0 `node_modules` *(0 no parser npm do `04-dx-metrics`)* |
| **Arquivos de Config** | 3 (`.dockerignore`, `Dockerfile`, `deno.json`) |

## Trade-offs Observados na Prática
- **Onde brilhou:**
  - **Estabilidade extrema de latência:** pico máximo de apenas 741 ms e desvio padrão de 80,3 ms, evitando os *spikes* de cauda longa vistos em outros runtimes no Docker Desktop.
  - **Pegada de memória muito baixa:** ~17,6 MB em repouso e ~24 MB sob carga, rodando TypeScript nativamente sem `tsconfig.json` ou etapa de build multi-stage.
  - **Segurança explícita e DX limpa:** permissões granulares (`--allow-net`, `--allow-env`, `--allow-read`, `--allow-write`), usuário `deno` embutido na imagem oficial e zero pasta `node_modules`.
  - **Compatibilidade com `node:sqlite`:** permitiu reutilizar a mesma API `DatabaseSync` das stacks Node sem precisar de `--allow-ffi` ou compilação nativa.
- **Onde doeu:**
  - **Tags Docker e permissões:** a imagem oficial `denoland/deno` exige versão SemVer completa (ex: `2.9.10`) e o `WORKDIR /app` precisa de `chown deno:deno /app` antes do `deno cache` para gravar o `deno.lock`.
  - **Cold Start mais lento no container (1.146 ms)** e imagem base um pouco maior (`251.3 MB`) em relação ao Bun.
  - **Ecossistema de ferramentas:** scripts que assumem `package.json` / `package-lock.json` (como o `04-dx-metrics` atual) não contabilizam dependências declaradas em `deno.json` / `deno.lock`.

## Veredito Técnico
O Deno 2 com Hono entrega uma combinação excelente de previsibilidade de latência (melhor latência máxima do laboratório até aqui), consumo mínimo de RAM e TypeScript de primeira classe sem boilerplate de configuração. Embora o *cold start* em container e o tamanho da imagem sejam maiores que os do Bun, é uma alternativa muito sólida para APIs leves onde previsibilidade sob carga e segurança por padrão importam mais do que velocidade de bootstrap.
