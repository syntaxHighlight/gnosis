import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const checkOnly = args.includes('--check');
if (args.length > (checkOnly ? 1 : 0)) {
  throw new Error('Usage: node scripts/build-skills.mjs [--check]');
}

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const partialsDir = path.join(root, 'shared/partials');
const sharedRefsDir = path.join(root, 'shared/references');
const skillsRoot = path.join(root, 'skills');

const errors = [];
const changes = [];
const rel = p => path.relative(root, p).split(path.sep).join('/');

async function readDirMd(dir) {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  const map = new Map();
  for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
    if (entry.isFile() && entry.name.endsWith('.md')) {
      map.set(entry.name, await fs.readFile(path.join(dir, entry.name), 'utf8'));
    }
  }
  return map;
}

function expandIncludes(text, filePath, partials) {
  const anyIncludeRe = /<!--\s*@include\b[^>]*-->/g;
  const anyEndRe = /<!--\s*@end\s*-->/g;
  const blockRe = /<!--\s*@include:\s*partials\/([a-z0-9._-]+\.md)\s*-->\r?\n[\s\S]*?<!--\s*@end\s*-->/g;

  const includeMatches = [...text.matchAll(anyIncludeRe)];
  const endMatches = [...text.matchAll(anyEndRe)];
  const blockMatches = [...text.matchAll(blockRe)];
  if (includeMatches.length !== blockMatches.length || endMatches.length !== blockMatches.length) {
    errors.push(`${rel(filePath)}: 存在格式错误、未闭合或多余的 @include/@end 标记`);
    return text;
  }

  return text.replace(blockRe, (full, name) => {
    if (!partials.has(name)) {
      errors.push(`${rel(filePath)}: 找不到 partial partials/${name}`);
      return full;
    }
    const body = partials.get(name).trimEnd();
    return `<!-- @include: partials/${name} -->\n${body}\n<!-- @end -->`;
  });
}

async function syncTextFile(filePath, nextText) {
  let prevText = null;
  try { prevText = await fs.readFile(filePath, 'utf8'); } catch {}
  if (prevText === nextText) return;
  if (checkOnly) {
    errors.push(`${rel(filePath)}: 与 shared 源码不同步，请运行 npm run build`);
  } else {
    await fs.mkdir(path.dirname(filePath), { recursive: true });
    await fs.writeFile(filePath, nextText, 'utf8');
    changes.push(`updated ${rel(filePath)}`);
  }
}

async function discoverSkills(directory) {
  const skills = [];
  const names = new Set();
  async function visit(dir) {
    const entries = await fs.readdir(dir, { withFileTypes: true });
    if (entries.some(e => e.name === 'SKILL.md' && e.isFile())) {
      const name = path.basename(dir);
      if (names.has(name)) errors.push(`重复的技能目录名: ${name}`);
      names.add(name);
      skills.push(dir);
      return;
    }
    for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
      if (entry.name.startsWith('.') || entry.name === 'node_modules') continue;
      const target = path.join(dir, entry.name);
      if (entry.isSymbolicLink()) errors.push(`技能目录禁止符号链接: ${rel(target)}`);
      else if (entry.isDirectory()) await visit(target);
    }
  }
  await visit(directory);
  if (!skills.length) throw new Error(`No skills found in ${directory}`);
  return skills;
}

function parseFrontmatter(text, filePath) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(text);
  if (!match) {
    errors.push(`${rel(filePath)}: 缺少 YAML frontmatter`);
    return {};
  }
  const fields = {};
  for (const line of match[1].split(/\r?\n/)) {
    const m = /^([a-zA-Z0-9_-]+):\s*(.+)$/.exec(line.trim());
    if (m) fields[m[1]] = m[2].trim();
  }
  return fields;
}

