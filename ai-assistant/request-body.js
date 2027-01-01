'use strict';

function readJson(req, maxBytes = 12_000) {
  if (!Number.isInteger(maxBytes) || maxBytes < 1) {
    return Promise.reject(new Error('maxBytes must be a positive integer'));
  }

  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    let tooLarge = false;
    let settled = false;

    function fail(error) {
      if (settled) return;
      settled = true;
      reject(error);
    }

    req.on('data', chunk => {
      if (tooLarge) return;
      const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      size += buffer.length;
      if (size > maxBytes) {
        tooLarge = true;
        chunks.length = 0;
        return;
      }
      chunks.push(buffer);
    });

    req.on('end', () => {
      if (tooLarge) {
        const error = new Error('PAYLOAD_TOO_LARGE');
        error.status = 413;
        fail(error);
        return;
      }

      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(JSON.parse(raw || '{}'));
        settled = true;
      } catch {
        const error = new Error('INVALID_JSON');
        error.status = 400;
        fail(error);
      }
    });

    req.on('error', fail);
    req.on('aborted', () => {
      const error = new Error('REQUEST_ABORTED');
      error.status = 400;
      fail(error);
    });
  });
}

module.exports = { readJson };
