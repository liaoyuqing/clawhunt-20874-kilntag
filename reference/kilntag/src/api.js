// Thin fetch helpers for the public KILNTAG JSON contract.
export async function fetchState() {
  const res = await fetch('/api/state', { cache: 'no-store' });
  if (!res.ok) throw new Error('state request failed with ' + res.status);
  return res.json();
}

export async function patchPlacement(input) {
  const res = await fetch('/api/pieces/' + encodeURIComponent(input.pieceId) + '/placement', {
    method: 'PATCH',
    headers: { 'content-type': 'application/json', 'Idempotency-Key': input.key },
    body: JSON.stringify({ firingId: input.firingId, slotId: input.slotId, revision: input.revision })
  });
  let data = null;
  try { data = await res.json(); } catch (e) { data = null; }
  return { status: res.status, data: data };
}

export async function sendObservation(firingId, payload) {
  const res = await fetch('/api/firings/' + encodeURIComponent(firingId) + '/observations', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload)
  });
  let data = null;
  try { data = await res.json(); } catch (e) { data = null; }
  return { status: res.status, data: data };
}
