import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {PassThrough} from 'node:stream';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {installSkill, skillFiles, skillRoot} from './install.mjs';
import {identifyProject, isolatedEnvironment, redactLines, runSession} from './account-session.mjs';

function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'moodle-personal-test-'));
  t.after(() => {
    assert.ok(path.resolve(root).startsWith(path.resolve(os.tmpdir()) + path.sep));
    fs.rmSync(root, {recursive: true, force: true});
  });
  return root;
}
const own = () => ({MOODLE_OPERATOR_USERNAME: 'synthetic-user', MOODLE_OPERATOR_PASSWORD: ['synthetic', 'personal'].join('-')});

test('installs a complete skill without network or replacing an existing installation', t => {
  const root = fixture(t), target = path.join(root, 'installed');
  const result = installSkill({to: target});
  assert.equal(result.networkAccessed, false);
  assert.ok(result.files >= 15);
  assert.deepEqual(skillFiles(target), skillFiles());
  assert.throws(() => installSkill({to: target}), /already exists/u);
  assert.ok(fs.existsSync(path.join(target, 'SKILL.md')));
});

test('refuses unexpected files in an installable skill', t => {
  const root = fixture(t);
  fs.writeFileSync(path.join(root, 'SKILL.md'), 'skill');
  fs.writeFileSync(path.join(root, '.env'), 'do-not-distribute');
  assert.throws(() => skillFiles(root), /Unexpected|Private/u);
});

test('replaces inherited Moodle credentials/session/targets and disables dotenv fallback', t => {
  const directory = fixture(t);
  const env = isolatedEnvironment({...own(), MOODLE_USERNAME: 'other-person', MOODLE_PASSWORD: 'not-this-account', MOODLE_COOKIE_HEADER: 'old-session', MOODLE_STORAGE_STATE_PATH: 'old-file', MOODLE_EDIT_URL: 'old-course', CLASSE_API_TOKEN: 'old-api', SAFRUTMM_PASSWORD: 'old-password', DOTENV_CONFIG_OVERRIDE: 'true', NODE_OPTIONS: '--import unsafe', PATH: 'keep-path'}, {directory, port: '3001'});
  assert.equal(env.MOODLE_USERNAME, own().MOODLE_OPERATOR_USERNAME);
  assert.equal(env.MOODLE_PASSWORD, own().MOODLE_OPERATOR_PASSWORD);
  assert.equal(env.MOODLE_COOKIE_HEADER, '');
  assert.equal(env.MOODLE_EDIT_URL, '');
  assert.equal(env.CLASSE_API_TOKEN, '');
  assert.equal(env.SAFRUTMM_PASSWORD, '');
  assert.equal(env.DOTENV_CONFIG_OVERRIDE, 'false');
  assert.equal(env.DOTENV_CONFIG_PATH, path.join(directory, 'empty.env'));
  assert.equal(env.MOODLE_STORAGE_STATE_PATH, path.join(directory, 'moodle-session.json'));
  assert.equal(env.NODE_OPTIONS, undefined);
  assert.equal(env.MOODLE_OPERATOR_PASSWORD, undefined);
  assert.equal(env.PATH, 'keep-path');
  assert.equal(env.ENABLE_DATABASE, 'false');
  const classeEnv = isolatedEnvironment({...own(), CLASSE_API_BASE_URL: 'https://untrusted.invalid', CLASSE_AUTH_BASE_URL: 'https://untrusted.invalid', CLASSE_OPERATOR_USERNAME: 'own-classe', CLASSE_OPERATOR_PASSWORD: 'synthetic-classe'}, {directory, port: '3002', classe: true});
  assert.equal(classeEnv.CLASSE_API_BASE_URL, undefined);
  assert.equal(classeEnv.CLASSE_AUTH_BASE_URL, undefined);
  assert.equal(classeEnv.CLASSE_USERNAME, 'own-classe');
  assert.equal(classeEnv.CLASSE_PASSWORD, 'synthetic-classe');
});

test('requires own credentials instead of accepting previous users or an incomplete Classe login', t => {
  const directory = fixture(t);
  assert.throws(() => isolatedEnvironment({MOODLE_USERNAME: 'previous', MOODLE_PASSWORD: 'previous'}, {directory, port: '3001'}), /Personal credentials/u);
  assert.throws(() => isolatedEnvironment(own(), {directory, port: '3001', classe: true}), /Classe credentials/u);
  assert.throws(() => isolatedEnvironment(own(), {directory, port: '0'}), /port/u);
});

test('only accepts known independent server identities, not archival or frontend packages', t => {
  const root = fixture(t);
  fs.writeFileSync(path.join(root, 'package.json'), JSON.stringify({name: 'word-automation'}));
  assert.throws(() => identifyProject(root), /independent/u);
  fs.writeFileSync(path.join(root, 'package.json'), JSON.stringify({name: 'word-automation-client'}));
  assert.throws(() => identifyProject(root), /independent/u);
  fs.writeFileSync(path.join(root, 'package.json'), JSON.stringify({name: 'word-automation-server'}));
  assert.equal(identifyProject(root).project, 'word-automation-server');
});

