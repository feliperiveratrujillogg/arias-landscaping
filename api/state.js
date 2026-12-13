'use strict';
var L = require('./_lib.js');

module.exports = async function (req, res) {
  if (req.method !== 'GET') return L.json(res, 405, { error: 'method_not_allowed' });
  if (!L.configured()) return L.json(res, 503, { error: 'not_configured' });
  if (!L.authorized(req)) return L.json(res, 401, { error: 'unauthorized' });
  try {
    var leads = await L.getLeads();
    var marketing = await L.getMarketing();
    return L.json(res, 200, { leads: leads, marketing: marketing });
  } catch (e) {
    return L.json(res, 500, { error: 'read_failed' });
  }
};
