import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..', '..');
const IMPLEMENTATIONS_DIR = path.join(ROOT_DIR, 'implementations');
const RESULTS_DIR = path.join(ROOT_DIR, 'reports', 'results');

const CODE_EXTENSIONS = new Set([
  '.js', '.mjs', '.cjs',
  '.ts', '.mts', '.cts',
  '.jsx', '.tsx',
]);

const IGNORED_DIRS = new Set([
  'node_modules',
  'dist',
  'build',
  '.next',
  '.git',
  'coverage',
]);

const CONFIG_PATTERNS = [
  /^package\.json$/,
  /^tsconfig(\..+)?\.json$/,
  /^Dockerfile$/,
  /^\.dockerignore$/,
  /^nest-cli\.json$/,
  /^next\.config\.(js|mjs|ts)$/,
  /^deno\.jsonc?$/,
  /^bunfig\.toml$/,
];

/**
 * Remove comentários preservando strings (evita quebrar "http://...")
 * e retorna contagem de linhas totais e SLOC (linhas efetivas de código).
 */
function countLines(content) {
  const rawLines = content.split(/\r?\n/);
  const totalLines = content.length === 0 ? 0 : rawLines.length;

  let cleaned = '';
  let i = 0;
  let inSingle = false;
  let inDouble = false;
  let inTemplate = false;
  let inLineComment = false;
  let inBlockComment = false;

  while (i < content.length) {
    const ch = content[i];
    const next = content[i + 1];

    if (inLineComment) {
      if (ch === '\n') {
        inLineComment = false;
        cleaned += '\n';
      }
      i++;
      continue;
    }

    if (inBlockComment) {
      if (ch === '*' && next === '/') {
        inBlockComment = false;
        i += 2;
      } else {
        if (ch === '\n') cleaned += '\n';
        i++;
      }
      continue;
    }

    if (inSingle) {
      cleaned += ch;
      if (ch === '\\' && next !== undefined) {
        cleaned += next;
        i += 2;
        continue;
      }
      if (ch === "'") inSingle = false;
      i++;
      continue;
    }

    if (inDouble) {
      cleaned += ch;
      if (ch === '\\' && next !== undefined) {
        cleaned += next;
        i += 2;
        continue;
      }
      if (ch === '"') inDouble = false;
      i++;
      continue;
    }

    if (inTemplate) {
      cleaned += ch;
      if (ch === '\\' && next !== undefined) {
        cleaned += next;
        i += 2;
        continue;
      }
      if (ch === '`') inTemplate = false;
      i++;
      continue;
    }

    if (ch === '/' && next === '/') {
      inLineComment = true;
      i += 2;
      continue;
    }

    if (ch === '/' && next === '*') {
      inBlockComment = true;
      i += 2;
      continue;
    }

    if (ch === "'") inSingle = true;
    else if (ch === '"') inDouble = true;
    else if (ch === '`') inTemplate = true;

    cleaned += ch;
    i++;
  }

  const sloc = cleaned
    .split(/\r?\n/)
    .filter((line) => line.trim().length > 0).length;

  return { totalLines, sloc };
}

function collectCodeFiles(dir) {
  const files = [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });

  for (const entry of entries) {
    if (IGNORED_DIRS.has(entry.name)) continue;

    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectCodeFiles(fullPath));
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name);
      if (CODE_EXTENSIONS.has(ext)) {
        files.push(fullPath);
      }
    }
  }

  return files;
}

function countDependencies(stackDir) {
  const pkgPath = path.join(stackDir, 'package.json');
  if (!fs.existsSync(pkgPath)) {
    return { directDeps: 0, devDeps: 0, transitivePackages: 0 };
  }

  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
  const directDeps = Object.keys(pkg.dependencies ?? {}).length;
  const devDeps = Object.keys(pkg.devDependencies ?? {}).length;

  if (directDeps === 0 && devDeps === 0) {
    return { directDeps: 0, devDeps: 0, transitivePackages: 0 };
  }

  const lockPath = path.join(stackDir, 'package-lock.json');
  if (fs.existsSync(lockPath)) {
    const lock = JSON.parse(fs.readFileSync(lockPath, 'utf8'));
    if (lock.packages && typeof lock.packages === 'object') {
      // Remove a entrada raiz ""
      const count = Object.keys(lock.packages).filter((k) => k !== '').length;
      return { directDeps, devDeps, transitivePackages: count };
    }
  }

  return { directDeps, devDeps, transitivePackages: null };
}

