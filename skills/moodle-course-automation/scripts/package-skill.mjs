import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {skillRoot, skillFiles, installSkill} from './install.mjs';

export function packageSkill(out) {
  const directory = path.resolve(out);
  if (fs.existsSync(directory)) throw new Error('Package output already exists; nothing was overwritten.');
  const relative = path.relative(skillRoot, directory);
  if (relative === '' || (!relative.startsWith('..' + path.sep) && relative !== '..' && !path.isAbsolute(relative))) throw new Error('Package output must be outside the skill.');
  const files = skillFiles();
  const target = path.join(directory, 'moodle-course-automation');
  installSkill({to: target});
  const archive = path.join(directory, 'moodle-course-automation.zip');
  execFileSync('tar', ['-a', '-cf', archive, '-C', directory, 'moodle-course-automation'], {stdio: ['ignore', 'pipe', 'pipe']});
  const entries = execFileSync('tar', ['-tf', archive], {encoding: 'utf8'}).split(/\r?\n/u).filter(Boolean);
  for (const name of files) if (!entries.includes('moodle-course-automation/' + name)) throw new Error('Archive verification failed.');
  const digest = createHash('sha256').update(fs.readFileSync(archive)).digest('hex');
  fs.writeFileSync(archive + '.sha256', digest + '  ' + path.basename(archive) + '\n', {flag: 'wx'});
  return {archive, sha256: digest, files: files.length, bytes: fs.statSync(archive).size};
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    if (process.argv.length !== 4 || process.argv[2] !== '--out') throw new Error('Usage: node package-skill.mjs --out <new-external-directory>');
    console.log(JSON.stringify(packageSkill(process.argv[3])));
  } catch (error) { console.error(error?.status !== undefined ? 'Archive command failed.' : error.message); process.exitCode = 1; }
}
