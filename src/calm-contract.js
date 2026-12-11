const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

/**
 * Calm-State Contract: the promises a person makes while calm.
 * - A person can keep as many promises as they like, from the standard list or in their own words.
 *   A high safety cap only stops runaway or abusive input.
 * - Any promise can be switched off (paused) and back on at any time, or removed.
 * - Each family member keeps their own promises. A promise applies on all of that member's devices,
 *   or on one device only, so the same phone can hold different promises for different family members.
 * Recall is context only: it never grants authority to act.
 */
const MAX_PROMISES_PER_MEMBER = 100;
const DEFAULT_MEMBER = 'salma';
const ALL_DEVICES = 'all';
const ID_RE = /^[a-zA-Z0-9_-]{1,64}$/;
const cleanId = (v, fallback) => (typeof v === 'string' && ID_RE.test(v) ? v : fallback);
const live = r => r.status === 'active' || r.status === 'paused';

class CalmContractStore {
  constructor(file = path.join(__dirname, '..', 'data', 'calm-contracts.json')) {
    this.file = file;
    fs.mkdirSync(path.dirname(file), { recursive: true });
    if (!fs.existsSync(file)) this.write({ profiles: {}, members: {} });
  }
  read() {
    try { const db = JSON.parse(fs.readFileSync(this.file, 'utf8')); db.profiles ||= {}; db.members ||= {}; return db; }
    catch { return { profiles: {}, members: {} }; }
  }
  write(db) {
    const tmp = this.file + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(db, null, 2), { mode: 0o600 });
    fs.renameSync(tmp, this.file);
    try { fs.chmodSync(this.file, 0o600); } catch {}
  }
  consent(c) {
    if (!c || c.granted !== true || typeof c.purpose !== 'string' || !c.purpose.trim()) {
      const e = new Error('Explicit consent and a stated purpose are required.'); e.statusCode = 403; throw e;
    }
  }
  /** Older rows had no member or device: they belong to the default member, on all devices. */
  norm(r) { r.member ||= DEFAULT_MEMBER; r.device ||= ALL_DEVICES; return r; }
  expire(rows) {
    const now = Date.now(); let changed = false;
    for (const r of rows) {
      if (live(r) && r.expiresAt && (!Number.isFinite(Date.parse(r.expiresAt)) || Date.parse(r.expiresAt) <= now)) {
        r.status = 'expired'; r.updatedAt = new Date().toISOString(); changed = true;
      }
    }
    return changed;
  }
  /** Rows a member sees on a device. With no member or device given, every member and device is included. */
  scope(rows, { member, device } = {}) {
    return rows.map(r => this.norm(r)).filter(r => (!member || r.member === member) && (!device || r.device === ALL_DEVICES || r.device === device));
  }
  create(profileId, input, consent) {
    this.consent(consent);
    if (!profileId || !input || typeof input.commitment !== 'string' || !input.commitment.trim()) {
      const e = new Error('Profile and the person’s own commitment are required.'); e.statusCode = 400; throw e;
    }
    if (input.selfAttestedCalm !== true) {
      const e = new Error('The person must explicitly confirm they are comfortable making this commitment now.'); e.statusCode = 400; throw e;
    }
    const triggers = Array.isArray(input.triggers) ? [...new Set(input.triggers.map(x => String(x).trim().toLowerCase()).filter(x => x.length >= 2))].slice(0, 12) : [];
    if (!triggers.length) { const e = new Error('At least one specific recall trigger is required.'); e.statusCode = 400; throw e; }
    const expiresAt = input.expiresAt || null;
    if (expiresAt && (!Number.isFinite(Date.parse(expiresAt)) || Date.parse(expiresAt) <= Date.now())) {
      const e = new Error('Expiry must be a valid future date.'); e.statusCode = 400; throw e;
    }
    const member = cleanId(input.member, DEFAULT_MEMBER);
    const device = cleanId(input.device, ALL_DEVICES);
    const db = this.read(); db.profiles[profileId] ||= [];
    const rows = db.profiles[profileId].map(r => this.norm(r));
    this.expire(rows);
    const wording = input.commitment.trim().slice(0, 1000);
    // A standard promise is kept once per member and device: choosing it again switches it back on.
    const standardId = cleanId(input.standardId, null);
    const same = standardId && rows.find(r => live(r) && r.member === member && r.device === device && r.standardId === standardId);
    if (same) {
      if (same.status === 'paused') { same.status = 'active'; same.updatedAt = new Date().toISOString(); this.write(db); }
      return same;
    }
    if (rows.filter(r => live(r) && r.member === member).length >= MAX_PROMISES_PER_MEMBER) {
      const e = new Error(`This family member already has ${MAX_PROMISES_PER_MEMBER} promises. Remove one before adding another.`); e.statusCode = 409; throw e;
    }
    const now = new Date().toISOString();
    const row = { id: 'csc-' + crypto.randomUUID(), commitment: wording, triggers,
      member, device, standardId,
      purpose: consent.purpose.trim().slice(0, 240), status: 'active', createdAt: now, updatedAt: now,
      expiresAt, source: 'person_self_attested', selfAttestedCalm: true, recallCount: 0 };
    db.profiles[profileId].push(row); this.write(db); return row;
  }
  /** Active promises, or active and switched-off ones with includePaused. */
  list(profileId, opts = {}) {
    const db = this.read(), rows = db.profiles[profileId] || [];
    if (this.expire(rows)) this.write(db);
    return this.scope(rows, opts).filter(r => r.status === 'active' || (opts.includePaused && r.status === 'paused'));
  }
  /** Switch a promise off, or back on. Switching on needs the same calm consent as making it. */
  setActive(profileId, id, active, consent) {
    this.consent(consent);
    const db = this.read(), row = (db.profiles[profileId] || []).find(x => x.id === id && live(x));
    if (!row) { const e = new Error('Promise not found in this profile.'); e.statusCode = 404; throw e; }
    row.status = active ? 'active' : 'paused'; row.updatedAt = new Date().toISOString();
    this.write(db); return this.norm(row);
  }
  match(profileId, message, opts = {}) {
    const lower = String(message || '').toLowerCase();
    // Refresh expiry on the same database snapshot before updating recall counters.
    const db = this.read(), rows = db.profiles[profileId] || [];
    let changed = this.expire(rows);
    // When several promises match, the one whose reminder words fit the message best comes first.
    const fit = r => r.triggers.filter(t => lower.includes(t)).reduce((n, t) => n + 10 + t.length, 0);
    const matches = this.scope(rows, opts).filter(r => r.status === 'active' && r.triggers.some(t => lower.includes(t)))
      .map((r, i) => ({ r, i, score: fit(r) })).sort((x, y) => y.score - x.score || x.i - y.i).map(x => x.r);
    for (const m of matches) { m.recallCount = (m.recallCount || 0) + 1; m.lastRecalledAt = new Date().toISOString(); changed = true; }
    if (changed) this.write(db);
    return matches.map(({ id, commitment, purpose, member }) => ({ id, commitment, purpose, member,
      prompt: `You asked me to remind you: “${commitment}” Would you still like to follow that guidance? You remain in control.`, authorization: false, canExecute: false }));
  }
  revoke(profileId, id, consent) {
    this.consent(consent); const db = this.read(), row = (db.profiles[profileId] || []).find(x => x.id === id && live(x));
    if (!row) { const e = new Error('Promise not found in this profile.'); e.statusCode = 404; throw e; }
    row.status = 'revoked'; row.commitment = ''; row.triggers = []; row.erasedAt = row.updatedAt = new Date().toISOString(); this.write(db); return row;
  }
  /** Family members who keep promises in this family profile. */
  members(profileId) {
    const db = this.read();
    const list = db.members[profileId] || [];
    return list.length ? list : [{ id: DEFAULT_MEMBER, name: 'Salma' }];
  }
  renameMember(profileId, id, name) {
    const clean = String(name || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 40);
    if (!clean) { const e = new Error('Please give the family member a name.'); e.statusCode = 400; throw e; }
    const db = this.read();
    const list = db.members[profileId] && db.members[profileId].length ? db.members[profileId] : [{ id: DEFAULT_MEMBER, name: 'Salma' }];
    const m = list.find(x => x.id === id);
    if (!m) { const e = new Error('Family member not found.'); e.statusCode = 404; throw e; }
    m.name = clean; db.members[profileId] = list; this.write(db); return m;
  }
  addMember(profileId, name) {
    const clean = String(name || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 40);
    if (clean.length < 1) { const e = new Error('Please give the family member a name.'); e.statusCode = 400; throw e; }
    const db = this.read();
    const list = db.members[profileId] && db.members[profileId].length ? db.members[profileId] : [{ id: DEFAULT_MEMBER, name: 'Salma' }];
    if (list.length >= 12) { const e = new Error('A family can have up to 12 members here.'); e.statusCode = 409; throw e; }
    const existing = list.find(m => m.name.toLowerCase() === clean.toLowerCase());
    if (existing) return existing;
    const m = { id: 'm-' + crypto.randomUUID().slice(0, 8), name: clean };
    list.push(m); db.members[profileId] = list; this.write(db); return m;
  }
}
module.exports = { CalmContractStore, MAX_PROMISES_PER_MEMBER, DEFAULT_MEMBER, ALL_DEVICES };
