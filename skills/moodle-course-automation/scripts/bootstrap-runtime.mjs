import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {safeRelative} from './prepare-runtime.mjs';

const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const manifestPath = fileURLToPath(new URL('../assets/runtime-manifest.json', import.meta.url));

export function validateManifest(manifest) {
  if (manifest.schemaVersion !== 1 || !Array.isArray(manifest.projects) || !manifest.projects.length) throw new Error('Runtime manifest is invalid.');
  const seen = new Set();
  for (const p of manifest.projects) {
    if (!['word-automation-server', 'word-automation-client', 'classe-automation'].includes(p.project) || seen.has(p.project)) throw new Error('Unknown or duplicate runtime.');
    seen.add(p.project);
    if (!/^[a-f0-9]{64}$/u.test(p.sha256) || !Number.isSafeInteger(p.bytes) || p.bytes < 1 || p.bytes > 64 * 1024 * 1024) throw new Error('Missing runtime checksum or size.');
    const url = new URL(p.url);
    if (url.protocol !== 'https:' || url.hostname !== 'github.com' || url.username || url.password || !/^\/eliraz487\/[^/]+\/releases\/download\//u.test(url.pathname)) throw new Error('Use a pinned public GitHub release URL.');
    if (!Array.isArray(p.installDirectories) || p.installDirectories.some(d => d !== '.' && !safeRelative(d))) throw new Error('Unsafe install directory.');
    if (p.backendDirectory !== undefined && p.backendDirectory !== '.' && !safeRelative(p.backendDirectory)) throw new Error('Unsafe backend directory.');
  }
  return manifest;
}

export function verifyRuntime(root, project) {
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'PUBLIC_RUNTIME_MANIFEST.json'), 'utf8'));
  if (manifest.project !== project || !Array.isArray(manifest.files)) throw new Error('Unexpected extracted runtime.');
  const seen = new Set();
  for (const item of manifest.files) {
    if (!safeRelative(item.path) || seen.has(item.path)) throw new Error('Unsafe or duplicate runtime path.');
    seen.add(item.path);
    const full = path.join(root, item.path);
    if (!fs.lstatSync(full).isFile() || fs.lstatSync(full).isSymbolicLink()) throw new Error('Runtime entries must be regular files.');
    const bytes = fs.readFileSync(full);
    if (bytes.length !== item.size || hash(bytes) !== item.sha256) throw new Error('Runtime file integrity check failed.');
  }
  const identity = relative => JSON.parse(fs.readFileSync(path.join(root, relative), 'utf8')).name;
  if (project === 'classe-automation') {
    if (identity('server/package.json') !== 'classe-automation-server' || identity('client/package.json') !== 'classe-automation-client') throw new Error('Classe identity mismatch.');
  } else if (identity('package.json') !== project) throw new Error('Package identity mismatch.');
  return manifest.files.length;
}

export function validateArchiveEntries(names, details, project) {
  if (new Set(names).size !== names.length) throw new Error('Archive contains duplicate entries.');
  for (const entry of names) {
    const name = entry.replace(/\/$/u, '');
    if (!safeRelative(name) || (name !== project && !name.startsWith(project + '/'))) throw new Error('Archive path is unsafe.');
    if (/(?:^|\/)(?:\.env(?:\.(?!example$)[^/]*)?|\.git|node_modules|output|private-state)(?:\/|$)/u.test(name)) throw new Error('Archive includes private/generated data.');
  }
  // tar verbose type prefixes identify links/devices before any extraction can follow them.
  if (details.some(line => line && !/^[-d]/u.test(line))) throw new Error('Archive contains a link or unsupported entry.');
  if (!names.includes(project + '/PUBLIC_RUNTIME_MANIFEST.json')) throw new Error('Runtime manifest is absent.');
}

