# Company search

## Run
1. Save the assignment CSV as `data/companies.csv`
2. `npm test`, then `npm run dev`, and open http://localhost:3000

## Deploy
Push to a public GitHub repo, import it in Vercel (preset: Other), deploy.

## How it works
Browser (`public/index.html`) → `/api/search` (`api/search.js`) → `lib/search.js` → CSV in memory.

## Choices and limits
- No database or libraries: 600 rows fit in memory. A much larger register would need a search index.
- Legal suffixes are ignored; "India" is optional but affects ranking.
- Words under 4 letters get no typo tolerance, to avoid false matches.

Put exported AI chats in `ai-chats/`.
