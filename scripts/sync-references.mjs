import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

if (process.argv.length > 2) throw new Error('Usage: node scripts/sync-references.mjs');

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const shared = path.join(root, 'shared');
const rules = [
  'artifacts.md', 'tracker.md', 'defensive-design.md', 'handoff.md',
  'writing-for-agents.md', 'test-maintenance.md', 'decision-records.md',
];

async function discoverSkills(directory) {
  const skills = [];
  const names = new Set();
  async function visit(dir) {
    const entries = await fs.readdir(dir, { withFileTypes: true });
    // A skill's bundled resources are part of that skill.
    if (entries.some(entry => entry.name === 'SKILL.md' && entry.isFile())) {
      const name = path.basename(dir);
      if (names.has(name)) throw new Error(`Duplicate skill directory name: ${name}`);
      names.add(name);
      skills.push(dir);
      return;
    }
    for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
      if (entry.name.startsWith('.') || entry.name === 'node_modules') continue;
      const target = path.join(dir, entry.name);
      if (entry.isSymbolicLink()) throw new Error(`Symlink in skill tree: ${target}`);
      if (entry.isDirectory()) await visit(target);
    }
  }
  await visit(directory);
  if (!skills.length) throw new Error(`No skills found in ${directory}`);
  return skills;
}

for (const dir of await discoverSkills(path.join(root, 'skills'))) {
  const text = await fs.readFile(path.join(dir, 'SKILL.md'), 'utf8');
  const references = rules.filter(name => text.includes(`references/${name}`));
  if (!references.length) continue;
  const target = path.join(dir, 'references');
  await fs.mkdir(target, { recursive: true });
  for (const name of references) {
    await fs.copyFile(path.join(shared, name), path.join(target, name));
  }
}
console.log('Shared references synchronized.');