function command(program, args, cwd) {
  const env = {...process.env};
  for (const key of Object.keys(env)) if (/^(?:MOODLE_|CLASSE_|SAFRUTMM_|GH_TOKEN$|GITHUB_TOKEN$|OPENAI_API_KEY$)/iu.test(key)) delete env[key];
  if (process.platform === 'win32') {
    // Only fixed installer commands reach cmd.exe; no user text is interpolated.
    const fixed = program === 'npm' ? 'npm ci --no-audit --no-fund' : 'npx --no-install playwright install chromium';
    execFileSync('cmd.exe', ['/d', '/s', '/c', fixed], {cwd, env, stdio: 'inherit', windowsHide: true});
  } else execFileSync(program, args, {cwd, env, stdio: 'inherit'});
}

export async function bootstrap({to, only = 'word', install = false, browser = false, manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')), fetchBytes} = {}) {
  validateManifest(manifest);
  if (!to || !['word', 'classe', 'all'].includes(only)) throw new Error('Provide --to <new-directory> and --only word|classe|all.');
  if (browser && !install) throw new Error('--browser requires --install.');
  const root = path.resolve(to);
  if (fs.existsSync(root)) throw new Error('Destination already exists. Nothing will be overwritten.');
  const selected = manifest.projects.filter(p => only === 'all' || (only === 'classe' ? p.project === 'classe-automation' : p.project.startsWith('word-')));
  if (!selected.length) throw new Error('No matching runtime.');
  fs.mkdirSync(root, {recursive: true});
  const download = fetchBytes ?? (async p => {
    const response = await fetch(p.url, {signal: AbortSignal.timeout(120_000)});
    if (!response.ok) throw new Error('Public runtime download failed (HTTP ' + response.status + '). No credentials are needed.');
    if (Number(response.headers.get('content-length') || 0) > 64 * 1024 * 1024) throw new Error('Runtime download is too large.');
    const chunks = []; let size = 0;
    for await (const chunk of response.body) { size += chunk.length; if (size > p.bytes) throw new Error('Unexpected runtime download size.'); chunks.push(Buffer.from(chunk)); }
    return Buffer.concat(chunks);
  });
  const installed = [];
  for (const p of selected) {
    console.log('Downloading public runtime: ' + p.project);
    const bytes = await download(p);
    if (bytes.length !== p.bytes || hash(bytes) !== p.sha256) throw new Error('Runtime archive integrity check failed. Nothing was extracted.');
    const archive = path.join(root, p.project + '.tar.gz');
    fs.writeFileSync(archive, bytes, {flag: 'wx'});
    const tar = args => execFileSync('tar', args, {encoding: 'utf8', maxBuffer: 32 * 1024 * 1024}).split(/\r?\n/u).filter(Boolean);
    validateArchiveEntries(tar(['-tzf', archive]), tar(['-tvzf', archive]), p.project);
    execFileSync('tar', ['-xzf', archive, '-C', root], {stdio: ['ignore', 'pipe', 'pipe']});
    const target = path.join(root, p.project);
    const files = verifyRuntime(target, p.project);
    if (install) for (const directory of p.installDirectories) command('npm', ['ci', '--no-audit', '--no-fund'], path.resolve(target, directory));
    if (browser && p.backendDirectory !== undefined) command('npx', ['--no-install', 'playwright', 'install', 'chromium'], path.resolve(target, p.backendDirectory));
    installed.push({project: p.project, directory: target, verifiedFiles: files, dependenciesInstalled: install});
  }
  return {projects: installed, credentialsRequested: false, privateRepositoryAccessRequired: false, applicationStarted: false};
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const args = process.argv.slice(2), options = {};
    for (let i = 0; i < args.length; i++) {
      if (['--install', '--browser'].includes(args[i])) options[args[i].slice(2)] = true;
      else if (['--to', '--only'].includes(args[i]) && args[i + 1]) options[args[i].slice(2)] = args[++i];
      else throw new Error('Usage: bootstrap-runtime.mjs --to <new-directory> [--only word|classe|all] [--install] [--browser]');
    }
    console.log(JSON.stringify(await bootstrap(options)));
  } catch (error) { console.error(error?.status !== undefined ? 'A runtime install/extract command failed. Original files were not overwritten.' : error.message); process.exitCode = 1; }
}
