Tests
- `tests/db.sh` runs `backend/schema.sql` on a throwaway Postgres 16 and attacks it as a visitor.
- `node tests/e2e-site.mjs` checks every page: links, languages, layout, accessibility, search, wishlist, finder, forms.
- `node tests/e2e-dashboard.mjs` runs the dashboard and booking against a stand-in GitHub and a real Postgres + PostgREST.
The browser tests need Playwright, and `TOOLS` pointing to a folder holding `node_modules/axe-core` and the `postgrest` program.
