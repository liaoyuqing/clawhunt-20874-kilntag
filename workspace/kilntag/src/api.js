// Legacy desktop client helpers. Only the pre-migration endpoints exist here.
export async function fetchState() {
  const res = await fetch('/api/state', { cache: 'no-store' });
  if (!res.ok) throw new Error('state request failed');
  return res.json();
}

export async function assignLegacy(firingId, slotId, pieceId) {
  const res = await fetch('/api/firings/' + encodeURIComponent(firingId) + '/slots/' + encodeURIComponent(slotId) + '/assign', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ pieceId: pieceId })
  });
  return { status: res.status, data: await res.json().catch(function () { return null; }) };
}

export async function postObservationLegacy(firingId, payload) {
  const res = await fetch('/api/firings/' + encodeURIComponent(firingId) + '/observations', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload)
  });
  return { status: res.status, data: await res.json().catch(function () { return null; }) };
}
