# Step 03 notes

**Live MCP URL:** https://learn-mcp-step-03.m-owaismarksman.workers.dev/mcp

Stockroom's notes server, now reachable three ways: the four notes tools, each note as a `note://{id}` resource, and one prompt, `summarize_notes`. Notes can also have tags.

## Run, test and deploy

Run every command from inside `step-03-resources-and-prompts/`.

| What | Command | Notes |
| --- | --- | --- |
| Install | `npm install` | Node 24.22.1 or later |
| Type-check | `npm run typecheck` | `cf workers types && tsc` |
| Test | `npm test` | 23 tests in the Workers runtime, with a local KV |
| Run locally | `npm run dev` | `http://localhost:5173/mcp` |
| Deploy | `npm run deploy` | After `npx cf auth login` |

**Resources:** KV namespace `learn-mcp-step-03-notes` (ID `9a2004d6d1f148b2abf8009a14585ad0`), bound as `NOTES`. Created with `npx cf kv namespaces create --title learn-mcp-step-03-notes`.

## Files

- `src/notes-store.ts`: the only file that reads or writes KV. Keys are `note:<id>`, plus `tag:<tag>:<id>` so `list_notes` can filter by tag.
- `src/tools/notes.ts`: the four tools. `create_note` takes up to 5 tags, `list_notes` takes a `tag`, and create and delete call `notify.resourcesChanged()`.
- `src/resources/notes.ts`: the `note://{id}` resource template. A missing note returns error `-32602`.
- `src/prompts/summarize-notes.ts`: the `summarize_notes` prompt, with an optional `tag`.
- `test/`: routing, notes, statelessness, resources, tags, notifier and prompt tests.

## Tool, resource or prompt?

The model picks tools, the app or user picks resources, and the user picks prompts.

| Feature | Primitive | Why |
| --- | --- | --- |
| `create_note`, `delete_note` | Tool | They change data, and a tool carries `destructiveHint` so hosts can ask first. |
| `list_notes`, `get_note` | Tool | The model needs them on its own to find and read notes, and some clients can't read resources. |
| `note://{id}` and `resources/list` | Resource | A note is data with an address that the user or app attaches as context. |
| list-changed notification | Resource support | It only tells clients to re-list. |
| `summarize_notes` | Prompt | A task the user starts on purpose. The model does the work with the tools. |

Nothing needs to move now. `get_note` and `note://{id}` overlap on purpose, because clients show resources differently. Later, `summarize_notes` could become a skill (step 10).

**Why only clients with an open stream get the list-changed notification.** `notify` puts the event on an in-memory list inside one handler, in one copy of the Worker. Only `subscriptions/listen` streams open on that handler hear it. That is fine here: the notification is only a hint to re-list, and the notes live in KV, which every copy shares.

## Why prompts are rarely used, and how a skill differs

Prompts are rarely used because a person must know to pick one from a menu, clients show them differently or not at all, and a prompt is only a starting message. A skill over MCP (step 10) differs:

| | MCP prompt | Skill over MCP |
| --- | --- | --- |
| Who picks it | The user, from a menu | The model, when the task matches the description |
| When it loads | All at once when picked | Name and description first, full instructions only when needed |
| Across clients | Needs a client prompt menu | Served as `skill://` resources, so it travels with the server |

## Testing in Claude and ChatGPT

- **MCP Inspector:** the `note://{id}` template, the note list and `summarize_notes` all worked. The list was empty at first because it loaded before the note existed, and showed the note after a refresh.
- **Claude:** attached a note from the `+` menu (Plugins, then Files), and "Summarize my notes" is listed there too. The tools worked as well: tagged save, `list_notes` with the tag, then `get_note`.
- **ChatGPT:** no resource or prompt menu. Asking in words worked through the tools (save with a tag, "Summarize my notes tagged sales").
- Both clients use the same KV store: the summary found two "Pricing call" notes, one saved from each.

## Evidence

- `claude.png`: Claude listing, reading and summarizing the `sales` notes.
- `chatgpt.png`: ChatGPT summarizing the `ideas` note and saving a note.
- `claude-resource-menu.png`, `claude-resource-attached.png`, `claude-prompt-menu.png`: the note and the prompt in Claude's menu.
- `curl-create-note.png`, `curl-listen-notification.png`: the `list_changed` notification arriving on an open listen stream.

![Claude summarizing the sales notes](claude.png)
![ChatGPT summarizing and saving notes](chatgpt.png)

## Practice questions

Practice: 1D 2C 3B 4C 5A 6A 7B 8C 9D 10B 11C 12A 13A 14A 15A

Score: 11/15. I missed 2, 5, 12 and 14.

## Reflection

- What I learned: MCP has 3 types of features, the model picks the tool, user or app pick resources, and the user pick prompts.
- What was hard and how I got past it: The Inspector's resource list looked empty, because it had loaded before I created a note. I found that out from the message log, then refreshed the list and the note appeared.
- What I will learn next on my own: I want to learn how a skill is served over MCP in step 10, so I can compare it with my summarize_notes prompt.
