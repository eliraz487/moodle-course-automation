import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';

export function identifyProject(repo) {
  const root = fs.realpathSync(path.resolve(repo));
  const read = relative => {
    const file = path.join(root, relative);
    return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')).name : '';
  };
  if (read('package.json') === 'word-automation-server') return {project: 'word-automation-server', root, cwd: root, port: '3001'};
  if (read('server/package.json') === 'classe-automation-server' && read('client/package.json') === 'classe-automation-client') return {project: 'classe-automation', root, cwd: path.join(root, 'server'), port: '3002'};
  throw new Error('Choose an independent Word backend or Classe repository, not a client, parent folder or old archive.');
}

export function isolatedEnvironment(inherited, {directory, port, classe = false}) {
  if (!inherited.MOODLE_OPERATOR_USERNAME?.trim() || !inherited.MOODLE_OPERATOR_PASSWORD) throw new Error('Personal credentials are required. Use the masked local launcher; do not paste passwords in chat.');
  if (classe && (!inherited.CLASSE_OPERATOR_USERNAME?.trim() || !inherited.CLASSE_OPERATOR_PASSWORD)) throw new Error('Personal Classe credentials are required for the selected source.');
  if (!/^\d{1,5}$/u.test(port) || Number(port) < 1024 || Number(port) > 65535) throw new Error('Choose an unused local port between 1024 and 65535.');
  const env = {...inherited};
  // Drop inherited account/target settings. dotenv is redirected to our empty file below.
  for (const key of Object.keys(env)) {
    if (/^(?:MOODLE_|CLASSE_|SAFRUTMM_|DOTENV_|QA_|WORD_AUTOMATION_|BASIC_AUTH_|DIAGNOSTICS_)/iu.test(key)) delete env[key];
  }
  Object.assign(env, {
    MOODLE_USERNAME: inherited.MOODLE_OPERATOR_USERNAME,
    MOODLE_PASSWORD: inherited.MOODLE_OPERATOR_PASSWORD,
    MOODLE_STORAGE_STATE_PATH: path.join(directory, 'moodle-session.json'),
    MOODLE_COOKIE_HEADER: '', MOODLE_EDIT_URL: '', MOODLE_CATEGORY_VALUE: '',
    MOODLE_CLEAR_EXISTING: 'false', MOODLE_HEADLESS: 'true', MOODLE_KEEP_OPEN: 'false',
    MOODLE_MANUAL_LOGIN: 'false', MOODLE_HTTP_LOGIN_HEADLESS: 'true',
    MOODLE_ARTIFACT_DIR: path.join(directory, 'artifacts'),
    CLASSE_USERNAME: classe ? inherited.CLASSE_OPERATOR_USERNAME : '',
    CLASSE_PASSWORD: classe ? inherited.CLASSE_OPERATOR_PASSWORD : '',
    CLASSE_API_TOKEN: '', SAFRUTMM_USERNAME: '', SAFRUTMM_PASSWORD: '',
    DOTENV_CONFIG_PATH: path.join(directory, 'empty.env'), DOTENV_CONFIG_OVERRIDE: 'false',
    WORD_AUTOMATION_API_KEY: '', ENABLE_DATABASE: 'false', PORT: port,
  });
  for (const key of Object.keys(env)) if (/_OPERATOR_(?:USERNAME|PASSWORD)$/u.test(key)) delete env[key];
  // Never let an inherited Node preload change authentication or inspect credentials.
  delete env.NODE_OPTIONS;
  return env;
}

export function redactLines(stream, write, secrets) {
  let pending = '';
  const redact = text => {
    let output = text;
    for (const secret of secrets.filter(Boolean).sort((a, b) => b.length - a.length)) output = output.split(secret).join('[REDACTED]');
    return output;
  };
  stream.setEncoding('utf8');
  stream.on('data', chunk => {
    pending += chunk;
    let index;
    while ((index = pending.indexOf('\n')) >= 0) {
      write(redact(pending.slice(0, index + 1)));
      pending = pending.slice(index + 1);
    }
    if (pending.length > 1024 * 1024) { pending = ''; write('[Oversized log line omitted]\n'); }
  });
  stream.on('end', () => { if (pending) write(redact(pending)); });
}

export async function runSession({repo, mode = 'check', port, classe = false, inherited = process.env}) {
  const project = identifyProject(repo);
  if (!['check', 'serve'].includes(mode)) throw new Error('Mode must be check or serve. Historical repair scripts are not launched automatically.');
  const selectedPort = String(port || project.port);
  const privateRoot = path.join(inherited.LOCALAPPDATA || path.join(os.homedir(), '.local', 'share'), 'moodle-course-automation', 'sessions');
  // Check is offline: validate isolation without creating state or running application code.
  const checkEnv = isolatedEnvironment(inherited, {directory: path.join(privateRoot, 'check-only'), port: selectedPort, classe});
  if (mode === 'check') return {project: project.project, credentialsProvided: true, classeCredentialsProvided: classe, inheritedSessionUsed: false, networkAccessed: false, applicationStarted: false};
  if (!fs.existsSync(path.join(project.cwd, 'node_modules', 'tsx', 'package.json'))) throw new Error('Install backend dependencies with npm ci first.');
  fs.mkdirSync(privateRoot, {recursive: true, mode: 0o700});
  const directory = fs.mkdtempSync(path.join(privateRoot, 'personal-'));
  fs.chmodSync(directory, 0o700);
  fs.writeFileSync(path.join(directory, 'moodle-session.json'), JSON.stringify({cookies: [], origins: []}), {flag: 'wx', mode: 0o600});
  fs.writeFileSync(path.join(directory, 'empty.env'), '', {flag: 'wx', mode: 0o600});
  const env = {...checkEnv, ...isolatedEnvironment(inherited, {directory, port: selectedPort, classe})};
  console.log(`Starting ${project.project} with a fresh personal session on port ${selectedPort}. No Moodle task is executed by this launcher.`);
  console.log('Local personal runtime only. Do not expose this backend on a public interface or use it as a shared multi-user service.');
  const secrets = [env.MOODLE_PASSWORD, env.CLASSE_PASSWORD, env.MOODLE_USERNAME, env.CLASSE_USERNAME];
  const child = spawn(process.execPath, ['--import', 'tsx', 'src/main.ts'], {cwd: project.cwd, env, windowsHide: true, stdio: ['inherit', 'pipe', 'pipe']});
  redactLines(child.stdout, value => process.stdout.write(value), secrets);
  redactLines(child.stderr, value => process.stderr.write(value), secrets);
  const interrupt = () => child.kill('SIGINT');
  process.on('SIGINT', interrupt);
  try {
    const code = await new Promise((resolve, reject) => {
      child.once('error', () => reject(new Error('Could not start the backend.')));
      child.once('close', code => resolve(code ?? 1));
    });
    return {project: project.project, exitCode: code, sessionRetainedLocally: true};
  } finally { process.off('SIGINT', interrupt); }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const args = process.argv.slice(2);
    const options = {repo: '', mode: 'check', classe: false};
    for (let i = 0; i < args.length; i++) {
      if (args[i] === '--classe') options.classe = true;
      else if (['--repo', '--mode', '--port'].includes(args[i]) && args[i + 1]) {
        const key = args[i].slice(2);
        options[key] = args[++i];
      }
      else throw new Error('Usage: account-session.mjs --repo <backend-root> [--mode check|serve] [--port <port>] [--classe]');
    }
    if (!options.repo) throw new Error('Repository path is required.');
    const result = await runSession(options);
    console.log(JSON.stringify(result));
    if (result.exitCode) process.exitCode = result.exitCode;
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
