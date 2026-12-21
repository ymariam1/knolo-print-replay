import assert from 'node:assert/strict';
import test from 'node:test';
import { decide, drills, runbook } from '../press.mjs';

const event = (name) => drills.find((d) => d.name === name).event;
const line = event('ready').line;
const attempt = event('timeout').reservation;
const receipt = event('found').matches[0];

test('each named decision has a working incident', () => {
  assert.deepEqual(drills.map((d) => d.expected).sort(), Object.keys(runbook).sort());
  for (const { event, expected } of drills) assert.equal(decide(event), expected);
});

test('an absent reservation differs from an unknown reservation', () => {
  for (const reservation of [undefined, false, 0, {}, { ...attempt, jobId: '' }]) {
    assert.equal(decide({ line, reservation, matches: [] }), 'ESCALATE');
  }
  assert.equal(decide({ line, reservation: null, matches: [receipt] }), 'ESCALATE');
  for (const v of [0, -1, 2.5, '2', NaN]) {
    assert.equal(decide({ ...event('ready'), line: { ...line, copies: v } }), 'ESCALATE');
  }
});

test('all eight readiness combinations before and after attempting a send', () => {
  for (let mask = 0; mask < 8; mask++) {
    const input = { ...line, paid: !!(mask & 1), active: !!(mask & 2), complete: !!(mask & 4) };
    assert.equal(decide({ ...event('ready'), line: input }), mask === 7 ? 'RESERVE' : 'HOLD');
    assert.equal(decide({ ...event('timeout'), line: input }), mask === 7 ? 'RECONCILE' : 'ESCALATE');
    assert.equal(decide({ ...event('found'), line: input }), mask === 7 ? 'ATTACH' : 'ESCALATE');
    assert.equal(decide({ ...event('replay'), line: input }), mask === 7 ? 'OBSERVE' : 'ESCALATE');
  }
});

test('wrong line in same cart, version, quantity, receipt or result count', () => {
  for (const diff of [{ ref: 'shop/7/B' }, { art: 'v3' }, { copies: 2 }]) {
    assert.equal(decide({ ...event('found'), reservation: { ...attempt, ...diff } }), 'ESCALATE');
    assert.equal(decide({ ...event('found'), matches: [{ ...receipt, ...diff }] }), 'ESCALATE');
  }
  for (const matches of [null, {}, [null], [{ ...receipt, id: '' }], [receipt, receipt]]) {
    assert.equal(decide({ ...event('found'), matches }), 'ESCALATE');
  }
  assert.equal(decide({ ...event('replay'), matches: [{ ...receipt, id: 'other' }] }), 'ESCALATE');
});

test('an immediate retry duplicates one of two locally indistinguishable histories', () => {
  for (const accepted of [false, true]) {
    const jobsBefore = Number(accepted);
    const local = event('timeout'); // the response was lost in both worlds
    const naiveAfterRetry = jobsBefore + 1;
    assert.equal(naiveAfterRetry === 2, accepted);
    assert.equal(decide(local), 'RECONCILE');
    const afterLookup = { ...local, matches: accepted ? [receipt] : [] };
    assert.equal(decide(afterLookup), accepted ? 'ATTACH' : 'RECONCILE');
  }
});

test('a persisted attempt never reserves another slot across 1,024 event histories', () => {
  // One modelled request may have reached the printer. Events represent
  // an empty lookup, a positive lookup, a foreign receipt and a collision.
  const streams = [[], [receipt], [{ ...receipt, ref: 'shop/7/C' }], [receipt, receipt]];
  for (let bits = 0; bits < 4 ** 5; bits++) {
    let reservation = attempt;
    for (let k = 0; k < 5; k++) {
      const matches = streams[(bits >> (k * 2)) & 3];
      const action = decide({ line, reservation, matches });
      assert.notEqual(action, 'RESERVE');
      if (action === 'ATTACH') {
        assert.equal(reservation.jobId, null);
        reservation = { ...attempt, jobId: receipt.id };
      }
    }
  }
});
