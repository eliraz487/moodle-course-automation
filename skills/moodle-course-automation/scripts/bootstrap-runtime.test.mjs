import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {prepareRuntime, archiveRuntime} from './prepare-runtime.mjs';
import {bootstrap, validateManifest, validateArchiveEntries} from './bootstrap-runtime.mjs';

const hash = bytes => createHash('sha256').update(bytes).digest('hex');
function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'moodle-public-test-'));
  t.after(() => {
    assert.ok(path.resolve(root).startsWith(path.resolve(os.tmpdir()) + path.sep));
    fs.rmSync(root, {recursive: true, force: true});
  });
  const source = path.join(root, 'source');
  fs.mkdirSync(path.join(source, 'src'), {recursive: true});
  const entries = {'package.json': JSON.stringify({name: 'word-automation-server'}), 'src/main.ts': 'export {};', 'README.md': 'private-old-onboarding', 'AGENTS.md': 'private-old-handover'};
  for (const [name, text] of Object.entries(entries)) fs.writeFileSync(path.join(source, name), text);
  fs.writeFileSync(path.join(source, 'SOURCE_SNAPSHOT.json'), JSON.stringify({project: 'word-automation-server', baseCommit: 'fixture', files: Object.entries(entries).map(([name, text]) => ({path: name, size: Buffer.byteLength(text), sha256: hash(text), mode: 0o644}))}));
  return {root, source};
}
function distribution(t) {
  const {root, source} = fixture(t);
  const output = path.join(root, 'word-automation-server');
  prepareRuntime({source, out: output});
  // Files created during validation must never enter a public archive.
  fs.writeFileSync(path.join(output, '.env'), 'private-fixture-not-shared');
  const archive = archiveRuntime(output, path.join(root, 'runtime.tar.gz'));
  const manifest = {schemaVersion: 1, projects: [{project: 'word-automation-server', url: 'https://github.com/eliraz487/runtime-fixture/releases/download/test/runtime.tar.gz', sha256: archive.sha256, bytes: archive.bytes, installDirectories: ['.'], backendDirectory: '.'}]};
  return {root, output, archive, manifest};
}

test('prepares independent source without copying installed dependencies or old handovers', t => {
  const {root, source} = fixture(t);
  fs.mkdirSync(path.join(source, 'node_modules'));
  fs.writeFileSync(path.join(source, 'node_modules', 'private.txt'), 'not-source');
  const output = path.join(root, 'published');
  const result = prepareRuntime({source, out: output});
  assert.equal(result.project, 'word-automation-server');
  assert.ok(!fs.existsSync(path.join(output, 'node_modules')));
  assert.ok(!fs.readFileSync(path.join(output, 'AGENTS.md'), 'utf8').includes('private-old-handover'));
  assert.ok(fs.existsSync(path.join(output, 'PUBLIC_RUNTIME_MANIFEST.json')));
  assert.throws(() => prepareRuntime({source, out: output}), /already exists/u);
});

test('rejects a source file changed after the privacy review', t => {
  const {root, source} = fixture(t);
  fs.writeFileSync(path.join(source, 'src/main.ts'), 'changed');
  assert.throws(() => prepareRuntime({source, out: path.join(root, 'out')}), /changed/u);
});

test('public preparation removes historical account defaults and account comments', t => {
  const {root, source} = fixture(t);
  const text = 'export const account = process.env.CLASSE_USERNAME ?? "legacy-source-user"; // Generated using user historical-name.\n';
  fs.writeFileSync(path.join(source, 'src/main.ts'), text);
  const file = path.join(source, 'SOURCE_SNAPSHOT.json');
  const snapshot = JSON.parse(fs.readFileSync(file));
  const item = snapshot.files.find(f => f.path === 'src/main.ts');
  item.sha256 = hash(text); item.size = Buffer.byteLength(text);
  fs.writeFileSync(file, JSON.stringify(snapshot));
  const target = path.join(root, 'public');
  prepareRuntime({source, out: target});
  const output = fs.readFileSync(path.join(target, 'src/main.ts'), 'utf8');
  assert.ok(!output.includes('legacy-source-user'));
  assert.ok(!output.includes('historical-name'));
  assert.ok(output.includes('process.env.CLASSE_USERNAME ?? ""'));
});

test('downloads/verifies/extracts a standalone runtime without credentials or private Git', async t => {
  const {root, archive, manifest} = distribution(t);
  const target = path.join(root, 'installed');
  const result = await bootstrap({to: target, manifest, fetchBytes: async () => fs.readFileSync(archive.archive)});
  assert.equal(result.privateRepositoryAccessRequired, false);
  assert.equal(result.credentialsRequested, false);
  assert.equal(result.applicationStarted, false);
  assert.equal(result.projects.length, 1);
  assert.ok(fs.existsSync(path.join(target, 'word-automation-server', 'src/main.ts')));
  assert.ok(!fs.existsSync(path.join(target, 'word-automation-server', '.env')));
  assert.throws(() => validateManifest({...manifest, projects: [manifest.projects[0], manifest.projects[0]]}), /duplicate/u);
});

test('refuses corrupt downloads before extraction and never overwrites an existing target', async t => {
  const {root, manifest} = distribution(t);
  const target = path.join(root, 'corrupt');
  await assert.rejects(bootstrap({to: target, manifest, fetchBytes: async () => Buffer.from('corrupt')}), /integrity/u);
  assert.deepEqual(fs.readdirSync(target), []);
  await assert.rejects(bootstrap({to: root, manifest}), /already exists/u);
  await assert.rejects(bootstrap({to: path.join(root, 'browser-only'), manifest, browser: true}), /requires/u);
});

test('rejects traversal, links, private files, duplicate archives and external manifests', () => {
  const required = 'word-automation-server/PUBLIC_RUNTIME_MANIFEST.json';
  for (const bad of ['../outside', '/outside', 'word-automation-server/../outside', 'word-automation-server/.env', 'word-automation-server/node_modules/private']) assert.throws(() => validateArchiveEntries([required, bad], ['-rw-------'], 'word-automation-server'), /unsafe|private/u);
  assert.throws(() => validateArchiveEntries([required], ['lrwx------ link'], 'word-automation-server'), /link/u);
  assert.throws(() => validateArchiveEntries([required, required], ['-rw-------'], 'word-automation-server'), /duplicate/u);
  const project = {project: 'word-automation-server', url: 'https://untrusted.invalid/runtime.tar.gz', sha256: 'a'.repeat(64), bytes: 100, installDirectories: ['.']};
  assert.throws(() => validateManifest({schemaVersion: 1, projects: [project]}), /GitHub/u);
  assert.throws(() => validateManifest({schemaVersion: 1, projects: [{...project, url: 'https://github.com/eliraz487/runtime-fixture/releases/download/test/runtime.tar.gz', backendDirectory: '../outside'}]}), /backend/u);
});
