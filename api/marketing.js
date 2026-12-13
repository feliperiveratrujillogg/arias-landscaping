'use strict';
var L = require('./_lib.js');

var NUM = ['metaBudget', 'metaSpend', 'metaLeads', 'metaSpendAll',
  'googBudget', 'googSpend', 'googClicks', 'googLeads', 'googSpendAll'];
var STR = ['period', 'metaStatus', 'googStatus'];

function num(v) { if (v === null || v === undefined || v === '') return null; var n = Number(String(v).replace(/[^\d.\-]/g, '')); return isFinite(n) ? n : null; }

module.exports = async function (req, res) {
  if (req.method !== 'POST') return L.json(res, 405, { error: 'method_not_allowed' });
  if (!L.configured()) return L.json(res, 503, { error: 'not_configured' });
  if (!L.authorized(req)) return L.json(res, 401, { error: 'unauthorized' });

  var body = await L.readJson(req);
  var d = body && body.data ? body.data : body || {};
  try {
    var cur = (await L.getMarketing()) || {};
    STR.forEach(function (k) { if (d[k] !== undefined) cur[k] = String(d[k]).slice(0, 120); });
    NUM.forEach(function (k) { if (d[k] !== undefined) { var n = num(d[k]); if (n !== null) cur[k] = n; } });
    cur.updatedAt = Date.now();
    await L.putMarketing(cur);
    return L.json(res, 200, { ok: true, marketing: cur });
  } catch (e) {
    return L.json(res, 500, { error: 'write_failed' });
  }
};
