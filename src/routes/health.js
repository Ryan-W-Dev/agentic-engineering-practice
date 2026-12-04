const express = require('express');

const healthRouter = express.Router();

// Static status payload: no service needed.
healthRouter.get('/', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

module.exports = { healthRouter };
