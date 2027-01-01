'use strict';

const { isIP } = require('node:net');

// Render routes public traffic through its edge. Prefer the edge-provided
// single-address headers and validate them before using them as rate-limit keys.
// Never trust arbitrary comma-separated X-Forwarded-For values from callers.
function getClientIp(req) {
  const headers = req && req.headers ? req.headers : {};
  const candidates = [headers['cf-connecting-ip'], headers['true-client-ip']];

  for (const candidate of candidates) {
    if (typeof candidate === 'string') {
      const value = candidate.trim();
      if (value && isIP(value)) return value;
    }
  }

  const socketAddress = req && req.socket && req.socket.remoteAddress;
  if (typeof socketAddress === 'string' && isIP(socketAddress)) return socketAddress;

  return 'unknown';
}

module.exports = { getClientIp };
