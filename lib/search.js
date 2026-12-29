const LEGAL = ['private', 'limited', 'pvt', 'ltd'];

export function parseCSV(text) {
  const rows = []; let row = [], cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (text[i + 1] === '"') { cell += '"'; i++; }
      else quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else if (c !== '\r') cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const [head, ...body] = rows;
  return body.filter(r => r.length === head.length)
    .map(r => Object.fromEntries(head.map((h, i) => [h.trim(), r[i].trim()])));
}

// Edit distance where swapping two neighbouring letters counts as one mistake
export function distance(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 0; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i-1][j] + 1, d[i][j-1] + 1, d[i-1][j-1] + (a[i-1] !== b[j-1]));
      if (i > 1 && j > 1 && a[i-1] === b[j-2] && a[i-2] === b[j-1])
        d[i][j] = Math.min(d[i][j], d[i-2][j-2] + 1);
    }
  return d[a.length][b.length];
}

const words = s => s.toLowerCase().replace(/&/g, ' and ').split(/[^a-z0-9]+/).filter(Boolean);
const isLegal = w => LEGAL.includes(w) || (w.length > 4 && ['private', 'limited'].some(l => distance(w, l) <= 1));
const core = s => words(s).filter(w => !isLegal(w));
const allowed = w => (w.length < 4 ? 0 : w.length < 7 ? 1 : 2);

function wordScore(q, w) {
  if (q === w) return 1;
  if (w.startsWith(q)) return 0.9;
  const d = distance(q, w);
  return d <= allowed(q) ? 0.9 - d * 0.15 : 0;
}

// Join words the person split by mistake: "blue peak" becomes "bluepeak"
function rejoin(q, name) {
  const out = [];
  for (let i = 0; i < q.length; i++) {
    if (name.includes(q[i] + q[i + 1])) out.push(q[i] + q[++i]);
    else out.push(q[i]);
  }
  return out;
}

function nameScore(typed, name) {
  if (!name.length) return 0;
  const q = rejoin(typed, name);
  const joined = q.join(''), full = name.join('');
  // "bluepeak" typed as "blue peak", or the other way round
  if (joined === full) return 1;
  let total = 0, weight = 0;
  for (const word of q) {
    const best = Math.max(...name.map(n => wordScore(word, n)));
    const w = word === 'india' ? 0.3 : 1;          // "India" helps ranking but is optional
    if (!best && word !== 'india') { total = 0; break; }
    total += best * w; weight += w;
  }
  let score = weight ? total / weight : 0;
  if (!score && joined.length > 5) {
    if (full.startsWith(joined)) score = 0.85;
    else if (distance(joined, full) <= 2) score = 0.7;
  }
  // Prefer names without extra words the person did not type
  return score && score - Math.max(0, name.length - q.length) * 0.02;
}

export function buildIndex(rows) {
  const counts = new Map();
  const list = rows.map(r => {
    const item = { ...r, key: core(r.name), oldKey: core(r.old_name || '') };
    const k = item.key.join(' ');
    counts.set(k, (counts.get(k) || 0) + 1);
    return item;
  });
  for (const c of list) c.twins = counts.get(c.key.join(' ')) - 1;
  return list;
}

function match(c, raw) {
  const number = raw.replace(/[\s-]/g, '').toUpperCase();
  if (/^[A-Z]\d{2,}[A-Z0-9]*$/.test(number)) {
    if (c.company_number === number) return { score: 2, via: 'number' };
    if (c.company_number.includes(number)) return { score: 1, via: 'number' };
    if (number.length >= 18 && distance(number, c.company_number) <= 2) return { score: 0.6, via: 'near number' };
    return null;
  }
  if (/^\d{4,6}$/.test(number))
    return c.company_number.endsWith(number) ? { score: 1, via: 'number' } : null;

  const q = core(raw);
  if (!q.length) return null;
  const now = nameScore(q, c.key), before = nameScore(q, c.oldKey) * 0.95;
  let score = Math.max(now, before);
  if (!score) return null;
  const typed = words(raw);
  const wantsPrivate = typed.includes('private') || typed.includes('pvt');
  const wantsLimited = typed.includes('limited') || typed.includes('ltd');
  if (wantsPrivate || wantsLimited)
    score += /private|pvt/i.test(c.name) === wantsPrivate ? 0.03 : 0;
  return { score, via: before > now ? 'old name' : 'name' };
}

export function search(index, { q = '', state = '', status = '', limit = 20 } = {}) {
  const raw = String(q).trim().slice(0, 100);
  const found = [];
  for (const c of index) {
    const m = raw ? match(c, raw) : { score: 0 };
    if (m) found.push({ c, ...m });
  }
  found.sort((a, b) => b.score - a.score || a.c.name.localeCompare(b.c.name));
  const kept = found.filter(({ c }) => (!state || c.state === state) && (!status || c.status === status));
  return {
    total: kept.length,
    totalWithoutFilters: found.length,
    results: kept.slice(0, limit).map(({ c: { key, oldKey, ...c }, via }) => ({ ...c, via })),
    states: [...new Set(index.map(c => c.state))].sort(),
    statuses: [...new Set(index.map(c => c.status))].sort()
  };
}
