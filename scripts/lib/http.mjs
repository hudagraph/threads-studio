export async function fetchGraphJson(
  url,
  { timeoutMs = 15000, retries = 2 } = {}
) {
  let lastError;

  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
      const text = await res.text();
      let json;
      try {
        json = JSON.parse(text);
      } catch {
        const parseErr = Object.assign(
          new Error(`HTTP ${res.status}: ${text.slice(0, 200)}`),
          { status: res.status }
        );
        if (res.status >= 500 && attempt < retries) {
          lastError = parseErr;
          await new Promise((r) => setTimeout(r, 500 * (attempt + 1)));
          continue;
        }
        throw parseErr;
      }

      if (!res.ok || json.error) {
        const msg = json.error?.message || `HTTP ${res.status}`;
        const code = json.error?.code ? ` (code ${json.error.code})` : '';
        const apiErr = Object.assign(new Error(`${msg}${code}`), {
          status: res.status,
          apiCode: json.error?.code,
        });
        if ((res.status === 429 || res.status >= 500) && attempt < retries) {
          lastError = apiErr;
          await new Promise((r) => setTimeout(r, 600 * (attempt + 1)));
          continue;
        }
        throw apiErr;
      }

      return json;
    } catch (err) {
      lastError = err;
      const status = Number(err?.status || 0);
      const isClientErr = status >= 400 && status < 500 && status !== 429;
      if (isClientErr || attempt >= retries) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, 500 * (attempt + 1)));
    }
  }

  throw lastError || new Error('Meta Threads API request failed');
}
