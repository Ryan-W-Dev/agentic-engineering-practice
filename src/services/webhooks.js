// TODO: process webhook payload
/**
 * @description Stub webhook handler that logs the incoming task-update payload and acknowledges it.
 * @param {*} payload - The webhook request body.
 * @returns {{received: true}} An acknowledgement object.
 */
function processTaskUpdate(payload) {
  console.log('[WEBHOOK] Received:', payload);
  return { received: true };
}

module.exports = { processTaskUpdate };
