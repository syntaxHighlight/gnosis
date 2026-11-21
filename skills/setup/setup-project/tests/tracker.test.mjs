import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { check, checkConfig } from '../scripts/tracker.mjs';

function fixture(t) {
  const dir = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'gnosis-tracker-test-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const source = path.join(dir, 'source');
  fs.mkdirSync(path.join(source, 'issues'), { recursive: true });
  const write = (p, value) => { fs.mkdirSync(path.dirname(path.join(source, p)), { recursive: true }); fs.writeFileSync(path.join(source, p), value); };
  return { dir, source, write };
}
const issue = (id, status = 'todo', deps = '[]', extra = '') => `---\nid: ${id}\ntitle: Test ${id}\nstatus: ${status}\ndepends_on: ${deps}\n${extra}---\nBody\n<!-- comment: preserved -->\n`;

test('check validates dependencies, parent references, duplicate ids and cycles', t => {
  const f = fixture(t);
  f.write('issues/a.md', issue('a', 'todo', '[b]'));
  f.write('issues/b.md', issue('b'));
  assert.equal(check(f.source).ok, true);
  f.write('issues/b.md', issue('b', 'todo', '[a]', 'parent: missing\n'));
  const errors = check(f.source).errors.join('\n');
  assert.match(errors, /循环引用/); assert.match(errors, /缺失 id missing/);
  f.write('issues/c.md', issue('a'));
  assert.match(check(f.source).errors.join('\n'), /重复 id/);
});
test('malformed YAML and noncanonical states are errors', t => {
  const f = fixture(t);
  f.write('issues/a.md', '---\nid: a\nid: b\n---\n');
  assert.equal(check(f.source).ok, false);
  f.write('issues/a.md', issue('a', 'unknown'));
  assert.match(check(f.source).errors.join('\n'), /未知 status/);
});
test('check rejects symlinks in issues and paths outside the project', t => {
  const f = fixture(t); f.write('issues/a.md', issue('a'));
  fs.symlinkSync(path.join(f.source, 'issues/a.md'), path.join(f.source, 'issues/link.md'));
  assert.throws(() => check(f.source), /符号链接/);
  fs.unlinkSync(path.join(f.source, 'issues/link.md'));
  f.write('.gnosis/project.json', JSON.stringify({ version: 1, tracker: { type: 'local', path: '../outside' } }));
  assert.throws(() => check(f.source), /tracker.path.*固定.*issues/);
});
test('project artifact paths are fixed and nonstandard configuration never moves files', t => {
  const f = fixture(t);
  const raw = issue('a');
  f.write('custom/a.md', raw);
  const config = { version: 1, tracker: { type: 'local', path: 'issues' } };
  for (const [field, value] of [['tracker.path', 'custom'], ['reports', 'custom'], ['specs', 'custom'], ['glossary', 'custom.md'], ['adr', 'custom']]) {
    const invalid = field === 'tracker.path' ? { ...config, tracker: { type: 'local', path: value } } : { ...config, [field]: value };
    const text = JSON.stringify(invalid);
    f.write('.gnosis/project.json', text);
    assert.throws(() => checkConfig(f.source), /固定/, field);
    assert.throws(() => check(f.source, 'issues'), /固定/, field);
    assert.equal(fs.readFileSync(path.join(f.source, '.gnosis/project.json'), 'utf8'), text);
    assert.equal(fs.readFileSync(path.join(f.source, 'custom/a.md'), 'utf8'), raw);
    assert.equal(fs.existsSync(path.join(f.source, 'issues/a.md')), false);
  }
  f.write('issues/a.md', raw);
  for (const tracker of [{ type: 'local' }, { type: 'local', path: 'issues' }, { type: 'local', path: './issues/' }]) {
    f.write('.gnosis/project.json', JSON.stringify({ ...config, tracker }));
    assert.equal(check(f.source).count, 1);
  }
  const equivalent = { ...config, specs: './specs/', reports: 'reports/', glossary: './GLOSSARY.md', adr: './docs/adr/' };
  f.write('.gnosis/project.json', JSON.stringify(equivalent));
  assert.deepEqual(checkConfig(f.source).config, equivalent);
  for (const [field, value] of [['tracker.path', null], ['reports', ''], ['specs', null], ['glossary', 3], ['adr', []]]) {
    f.write('.gnosis/project.json', JSON.stringify(field === 'tracker.path' ? { ...config, tracker: { type: 'local', path: value } } : { ...config, [field]: value }));
    assert.throws(() => checkConfig(f.source), /固定/, field);
  }
});
test('tracker CLI and API cannot override the fixed issues directory', t => {
  const f = fixture(t);
  f.write('issues/a.md', issue('a'));
  f.write('custom/b.md', issue('b'));
  assert.throws(() => check(f.source, 'custom'), /固定.*issues/);
  assert.equal(check(f.source).count, 1);
  const script = fileURLToPath(new URL('../scripts/tracker.mjs', import.meta.url));
  const result = spawnSync(process.execPath, [script, 'check', f.source, '--tracker', 'custom'], { encoding: 'utf8' });
  assert.equal(result.status, 1);
  assert.match(JSON.parse(result.stderr).errors.join('\n'), /固定.*issues/);
  f.write('.gnosis/project.json', JSON.stringify({ version: 1, tracker: { type: 'local', path: 'custom' } }));
  const configured = spawnSync(process.execPath, [script, 'config', f.source], { encoding: 'utf8' });
  assert.equal(configured.status, 1);
  assert.match(JSON.parse(configured.stderr).errors.join('\n'), /tracker.path.*固定.*issues/);
});

