# Step 01 notes

**Live MCP URL:** https://learn-mcp-step-01.m-owaismarksman.workers.dev/mcp

A minimal remote MCP server for Stockroom on Cloudflare Workers, with two read-only tools: `greet` and `get_time`.

## Run, test and deploy

Run every command from inside `step-01-hello-world/`.

| What | Command | Notes |
| --- | --- | --- |
| Install | `npm install` | Node 24.22.1 or later |
| Type-check | `npm run typecheck` | Runs `cf workers types && tsc` (type-check only, no emit) |
| Test | `npm test` | Vitest in the Workers runtime: 10 tests, including 20 concurrent `greet` calls |
| Run locally | `npm run dev` | Serves `http://localhost:5173/mcp` |
| Inspect | `npx @modelcontextprotocol/inspector` | Transport: Streamable HTTP, URL: the local or live `/mcp` URL |
| Deploy | `npm run deploy` | Runs `cf deploy` after `npx cf auth login` |

## Files

- `src/index.ts`: creates the MCP handler once and serves `/mcp`; other paths return 404.
- `src/server.ts`: `createServer()` builds a fresh `McpServer` for every request and registers the tools.
- `src/tools/greet.ts`, `src/tools/get-time.ts`: each tool's Zod schemas, a plain function, and its registration.
- `test/`: routing, tool and statelessness tests.

## Evidence

- `claude.png`: Claude calling `greet` and `get_time`.
- `chatgpt.png`: ChatGPT calling `greet`. `chatgpt-both-tools.png`: ChatGPT using both tools in one prompt.


## Practice questions

Practice: 1 A, 2 D, 3 A, 4 A, 5 A, 6 C, 7 B, 8 D, 9 B, 10 C, 11 D, 12 C, 13 C, 14 A, 15 D. Score 12/15 (missed 1, 4 and 13; to reread: book 17.4 for 1 and 4, 17.1 for 13).

## Reflection

- What I learned: I learned a lot in this step: when to use a local or a remote server, how to test a server with the MCP Inspector, and how to deploy an MCP server on Cloudflare and connect it to Claude and ChatGPT.
- What was hard and how I got past it: `cf init` refused to run in the step folder because it wasn't empty, so I scaffolded the project outside the repo and copied it into step 01. The MCP Inspector also sent "" for an empty field, which taught me that an empty value and a missing value are not the same thing.
- What I will learn next on my own: I will learn more about MCP, starting with the 2026-07-28 spec changes.
