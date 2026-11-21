#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseDocument } from 'yaml';

const statuses = new Set(['todo', 'in-progress', 'blocked', 'done', 'cancelled']);
const categories = new Set(['bug', 'enhancement']);
const triages = new Set(['needs-triage', 'needs-info', 'ready-for-agent', 'ready-for-human', 'wontfix']);
const fail = message => { throw new Error(message); };
function safePath(p) {
  const absolute = path.resolve(p);
  let current = path.parse(absolute).root;
  for (const segment of absolute.slice(current.length).split(path.sep).filter(Boolean)) {
    current = path.join(current, segment);
    if (fs.existsSync(current) || (() => { try { return fs.lstatSync(current).isSymbolicLink(); } catch { return false; } })()) {
      if (fs.lstatSync(current).isSymbolicLink()) fail(`禁止符号链接: ${current}`);
    }
  }
  return absolute;
}
function files(root) {
  const output = [];
  const walk = dir => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, entry.name);
      if (entry.isSymbolicLink()) fail(`禁止符号链接: ${p}`);
      if (entry.isDirectory()) walk(p);
      else if (entry.isFile()) output.push(p);
      else fail(`不支持的文件类型: ${p}`);
    }
  };
  walk(root);
  return output.sort();
}
function frontmatter(text, file) {
  const match = /^(?:\uFEFF)?---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(text);
  if (!match) fail(`${file}: 缺少 YAML frontmatter`);
  const doc = parseDocument(match[1], { uniqueKeys: true });
  if (doc.errors.length) fail(`${file}: ${doc.errors.map(e => e.message).join('; ')}`);
  const data = doc.toJS({ maxAliasCount: 50 });
  if (!data || Array.isArray(data) || typeof data !== 'object') fail(`${file}: frontmatter 必须是映射`);
  return data;
}
function validate(records) {
  const errors = [], byId = new Map();
  for (const { data: d, file } of records) {
    const err = message => errors.push(`${file}: ${message}`);
    if (typeof d.id !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9_.-]*$/.test(d.id)) err('id 必须是非空安全字符串');
    else if (byId.has(d.id)) err(`重复 id ${d.id}`);
    else byId.set(d.id, { data: d, file });
    if (typeof d.title !== 'string' || !d.title.trim()) err('title 必须是非空字符串');
    if (!statuses.has(d.status)) err(`未知 status ${JSON.stringify(d.status)}`);
    if (d.category !== undefined && !categories.has(d.category)) err(`未知 category ${JSON.stringify(d.category)}`);
    if (d.triage !== undefined && !triages.has(d.triage)) err(`未知 triage ${JSON.stringify(d.triage)}`);
    if (!Array.isArray(d.depends_on) || d.depends_on.some(x => typeof x !== 'string') || new Set(d.depends_on).size !== d.depends_on.length) err('depends_on 必须是不重复字符串列表');
    if (d.parent !== undefined && d.parent !== null && typeof d.parent !== 'string') err('parent 必须是字符串或 null');
  }
  for (const { data: d, file } of records) {
    for (const id of [...(Array.isArray(d.depends_on) ? d.depends_on : []), ...(typeof d.parent === 'string' ? [d.parent] : [])]) {
      if (!byId.has(id)) errors.push(`${file}: 引用缺失 id ${id}`);
    }
  }
  // Parent records ownership; dependency scheduling is checked separately.
  for (const kind of ['depends_on', 'parent']) {
    const active = new Set(), visited = new Set();
    function visit(id, trail) {
      if (active.has(id)) { errors.push(`循环引用 (${kind}): ${[...trail, id].join(' -> ')}`); return; }
      if (visited.has(id)) return;
      visited.add(id); active.add(id);
      const d = byId.get(id)?.data;
      const edges = kind === 'parent' ? (typeof d?.parent === 'string' ? [d.parent] : []) : (Array.isArray(d?.depends_on) ? d.depends_on : []);
      for (const edge of edges) visit(edge, [...trail, id]);
      active.delete(id);
    }
    for (const id of byId.keys()) visit(id, []);
  }
  return errors;
}
function object(value) {
  return value !== null && !Array.isArray(value) && typeof value === 'object' && [Object.prototype, null].includes(Object.getPrototypeOf(value));
}
function fixedProjectPath(root, value, field, fixed) {
  if (value !== undefined && (typeof value !== 'string' || !value.trim() || path.isAbsolute(value) || path.win32.isAbsolute(value) || path.resolve(root, value) !== path.resolve(root, fixed))) fail(`${field} 路径固定为 ${fixed}；不支持配置覆盖，请明确确认后人工迁移现有文件`);
  safePath(path.resolve(root, fixed));
}
function fieldMapping(mapping, field, allowed) {
  if (!object(mapping) || Object.entries(mapping).some(([key, value]) => !allowed.has(key) || typeof value !== 'string' || !value.trim())) fail(`${field} 必须将标准字段值映射到非空远程字符串`);
  if (new Set(Object.values(mapping)).size !== Object.values(mapping).length) fail(`${field} 远程值不能重复`);
}
export function readConfig(root) {
  root = safePath(root);
  const configPath = path.join(root, '.gnosis/project.json');
  safePath(configPath);
  if (!fs.existsSync(configPath)) return null;
  const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  if (!object(config) || config.version !== 1 || !object(config.tracker)) fail('不支持的 .gnosis/project.json 配置');
  if (config.mode !== undefined && config.mode !== 'gnosis') fail('mode 必须为 gnosis');
  if (config.tracker.type === 'local') fixedProjectPath(root, config.tracker.path, 'tracker.path', 'issues');
  else if (config.tracker.type === 'remote') {
    for (const field of ['provider', 'project']) if (typeof config.tracker[field] !== 'string' || !config.tracker[field].trim()) fail(`远程 tracker.${field} 必须是非空字符串`);
    if (config.tracker.path !== undefined) fixedProjectPath(root, config.tracker.path, 'tracker.path', 'issues');
  } else fail('tracker.type 必须为 local 或 remote');
  if (config.tracker.mapping !== undefined) {
    if (!object(config.tracker.mapping)) fail('tracker.mapping 必须是对象');
    for (const [field, allowed] of [['status', statuses], ['category', categories], ['triage', triages]]) {
      if (config.tracker.mapping[field] !== undefined) fieldMapping(config.tracker.mapping[field], `tracker.mapping.${field}`, allowed);
    }
    for (const field of Object.keys(config.tracker.mapping)) if (!['status', 'category', 'triage'].includes(field)) fail(`未知 tracker.mapping 字段 ${field}`);
  }
  for (const [field, fixed] of [['reports', 'reports'], ['glossary', 'GLOSSARY.md'], ['adr', 'docs/adr'], ['specs', 'specs']]) fixedProjectPath(root, config[field], field, fixed);
  if (config.verification !== undefined && (!object(config.verification) || !Array.isArray(config.verification.commands) || config.verification.commands.some(command => typeof command !== 'string' || !command.trim()))) fail('verification.commands 必须为字符串列表，各命令非空；列表可为空');
  if (config.git !== undefined) {
    if (!object(config.git) || !['delivery', 'manual'].includes(config.git.mode)) fail('git.mode 必须为 delivery 或 manual');
    if (config.git.base !== undefined && (typeof config.git.base !== 'string' || !config.git.base.trim())) fail('git.base 必须是非空字符串');
  }
  return config;
}
export function checkConfig(root) {
  const config = readConfig(root);
  return { ok: true, configured: config !== null, config };
}
export function check(root, trackerOverride) {
  root = safePath(root);
  const config = readConfig(root);
  fixedProjectPath(root, trackerOverride, '--tracker', 'issues');
  if (config?.tracker.type === 'remote' && trackerOverride === undefined) fail('远程 tracker 只支持 config 配置检查；本地副本请显式指定 --tracker issues');
  const dir = path.join(root, 'issues');
  const records = [], errors = [];
  for (const file of files(dir).filter(p => p.endsWith('.md') && !path.relative(dir, p).split(path.sep).includes('_originals') && path.basename(p) !== 'spec.md')) {
    try { records.push({ data: frontmatter(fs.readFileSync(file, 'utf8'), file), file }); }
    catch (e) { errors.push(e.message); }
  }
  return { ok: errors.length === 0 && validate(records).length === 0, count: records.length, errors: [...errors, ...validate(records)] };
}

