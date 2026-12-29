import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import handler from './api/search.js';

createServer((req, res) => {
  if (req.url.startsWith('/api/search')) return handler(req, res);
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.end(readFileSync('public/index.html'));
}).listen(3000, () => console.log('http://localhost:3000'));