test('parent ownership and dependency cycles are checked separately; null parent is valid', t => {
  const f = fixture(t);
  f.write('issues/a.md', issue('a', 'todo', '[b]', 'parent: null\n'));
  f.write('issues/b.md', issue('b', 'todo', '[]', 'parent: a\n'));
  assert.equal(check(f.source).ok, true);
  f.write('issues/a.md', issue('a', 'todo', '[]', 'parent: b\n'));
  f.write('issues/b.md', issue('b', 'todo', '[]', 'parent: a\n'));
  assert.match(check(f.source).errors.join('\n'), /循环引用/);
});

test('reports configuration rejects symbolic links outside the project and dangling links', t => {
  const f = fixture(t);
  f.write('issues/a.md', issue('a'));
  f.write('.gnosis/project.json', JSON.stringify({ version: 1, tracker: { type: 'local', path: 'issues' }, reports: 'reports' }));
  const outside = path.join(f.dir, 'outside');
  fs.mkdirSync(outside);
  const reports = path.join(f.source, 'reports');
  fs.symlinkSync(outside, reports);
  assert.throws(() => check(f.source), /符号链接/);
  fs.unlinkSync(reports);
  fs.symlinkSync(path.join(f.dir, 'missing'), reports);
  assert.throws(() => check(f.source), /符号链接/);
  fs.unlinkSync(reports);
  fs.mkdirSync(reports);
  assert.equal(check(f.source).ok, true);
});

test('execution, category and triage are independent; optional fields preserve old records', t => {
  const f = fixture(t);
  f.write('issues/a.md', issue('a', 'in-progress', '[]', 'category: bug\ntriage: ready-for-human\nlabels: [bug, enhancement]\n'));
  assert.equal(check(f.source).ok, true);
  for (const extra of ['category: [bug, enhancement]\n', 'category: feature\n', 'triage: [needs-info, ready-for-agent]\n', 'triage: done\n', 'triage: null\n']) {
    f.write('issues/a.md', issue('a', 'todo', '[]', extra));
    assert.equal(check(f.source).ok, false, extra);
  }
  f.write('issues/a.md', issue('a'));
  assert.equal(check(f.source).ok, true);
});

