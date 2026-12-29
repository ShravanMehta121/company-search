import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseCSV, buildIndex, search } from '../lib/search.js';

let index; // loaded once, reused while the server stays warm

export default function handler(req, res) {
  res.setHeader('Content-Type', 'application/json');
  try {
    index ??= buildIndex(parseCSV(readFileSync(join(process.cwd(), 'data/companies.csv'), 'utf8')));
    const p = new URL(req.url, 'http://x').searchParams;
    const limit = Math.min(Math.max(Number(p.get('limit')) || 20, 1), 600);
    res.end(JSON.stringify(search(index, { q: p.get('q') || '', state: p.get('state'), status: p.get('status'), limit })));
  } catch (err) {
    console.error(err);
    res.statusCode = 500;
    res.end(JSON.stringify({ error: 'Search is unavailable' }));
  }
}
