// TODO: process webhook payload
function processTaskUpdate(payload) {
  console.log('[WEBHOOK] Received:', payload);
  return { received: true };
}

module.exports = { processTaskUpdate };