test('configuration accepts old v1 and validates unified project settings without running commands', t => {
  const f = fixture(t);
  assert.equal(checkConfig(f.source).configured, false);
  const config = {
    version: 1, mode: 'gnosis', tracker: { type: 'local', path: 'issues' },
    glossary: 'GLOSSARY.md', adr: 'docs/adr', specs: 'specs', reports: 'reports',
    verification: { commands: ['touch should-not-exist'] }, git: { mode: 'delivery', base: 'main' },
    custom: { preserved: true },
  };
  f.write('.gnosis/project.json', JSON.stringify(config));
  assert.deepEqual(checkConfig(f.source).config, config);
  assert.equal(fs.existsSync(path.join(f.source, 'should-not-exist')), false);
  for (const patch of [{ mode: 'other' }, { specs: '../escape' }, { adr: '/absolute' }, { glossary: 'C:\\outside.md' }, { verification: { commands: [''] } }, { verification: { commands: 'npm test' } }, { git: { mode: 'branch' } }, { git: { mode: 'manual', base: '' } }]) {
    f.write('.gnosis/project.json', JSON.stringify({ ...config, ...patch }));
    assert.throws(() => checkConfig(f.source), undefined, JSON.stringify(patch));
  }
  f.write('.gnosis/project.json', JSON.stringify({ version: 1, tracker: { type: 'local', path: 'issues' }, reports: 'reports' }));
  assert.equal(checkConfig(f.source).ok, true);
});

test('remote mapping is checked without pretending to validate remote records', t => {
  const f = fixture(t);
  const tracker = { type: 'remote', provider: 'github', project: 'owner/repo', mapping: { status: { todo: 'Todo', done: 'Done' }, category: { bug: 'bug' }, triage: { 'needs-info': 'waiting-for-info', 'ready-for-agent': 'agent-ready' } } };
  const write = value => f.write('.gnosis/project.json', JSON.stringify({ version: 1, tracker: value }));
  write(tracker);
  assert.equal(checkConfig(f.source).ok, true);
  for (const value of ['issues', './issues/']) {
    write({ ...tracker, path: value });
    assert.equal(checkConfig(f.source).ok, true);
  }
  for (const value of ['custom', '', null]) {
    write({ ...tracker, path: value });
    assert.throws(() => checkConfig(f.source), /tracker.path.*固定.*issues/);
  }
  write(tracker);
  assert.throws(() => check(f.source), /远程 tracker/);
  f.write('issues/a.md', issue('a'));
  assert.throws(() => check(f.source, 'copy'), /固定.*issues/);
  assert.equal(check(f.source, 'issues').count, 1);
  for (const patch of [{ provider: '' }, { project: null }, { mapping: [] }, { mapping: { triage: { ready: 'ready' } } }, { mapping: { status: { todo: 'same', done: 'same' } } }, { mapping: { category: { bug: ['bug'] } } }, { mapping: { labels: {} } }]) {
    write({ ...tracker, ...patch });
    assert.throws(() => checkConfig(f.source), undefined, JSON.stringify(patch));
  }
});

test('remote configuration without a local path does not inspect the issues directory', t => {
  const f = fixture(t);
  fs.rmdirSync(path.join(f.source, 'issues'));
  fs.symlinkSync(path.join(f.dir, 'missing'), path.join(f.source, 'issues'));
  const tracker = { type: 'remote', provider: 'github', project: 'owner/repo' };
  f.write('.gnosis/project.json', JSON.stringify({ version: 1, tracker }));
  assert.equal(checkConfig(f.source).ok, true);
  f.write('.gnosis/project.json', JSON.stringify({ version: 1, tracker: { ...tracker, path: 'issues' } }));
  assert.throws(() => checkConfig(f.source), /符号链接/);
});

test('new configured locations reject symlinks even before files exist', t => {
  const f = fixture(t);
  fs.symlinkSync(path.join(f.dir, 'missing'), path.join(f.source, 'docs'));
  f.write('.gnosis/project.json', JSON.stringify({ version: 1, tracker: { type: 'local', path: 'issues' }, adr: 'docs/adr' }));
  assert.throws(() => checkConfig(f.source), /符号链接/);
});