test('offline check creates no session files and starts no app process', async t => {
  const root = fixture(t);
  fs.writeFileSync(path.join(root, 'package.json'), JSON.stringify({name: 'word-automation-server'}));
  const before = fs.readdirSync(root);
  const result = await runSession({repo: root, inherited: {...own(), LOCALAPPDATA: root}});
  assert.equal(result.networkAccessed, false);
  assert.equal(result.applicationStarted, false);
  assert.equal(result.inheritedSessionUsed, false);
  assert.deepEqual(fs.readdirSync(root), before);
  assert.ok(!JSON.stringify(result).includes(own().MOODLE_OPERATOR_PASSWORD));
});

test('redacts credentials even when log chunks split the value', async () => {
  const stream = new PassThrough();
  const secret = ['synthetic', 'personal'].join('-');
  let output = '';
  redactLines(stream, text => { output += text; }, [secret]);
  stream.write('failed ' + secret.slice(0, 5));
  stream.write(secret.slice(5) + '\nlast ' + secret);
  stream.end();
  await new Promise(resolve => stream.once('end', resolve));
  assert.equal(output, 'failed [REDACTED]\nlast [REDACTED]');
});

test('CLI check accepts arguments and does not print credentials', t => {
  const root = fixture(t);
  fs.writeFileSync(path.join(root, 'package.json'), JSON.stringify({name: 'word-automation-server'}));
  const script = fileURLToPath(new URL('./account-session.mjs', import.meta.url));
  const output = execFileSync(process.execPath, [script, '--repo', root, '--mode', 'check'], {encoding: 'utf8', env: {...process.env, ...own()}});
  assert.equal(JSON.parse(output).applicationStarted, false);
  assert.ok(!output.includes(own().MOODLE_OPERATOR_USERNAME));
  assert.ok(!output.includes(own().MOODLE_OPERATOR_PASSWORD));
});

test('serve creates an empty isolated session before application code and does not reuse dotenv', t => {
  const root = fixture(t);
  fs.mkdirSync(path.join(root, 'src'));
  fs.mkdirSync(path.join(root, 'node_modules', 'tsx'), {recursive: true});
  fs.writeFileSync(path.join(root, 'package.json'), JSON.stringify({name: 'word-automation-server', type: 'module'}));
  fs.writeFileSync(path.join(root, 'node_modules', 'tsx', 'package.json'), JSON.stringify({name: 'tsx', type: 'module', exports: './index.mjs'}));
  fs.writeFileSync(path.join(root, 'node_modules', 'tsx', 'index.mjs'), 'export {};');
  fs.writeFileSync(path.join(root, '.env'), 'MOODLE_PASSWORD=do-not-load-this-file');
  fs.writeFileSync(path.join(root, 'src', 'main.ts'), `
    import fs from 'node:fs';
    const state = JSON.parse(fs.readFileSync(process.env.MOODLE_STORAGE_STATE_PATH));
    console.log(JSON.stringify({
      emptyState: state.cookies.length === 0 && state.origins.length === 0,
      emptyDotenv: fs.readFileSync(process.env.DOTENV_CONFIG_PATH, 'utf8') === '',
      oldCookieDisabled: process.env.MOODLE_COOKIE_HEADER === '',
      ownCredentials: process.env.MOODLE_PASSWORD === ['synthetic','personal'].join('-')
    }));
    console.log('password=' + process.env.MOODLE_PASSWORD);
  `);
  const script = fileURLToPath(new URL('./account-session.mjs', import.meta.url));
  const output = execFileSync(process.execPath, [script, '--repo', root, '--mode', 'serve'], {encoding: 'utf8', env: {...process.env, ...own(), LOCALAPPDATA: root, MOODLE_COOKIE_HEADER: 'old-cookie'}});
  const result = output.split(/\r?\n/u).find(line => line.startsWith('{"emptyState"'));
  assert.deepEqual(JSON.parse(result), {emptyState: true, emptyDotenv: true, oldCookieDisabled: true, ownCredentials: true});
  assert.ok(!output.includes(own().MOODLE_OPERATOR_PASSWORD));
  assert.ok(output.includes('password=[REDACTED]'));
  const sessions = path.join(root, 'moodle-course-automation', 'sessions');
  assert.equal(fs.readdirSync(sessions).length, 1);
});

test('PowerShell masked launcher is syntactically valid on Windows', {skip: process.platform !== 'win32'}, () => {
  const script = path.join(skillRoot, 'scripts', 'start-personal-session.ps1').replaceAll("'", "''");
  const output = execFileSync('powershell', ['-NoProfile', '-Command', `$tokens=$null; $errors=$null; [System.Management.Automation.Language.Parser]::ParseFile('${script}',[ref]$tokens,[ref]$errors) | Out-Null; if($errors.Count) { exit 1 }; Write-Output 'valid'`], {encoding: 'utf8'});
  assert.equal(output.trim(), 'valid');
});
