import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..', '..');
const IMPLEMENTATIONS_DIR = path.join(ROOT_DIR, 'implementations');
const DATA_DIR = path.join(ROOT_DIR, 'database', '.data');
const RESULTS_DIR = path.join(ROOT_DIR, 'reports', 'results');
const LAB_SCRIPT = path.join(ROOT_DIR, 'scripts', 'lab.mjs');

const CONTAINER_PORT = 3000;
const HEALTH_URL = `http://localhost:${CONTAINER_PORT}/health`;
const LOAD_URL = `http://localhost:${CONTAINER_PORT}/games?genre=RPG&limit=20&page=1`;
const HEALTH_TIMEOUT_MS = 30_000;
const HEALTH_POLL_MS = 25;
const LOAD_DURATION_MS = 10_000;
const LOAD_CONCURRENCY = 50;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function runSync(cmd, args, options = {}) {
  const res = spawnSync(cmd, args, {
    cwd: ROOT_DIR,
    encoding: 'utf8',
    ...options,
  });
  if (res.error) throw res.error;
  if (res.status !== 0) {
    throw new Error(`Command failed (${res.status}): ${cmd} ${args.join(' ')}\n${res.stderr ?? ''}`);
  }
  return res;
}

function parseMemToMb(memUsageStr) {
  // Exemplo de entrada do docker stats: "42.5MiB / 512MiB"
  const used = memUsageStr.split('/')[0].trim();
  const match = used.match(/^([\d.]+)\s*([a-zA-Z]+)$/);
  if (!match) return null;

  const value = Number.parseFloat(match[1]);
  const unit = match[2].toLowerCase();

  switch (unit) {
    case 'b':
      return value / (1024 * 1024);
    case 'kib':
    case 'kb':
      return value / 1024;
    case 'mib':
    case 'mb':
      return value;
    case 'gib':
    case 'gb':
      return value * 1024;
    default:
      return null;
  }
}

function getContainerMemMb(containerName) {
  const res = spawnSync(
    'docker',
    ['stats', '--no-stream', '--format', '{{.MemUsage}}', containerName],
    { encoding: 'utf8' }
  );
  if (res.status !== 0) return null;
  return parseMemToMb(res.stdout.trim());
}

function getImageSizeMb(imageTag) {
  const res = spawnSync(
    'docker',
    ['image', 'inspect', imageTag, '--format', '{{.Size}}'],
    { encoding: 'utf8' }
  );
  if (res.status !== 0) return null;
  const bytes = Number.parseInt(res.stdout.trim(), 10);
  if (Number.isNaN(bytes)) return null;
  return Number((bytes / (1024 * 1024)).toFixed(1));
}

function isContainerRunning(containerName) {
  const res = spawnSync(
    'docker',
    ['inspect', '-f', '{{.State.Running}}', containerName],
    { encoding: 'utf8' }
  );
  return res.status === 0 && res.stdout.trim() === 'true';
}

async function waitForHealthFast(containerName) {
  const deadline = Date.now() + HEALTH_TIMEOUT_MS;

  while (Date.now() < deadline) {
    try {
      const res = await fetch(HEALTH_URL);
      if (res.status === 200) {
        return;
      }
    } catch {
      // Servidor ainda inicializando
    }

    await sleep(HEALTH_POLL_MS);

    if (!isContainerRunning(containerName)) {
      spawnSync('docker', ['logs', containerName], { stdio: 'inherit' });
      throw new Error(`Container ${containerName} parou antes de responder /health.`);
    }
  }

  throw new Error(`Timeout de ${HEALTH_TIMEOUT_MS / 1000}s aguardando /health.`);
}

async function runLoadAndSampleRam(containerName) {
  const endAt = Date.now() + LOAD_DURATION_MS;
  const samples = [];
  let completedRequests = 0;

  const sampler = (async () => {
    while (Date.now() < endAt) {
      const mem = getContainerMemMb(containerName);
      if (mem !== null) samples.push(mem);
      await sleep(1000);
    }
  })();

  const workers = Array.from({ length: LOAD_CONCURRENCY }, async () => {
    while (Date.now() < endAt) {
      try {
        const res = await fetch(LOAD_URL);
        await res.arrayBuffer();
        if (res.status === 200) completedRequests++;
      } catch {
        // Ignora erro pontual de encerramento de janela
      }
    }
  });

  await Promise.all([sampler, ...workers]);

  // Coleta uma última amostra logo ao fim da rajada
  const finalMem = getContainerMemMb(containerName);
  if (finalMem !== null) samples.push(finalMem);

  const avg =
    samples.length > 0
      ? samples.reduce((sum, v) => sum + v, 0) / samples.length
      : 0;
  const peak = samples.length > 0 ? Math.max(...samples) : 0;

  return {
    loadAvgRamMb: Number(avg.toFixed(2)),
    loadPeakRamMb: Number(peak.toFixed(2)),
    samplesCount: samples.length,
    loadRequests: completedRequests,
  };
}

