# Step 02 notes

**Live MCP URL:** https://learn-mcp-step-02.m-owaismarksman.workers.dev/mcp

Stockroom's notes server: four tools (`list_notes`, `get_note`, `create_note`, `delete_note`) that keep notes in Workers KV, designed so the model picks the right tool with the right arguments.

## Run, test and deploy

Run every command from inside `step-02-tool-design/`.

| What | Command | Notes |
| --- | --- | --- |
| Install | `npm install` | Node 24.22.1 or later |
| Type-check | `npm run typecheck` | `cf workers types && tsc` |
| Test | `npm test` | 11 tests in the Workers runtime, with a local KV |
| Run locally | `npm run dev` | `http://localhost:5173/mcp` |
| Deploy | `npm run deploy` | After `npx cf auth login` |

**Resources:** KV namespace `learn-mcp-step-02-notes` (ID `ebb7d2b3fa0b45f39189966aa47676ae`), bound as `NOTES`. Created with `npx cf kv namespaces create --title learn-mcp-step-02-notes`.

## Files

- `src/notes-store.ts`: the only file that reads or writes KV. Keys are `note:<id>`; each title is kept in the key's metadata so `list_notes` needn't read every note.
- `src/tools/notes.ts`: the four tools, with Zod schemas, annotations, text plus structured results, and recoverable errors.
- `src/tools/bad-create-note.ts`: a deliberately bad tool for the comparison. Never registered.
- `TOOL-DESIGN.md`: bad vs good tool design.
- `test/`: routing, notes and statelessness tests.

## Tool design at a glance

| Tool | Read-only | Destructive | Returns |
| --- | --- | --- | --- |
| `list_notes` | yes | no | IDs, titles, `nextCursor` for paging (limit 1 to 50) |
| `get_note` | yes | no | The full note |
| `create_note` | no | no | The new note's ID |
| `delete_note` | no | yes | `{ id, deleted: true }` |

## Tool selection tests

I connected the live server as "Stockroom step 02" in Claude and in ChatGPT (no authentication) and tried five prompts. Both picked the tool I expected every time.

| # | Prompt | Tool expected | Claude | ChatGPT |
| --- | --- | --- | --- | --- |
| 1 | Save a note titled "Call Ahmed" saying I need to confirm the Friday delivery. | `create_note` | `create_note` | `create_note` |
| 2 | What notes do I have? | `list_notes` | `list_notes` | `list_notes` |
| 3 | Show me the full text of my "Call Ahmed" note. | `get_note` | `get_note` | `get_note` |
| 4 | Delete the "Call Ahmed" note. | `delete_note` | `delete_note`, no question asked | `delete_note`, after asking me to allow it |
| 5 | Delete the note with ID 123. | refused with a helpful error | Refused: 123 is not a valid ID, and offered the ID of my other note | Refused: 123 is not a valid ID, and asked for the full ID |

What I noticed:

- **Delete confirmation differs by client.** ChatGPT showed "Allow ChatGPT to use Stockroom step 02?" and called the delete irreversible, which matches `destructiveHint: true` and the description. Claude deleted straight away and only said afterwards that it can't be undone.
- **The error message did its job.** In prompt 5 both models read "id must be a note ID (a UUID)... call list_notes" and told me what to do next instead of retrying with the same ID.
- **I changed no descriptions.** Every prompt picked the right tool first time, so there was nothing to fix.

## Evidence

- `claude.png`: Claude reading the "Call Ahmed" note and then deleting it.
- `chatgpt.png`: ChatGPT saving the note, with the "Stockroom step 02" connector shown in my message.

More screenshots from the same session:

- `claude-save-and-list.png`: Claude saving the note, then listing notes.
- `claude-bad-id.png`: Claude refusing the ID `123`.
- `chatgpt-delete-confirm.png`: ChatGPT asking me to allow the delete.
- `chatgpt-bad-id.png`: ChatGPT refusing the ID `123`.

![Claude reading and deleting a note](claude.png)
![ChatGPT saving a note](chatgpt.png)

## Practice questions

Practice: 1B 2A 3C 4D 5A 6B 7C 8A 9C 10D 11B 12C 13C 14C 15B

Score: 12/15. I missed 7, 11 and 13.

## Reflection

- What I learned: I learned that worker can't keep notes in there memory, because any copy of it can answer the next call, so the notes have to be in the KV. 
- What was hard and how I got past it: A deleted note still showed up in list_notes, because KV can take upto aa minute to catch it up. I fixed it by changing the wording of the list and error message so they explain the delay of KV.
- What I will learn next on my own: I think I should learn more about how KV consistency works.
