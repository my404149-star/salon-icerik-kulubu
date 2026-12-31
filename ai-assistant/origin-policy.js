'use strict';

function isAllowedOrigin(origin, allowedOrigin) {
  if (!origin) return true;
  return typeof origin === 'string' && origin === allowedOrigin;
}

module.exports = { isAllowedOrigin };