function discoverAllStacks() {
  const stacks = [];
  if (!fs.existsSync(IMPLEMENTATIONS_DIR)) return stacks;

  const levels = fs
    .readdirSync(IMPLEMENTATIONS_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .sort((a, b) => a.name.localeCompare(b.name));

  for (const level of levels) {
    const levelDir = path.join(IMPLEMENTATIONS_DIR, level.name);
    const impls = fs
      .readdirSync(levelDir, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .sort((a, b) => a.name.localeCompare(b.name));

    for (const impl of impls) {
      const implDir = path.join(levelDir, impl.name);
      if (fs.existsSync(path.join(implDir, 'Dockerfile'))) {
        stacks.push(`${level.name}/${impl.name}`);
      }
    }
  }

  return stacks;
}

async function profileStack(stackArg) {
  const normalized = stackArg
    .replace(/\\/g, '/')
    .replace(/^implementations\//, '')
    .replace(/^\/+|\/+$/g, '');

  const stackDir = path.resolve(IMPLEMENTATIONS_DIR, normalized);
  if (!fs.existsSync(path.join(stackDir, 'Dockerfile'))) {
    throw new Error(`Dockerfile não encontrado em: ${stackDir}`);
  }

  const imageTag = `steam-lab-${normalized.toLowerCase().replace(/[^a-z0-9_.-]+/g, '-')}`;
  const containerName = `${imageTag}-prof-${Date.now()}`;

  console.log(`\n=== Profiling: ${normalized} ===`);

  // 1. Banco sempre limpo
  runSync(process.execPath, [LAB_SCRIPT, 'reset-db'], { stdio: 'inherit' });

  // 2. Build da imagem fora da janela de Cold Start
  console.log(`Building image ${imageTag}...`);
  runSync('docker', ['build', '-t', imageTag, stackDir], { stdio: 'inherit' });
  const imageSizeMb = getImageSizeMb(imageTag);

  // 3. Medição de Cold Start (docker run -> primeiro 200 em /health)
  const startTime = performance.now();
  runSync('docker', [
    'run',
    '-d',
    '--name',
    containerName,
    '--cpus=1.0',
    '--memory=512m',
    '-p',
    `${CONTAINER_PORT}:${CONTAINER_PORT}`,
    '-v',
    `${DATA_DIR}:/data`,
    '-e',
    'DATABASE_PATH=/data/steam.db',
    '-e',
    `PORT=${CONTAINER_PORT}`,
    imageTag,
  ]);

  try {
    await waitForHealthFast(containerName);
    const coldStartMs = Math.round(performance.now() - startTime);
    console.log(`Cold Start: ${coldStartMs} ms`);

    // 4. RAM em repouso (aguarda estabilização e coleta 3 amostras)
    await sleep(1500);
    const idleSamples = [];
    for (let i = 0; i < 3; i++) {
      const mem = getContainerMemMb(containerName);
      if (mem !== null) idleSamples.push(mem);
      if (i < 2) await sleep(500);
    }
    const idleRamMb =
      idleSamples.length > 0
        ? Number(
            (
              idleSamples.reduce((s, v) => s + v, 0) / idleSamples.length
            ).toFixed(2)
          )
        : 0;
    console.log(`Idle RAM: ${idleRamMb} MB`);

    // 5. RAM sob carga (50 conexões por 10s em GET /games)
    console.log(
      `Applying load (${LOAD_CONCURRENCY} workers, ${LOAD_DURATION_MS / 1000}s)...`
    );
    const loadStats = await runLoadAndSampleRam(containerName);
    console.log(
      `Load RAM (Avg / Peak): ${loadStats.loadAvgRamMb} MB / ${loadStats.loadPeakRamMb} MB (${loadStats.loadRequests} reqs)`
    );

    return {
      stack: normalized,
      measuredAt: new Date().toISOString(),
      coldStartMs,
      idleRamMb,
      loadAvgRamMb: loadStats.loadAvgRamMb,
      loadPeakRamMb: loadStats.loadPeakRamMb,
      imageSizeMb,
    };
  } finally {
    spawnSync('docker', ['rm', '-f', containerName], { stdio: 'ignore' });
  }
}

function saveResults(newResults) {
  fs.mkdirSync(RESULTS_DIR, { recursive: true });
  const outFile = path.join(RESULTS_DIR, 'resource-profile.json');

  const byStack = new Map();
  if (fs.existsSync(outFile)) {
    try {
      const existing = JSON.parse(fs.readFileSync(outFile, 'utf8'));
      for (const item of existing.results ?? []) {
        byStack.set(item.stack, item);
      }
    } catch {
      // Se arquivo corrompido, recria do zero
    }
  }

  for (const item of newResults) {
    byStack.set(item.stack, item);
  }

  const merged = Array.from(byStack.values()).sort((a, b) =>
    a.stack.localeCompare(b.stack)
  );

  const payload = {
    generatedAt: new Date().toISOString(),
    nodeVersion: process.version,
    limits: { cpus: '1.0', memory: '512m' },
    results: merged,
  };

  fs.writeFileSync(outFile, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
  console.log(`\nRelatório salvo em: ${path.relative(ROOT_DIR, outFile)}`);
}

async function main() {
  const args = process.argv.slice(2);
  const save = args.includes('--save');
  const all = args.includes('--all');
  const targets = args.filter((a) => !a.startsWith('--'));

  const stackList = all ? discoverAllStacks() : targets;

  if (stackList.length === 0) {
    console.error('Uso: node profile.mjs <stack-path> [--save]');
    console.error('  ou: node profile.mjs --all [--save]');
    process.exit(1);
  }

  const results = [];
  for (const stack of stackList) {
    const res = await profileStack(stack);
    results.push(res);
  }

  console.log('\n=== Steam Node Lab — Resource Profiler ===\n');
  console.table(
    results.map((r) => ({
      Stack: r.stack,
      'Cold Start (ms)': r.coldStartMs,
      'Idle RAM (MB)': r.idleRamMb,
      'Load Avg (MB)': r.loadAvgRamMb,
      'Load Peak (MB)': r.loadPeakRamMb,
      'Image (MB)': r.imageSizeMb ?? 'N/A',
    }))
  );

  if (save) {
    saveResults(results);
  }
}

main().catch((err) => {
  console.error(`\n[profiler error] ${err.message}`);
  process.exit(1);
});
