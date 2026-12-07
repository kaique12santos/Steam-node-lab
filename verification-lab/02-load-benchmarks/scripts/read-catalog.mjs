import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import autocannon from 'autocannon';

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(__dirname, '..', '..', '..');

function parseArgs(argv) {
  const parsed = {
    stack: null,
    connections: Number(process.env.BENCH_CONNECTIONS || 50),
    duration: Number(process.env.BENCH_DURATION || 15),
    url: process.env.API_URL || 'http://localhost:3000',
  };

  for (const arg of argv) {
    if (arg.startsWith('--stack=')) {
      parsed.stack = arg.slice('--stack='.length).trim();
    } else if (arg.startsWith('--connections=')) {
      parsed.connections = Number(arg.slice('--connections='.length));
    } else if (arg.startsWith('--duration=')) {
      parsed.duration = Number(arg.slice('--duration='.length));
    } else if (arg.startsWith('--url=')) {
      parsed.url = arg.slice('--url='.length).trim();
    }
  }

  return parsed;
}

const args = parseArgs(process.argv.slice(2));
const targetUrl = `${args.url.replace(/\/$/, '')}/games?genre=RPG&limit=20&page=1`;

console.log(`Starting read catalog benchmark: ${targetUrl}`);
console.log(`Connections: ${args.connections} | Duration: ${args.duration}s`);

const result = await autocannon({
  url: targetUrl,
  connections: args.connections,
  duration: args.duration,
  method: 'GET',
});

const p50 = result.latency.p50 ?? null;
const p95 = result.latency.p95 ?? null;
const p97_5 = result.latency.p97_5 ?? null;
const p99 = result.latency.p99 ?? null;

const summary = {
  stack: args.stack,
  timestamp: new Date().toISOString(),
  targetUrl,
  connections: args.connections,
  durationSeconds: args.duration,
  requests: {
    averageRps: result.requests.average,
    meanRps: result.requests.mean,
    total: result.requests.total,
  },
  latencyMs: {
    average: result.latency.average,
    p50,
    p95,
    p97_5,
    p99,
    max: result.latency.max,
  },
  errors: result.errors,
  timeouts: result.timeouts,
  non2xx: result.non2xx,
};

console.log('\n=== Benchmark Summary (GET /games?genre=RPG&limit=20&page=1) ===');
console.log(`RPS (avg):    ${summary.requests.averageRps}`);
console.log(`Total reqs:   ${summary.requests.total}`);
console.log(`Latency avg:  ${summary.latencyMs.average} ms`);
console.log(`Latency p50:  ${p50 ?? 'n/a'} ms`);
console.log(`Latency p95:  ${p95 !== null ? `${p95} ms` : `n/a (p97.5: ${p97_5 ?? 'n/a'} ms)`}`);
console.log(`Latency p99:  ${p99 ?? 'n/a'} ms`);
console.log(`Errors:       ${summary.errors} | Timeouts: ${summary.timeouts} | Non-2xx: ${summary.non2xx}`);

if (args.stack) {
  const safeName = args.stack.replace(/[/\\]+/g, '__');
  const resultsDir = join(REPO_ROOT, 'reports', 'results');
  mkdirSync(resultsDir, { recursive: true });
  const outputPath = join(resultsDir, `${safeName}-read.json`);
  writeFileSync(outputPath, JSON.stringify({ summary, raw: result }, null, 2) + '\n', 'utf8');
  console.log(`\nSaved JSON report to: ${outputPath}`);
}
