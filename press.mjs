// A pure model. An action label cannot contact a storefront or a printer.
export const runbook = Object.freeze({
  RESERVE: 'first-dispatch',
  RECONCILE: 'uncertain-result',
  ATTACH: 'receipt-match',
  ESCALATE: 'order-conflict',
  OBSERVE: 'already-linked',
  HOLD: 'readiness',
});

const id = (v) => typeof v === 'string' && v.trim().length > 0;
const same = (a, b) => a?.ref === b.ref && a.art === b.art && a.copies === b.copies;

// ref represents a shop/order/line tuple. A reservation is the snapshot
// persisted immediately before the one allowed call. null means known absent.
export function decide({ line, reservation, matches }) {
  if (!id(line?.ref) || !id(line.art) || !Number.isSafeInteger(line.copies)
      || line.copies < 1 || !Array.isArray(matches) || matches.length > 1) {
    return 'ESCALATE';
  }
  const ready = line.paid === true && line.active === true && line.complete === true;
  if (reservation === null) {
    if (matches.length) return 'ESCALATE';
    return ready ? 'RESERVE' : 'HOLD';
  }
  if (!ready || !same(reservation, line)) return 'ESCALATE';
  const [job] = matches;
  if (matches.length && (!id(job?.id) || !same(job, line))) return 'ESCALATE';
  if (reservation.jobId === null) return job ? 'ATTACH' : 'RECONCILE';
  if (!id(reservation.jobId) || (job && reservation.jobId !== job.id)) return 'ESCALATE';
  return 'OBSERVE';
}

// Each query contains only public incident vocabulary. The fixture never
// serializes order state or printer identifiers into the MCP request.
const line = { ref: 'shop/7/A', art: 'edition-2', copies: 1, paid: true, active: true, complete: true };
const attempt = { ref: line.ref, art: line.art, copies: 1, jobId: null };
const job = { ref: line.ref, art: line.art, copies: 1, id: 'press-17' };
const first = { line, reservation: null, matches: [] };
const timeout = { ...first, reservation: attempt };
const recovered = { ...timeout, matches: [job] };

export const drills = [
  ['intake', 'missing artwork payment', { ...first, line: { ...line, complete: false } }, 'HOLD'],
  ['ready', 'fresh print request', first, 'RESERVE'],
  ['timeout', 'printer timeout after submission', timeout, 'RECONCILE'],
  ['found', 'exact printer receipt', recovered, 'ATTACH'],
  ['replay', 'duplicate paid event', {
    ...recovered, reservation: { ...attempt, jobId: job.id },
  }, 'OBSERVE'],
  ['edit', 'changed artwork conflicting results', {
    ...recovered, line: { ...line, copies: 2 },
  }, 'ESCALATE'],
].map(([name, query, event, expected]) => ({ name, query, event, expected }));

// Bind the reviewed incident, search text and allowed hit independently of
// the CLI's integrity check. Both cards can have valid but irrelevant proofs.
export function supports(drill, bundle, card) {
  const r = bundle.receipt;
  return decide(drill.event) === drill.expected
    && r.query === drill.query
    && r.hitCount === 1
    && r.returned.length === 1
    && r.returned[0].objectId === card.objectId
    && r.authorization.decision === 'allow'
    && r.authorization.allowedHits.length === 1
    && r.authorization.allowedHits[0].objectId === card.objectId
    && card.source === runbook[drill.expected];
}
