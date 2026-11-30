// Has Patch Desktop test an uploaded version on this PC (hidden and muted, as Patch does it), and writes what it
// answered to .rig/test-answer.json, with the paths of the sheets of frames it recorded. It submits nothing.
//   node tools/patch-test.mjs <owner/slug> <version>
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = resolve(fileURLToPath(import.meta.url), '..', '..'), [project, version] = process.argv.slice(2);
if (!project || !version) throw new Error('Which project and version? owner/slug x.y.z');
const pch = spawn('pch', ['mcp'], { stdio: ['pipe', 'pipe', 'inherit'], shell: process.platform === 'win32' });
let buffer = '', next = 1; const waiting = new Map();
pch.stdout.on('data', (d) => { buffer += d; let i; while ((i = buffer.indexOf('\n')) >= 0) { const line = buffer.slice(0, i).trim(); buffer = buffer.slice(i + 1); if (!line) continue; let m; try { m = JSON.parse(line); } catch { continue; } if (m.id !== undefined && waiting.has(m.id)) { waiting.get(m.id)(m); waiting.delete(m.id); } } });
const ask = (method, params) => new Promise((done) => { const id = next++; waiting.set(id, done); pch.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`); });
try {
  await ask('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'test', version: '1' } });
  pch.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' })}\n`);
  const tools = (await ask('tools/list', {})).result?.tools?.map((t) => t.name) ?? [];
  if (!tools.includes('test_release')) { console.log(`no test_release among pch's tools (${tools.length} of them): is Patch Desktop open and signed in?`); process.exit(2); }
  mkdirSync(resolve(here, '.rig'), { recursive: true });
  let answer = null;
  for (let i = 0; i < 20; i++) {
    const r = await ask('tools/call', { name: 'test_release', arguments: { project, version } });
    if (r.error) { console.log(`test_release: ${r.error.message}`); process.exit(1); }
    const texts = (r.result.content ?? []).filter((c) => c.type === 'text').map((c) => c.text), images = (r.result.content ?? []).filter((c) => c.type === 'image').length;
    let parsed = null; for (const t of texts) { try { parsed = JSON.parse(t); break; } catch { /* (words, not an answer) */ } }
    answer = parsed ?? { text: texts.join('\n') };
    writeFileSync(resolve(here, '.rig/test-answer.json'), JSON.stringify(answer, null, 1));
    const state = answer.status ?? answer.state ?? answer.stage ?? (answer.runs ? 'done' : '?');
    console.log(`${i}: ${state}; keys ${Object.keys(answer).join(', ')}; ${images} pictures${answer.line ? `; ${answer.line}` : ''}`);
    if (answer.runs || answer.code || /couldnt_run|failed|passed|done|finished/.test(String(state))) break;
  }
} finally { pch.kill(); }
