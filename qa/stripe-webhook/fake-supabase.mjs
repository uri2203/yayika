// Minimal in-memory Supabase client for webhook tests.
export function makeDb(seed = {}) {
  const tables = JSON.parse(JSON.stringify(seed));
  const fail = {}; // table -> {insert: n, update: n}
  let idc = 1;
  function client() {
    return {
      _tables: tables, _fail: fail,
      from(name) { tables[name] ??= []; return new Q(name); },
      async rpc(fn, args) { (tables.__rpc ??= []).push({ fn, args }); return { data: null, error: null }; },
    };
  }
  class Q {
    constructor(t) { this.t = t; this.filters = []; this.op = 'select'; this.payload = null; this._order = null; this._limit = null; this._ret = false; }
    select() { if (this.op !== 'select') this._ret = true; return this; }
    insert(p) { this.op = 'insert'; this.payload = p; return this; }
    update(p) { this.op = 'update'; this.payload = p; return this; }
    delete() { this.op = 'delete'; return this; }
    eq(c, v) { this.filters.push(r => r[c] === v); return this; }
    ilike(c, v) { this.filters.push(r => String(r[c] ?? '').toLowerCase() === String(v).toLowerCase()); return this; }
    in(c, vs) { this.filters.push(r => vs.includes(r[c])); return this; }
    order(c, o) { this._order = [c, o?.ascending !== false]; return this; }
    limit(n) { this._limit = n; return this; }
    maybeSingle() { this._single = true; return this.then ? this : this; }
    single() { this._single = true; return this; }
    then(res, rej) { return Promise.resolve(this.run()).then(res, rej); }
    run() {
      const rows = tables[this.t];
      const f = fail[this.t]?.[this.op];
      if (f && f.n > 0) { f.n--; return { data: null, error: { message: 'forced failure', code: f.code || 'XX000' } }; }
      if (this.op === 'insert') {
        const list = Array.isArray(this.payload) ? this.payload : [this.payload];
        for (const r of list) {
          if (this.t === 'yayika_processed_events' && rows.some(x => x.event_id === r.event_id)) return { data: null, error: { code: '23505', message: 'dup' } };
          rows.push({ id: 'row' + (idc++), created_at: new Date(Date.now() + idc).toISOString(), ...r });
        }
        return { data: null, error: null };
      }
      let m = rows.filter(r => this.filters.every(fn => fn(r)));
      if (this.op === 'update') { m.forEach(r => Object.assign(r, this.payload)); return { data: this._ret ? m.map(r => ({ ...r })) : null, error: null }; }
      if (this.op === 'delete') { tables[this.t] = rows.filter(r => !m.includes(r)); return { data: null, error: null }; }
      if (this._order) { const [c, asc] = this._order; m = [...m].sort((a, b) => (a[c] > b[c] ? 1 : -1) * (asc ? 1 : -1)); }
      if (this._limit != null) m = m.slice(0, this._limit);
      if (this._single) return { data: m[0] ?? null, error: null };
      return { data: m, error: null };
    }
  }
  return client;
}
