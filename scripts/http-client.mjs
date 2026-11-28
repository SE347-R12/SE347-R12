import http from 'node:http';
import https from 'node:https';
import zlib from 'node:zlib';

const DEFAULT_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

function decodeBody(rawBuffer, contentEncoding = '') {
  const enc = contentEncoding.toLowerCase();
  if (enc.includes('gzip')) {
    return zlib.gunzipSync(rawBuffer);
  }
  if (enc.includes('br')) {
    return zlib.brotliDecompressSync(rawBuffer);
  }
  if (enc.includes('deflate')) {
    try {
      return zlib.inflateSync(rawBuffer);
    } catch {
      return zlib.inflateRawSync(rawBuffer);
    }
  }
  return rawBuffer;
}

export function httpGetBuffer(
  url,
  { timeoutMs = 6000, headers = {}, maxRedirects = 4, maxBytes = 4_000_000 } = {}
) {
  return new Promise((resolve, reject) => {
    let parsedUrl;
    try {
      parsedUrl = new URL(url);
    } catch (err) {
      reject(err);
      return;
    }

    const client = parsedUrl.protocol === 'http:' ? http : https;
    let settled = false;

    const finishError = (err) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      reject(err);
    };

    const req = client.request(
      parsedUrl,
      {
        method: 'GET',
        agent: false,
        headers: {
          'User-Agent': DEFAULT_UA,
          'Accept-Encoding': 'gzip, deflate, br',
          Connection: 'close',
          ...headers,
        },
      },
      (res) => {
        const status = res.statusCode || 0;
        const location = res.headers.location;

        if ([301, 302, 303, 307, 308].includes(status) && location) {
          res.resume();
          clearTimeout(timer);
          if (maxRedirects <= 0) {
            finishError(new Error(`Too many redirects for ${url}`));
            return;
          }
          let nextUrl;
          try {
            nextUrl = new URL(location, parsedUrl).toString();
          } catch (err) {
            finishError(err);
            return;
          }
          settled = true;
          httpGetBuffer(nextUrl, {
            timeoutMs,
            headers,
            maxRedirects: maxRedirects - 1,
            maxBytes,
          })
            .then(resolve)
            .catch(reject);
          return;
        }

        const chunks = [];
        let total = 0;

        res.on('data', (chunk) => {
          total += chunk.length;
          if (total > maxBytes) {
            req.destroy(new Error(`Response exceeded ${maxBytes} bytes for ${url}`));
            return;
          }
          chunks.push(chunk);
        });

        res.on('error', finishError);

        res.on('end', () => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          try {
            const raw = Buffer.concat(chunks);
            const buffer = decodeBody(raw, res.headers['content-encoding'] || '');
            resolve({ status, headers: res.headers, buffer });
          } catch (err) {
            reject(err);
          }
        });
      }
    );

    const timer = setTimeout(() => {
      req.destroy(new Error(`HTTP timeout after ${timeoutMs}ms for ${url}`));
    }, timeoutMs);

    req.on('error', finishError);
    req.end();
  });
}

export async function httpGetText(url, opts = {}) {
  const { status, buffer } = await httpGetBuffer(url, opts);
  if (status < 200 || status >= 300) {
    throw new Error(`HTTP ${status} for ${url}`);
  }
  return buffer.toString('utf8');
}

export async function httpGetJson(url, opts = {}) {
  const text = await httpGetText(url, {
    ...opts,
    headers: {
      Accept: 'application/json',
      ...(opts.headers || {}),
    },
  });
  return JSON.parse(text);
}
