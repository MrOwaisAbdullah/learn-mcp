# Step 00 notes

## Tool versions

- Node: v24.24.0
- npm: 11.21.3
- git: 2.43.0.windows.1
- cf: 1.0.0 (run with `npx cf`)

Node fix: The Node version is not up to date, so I updated it using fnm but powershell is not loading it, so I asked the AI for the solution, the fix is in 3 parts, adding fnm env in $PROFILE, set the ExecutionPolicy, then opening a new terminal to test it.

## Readiness checks

### 1. Git and GitHub

**Result:** TODO (mark Passed after the commit and the `step-00-done` tag show on my fork)

I use VS Code for Git instead of GitHub Desktop because I'm low on disk space.

### 2. The terminal

**Result:** Passed

$env:STOCKROOM_ENV = "dev" sets the variable only in that terminal, not saved anywhere. so opening a new terminal don't have it.

### 3. Reading TypeScript

**Result:** Passed

I was confused why `checkStock` takes `raw: unknown` instead of the Zod `Input`. I searched it: Input is a Zod schema object, not a TypeScript type, and any object is assignable to unknown, so `safeParse` is what checks it at runtime.

My answers:

1. `checkStock({ sku: "A-1", quantity: 2.5 }, url)` returns `{ ok: false, message: "sku and a positive whole quantity are required" }`. Input requires quantity to be a whole number (`.int()`). 2.5 is a decimal, so `Input.safeParse(raw)` fails (`parsed.success === false`), and the function returns early before calling fetch.
2. We are using `await` so when the API is fetching, the function waits for the response.
3. If the stock service answers 404 it will return `{ ok: false, message: "Stock service answered 404" }`.

### 4. HTTP, JSON and APIs

**Result:** Passed

Status code is 200 OK, Content-Type is application/json; means JSON format, default branch is main, if the repo didn'exist it should return 404 not found

### 5. SQL basics

**Result:** Passed

After a lot of thinking I figured out the result is one row: `Karachi Foods | 500`. I was confused what `c.` and `o.` are, then I understood they are aliases for the tables, `customers c` and `orders o`.

Lahore Traders does not appear because of `WHERE o.total > 100`.

Primary key and foreign key: `customers.id` and `orders.id` are primary keys, unique for each row. `orders.customer_id` is a foreign key.



### 6. Keeping secrets safe

**Result:** Passed

In our computer locally the api keys and secret will go in .env or .dev.vars in cloudflare worker case. and in deployed production it will add in runtime using, `cf workers secrets update NEON_URL`. we add the names in .gitignore to told the git to ignore the secret files. If ever push the secrets, first rotate the key, as removing the commit is not enough.

### 7. Working with Claude in a Claude project

**Result:** Passed
- I used the claude project thread in Claude Desktop and add the project folder. 
- I ran /build-mcp-server and asked which deployment model fits a server that Claude and ChatGPT reach over the internet. It said a remote server over streamable HTTP and did not edit any files. 
- When I asked what it can access, it said only my learn-mcp folder, no Cloudflare/Neon/GitHub accounts, and it never commits or pushes. 
- I asked it to run node -v and it asked me first, I approved, but the device shell was still downloading so it didn't run yet.

## Reflection

- What I learned: Today, I learned and recall all these things, the new thing is the .dev.vars I didn't know about this, that we use .dev.vars in cloudflare workers instead of .env file.
- What was hard and how I got past it: I mentioned it above the most hard one to recall the typescript, that why `checkStock` takes `raw: unknown` instead of the Zod `Input`.
- What I'll learn next on my own: Next my plan is to learn more about the cloudflare workers, R2, emails, etc. There are alot of good things they are providing for free.
