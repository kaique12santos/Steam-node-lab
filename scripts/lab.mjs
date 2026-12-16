import { spawnSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chmodSync, existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(__dirname, '..');
const DB_DIR = join(REPO_ROOT, 'database');
const DATA_DIR = join(DB_DIR, '.data');
const DB_PATH = join(DATA_DIR, 'steam.db');
const SCHEMA_PATH = join(DB_DIR, 'schema.sql');
const SEED_PATH = join(DB_DIR, 'seed.sql');
const IMPLEMENTATIONS_DIR = join(REPO_ROOT, 'implementations');

const CONTAINER_PORT = 3000;
const HEALTHCHECK_TIMEOUT_MS = 30_000;
const HEALTHCHECK_INTERVAL_MS = 500;

function printUsage() {
  console.log(`Usage:
  node scripts/lab.mjs reset-db
  node scripts/lab.mjs test <stack-path>
  node scripts/lab.mjs bench <stack-path>

Examples:
  node scripts/lab.mjs reset-db
  node scripts/lab.mjs test lv1-node-js/01-node-http
  node scripts/lab.mjs bench lv1-node-js/01-node-http
  node scripts/lab.mjs dx --save`);
}

function runCommand(cmd, args, options = {}) {
  const result = spawnSync(cmd, args, {
    cwd: REPO_ROOT,
    stdio: 'inherit',
    ...options,
  });

  if (result.error) {
    throw result.error;
  }
  if (result.status !== 0) {
    throw new Error(`Command failed (${result.status}): ${cmd} ${args.join(' ')}`);
  }
  return result;
}

function hasHostSqlite3() {
  const res = spawnSync('sqlite3', ['--version'], {
    stdio: 'ignore',
  });
  return !res.error && res.status === 0;
}

function resetDb() {
  console.log('Resetting SQLite database...');
  mkdirSync(DATA_DIR, { recursive: true });

  for (const suffix of ['', '-wal', '-shm']) {
    const filePath = `${DB_PATH}${suffix}`;
    if (existsSync(filePath)) {
      rmSync(filePath, { force: true });
    }
  }

  if (!existsSync(SCHEMA_PATH)) {
    throw new Error(`Missing schema file: ${SCHEMA_PATH}`);
  }
  if (!existsSync(SEED_PATH)) {
    throw new Error(
      `Missing seed file: ${SEED_PATH}. Run "npm run seed:generate" first.`
    );
  }

  const combinedSql = `${readFileSync(SCHEMA_PATH, 'utf8')}\n${readFileSync(SEED_PATH, 'utf8')}`;

  if (hasHostSqlite3()) {
    console.log('Using host sqlite3 CLI...');
    runCommand('sqlite3', [DB_PATH], {
      input: combinedSql,
      encoding: 'utf8',
      stdio: ['pipe', 'inherit', 'inherit'],
    });
  } else {
    console.log('Host sqlite3 not found; falling back to Docker (keinos/sqlite3)...');
    runCommand(
      'docker',
      [
        'run',
        '--rm',
        '-i',
        '--entrypoint',
        'sqlite3',
        '-v',
        `${DATA_DIR}:/data`,
        'keinos/sqlite3',
        '/data/steam.db',
      ],
      {
        input: combinedSql,
        encoding: 'utf8',
        stdio: ['pipe', 'inherit', 'inherit'],
      }
    );
  }

  if (process.platform !== 'win32') {
    chmodSync(DATA_DIR, 0o777);
    for (const suffix of ['', '-wal', '-shm']) {
      const filePath = `${DB_PATH}${suffix}`;
      if (existsSync(filePath)) {
        chmodSync(filePath, 0o666);
      }
    }
  }

  console.log(`Database ready at ${DB_PATH}`);
}

function resolveStack(stackArg) {
  if (!stackArg) {
    throw new Error('Missing <stack-path> argument.');
  }

  const normalized = stackArg
    .replace(/\\/g, '/')
    .replace(/^implementations\//, '')
    .replace(/^\/+|\/+$/g, '');

  const stackDir = resolve(IMPLEMENTATIONS_DIR, normalized);
  if (!stackDir.startsWith(IMPLEMENTATIONS_DIR)) {
    throw new Error(`Invalid stack path outside implementations/: ${stackArg}`);
  }
  if (!existsSync(stackDir)) {
    throw new Error(`Stack directory not found: ${stackDir}`);
  }

  const dockerfilePath = join(stackDir, 'Dockerfile');
  if (!existsSync(dockerfilePath)) {
    throw new Error(`Dockerfile not found in ${stackDir}`);
  }

  const imageTag = `steam-lab-${normalized.toLowerCase().replace(/[^a-z0-9_.-]+/g, '-')}`;
  const containerName = `${imageTag}-${Date.now()}`;

  return { normalized, stackDir, imageTag, containerName };
}

function isContainerRunning(containerName) {
  const res = spawnSync(
    'docker',
    ['inspect', '-f', '{{.State.Running}}', containerName],
    { encoding: 'utf8' }
  );
  return res.status === 0 && res.stdout.trim() === 'true';
}

function printContainerLogs(containerName) {
  console.error(`\n--- Container logs (${containerName}) ---`);
  spawnSync('docker', ['logs', containerName], { stdio: 'inherit' });
  console.error('--- End of container logs ---\n');
}

async function waitForHealth(containerName, url) {
  const deadline = Date.now() + HEALTHCHECK_TIMEOUT_MS;
  console.log(`Waiting for healthcheck at ${url} (timeout: ${HEALTHCHECK_TIMEOUT_MS / 1000}s)...`);

  while (Date.now() < deadline) {
    if (!isContainerRunning(containerName)) {
      printContainerLogs(containerName);
      throw new Error(`Container ${containerName} stopped before passing healthcheck.`);
    }

    try {
      const res = await fetch(url);
      if (res.status === 200) {
        console.log('Healthcheck passed (200 OK).');
        return;
      }
    } catch {
      // Server not listening yet; keep polling until deadline.
    }

    await new Promise((r) => setTimeout(r, HEALTHCHECK_INTERVAL_MS));
  }

  printContainerLogs(containerName);
  throw new Error(`Healthcheck timed out after ${HEALTHCHECK_TIMEOUT_MS / 1000}s.`);
}

async function withStackContainer(stackArg, taskFn) {
  const { normalized, stackDir, imageTag, containerName } = resolveStack(stackArg);

  resetDb();

  console.log(`\nBuilding Docker image "${imageTag}" from ${stackDir}...`);
  runCommand('docker', ['build', '-t', imageTag, stackDir]);

  console.log(
    `\nStarting container "${containerName}" (--cpus=1.0, --memory=512m, port ${CONTAINER_PORT})...`
  );
  runCommand('docker', [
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
    await waitForHealth(containerName, `http://localhost:${CONTAINER_PORT}/health`);
    await taskFn(normalized);
  } finally {
    console.log(`\nCleaning up container "${containerName}"...`);
    spawnSync('docker', ['rm', '-f', containerName], { stdio: 'ignore' });
  }
}

async function runTests(stackArg) {
  const contractTestsDir = join(REPO_ROOT, 'verification-lab', '01-contract-tests');
  if (!existsSync(join(contractTestsDir, 'node_modules'))) {
    throw new Error(
      'Contract test dependencies not installed. Run: npm --prefix verification-lab/01-contract-tests install'
    );
  }

  await withStackContainer(stackArg, async () => {
    console.log('\nRunning contract test suite...');
    runCommand('npm', ['--prefix', contractTestsDir, 'test'], {
      shell: process.platform === 'win32',
      env: {
        ...process.env,
        API_URL: `http://localhost:${CONTAINER_PORT}`,
      },
    });
  });
}

async function runBench(stackArg) {
  const benchDir = join(REPO_ROOT, 'verification-lab', '02-load-benchmarks');
  if (!existsSync(join(benchDir, 'node_modules'))) {
    throw new Error(
      'Benchmark dependencies not installed. Run: npm --prefix verification-lab/02-load-benchmarks install'
    );
  }

  await withStackContainer(stackArg, async (normalized) => {
    console.log('\nRunning read catalog load benchmark...');
    runCommand(
      process.execPath,
      [join(benchDir, 'scripts', 'read-catalog.mjs'), `--stack=${normalized}`],
      {
        env: {
          ...process.env,
          API_URL: `http://localhost:${CONTAINER_PORT}`,
        },
      }
    );
  });
}

function runDx(extraArgs = []) {
  const dxScript = join(REPO_ROOT, 'verification-lab', '04-dx-metrics', 'measure.mjs');
  if (!existsSync(dxScript)) {
    throw new Error(`DX metrics script not found: ${dxScript}`);
  }

  const hasTarget = extraArgs.some((arg) => !arg.startsWith('--') || arg === '--all');
  const finalArgs = hasTarget ? extraArgs : ['--all', ...extraArgs];

  console.log('\nRunning DX metrics...');
  runCommand(process.execPath, [dxScript, ...finalArgs]);
}

function runProfile(extraArgs = []) {
  const profileScript = join(
    REPO_ROOT,
    'verification-lab',
    '03-resource-profiler',
    'profile.mjs'
  );
  if (!existsSync(profileScript)) {
    throw new Error(`Resource profiler script not found: ${profileScript}`);
  }

  console.log('\nRunning resource profiler...');
  runCommand(process.execPath, [profileScript, ...extraArgs]);
}


async function main() {
  const [command, ...args] = process.argv.slice(2);
  const [stackArg] = args;

  switch (command) {
    case 'reset-db':
      resetDb();
      break;
    case 'test':
      await runTests(stackArg);
      break;
    case 'bench':
      await runBench(stackArg);
      break;
    case 'dx':
      runDx(args);
      break;
    case 'profile':
      runProfile(args);
      break;
    default:
      printUsage();
      process.exitCode = command ? 1 : 0;
  }
}

main().catch((err) => {
  console.error(`\n[lab error] ${err.message}`);
  process.exit(1);
});
