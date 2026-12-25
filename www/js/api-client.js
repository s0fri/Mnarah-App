/**
 * Same-origin client for Mnarah's versioned static API.
 * The service worker and Adhkar service own their respective cache policies.
 */
const MnarahApiClient = (() => {
  const ALLOWED_PATH = /^\.\/api\/v1\/(?:manifest\.json|(?:ar|en|fr)\/(?:morning|evening|afterPrayer)\.json)$/;
  const inFlight = new Map();
  const REQUEST_TIMEOUT_MS = 15000;

  function requestSignal() {
    if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') {
      return AbortSignal.timeout(REQUEST_TIMEOUT_MS);
    }
    if (typeof AbortController === 'undefined') return undefined;
    const controller = new AbortController();
    setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    return controller.signal;
  }

  async function digestMatches(text, expected) {
    if (!expected) return true;
    const cryptoApi = globalThis.crypto;
    if (!cryptoApi || !cryptoApi.subtle || typeof TextEncoder === 'undefined') {
      throw new Error('SHA-256 verification is unavailable in this browser.');
    }

    const digest = await cryptoApi.subtle.digest('SHA-256', new TextEncoder().encode(text));
    const actual = [...new Uint8Array(digest)]
      .map((byte) => byte.toString(16).padStart(2, '0'))
      .join('');
    return actual === expected;
  }

  async function getJson(path, expectedSha256) {
    if (typeof path !== 'string' || !ALLOWED_PATH.test(path)) {
      throw new Error('Refusing an unsupported API path.');
    }

    const key = `${path}|${expectedSha256 || ''}`;
    if (inFlight.has(key)) return inFlight.get(key);

    const request = (async () => {
      const response = await fetch(path, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        cache: 'no-cache',
        credentials: 'same-origin',
        redirect: 'error',
        signal: requestSignal()
      });
      if (!response.ok) throw new Error(`API request failed (${response.status}): ${path}`);

      const text = await response.text();
      if (!(await digestMatches(text, expectedSha256))) {
        throw new Error(`API response checksum mismatch: ${path}`);
      }

      try {
        return JSON.parse(text);
      } catch (error) {
        throw new Error(`API returned invalid JSON: ${path}`, { cause: error });
      }
    })();

    inFlight.set(key, request);
    try {
      return await request;
    } finally {
      inFlight.delete(key);
    }
  }

  return { getJson };
})();

if (typeof module !== 'undefined') module.exports = MnarahApiClient;
