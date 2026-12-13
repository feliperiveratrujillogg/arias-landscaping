'use strict';
var L = require('./_lib.js');

var FIELDS = ['name', 'status', 'phone', 'service', 'budgetLabel', 'budgetValue', 'city',
  'timeline', 'source', 'email', 'address', 'scope', 'nextStep', 'dateIn', 'createdAt', 'statusAt'];
var STATUSES = { New: 1, Contacted: 1, Quoted: 1, Won: 1, Lost: 1 };

function clean(v, max) { return (v == null ? '' : String(v)).slice(0, max || 2000); }
function slug(s) { return clean(s).toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 16) || 'lead'; }

module.exports = async function (req, res) {
  if (req.method !== 'POST') return L.json(res, 405, { error: 'method_not_allowed' });
  if (!L.configured()) return L.json(res, 503, { error: 'not_configured' });
  if (!L.authorized(req)) return L.json(res, 401, { error: 'unauthorized' });

  var body = await L.readJson(req);
  var op = body && body.op;
  var id = '';
  if (body && body.id) id = clean(body.id, 40).replace(/[^A-Za-z0-9_\-]/g, '') || slug(body.id);

  try {
    if (op === 'delete') {
      if (!id) return L.json(res, 400, { error: 'missing_id' });
      await L.delLead(id);
      return L.json(res, 200, { ok: true, id: id });
    }

    if (op === 'addNote') {
      if (!id) return L.json(res, 400, { error: 'missing_id' });
      var text = clean(body.text || (body.data && body.data.text), 4000).trim();
      if (!text) return L.json(res, 400, { error: 'empty_note' });
      var cur = await L.getLead(id);
      if (!cur) return L.json(res, 404, { error: 'not_found' });
      cur.notes = Array.isArray(cur.notes) ? cur.notes : [];
      cur.notes.push({ t: Date.now(), text: text });
      await L.putLead(id, cur);
      return L.json(res, 200, { ok: true, lead: cur });
    }

    if (op === 'patch') {
      if (!id) return L.json(res, 400, { error: 'missing_id' });
      var cur2 = await L.getLead(id);
      if (!cur2) return L.json(res, 404, { error: 'not_found' });
      var patch = body.data || {};
      FIELDS.forEach(function (k) {
        if (patch[k] === undefined) return;
        if (k === 'budgetValue') cur2[k] = Number(String(patch[k]).replace(/[^\d.]/g, '')) || 0;
        else if (k === 'statusAt' || k === 'createdAt') cur2[k] = Number(patch[k]) || Date.now();
        else cur2[k] = clean(patch[k], k === 'scope' ? 4000 : 400);
      });
      if (patch.status !== undefined && !STATUSES[cur2.status]) cur2.status = 'New';
      await L.putLead(id, cur2);
      return L.json(res, 200, { ok: true, lead: cur2 });
    }

    // default: upsert (create or replace a lead)
    var d = body.data || body;
    var lead = {};
    FIELDS.forEach(function (k) {
      if (k === 'budgetValue') lead[k] = Number(String(d[k] || 0).replace(/[^\d.]/g, '')) || 0;
      else lead[k] = clean(d[k], k === 'scope' ? 4000 : 400);
    });
    lead.notes = Array.isArray(d.notes) ? d.notes.slice(0, 200) : [];
    if (!STATUSES[lead.status]) lead.status = 'New';
    if (!lead.createdAt) lead.createdAt = Date.now();
    if (!lead.dateIn) lead.dateIn = new Date().toISOString().slice(0, 10);
    var newId = id || (slug(lead.name) + '-' + Math.random().toString(36).slice(2, 6));
    await L.putLead(newId, lead);
    lead.id = newId;
    return L.json(res, 200, { ok: true, lead: lead });
  } catch (e) {
    return L.json(res, 500, { error: 'write_failed' });
  }
};
