import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const hash = bytes => createHash('sha256').update(bytes).digest('hex');
export function safeRelative(name) {
  return typeof name === 'string' && name.length > 0 && !/[\\\0\r\n:]/u.test(name) && !name.startsWith('/') && !name.split('/').some(p => !p || p === '.' || p === '..');
}

export function prepareRuntime({source, out}) {
  const root = fs.realpathSync(source);
  const destination = path.resolve(out);
  if (fs.existsSync(destination)) throw new Error('Runtime output already exists; nothing was overwritten.');
  const snapshot = JSON.parse(fs.readFileSync(path.join(root, 'SOURCE_SNAPSHOT.json'), 'utf8'));
  if (!['word-automation-server', 'word-automation-client', 'classe-automation'].includes(snapshot.project)) throw new Error('Unsupported runtime project.');
  const files = [];
  for (const item of snapshot.files) {
    if (!safeRelative(item.path)) throw new Error('Unsafe snapshot entry.');
    if (/^(?:AGENTS\.md|README\.md|assets\/course-images\/)/u.test(item.path)) continue;
    const full = path.join(root, item.path);
    if (!fs.lstatSync(full).isFile() || fs.lstatSync(full).isSymbolicLink()) throw new Error('Runtime source must contain regular files only.');
    let bytes = fs.readFileSync(full);
    if (hash(bytes) !== item.sha256) throw new Error('Source snapshot changed; refresh and re-review it.');
    if (/\.[cm]?[jt]sx?$/u.test(item.path)) {
      const text = bytes.toString('utf8')
        .replace(/(\bprocess\.env\.[A-Z_]*USERNAME\s*\?\?\s*)["'][^"'\r\n]+["']/gu, '$1""')
        .replace(/using user [^\r\n.]+\./gu, 'using an authorized account.');
      bytes = Buffer.from(text);
    }
    files.push({...item, bytes});
  }
  const commands = snapshot.project === 'classe-automation'
    ? 'Run npm ci and npm run build separately inside server/ and client/. Install Chromium in server/ with npx playwright install chromium. Start the server using the skill personal-account launcher on port 3002; client npm run dev uses port 5175. Database features are disabled by default.'
    : snapshot.project === 'word-automation-server'
      ? 'Run npm ci, npm run build and npx playwright install chromium. Start with the skill personal-account launcher on port 3001. Never copy credentials from another environment.'
      : 'Run npm ci and npm run build. Start with npm run dev on port 5174. The API proxy defaults to localhost:3001; install the separate Word backend too.';
  const generated = {
    'README.md': `# ${snapshot.project}\n\nPublic, independently packaged source snapshot for the Moodle Course Automation skill.\n\n${commands}\n\nSkill and personal-account setup: https://github.com/eliraz487/moodle-course-automation\n\nNo passwords, saved sessions, private course documents, production state or original Git history are included. Historical course/template IDs in source are examples, not authorized targets. Configure your own destination, examples and account before any write. Do not run historical QA/repair scripts with their defaults.\n\nKeep Word server, Word client and Classe independent. This public copy is not the private production repository. SOURCE_SNAPSHOT.json records upstream provenance; PUBLIC_RUNTIME_MANIFEST.json records distributed files. The original operator handovers were deliberately excluded. No new license is assigned by this snapshot. Third-party content and dependency rights remain separate.\n`,
    'AGENTS.md': `# Public runtime instructions\n\nUse this existing implementation, not a replacement converter. Read README.md, PUBLIC_RUNTIME_MANIFEST.json and the separately installed moodle-course-automation skill. Private handovers and machine manifests are intentionally not distributed; do not require them.\n\n${commands}\n\nPreserve local edits. Never commit .env, credentials, cookies, storage-state, learner data or output. Use the receiving operator's own account and scope. Do not execute historical live scripts with embedded targets. Live Moodle changes require the current task's authorization and fresh before/after verification. Keep Classe Live and safrut5781 rendering separate. Do not merge independent application repositories. Respond in the user's language.\n`,
  };
  for (const [name, text] of Object.entries(generated)) files.push({path: name, bytes: Buffer.from(text), mode: 0o644, transforms: ['generic-public-onboarding']});
  fs.mkdirSync(destination, {recursive: true});
  for (const item of files) {
    const full = path.join(destination, item.path);
    fs.mkdirSync(path.dirname(full), {recursive: true});
    fs.writeFileSync(full, item.bytes, {flag: 'wx', mode: item.mode});
  }
  fs.writeFileSync(path.join(destination, 'SOURCE_SNAPSHOT.json'), JSON.stringify({...snapshot, distributionNotes: ['Public runtime omits historical operator docs and unused generated course images. See PUBLIC_RUNTIME_MANIFEST.json for final distributed bytes.']}, null, 2), {flag: 'wx'});
  files.push({path: 'SOURCE_SNAPSHOT.json', bytes: fs.readFileSync(path.join(destination, 'SOURCE_SNAPSHOT.json'))});
  const manifest = {schemaVersion: 1, project: snapshot.project, sourceBaseCommit: snapshot.baseCommit, files: files.map(item => ({path: item.path, size: item.bytes.length, sha256: hash(item.bytes)}))};
  fs.writeFileSync(path.join(destination, 'PUBLIC_RUNTIME_MANIFEST.json'), JSON.stringify(manifest, null, 2), {flag: 'wx'});
  return {project: snapshot.project, files: files.length, directory: destination};
}

export function archiveRuntime(root, out) {
  if (fs.existsSync(out)) throw new Error('Archive already exists.');
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'PUBLIC_RUNTIME_MANIFEST.json'), 'utf8'));
  // Explicit file list: never include node_modules, .git or files created during local validation.
  const names = [...manifest.files.map(f => f.path), 'PUBLIC_RUNTIME_MANIFEST.json'];
  for (const name of names) if (!safeRelative(name)) throw new Error('Unsafe runtime archive entry.');
  execFileSync('tar', ['-czf', path.resolve(out), '-C', path.dirname(root), ...names.map(name => path.basename(root) + '/' + name)], {stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 16 * 1024 * 1024});
  return {archive: path.resolve(out), sha256: hash(fs.readFileSync(out)), bytes: fs.statSync(out).size};
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const args = process.argv.slice(2), value = flag => args[args.indexOf(flag) + 1];
    if (!args.includes('--source') || !args.includes('--out')) throw new Error('Usage: prepare-runtime.mjs --source <reviewed-snapshot> --out <new-independent-directory>');
    console.log(JSON.stringify(prepareRuntime({source: value('--source'), out: value('--out')})));
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
