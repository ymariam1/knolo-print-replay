import assert from 'node:assert/strict';
import { copyFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { build, isolated, read, root, save } from './pack.mjs';
import { drills, runbook, supports } from './press.mjs';
import { session } from './search.mjs';

const output = join(root, 'evidence');
const publish = process.argv[2] === '--write';
const archived = (name) => join(output, name + '.receipt.json');

function replay(cli, image, path) {
  const verify = JSON.parse(cli('receipt', 'verify', path, '--pack', image));
  assert.equal(verify.ok, true);
  assert.equal(verify.redactedCaller, true);
  assert.equal(verify.decision, 'allow');
  const cite = JSON.parse(cli('receipt', 'cite', path, '--pack', image));
  return { verify, cite };
}

await isolated(async (ctx) => {
  const pack = build(ctx);
  const original = join(output, 'skills.v5');
  const report = { pin: pack.pin, drills: {} };
  const records = [];
  if (publish) {
    assert(!existsSync(output), 'Choose an empty destination for new evidence');
  } else {
    assert.deepEqual(readFileSync(pack.image), readFileSync(original), 'Runbook differs from the published pack');
    assert.deepEqual(read(pack.policy), read(join(output, 'policy.json')));
  }
  await session(ctx, pack, async (config, search) => {
    for (const d of drills) {
      const response = await search(d.query);
      assert.equal(response.hits.length, 1);
      const hit = response.hits[0];
      const source = hit.excerpt.match(/^source: runbook\/([\w-]+)\/SKILL\.md\r?$/m)?.[1];
      assert.equal(source, runbook[d.expected], d.name);
      assert(hit.excerpt.includes('**Decision — ' + d.expected + '.**'), 'Hit lacks the decision');
      const card = { source, objectId: hit.objectId };
      const file = join(ctx.home, basename(archived(d.name)));
      const id = response.receipts[0].receiptId;
      ctx.cli('receipt', 'export', id, '--config', config, '--redact', '--out', file);
      const fresh = replay(ctx.cli, pack.image, file);
      const bundle = read(file);
      assert.equal(fresh.verify.receiptId, id);
      assert(supports(d, bundle, card), 'Live response and action disagree');

      // Re-execute the published proof separately. Receipt IDs and clocks
      // naturally differ on a subsequent run, while the pinned hit stays fixed.
      const proof = publish ? fresh : replay(ctx.cli, original, archived(d.name));
      const stored = publish ? bundle : read(archived(d.name));
      assert(supports(d, stored, card), 'Archived receipt points to a different rule');
      report.drills[d.name] = { query: d.query, decision: d.expected, ...card, ...proof };
      records.push({ d, stored, card, file });
      console.log(d.name.padEnd(9), d.expected.padEnd(11), source);
    }
  });

  // No bytes are modified. A genuine result for another incident must not
  // become a recommendation here just because its receipt verifies.
  let mismatches = 0;
  for (const target of records) {
    for (const other of records) {
      if (target === other) continue;
      assert(!supports(target.d, other.stored, target.card));
      // Also pair the correct query and receipt with an incorrect incident.
      assert(!supports({ ...target.d, event: other.d.event }, target.stored, target.card));
      mismatches++;
    }
  }
  console.log(mismatches, 'irrelevant but valid receipt pairings rejected.');
  if (publish) {
    mkdirSync(output);
    copyFileSync(pack.image, original);
    copyFileSync(pack.policy, join(output, 'policy.json'));
    for (const { d, file } of records) copyFileSync(file, archived(d.name));
    save(join(output, 'report.json'), report);
  } else {
    assert.deepEqual(report, read(join(output, 'report.json')), 'Unexpected verification or citation');
    console.log('Rebuilt the same image and reproduced the archived citations.');
  }
});
