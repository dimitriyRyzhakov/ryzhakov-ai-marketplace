# Specification: marketplace search on GitHub Pages

Status: draft. Temporary file, see [README.md](README.md).

## 1. Goal

A UI app on GitHub Pages that searches the whole repo: plugins, skills, agents, commands, hooks. The user describes a need in natural language ("I need a skill for this"), and gets cards with matching artifacts.

## 2. Constraints

- GitHub Pages is static: no server, no database, no server-side search.
- Secrets in JS are public: LLM-based search with our own key is not acceptable.
- The index must stay small (target up to ~1 MB), because the browser downloads it.
- Pages on the free plan requires a public repo.

## 3. Index sources

| Source | What we take |
|---|---|
| `plugins/<name>/.claude-plugin/plugin.json` | name, description, version, keywords |
| `.claude-plugin/marketplace.json` | plugin list, name consistency check |
| `plugins/<name>/skills/*/SKILL.md` | frontmatter (name, description), body |
| `plugins/<name>/agents/*.md` | frontmatter, body |
| `plugins/<name>/commands/*.md` | frontmatter, body |
| `plugins/<name>/hooks/hooks.json` | events and description |
| `plugins/<name>/CHANGELOG.md` | latest entries |
| `README.md` | catalog (for consistency check) |

## 4. Build

- GitHub Action runs on push to `plugins/**` and `.claude-plugin/marketplace.json`.
- Script reads the sources, validates frontmatter and names (the name in `plugin.json`, `marketplace.json`, and the `plugins/<name>/` folder must match). A validation error fails the build.
- Output: `search-index.json` (search documents) and `catalog.json` (plugins with metadata for the UI).
- Deploy via `actions/deploy-pages`.
- `validated` status per plugin: CI runs `claude plugin validate --strict` for each plugin, and the result is written to `catalog.json`.

## 5. Search

- In-browser engine: MiniSearch or Fuse.js (choose based on index size).
- Query processing: lowercase, remove English stop words, English stemming, synonym expansion through a dictionary (for example: "budget" ↔ "finance", "wallet"; the dictionary is stored as JSON in the repo).
- Field-weighted scoring: `name` > `description` > keywords/triggers > body.
- Empty query shows the whole catalog.

## 6. UI

- Search field at the top, results as cards.
- Card: type (plugin / skill / agent / command / hook), name, plugin, description, text snippet with match highlighting, version, "Copy install" button.
- Facets: artifact type, plugin.
- Search state in the URL (`?q=...`) so links can be shared.
- Plugin page: description, contents (skills, agents, commands, hooks), version, CHANGELOG, `validated` badge, install.
- UI language: English.

## 7. MVP features

1. **Search + cards** (core).
2. **Install helper**: block with `/plugin marketplace add <repo>` and `/plugin install <name>@<marketplace>` commands and a copy button.
3. **Plugin page**: contents, CHANGELOG, version, install.
4. **`validated` badge**: CI status from `claude plugin validate --strict`.
5. **Feedback via GitHub Issues**: "Suggest a skill / report a problem" button opens a prefilled Issue using a template.

## 8. Phase 2 (out of MVP scope)

- Embeddings, computed at build time; cosine similarity in the browser (semantic search).
- Settings generator: selected plugins → JSON for `extraKnownMarketplaces` / `enabledPlugins`.
- Role-based bundle picker: 4–5 questions → list of plugins (rule-based).
- Comparison of 2–3 plugins.
- "What's new": CHANGELOG feed + RSS, generated at build time.
- Comments via giscus (GitHub Discussions).
- Live GitHub API metrics (stars, last commit): computed at build time, with caching. Anonymous limit is 60 requests/hour.
- Analytics: no tracking by default. A privacy-friendly service only with the owner's approval.
- Claude prompt: a button copies a ready-made prompt that lets Claude pick the skill itself.

## 9. Risks

- Deploy is not instant (minutes after push).
- Frontmatter format must stay stable; silently skipping fields in the build is not allowed, only a CI error.
- The synonym dictionary must be maintained by hand; without it, search misses paraphrases.
- Public repo required for free Pages.

## 10. MVP acceptance criteria

- A "skill for ..." query with typical keywords returns relevant cards in the top 5 for a set of test queries (the list is drafted together with this spec).
- Every artifact in the repo is present in the index; the build fails if frontmatter is invalid.
- The install block copies with one click.
- The plugin page shows all skills, agents, commands, and hooks of the plugin.
- `validated` matches the result of `claude plugin validate --strict`.
- The feedback button opens an Issue with the filled-in template.
- Index is ≤ 1 MB for the current repo size.
- The site works without a server (static files only).
