import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const textExtensions = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.json', '.md', '.txt', '.html', '.css', '.scss', '.sass', '.yaml', '.yml', '.toml', '.sql', '.xml', '.sh', '.ps1', '.prisma']);
const assetExtensions = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg', '.ico', '.woff', '.woff2', '.ttf', '.otf']);
const rootNames = new Set(['AGENTS.md', 'README.md', 'LICENSE', 'LICENSE.md', 'NOTICE', 'package.json', 'package-lock.json', '.gitignore', '.gitattributes', '.dockerignore', '.gitlab-ci.yml', 'Dockerfile', 'Dockerfile.cloud', 'index.html', 'nginx.conf.template']);
const safePorts = new Set(['PORT', 'BACKEND_HOST_PORT', 'POSTGRES_PORT', 'POSTGRES_HOST_PORT']);

function git(root, args) {
  return execFileSync('git', ['-c', 'core.quotepath=false', ...args], {cwd: root, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe']});
}

function inside(parent, child) {
  const relative = path.relative(parent, child);
  return relative === '' || (!relative.startsWith(`..${path.sep}`) && relative !== '..' && !path.isAbsolute(relative));
}

function resolveFuturePath(target) {
  let ancestor = target;
  const suffix = [];
  while (!fs.existsSync(ancestor)) {
    suffix.unshift(path.basename(ancestor));
    const parent = path.dirname(ancestor);
    if (parent === ancestor) throw new Error('Could not resolve the output location.');
    ancestor = parent;
  }
  return path.join(fs.realpathSync(ancestor), ...suffix);
}

export function classifyFile(name) {
  if (name.includes('\\') || name.includes('\n') || name.includes('\r') || name.includes('\0') || name.startsWith('/') || /^[A-Za-z]:/u.test(name) || name.split('/').some(p => p === '..' || p === '.')) return 'unsafe-path';
  const parts = name.split('/');
  const base = parts.at(-1);
  if (parts.some(p => /^(?:\.git|node_modules|output|dist|build|coverage|temp|tmp|uploads|backups|private-state|private-audit|browser-profiles|\.npm-cache|\.stitch|\.module-local|\.deployment-secrets|\.playwright[^/]*|\.migration[^/]*)$/iu.test(p)) || /^(?:(?:server|client)\/)?(?:data|datasets)\//iu.test(name)) return 'private-or-generated';
  if (/^(?:auth|credentials|secrets|storage[-_]state|moodle[-_]storage[-_]state|Cookies|Login Data|Web Data)(?:\..*)?$/iu.test(base) || /(?:production-access|pasted-text|transcript)/iu.test(base)) return 'private-file';
  if (base.startsWith('.env') && base !== '.env.example') return 'environment';
  if (/\.(?:log|pem|key|pfx|p12|htpasswd|sqlite\w*|db|zip|gz|7z|docx?|docm|pdf|pptx?|xlsx?|csv)$/iu.test(base)) return 'private-input-or-artifact';
  if (/^docs\/portability\/(?:HANDOVER|SYSTEM_OVERVIEW|ARCHITECTURE|CURRENT_STATE|KNOWN_ISSUES)\.md$/u.test(name)) return 'source';
  if (/^manifests\/module-(?:agents|automations|browser|components|mcp|skills|tools)\.json$/u.test(name)) return 'source';
  if (/^(?:manifests|docs|\.codex)\//u.test(name)) return 'operator-documentation';
  if (base === '.env.example') return 'env-example';
  const config = /^(?:tsconfig[^/]*\.json|(?:vite|eslint)\.config\.[cm]?[jt]s|(?:docker-)?compose[^/]*\.ya?ml)$/u.test(base);
  if (!name.includes('/') && (rootNames.has(base) || config)) return 'source';
  const scoped = name.replace(/^(?:server|client)\//u, '');
  if (/^(?:src|scripts|tests?|public|assets|shared|deploy|migrations|prisma|\.agents\/skills|\.github\/workflows)\//u.test(scoped)) {
    if (/^scripts\/qa\/configs\//u.test(scoped)) return 'operator-configuration';
    return textExtensions.has(path.extname(base).toLowerCase()) || assetExtensions.has(path.extname(base).toLowerCase()) || rootNames.has(base) ? 'source' : 'unsupported';
  }
  if (/^(?:server|client)\//u.test(name) && (rootNames.has(scoped) || config)) return 'source';
  return 'out-of-scope';
}

export function sanitizeExample(text) {
  return text.split(/\r?\n/u).map(line => {
    const match = /^(\s*(?:export\s+)?)([A-Za-z_][A-Za-z0-9_]*)(\s*=)(.*)$/u.exec(line);
    if (!match) return '';
    const [, prefix, key, equal, value] = match;
    const keep = safePorts.has(key) && /^\d{1,5}$/u.test(value.trim());
    return `${prefix}${key}${equal}${keep ? value.trim() : ''}`;
  }).join('\n');
}

export function scanText(text) {
  const patterns = [
    ['private-key', /-----BEGIN (?:[A-Z ]+ )?PRIVATE KEY-----/gu],
    ['credential-token', /\b(?:gh[pousr]_[A-Za-z0-9_]{20,}|github_pat_[A-Za-z0-9_]{20,}|glpat-[A-Za-z0-9_-]{16,}|sk-(?:proj-|svcacct-)?[A-Za-z0-9_-]{24,}|AIza[A-Za-z0-9_-]{30,}|AQ\.[A-Za-z0-9_-]{25,})\b/gu],
    ['url-credential', /https?:\/\/[^\s/@"'<>]+:[^\s/@"'<>]+@/gu],
    ['url-access-token', /[?&](?:amp;)?(?:sesskey|access_token|api_key|auth_token|token)=([A-Za-z0-9_-]{8,})/gu],
    ['credential-literal', /\b(?:[A-Z_]*(?:PASSWORD|PASSWD|SECRET|API_KEY|ACCESS_TOKEN|AUTH_TOKEN)|password|passwd|secret|apiKey|api_key|accessToken|authorization|sesskey)\s*["']?\s*[:=]\s*["']([^"'\r\n]{4,})["']/gu],
    ['credential-fallback', /\b(?:process\.env(?:\.[A-Z_]*(?:PASSWORD|SECRET|TOKEN|API_KEY)|\[['"][A-Z_]*(?:PASSWORD|SECRET|TOKEN|API_KEY)['"]\]))\s*\?\?\s*["']([^"'\r\n]+)["']/gu],
  ];
  const findings = [];
  for (const [rule, pattern] of patterns) {
    for (const match of text.matchAll(pattern)) {
      const value = match[1] ?? '';
      if (value && /^(?:<[^>]+>|\$\{[^}]+\}|(?:your|example|dummy|fake|test|synthetic|placeholder|replace|change)[-_ ].*|Bearer\s+\$\{.*|\s*)$/iu.test(value)) continue;
      const line = text.slice(0, match.index).split('\n').length;
      findings.push({rule, line, lineSha256: sha256(text.split('\n')[line - 1])});
    }
  }
  return findings;
}

export function removeCredentialDefaults(text) {
  let count = 0;
  const result = text.replace(/(\bprocess\.env(?:\.[A-Z_]*(?:PASSWORD|SECRET|TOKEN|API_KEY)|\[['"][A-Z_]*(?:PASSWORD|SECRET|TOKEN|API_KEY)['"]\])\s*\?\?\s*)["']([^"'\r\n]+)["']/gu, (_match, prefix) => {
    count++;
    return `${prefix}""`;
  });
  return {text: result, count};
}

function projectIdentity(root) {
  const pkg = path.join(root, 'package.json');
  if (fs.existsSync(pkg)) {
    const {name} = JSON.parse(fs.readFileSync(pkg, 'utf8'));
    if (['word-automation-server', 'word-automation-client'].includes(name)) return name;
  }
  const server = path.join(root, 'server', 'package.json');
  const client = path.join(root, 'client', 'package.json');
  if (fs.existsSync(server) && fs.existsSync(client) && JSON.parse(fs.readFileSync(server, 'utf8')).name === 'classe-automation-server' && JSON.parse(fs.readFileSync(client, 'utf8')).name === 'classe-automation-client') return 'classe-automation';
  throw new Error('Unsupported project identity. Use an active independent repository, not an archive or parent directory.');
}

export function createSnapshot({repo, out, archive = false, reviews = [], portable = false}) {
  const root = fs.realpathSync(path.resolve(repo));
  const destination = path.resolve(out);
  if (inside(root, resolveFuturePath(destination))) throw new Error('Destination must be outside the source repository.');
  if (fs.existsSync(destination)) throw new Error('Destination already exists; original artifacts will not be overwritten.');
  const toplevel = fs.realpathSync(git(root, ['rev-parse', '--show-toplevel']).trim());
  // Git for Windows can return a different drive/path casing than Node realpath.
  const rootIdentity = fs.statSync(root);
  const gitIdentity = fs.statSync(toplevel);
  if (rootIdentity.dev !== gitIdentity.dev || rootIdentity.ino !== gitIdentity.ino) throw new Error('Select the exact independent Git repository root.');
  const project = projectIdentity(root);
  const commit = git(root, ['rev-parse', 'HEAD']).trim();
  const branch = git(root, ['rev-parse', '--abbrev-ref', 'HEAD']).trim();
  const names = [...new Set(git(root, ['ls-files', '--cached', '--others', '--exclude-standard', '-z']).split('\0').filter(Boolean))].sort();
  const included = [];
  const omittedCounts = {};
  const findings = [];
  const reviewedFindings = [];
  const usedReviews = new Set();
  const categoryFor = name => {
    if (portable && /^(?:docs\/portability\/|manifests\/|\.agents\/|deploy\/|server\/deploy\/|\.github\/|\.gitlab-ci\.yml$)/u.test(name)) return 'operator-handover-or-deployment';
    return classifyFile(name);
  };
  for (const review of reviews) {
    if (review.rule !== 'credential-literal' || !['synthetic-test-fixture', 'non-secret-code'].includes(review.decision) || !/^[a-f0-9]{64}$/u.test(review.lineSha256 ?? '')) throw new Error('Review exceptions require an exact line hash, a supported finding rule and a non-secret classification.');
  }
  const addOmission = reason => { omittedCounts[reason] = (omittedCounts[reason] ?? 0) + 1; };
  for (const name of names) {
    const category = categoryFor(name);
    if (!['source', 'env-example'].includes(category)) { addOmission(category); continue; }
    const full = path.resolve(root, name);
    if (!inside(root, full)) throw new Error('A candidate path escapes the source repository.');
    if (!fs.existsSync(full)) { addOmission('deleted'); continue; }
    if (!fs.lstatSync(full).isFile() || fs.lstatSync(full).isSymbolicLink() || !inside(root, fs.realpathSync(full))) throw new Error('A candidate is a symlink, submodule, non-file, or outside the repository.');
    let bytes = fs.readFileSync(full);
    if (bytes.length > 64 * 1024 * 1024) throw new Error('An oversized source file requires explicit review.');
    const transforms = [];
    if (category === 'env-example') {
      bytes = Buffer.from(sanitizeExample(bytes.toString('utf8')));
      transforms.push('blank-environment-example-values');
    }
    if (category === 'env-example' || textExtensions.has(path.extname(name).toLowerCase()) || ['Dockerfile', 'Dockerfile.cloud', 'LICENSE', 'NOTICE'].includes(path.basename(name))) {
      const sanitized = removeCredentialDefaults(bytes.toString('utf8'));
      if (sanitized.count) {
        bytes = Buffer.from(sanitized.text);
        transforms.push(`remove-credential-environment-defaults:${sanitized.count}`);
      }
      for (const finding of scanText(bytes.toString('utf8'))) {
        const index = reviews.findIndex(r => r.path === name && r.rule === finding.rule && r.line === finding.line && r.lineSha256 === finding.lineSha256);
        if (index < 0) findings.push({path: name, ...finding});
        else { usedReviews.add(index); reviewedFindings.push({...reviews[index]}); }
      }
    }
    included.push({path: name, bytes, mode: fs.statSync(full).mode & 0o777, sha256: sha256(bytes), transforms});
  }
  if (usedReviews.size !== reviews.length) throw new Error('A review exception is stale or duplicated. Re-inspect it instead of applying an outdated exception.');
  if (!included.length) throw new Error('No source files were selected.');
  // Scan before copying so a failed review never leaves a distributable source tree.
  fs.mkdirSync(destination, {recursive: true});
  const report = {project, status: findings.length ? 'blocked-secret-review' : 'heuristic-scan-passed-review-required', findings, reviewedFindings, omittedCounts, scannerLimit: 'Heuristic text scan only. Not a privacy, copyright, license, binary, or full security certification. No publication was performed.'};
  fs.writeFileSync(path.join(destination, 'REVIEW_REPORT.json'), JSON.stringify(report, null, 2));
  if (findings.length) return {project, status: report.status, files: included.length, findings: findings.length, report: path.join(destination, 'REVIEW_REPORT.json')};
  const target = path.join(destination, project);
  fs.mkdirSync(target);
  for (const item of included) {
    const final = path.join(target, item.path);
    fs.mkdirSync(path.dirname(final), {recursive: true});
    fs.writeFileSync(final, item.bytes, {flag: 'wx', mode: item.mode});
  }
  const states = git(root, ['status', '--porcelain=v1', '-z', '--untracked-files=all']).split('\0');
  const changedFiles = [];
  for (let i = 0; i < states.length; i++) {
    const entry = states[i];
    if (!entry) continue;
    const status = entry.slice(0, 2), name = entry.slice(3);
    if (['source', 'env-example'].includes(categoryFor(name))) changedFiles.push({path: name, status});
    if (/[RC]/u.test(status)) i++;
  }
  const manifest = {schemaVersion: 1, project, capturedAt: new Date().toISOString(), branch, baseCommit: commit, state: 'working-tree-not-git-history', changedFiles, omittedCounts, files: included.map(({path: name, bytes, mode, sha256: digest, transforms}) => ({path: name, size: bytes.length, mode, sha256: digest, transforms})), notes: ['Staged and unstaged layers are represented by final working-tree bytes; the Git index and history are not exported.', 'Nonignored untracked source is included; ignored files and private/generated materials are not.', '.env.example values are blanked except selected numeric ports. Nonempty credential environment fallbacks are removed only in export copies; originals are unchanged.', 'Selected portability handovers/tool manifests are included after the same heuristic scan. Other operator documentation, machine manifests and private configuration are excluded; consult the curated skill and fill in local settings.', 'No license is granted by this manifest. Review ownership, curriculum content and dependency licenses before public redistribution.']};
  fs.writeFileSync(path.join(target, 'SOURCE_SNAPSHOT.json'), JSON.stringify(manifest, null, 2));
  if (portable) {
    manifest.distributionMode = 'portable-no-operator-handover';
    manifest.notes.push('Operator handovers, tool manifests, embedded local skills and deployment records are omitted. Read the separately distributed moodle-course-automation skill for current onboarding. Historical course/template IDs inside source are examples, not authorized destinations.');
    fs.writeFileSync(path.join(target, 'SOURCE_SNAPSHOT.json'), JSON.stringify(manifest, null, 2));
  }
  let archivePath;
  if (archive) {
    archivePath = path.join(destination, `${project}.tar.gz`);
    execFileSync('tar', ['-czf', archivePath, '-C', destination, project], {stdio: ['ignore', 'pipe', 'pipe']});
    fs.writeFileSync(`${archivePath}.sha256`, `${sha256(fs.readFileSync(archivePath))}  ${path.basename(archivePath)}\n`);
  }
  return {project, status: report.status, files: included.length, changedFiles: changedFiles.length, archive: archivePath, report: path.join(destination, 'REVIEW_REPORT.json')};
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const args = process.argv.slice(2);
    const value = flag => args[args.indexOf(flag) + 1];
    if (!args.includes('--repo') || !args.includes('--out') || !value('--repo') || !value('--out')) throw new Error('Usage: node share-snapshot.mjs --repo <repository-root> --out <new-external-directory> [--archive] [--portable] [--review <review.json>]');
    const reviews = args.includes('--review') ? JSON.parse(fs.readFileSync(value('--review'), 'utf8')) : [];
    const result = createSnapshot({repo: value('--repo'), out: value('--out'), archive: args.includes('--archive'), portable: args.includes('--portable'), reviews});
    console.log(JSON.stringify(result));
    if (result.status === 'blocked-secret-review') process.exitCode = 2;
  } catch (error) {
    // Child process stderr can contain sensitive paths or remote credentials.
    console.error(error?.status !== undefined ? 'Snapshot failed: a local Git or archive operation failed.' : error.message);
    process.exitCode = 1;
  }
}
