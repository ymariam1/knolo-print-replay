import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { bin, save } from './pack.mjs';

// One outstanding request at a time. The timeout covers the whole session,
// including initialization and a server that stops answering between drills.
export async function session({ home, env }, pack, visit) {
  const config = join(home, 'reader.json');
  const agentId = 'print-reader';
  save(config, {
    agentId, auditDir: join(home, 'reader-audit'),
    mounts: [{ id: 'skills', path: pack.image, ...pack.pin,
      policyPath: pack.policy, agents: [agentId], principal: 'box:reader' }],
  });

  const server = spawn(process.execPath, [bin('mcp', 'knolo-mcp'), '--config', config],
    { cwd: home, env, stdio: ['pipe', 'pipe', 'inherit'], timeout: 60000 });
  const closed = once(server, 'close');
  const lines = createInterface({ input: server.stdout, crlfDelay: Infinity });
  const incoming = lines[Symbol.asyncIterator]();
  let id = 0;
  function send(data) {
    server.stdin.write(JSON.stringify({ jsonrpc: '2.0', ...data }) + '\n');
  }
  async function call(method, params) {
    send({ id: ++id, method, params });
    for (;;) {
      const { value, done } = await incoming.next();
      assert(!done, 'MCP server stopped before the result');
      const message = JSON.parse(value);
      if (message.id == null) continue;
      assert.equal(message.id, id);
      if (message.error) throw new Error(message.error.message);
      if (message.result.isError) throw new Error(JSON.stringify(message.result.content));
      return message.result;
    }
  }
  try {
    await call('initialize', { protocolVersion: '2025-03-26', capabilities: {},
      clientInfo: { name: 'print-replay', version: '1.0.0' } });
    send({ method: 'notifications/initialized' });
    await visit(config, async (query) => {
      const reply = await call('tools/call', { name: 'knolo_search', arguments: { query, limit: 1 } });
      return reply.structuredContent ?? JSON.parse(reply.content.find((c) => c.type === 'text').text);
    });
  } finally {
    lines.close();
    server.stdin.end();
    server.kill();
    await closed;
  }
}
