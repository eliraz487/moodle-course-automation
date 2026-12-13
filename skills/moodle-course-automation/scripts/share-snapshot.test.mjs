import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {createSnapshot, classifyFile, sanitizeExample, scanText, removeCredentialDefaults} from './share-snapshot.mjs';

const git = (root, args) => execFileSync('git', args, {cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe']});
function fixture(t) {
  const parent = fs.mkdtempSync(path.join(os.tmpdir(), 'moodle-skill-test-'));
  // The OS-generated directory is the only recursive cleanup target.
  t.after(() => {
    assert.ok(path.resolve(parent).startsWith(path.resolve(os.tmpdir()) + path.sep));
    fs.rmSync(parent, {recursive: true, force: true});
  });
  const root = path.join(parent, 'repo');
  fs.mkdirSync(path.join(root, 'src'), {recursive: true});
  fs.writeFileSync(path.join(root, 'package.json'), JSON.stringify({name: 'word-automation-server'}));
  fs.writeFileSync(path.join(root, 'src', 'index.ts'), 'export const value = 1;\n');
  fs.writeFileSync(path.join(root, '.gitignore'), '.env\noutput/\nnode_modules/\n');
  git(root, ['init', '-q']);
  git(root, ['add', '.']);
  git(root, ['-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid', 'commit', '-qm', 'fixture']);
  return {root, parent, out: path.join(parent, 'snapshot')};
}

test('excludes secrets, raw documents, generated files and operator records', () => {
  for (const name of ['.env', '.env.local', 'server/.env', 'server/output/a.json', 'node_modules/a.js', '.npm-cache/a.js', 'scripts/qa/configs/targets.json', 'docs/transcript.md', 'key.pem', 'assets/lesson.docx', 'auth.json', 'src/storage-state.json']) assert.ok(!['source', 'env-example'].includes(classifyFile(name)), name);
  for (const name of ['src/a.ts', 'scripts/qa/a.mjs', 'src/template.json', 'server/src/a.ts', 'client/package.json', 'server/tsconfig.json', '.agents/skills/example/SKILL.md', 'assets/banner.png', 'docs/portability/HANDOVER.md', 'manifests/module-skills.json']) assert.equal(classifyFile(name), 'source', name);
});

test('rejects traversal and archive-option paths', () => {
  for (const name of ['../x', '/x', 'C:/x', 'src/../x', 'src\\x', 'src/x\n--bad']) assert.equal(classifyFile(name), 'unsafe-path');
});

test('keeps source data hooks while excluding operator datasets at package roots', () => {
  for (const name of ['src/hooks/data/queryClient.ts', 'src/hooks/data/useRender.ts', 'client/src/hooks/data/useDatasets.ts']) assert.equal(classifyFile(name), 'source');
  for (const name of ['data/lessons.json', 'datasets/private.json', 'server/data/learners.json', 'client/datasets/course.json']) assert.equal(classifyFile(name), 'private-or-generated');
});

test('env templates keep names, not credentials, connection strings or comments', () => {
  const actual = sanitizeExample('PORT=3001\nMOODLE_PASSWORD=not-for-sharing\n# private hint\nPOSTGRES_HOST=private-host\nVITE_KEY=not-for-browser\n');
  assert.equal(actual, 'PORT=3001\nMOODLE_PASSWORD=\n\nPOSTGRES_HOST=\nVITE_KEY=\n');
});

test('scanner reports rules and lines, never matched values', () => {
  const secret = 'internal-' + 'credential';
  const text = `const PASSWORD = "${secret}";\nconst endpoint = "https://someone:${secret}@example.invalid";`;
  const report = scanText(text);
  assert.ok(report.some(f => f.rule === 'credential-literal' && f.line === 1));
  assert.ok(report.some(f => f.rule === 'url-credential' && f.line === 2));
  assert.ok(!JSON.stringify(report).includes(secret));
  assert.equal(scanText('const PASSWORD = process.env.MOODLE_PASSWORD;').length, 0);
  assert.equal(scanText('const PASSWORD = "<set-locally>";').length, 0);
  const token = ['private', 'session', 'key'].join('');
  const urlReport = scanText(`https://example.invalid/edit?sesskey=${token}`);
  assert.ok(urlReport.some(f => f.rule === 'url-access-token'));
  assert.ok(!JSON.stringify(urlReport).includes(token));
});

test('export removes credential defaults but retains non-credential defaults', () => {
  const password = 'demo-' + 'credential';
  const result = removeCredentialDefaults(`const a = process.env.SOURCE_PASSWORD ?? "${password}"; const b = process.env.PORT ?? "3001";`);
  assert.equal(result.count, 1);
  assert.equal(result.text, 'const a = process.env.SOURCE_PASSWORD ?? ""; const b = process.env.PORT ?? "3001";');
});

test('captures tracked, staged, unstaged and new source without touching Git state', t => {
  const {root, out} = fixture(t);
  fs.writeFileSync(path.join(root, 'src', 'index.ts'), 'export const value = 2;\n');
  git(root, ['add', 'src/index.ts']);
  fs.writeFileSync(path.join(root, 'src', 'index.ts'), 'export const value = 3;\n');
  fs.writeFileSync(path.join(root, 'src', 'new.ts'), 'export const added = true;\n');
  fs.writeFileSync(path.join(root, '.env'), 'SECRET=private\n');
  fs.writeFileSync(path.join(root, '.env.example'), 'MOODLE_PASSWORD=private\nPORT=3001\n');
  const before = git(root, ['status', '--porcelain']);
  const result = createSnapshot({repo: root, out, archive: true});
  const extracted = path.join(out, result.project);
  assert.equal(fs.readFileSync(path.join(extracted, 'src/index.ts'), 'utf8'), 'export const value = 3;\n');
  assert.ok(fs.existsSync(path.join(extracted, 'src/new.ts')));
  assert.ok(!fs.existsSync(path.join(extracted, '.env')));
  assert.equal(fs.readFileSync(path.join(extracted, '.env.example'), 'utf8'), 'MOODLE_PASSWORD=\nPORT=3001\n');
  assert.equal(before, git(root, ['status', '--porcelain']));
  assert.ok(fs.statSync(result.archive).size > 0);
  const manifest = JSON.parse(fs.readFileSync(path.join(extracted, 'SOURCE_SNAPSHOT.json')));
  assert.ok(manifest.changedFiles.some(f => f.path === 'src/index.ts' && f.status === 'MM'));
  assert.ok(manifest.changedFiles.some(f => f.path === 'src/new.ts' && f.status === '??'));
  assert.equal(manifest.baseCommit, git(root, ['rev-parse', 'HEAD']).trim());
});

test('detected credentials prevent source copying and archiving', t => {
  const {root, out} = fixture(t);
  fs.writeFileSync(path.join(root, 'src/unsafe.ts'), 'const password = "' + 'internal-secret' + '";');
  const result = createSnapshot({repo: root, out, archive: true});
  assert.equal(result.status, 'blocked-secret-review');
  assert.ok(!fs.existsSync(path.join(out, result.project)));
  assert.ok(!result.archive);
  assert.ok(!fs.readFileSync(result.report, 'utf8').includes('internal-secret'));
});

test('refuses existing output and source-contained output', t => {
  const {root, out} = fixture(t);
  fs.mkdirSync(out);
  fs.writeFileSync(path.join(out, 'keep.txt'), 'keep');
  assert.throws(() => createSnapshot({repo: root, out}), /already exists/u);
  assert.equal(fs.readFileSync(path.join(out, 'keep.txt'), 'utf8'), 'keep');
  assert.throws(() => createSnapshot({repo: root, out: path.join(root, 'snapshot')}), /outside/u);
});

test('does not mistake a nested directory or archival package for the current repo', t => {
  const {root, out} = fixture(t);
  assert.throws(() => createSnapshot({repo: path.join(root, 'src'), out}), /exact independent/u);
  fs.writeFileSync(path.join(root, 'package.json'), JSON.stringify({name: 'word-automation'}));
  assert.throws(() => createSnapshot({repo: root, out}), /Unsupported project/u);
});

test('accepts an identical repository directory with Windows path casing differences', {skip: process.platform !== 'win32'}, t => {
  const {root, out} = fixture(t);
  const alternateCase = root.replace(/^[a-z]:/iu, drive => drive === drive.toUpperCase() ? drive.toLowerCase() : drive.toUpperCase());
  const result = createSnapshot({repo: alternateCase, out});
  assert.equal(result.project, 'word-automation-server');
  assert.ok(fs.existsSync(path.join(out, result.project, 'src/index.ts')));
});

test('portable export omits operator history and deployment while keeping source changes', t => {
  const {root, out} = fixture(t);
  for (const name of ['docs/portability/HANDOVER.md', 'manifests/module-tools.json', '.agents/skills/local/SKILL.md', 'deploy/private-host.json', '.gitlab-ci.yml']) {
    const target = path.join(root, name);
    fs.mkdirSync(path.dirname(target), {recursive: true});
    fs.writeFileSync(target, 'operator-specific-history');
  }
  const result = createSnapshot({repo: root, out, portable: true});
  const target = path.join(out, result.project);
  assert.ok(fs.existsSync(path.join(target, 'src/index.ts')));
  assert.ok(!fs.existsSync(path.join(target, 'docs')));
  assert.ok(!fs.existsSync(path.join(target, 'deploy')));
  assert.ok(!fs.existsSync(path.join(target, '.agents')));
  const manifest = JSON.parse(fs.readFileSync(path.join(target, 'SOURCE_SNAPSHOT.json')));
  assert.equal(manifest.distributionMode, 'portable-no-operator-handover');
});

test('review exceptions require an exact current hash and cannot suppress token findings', t => {
  const {root, out, parent} = fixture(t);
  const text = 'const password = "' + 'nonsecret-fixture' + '";';
  fs.writeFileSync(path.join(root, 'src/fixture.ts'), text);
  const finding = scanText(text)[0];
  const review = {path: 'src/fixture.ts', ...finding, decision: 'synthetic-test-fixture'};
  assert.equal(createSnapshot({repo: root, out, reviews: [review]}).findings, undefined);
  fs.writeFileSync(path.join(root, 'src/fixture.ts'), text + ' // changed');
  assert.throws(() => createSnapshot({repo: root, out: path.join(parent, 'stale'), reviews: [review]}), /stale/u);
  assert.throws(() => createSnapshot({repo: root, out: path.join(parent, 'token'), reviews: [{...review, rule: 'credential-token'}]}), /Review exceptions/u);
});
