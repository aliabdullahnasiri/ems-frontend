<!-- prowl-agent -->
## Prowl project context

This repo has a Prowl index of its files, symbols, and how they connect. For any
semantic or structural question -- where code is, what it does, who calls it, or
what a change touches -- **run the read-only prowl CLI first**; do not grep or
read whole files just to locate things. Prowl reindexes what changed before each
query, so answers stay current and are cited to file:line, returned in one call
instead of a grep hit list you then open files to disambiguate.

| Question | First command |
|---|---|
| Map the repository | `prowl overview` |
| Locate a feature or concept | `prowl search "<question>"` |
| Locate a named symbol | `prowl find <name>` |
| Read one symbol's source | `prowl def <name-or-id>` |
| Inspect a file's structure | `prowl outline <path>` |
| Trace who uses a symbol | `prowl references <name-or-id>` |
| Size a change's blast radius | `prowl impact <path>` |
| Inspect uncommitted work | `prowl wip` / `prowl changed` |
| Read a located line range | `prowl peek <file:start-end>` |

Keep grep for exact literal or regex text and glob for filename patterns. CLI
output is token-lean TOON by default; add --format human|toon|json|markdown. If
your harness also wires Prowl as an MCP server, the same index is reachable
there; the CLI needs no server and is the first choice.
<!-- /prowl-agent -->

<!-- prowl-agent:map -->
## Prowl project map

Auto-generated from the Prowl index, refreshed on each `overview`/`init`. Prefer retrieving from Prowl (and reading the cited files) over grepping or relying on training memory; this is the current shape of the repo.

- size: 131 files, 10570 symbols, 755 edges (resolved 472, external deps 272, unresolved 11)
- languages: tsx:79 typescript:28 json:7 markdown:6 css:4 rust:3 javascript:1 python:1
- subsystems: src/components(62,tsx) · tests(13,tsx) · src/context(10,typescript) · src(4,css) · src/api(4,typescript) · src/utils(4,typescript) · misc(3,json) · src/theme(3,css)
- entrypoints: src/components/shared/Workspace.tsx · src/components/contacts/ContactsPage.tsx · src/components/exchange/ExchangeCounter.tsx · src/components/auth/MyProfile.tsx · src/components/operations/OperationsPage.tsx · src/components/auth/AccountSecurity.tsx · src/components/shared/FinancePage.tsx · src/main.tsx · (+2 more)
- central files (most depended-on): src/i18n/locale.tsx · src/api/client.ts · src/components/auth/text.ts · src/api/generated.ts · src/constants/sidenav.ts
- read these guides first: README.md · DESIGN.md · DEVELOPMENT.md

Depth on demand: `prowl find|def|outline|references <name>`, `search <text>`, `context search "<question>"`, `sketch <ui>`.
<!-- /prowl-agent:map -->