function main() {
  const args = process.argv.slice(2), command = args.shift();
  if (!command || command === '--help') {
    console.log([
      'tracker.mjs config <project-root>',
      'tracker.mjs check <project-root> [--tracker issues]',
      '项目产物路径固定为 issues/、specs/、reports/、GLOSSARY.md、docs/adr/。远程 tracker 的本地副本检查须显式指定 --tracker issues。',
      'config 校验配置，check 校验本地工单。退出码 0 表示通过，1 表示错误。',
      '在技能目录运行 npm ci 安装依赖。',
    ].join('\n'));
    return;
  }
  const positional = [];
  let trackerOverride;
  while (args.length) {
    const arg = args.shift();
    if (arg === '--tracker') {
      if (!args.length || args[0].startsWith('--')) fail(`${arg} 缺少值`);
      trackerOverride = args.shift();
    } else if (arg.startsWith('-')) fail(`未知选项 ${arg}`);
    else positional.push(arg);
  }
  let result;
  if (command === 'config' && positional.length === 1 && trackerOverride === undefined) result = checkConfig(positional[0]);
  else if (command === 'check' && positional.length === 1) result = check(positional[0], trackerOverride);
  else fail('参数错误，运行 --help 查看用法');
  console.log(JSON.stringify(result, null, 2));
  if (!result.ok) process.exitCode = 1;
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { main(); } catch (e) { console.error(JSON.stringify({ ok: false, errors: [e.message] })); process.exitCode = 1; }
}
