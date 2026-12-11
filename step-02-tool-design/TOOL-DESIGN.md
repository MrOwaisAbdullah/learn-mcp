# Bad tool vs good tool: `save` vs `create_note`

`src/tools/bad-create-note.ts` is a deliberately bad version of `create_note` (`src/tools/notes.ts`). It is never registered, so the deployed server doesn't offer it.

| | Bad: `save` | Good: `create_note` |
| --- | --- | --- |
| Name | `save`: save what? | `create_note`: a verb and the thing it acts on |
| Title and description | None | Says what it does, when to use it ("write down, save or remember"), what it returns (the new ID) and what it never does (change an existing note) |
| Input | `text` with no limits, plus a mystery `extra` field | `title` (1 to 120 characters) and `body` (1 to 5,000), each with a `.describe()` |
| Output | `"ok"` | A one-line summary plus `structuredContent` with `id`, `title` and `createdAt` |
| Annotations | None, so hosts assume the worst | `readOnlyHint: false`, `destructiveHint: false`, `idempotentHint: false` |
| Errors | Bad input fails only when KV does | The schema rejects bad input before any code runs, and each failure says what to do next |

## Why the good version gets called correctly more often

1. **The model chooses tools by reading them.** Before calling anything, the model sees only each tool's name, description and input schema. `save` gives it one vague word. When a user says "jot down that Karachi Foods wants 40 bags", nothing connects that request to `save`, so the model may skip the tool, or call it for unrelated "save" requests.
2. **A described schema shapes the arguments.** With `title` and `body` described and limited, the model knows to split a short title from the details and to keep within the limits. With a bare `text` and an unexplained `extra`, it guesses, and every server gets different guesses.
3. **The output keeps the conversation going.** `create_note` returns the new note's ID, so the model can follow up with `get_note` or `delete_note`. After `"ok"` the model has nothing to refer to, and "delete the note you just made" becomes impossible.
4. **Annotations change how the host treats the call.** Without them, Claude and ChatGPT can't tell a harmless write from a destructive one, so they must treat `save` cautiously, or the user learns to approve everything without reading.
5. **Limits are a safety feature.** An unlimited `text` lets one call push a huge value into storage. `create_note` caps the size before anything is written.

**The lesson:** a tool's name, description and schema are a prompt written for the model. The clearer the prompt, the more often the model picks the right tool with the right arguments.