async function checkMarkdownLinks(filePath, text, boundaryDir = null) {
  const stripped = text.replace(/```[\s\S]*?```/g, '');
  const linkRe = /\[[^\]]+\]\(([^)]+)\)/g;
  for (const match of stripped.matchAll(linkRe)) {
    const raw = match[1].trim().split(/\s+/)[0];
    if (!raw || raw.startsWith('#') || /^https?:\/\//i.test(raw) || raw.startsWith('mailto:')) continue;
    const target = path.resolve(path.dirname(filePath), raw.split('#')[0]);
    if (boundaryDir) {
      const within = path.relative(boundaryDir, target);
      if (within.startsWith('..') || path.isAbsolute(within)) {
        errors.push(`${rel(filePath)}: 技能内部链接越出当前技能目录 (${raw})`);
        continue;
      }
    }
    try { await fs.access(target); }
    catch { errors.push(`${rel(filePath)}: 断链 ${raw}`); }
  }
}

const partials = await readDirMd(partialsDir);
const sharedRefs = await readDirMd(sharedRefsDir);

// 1. Expand partials inside shared/references/*.md
for (const [name, raw] of sharedRefs.entries()) {
  const filePath = path.join(sharedRefsDir, name);
  const expanded = expandIncludes(raw, filePath, partials);
  await syncTextFile(filePath, expanded);
  sharedRefs.set(name, expanded);
}

// 2. Discover and process every skill
const skillDirs = await discoverSkills(skillsRoot);
const skillNames = skillDirs.map(d => path.basename(d)).sort();

for (const dir of skillDirs) {
  const skillName = path.basename(dir);
  const skillFile = path.join(dir, 'SKILL.md');
  const rawSkill = await fs.readFile(skillFile, 'utf8');
  const expandedSkill = expandIncludes(rawSkill, skillFile, partials);
  await syncTextFile(skillFile, expandedSkill);

  const fm = parseFrontmatter(expandedSkill, skillFile);
  if (fm.name !== skillName) errors.push(`${rel(skillFile)}: frontmatter name (${fm.name}) 与目录名 (${skillName}) 不一致`);
  if (!fm.description) errors.push(`${rel(skillFile)}: 缺少 description`);

  const refDir = path.join(dir, 'references');
  let existingRefs = [];
  try {
    existingRefs = (await fs.readdir(refDir, { withFileTypes: true }))
      .filter(e => e.isFile() && e.name.endsWith('.md'))
      .map(e => e.name)
      .sort();
  } catch {}

  const localRefs = existingRefs.filter(n => !sharedRefs.has(n));
  const localRefTexts = new Map();
  for (const name of localRefs) {
    const p = path.join(refDir, name);
    const raw = await fs.readFile(p, 'utf8');
    const expanded = expandIncludes(raw, p, partials);
    await syncTextFile(p, expanded);
    localRefTexts.set(name, expanded);
  }

  // Collect shared references needed by SKILL.md or any local reference
  const neededShared = new Set();
  for (const name of sharedRefs.keys()) {
    if (expandedSkill.includes(`references/${name}`)) neededShared.add(name);
    for (const localText of localRefTexts.values()) {
      if (localText.includes(`(${name})`) || localText.includes(`references/${name}`)) {
        neededShared.add(name);
      }
    }
  }

  // Sync needed shared references
  for (const name of [...neededShared].sort()) {
    await syncTextFile(path.join(refDir, name), sharedRefs.get(name));
  }

  // Remove orphaned shared copies
  for (const name of existingRefs) {
    if (sharedRefs.has(name) && !neededShared.has(name)) {
      const orphan = path.join(refDir, name);
      if (checkOnly) {
        errors.push(`${rel(orphan)}: 未被引用的共享参考副本，请运行 npm run build 清理`);
      } else {
        await fs.unlink(orphan);
        changes.push(`removed ${rel(orphan)}`);
      }
    }
  }

  // Check orphaned local references
  for (const name of localRefs) {
    const referencedBySkill = expandedSkill.includes(`references/${name}`);
    const referencedByOther = [...localRefTexts.entries()].some(([k, v]) => k !== name && v.includes(name));
    if (!referencedBySkill && !referencedByOther) {
      errors.push(`${rel(path.join(refDir, name))}: 孤立的本地参考文件（未被引用）`);
    }
  }

  // Lint SKILL.md and all skill references (links, external URLs, cross-skill file coupling)
  const filesToLint = [[skillFile, expandedSkill]];
  for (const name of localRefs) filesToLint.push([path.join(refDir, name), localRefTexts.get(name)]);
  for (const name of neededShared) filesToLint.push([path.join(refDir, name), sharedRefs.get(name)]);

  for (const [filePath, text] of filesToLint) {
    await checkMarkdownLinks(filePath, text, dir);
    if (/https?:\/\//i.test(text)) {
      errors.push(`${rel(filePath)}: 技能正文与参考中禁止包含外部 HTTP 链接`);
    }
    if (/(?:读取|先读|查看|打开|加载|参考)[^。\n]*SKILL\.md/.test(text)) {
      errors.push(`${rel(filePath)}: 禁止硬耦合读取其他技能的 SKILL.md`);
    }
  }
}

