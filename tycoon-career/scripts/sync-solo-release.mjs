import {execFileSync} from 'node:child_process';
import {copyFileSync, mkdirSync, rmSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

// Run locally from the Duel branch against the reviewed Solo worktree.
// The Classic engine and assets remain pinned to their existing snapshot.
const [source, priorSoloCommit] = process.argv.slice(2);
if(!source || !priorSoloCommit) throw Error('Usage: node tycoon-career/scripts/sync-solo-release.mjs <solo-worktree> <previous-solo-commit>');
const git = (...args) => execFileSync('git', ['-C', source, ...args], {encoding: 'utf8'});
const read = value => value.split('\0').filter(Boolean);
const candidates = new Set([
  ...read(git('diff', '--no-renames', '--name-only', '-z', priorSoloCommit, '--')),
  ...read(git('ls-files', '--others', '--exclude-standard', '-z'))
]);
const sourcePath=resolve(source);
const destPath=fileURLToPath(new URL('../solo/',import.meta.url));
const deleted=new Set(read(git('diff','--diff-filter=D','--name-only','-z',priorSoloCommit,'--')));
const files=[...candidates].filter(x=>!x.includes('..') && /^(?:[\w.-]+\.(?:html|js|css|webp|png|webmanifest|md|txt)|tests\/[\w.-]+\.mjs)$/.test(x)).sort();
if(!files.includes('index.html')) throw Error('Expected a reviewed release change to index.html');
for (const file of files) {
  const to=resolve(destPath,file);
  if (deleted.has(file)) rmSync(to,{force:true});
  else {
    mkdirSync(dirname(to),{recursive:true});
    copyFileSync(resolve(sourcePath,file),to);
  }
}
console.log('Synced Full Duel’s pinned Solo files:', files.join(', '));
