import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

export const skillRoot = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

export function skillFiles(root = skillRoot) {
  const files = [];
  function visit(directory, prefix = '') {
    for (const entry of fs.readdirSync(directory, {withFileTypes: true})) {
      const name = prefix + entry.name;
      if (entry.isSymbolicLink()) throw new Error('Skill links are not supported.');
      if (entry.isDirectory()) {
        if (!prefix && !['agents', 'references', 'scripts', 'assets'].includes(entry.name)) throw new Error('Unexpected skill directory.');
        visit(path.join(directory, entry.name), name + '/');
      } else if (entry.isFile()) {
        if (name !== 'SKILL.md' && !/^(?:agents|references|scripts|assets)\//u.test(name)) throw new Error('Unexpected skill file.');
        if (/(?:^|\/)(?:\.env[^/]*|node_modules|output|auth(?:\..*)?|.*storage[-_]state.*)$/iu.test(name)) throw new Error('Private data does not belong in a skill.');
        files.push(name);
      } else throw new Error('Non-regular skill entry.');
    }
  }
  visit(root);
  if (!files.includes('SKILL.md')) throw new Error('Missing SKILL.md.');
  return files.sort();
}

export function installSkill({source = skillRoot, to} = {}) {
  const target = path.resolve(to ?? path.join(process.env.CODEX_HOME || path.join(os.homedir(), '.codex'), 'skills', 'moodle-course-automation'));
  if (fs.existsSync(target)) throw new Error('Skill destination already exists. Nothing was overwritten. Choose a new --to path or review the existing installation.');
  const files = skillFiles(source);
  fs.mkdirSync(target, {recursive: true});
  for (const name of files) {
    const destination = path.join(target, name);
    fs.mkdirSync(path.dirname(destination), {recursive: true});
    fs.copyFileSync(path.join(source, name), destination, fs.constants.COPYFILE_EXCL);
  }
  return {installed: true, files: files.length, destination: target, networkAccessed: false};
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const args = process.argv.slice(2);
    if (args.length && (args.length !== 2 || args[0] !== '--to')) throw new Error('Usage: node install.mjs [--to <new-skill-directory>]');
    console.log(JSON.stringify(installSkill({to: args[1]})));
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