// 3. Lint root docs and shared docs links
for (const docPath of [
  path.join(root, 'README.md'),
  path.join(root, 'docs/design.md'),
  ...[...partials.keys()].map(n => path.join(partialsDir, n)),
  ...[...sharedRefs.keys()].map(n => path.join(sharedRefsDir, n)),
]) {
  const text = await fs.readFile(docPath, 'utf8');
  await checkMarkdownLinks(docPath, text);
}

// 4. Verify skill index coverage in README.md and discover-workflow
const readmeText = await fs.readFile(path.join(root, 'README.md'), 'utf8');
const discoverPath = path.join(skillsRoot, 'setup/discover-workflow/SKILL.md');
const discoverText = await fs.readFile(discoverPath, 'utf8');

for (const name of skillNames) {
  if (!readmeText.includes(`\`${name}\``)) {
    errors.push(`README.md: 缺少技能 \`${name}\``);
  }
  if (name !== 'discover-workflow' && !discoverText.includes(`\`${name}\``)) {
    errors.push(`${rel(discoverPath)}: 缺少技能 \`${name}\``);
  }
}

const skillCategoryByName = new Map(skillDirs.map(d => [path.basename(d), path.basename(path.dirname(d))]));
const readmeSkillRows = [...readmeText.matchAll(/^\| \[[^\]]+\]\(skills\/([^/)]+)\/\) \| (.+) \|$/gm)];
for (const row of readmeSkillRows) {
  const cat = row[1];
  for (const m of row[2].matchAll(/`([a-z0-9-]+)`/g)) {
    const name = m[1];
    if (!skillCategoryByName.has(name)) {
      errors.push(`README.md: 技能表中包含不存在的技能 \`${name}\``);
    } else if (skillCategoryByName.get(name) !== cat) {
      errors.push(`README.md: 技能 \`${name}\` 归类在 skills/${cat}/，实际位于 skills/${skillCategoryByName.get(name)}/`);
    }
  }
}

const discoverRoutingRows = [...discoverText.matchAll(/^\| [^|]+ \| `([a-z0-9-]+)` \|$/gm)];
for (const row of discoverRoutingRows) {
  if (!skillCategoryByName.has(row[1])) {
    errors.push(`${rel(discoverPath)}: 路由表中包含不存在的技能 \`${row[1]}\``);
  }
}

if (errors.length) {
  console.error('Skill build/check failed:\n' + errors.map(e => `- ${e}`).join('\n'));
  process.exit(1);
}

if (checkOnly) {
  console.log(`All checks passed (${skillNames.length} skills, ${partials.size} partials, ${sharedRefs.size} shared references).`);
} else {
  console.log(changes.length ? `Built skills:\n${changes.map(c => `- ${c}`).join('\n')}` : `All ${skillNames.length} skills already up to date.`);
}