function countConfigFiles(stackDir) {
  const entries = fs.readdirSync(stackDir, { withFileTypes: true });
  return entries
    .filter((e) => e.isFile() && CONFIG_PATTERNS.some((rx) => rx.test(e.name)))
    .map((e) => e.name)
    .sort();
}

function measureStack(relativeStackPath) {
  const normalized = relativeStackPath.replace(/\\/g, '/').replace(/^implementations\//, '');
  const stackDir = path.join(IMPLEMENTATIONS_DIR, normalized);

  if (!fs.existsSync(stackDir) || !fs.statSync(stackDir).isDirectory()) {
    throw new Error(`Stack não encontrada: ${stackDir}`);
  }

  const codeFiles = collectCodeFiles(stackDir);
  let totalLines = 0;
  let sloc = 0;

  for (const file of codeFiles) {
    const content = fs.readFileSync(file, 'utf8');
    const counts = countLines(content);
    totalLines += counts.totalLines;
    sloc += counts.sloc;
  }

  const deps = countDependencies(stackDir);
  const configFiles = countConfigFiles(stackDir);

  return {
    stack: normalized,
    sourceFiles: codeFiles.length,
    sloc,
    totalLines,
    directDeps: deps.directDeps,
    devDeps: deps.devDeps,
    transitivePackages: deps.transitivePackages,
    configFilesCount: configFiles.length,
    configFiles,
  };
}

function discoverAllStacks() {
  const stacks = [];
  if (!fs.existsSync(IMPLEMENTATIONS_DIR)) return stacks;

  const levels = fs.readdirSync(IMPLEMENTATIONS_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .sort((a, b) => a.name.localeCompare(b.name));

  for (const level of levels) {
    const levelDir = path.join(IMPLEMENTATIONS_DIR, level.name);
    const impls = fs.readdirSync(levelDir, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .sort((a, b) => a.name.localeCompare(b.name));

    for (const impl of impls) {
      const implDir = path.join(levelDir, impl.name);
      const hasManifest =
        fs.existsSync(path.join(implDir, 'package.json')) ||
        fs.existsSync(path.join(implDir, 'Dockerfile'));

      if (hasManifest) {
        stacks.push(`${level.name}/${impl.name}`);
      }
    }
  }

  return stacks;
}

function main() {
  const args = process.argv.slice(2);
  const save = args.includes('--save');
  const all = args.includes('--all');
  const targets = args.filter((a) => !a.startsWith('--'));

  const stackList = all ? discoverAllStacks() : targets;

  if (stackList.length === 0) {
    console.error('Uso: node measure.mjs <stack-path> [--save]');
    console.error('  ou: node measure.mjs --all [--save]');
    console.error('Exemplo: node measure.mjs lv1-node-js/01-node-http');
    process.exit(1);
  }

  const results = stackList.map(measureStack);

  console.log('\n=== Steam Node Lab — DX Metrics ===\n');
  console.table(
    results.map((r) => ({
      Stack: r.stack,
      Arquivos: r.sourceFiles,
      SLOC: r.sloc,
      'Linhas Totais': r.totalLines,
      Deps: r.directDeps,
      DevDeps: r.devDeps,
      'Pacotes (Lock)': r.transitivePackages ?? 'N/A',
      Configs: r.configFilesCount,
    }))
  );

  if (save) {
    fs.mkdirSync(RESULTS_DIR, { recursive: true });
    const outFile = path.join(RESULTS_DIR, 'dx-metrics.json');
    const payload = {
      generatedAt: new Date().toISOString(),
      nodeVersion: process.version,
      results,
    };
    fs.writeFileSync(outFile, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
    console.log(`Relatório salvo em: ${path.relative(ROOT_DIR, outFile)}`);
  }
}

main();