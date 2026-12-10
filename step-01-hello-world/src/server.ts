import { McpServer } from "@modelcontextprotocol/server";
import { registerGetTime } from "./tools/get-time.ts";
import { registerGreet } from "./tools/greet.ts";

// Called once per request by the handler in index.ts. Building a fresh server each time
// means no request can see another request's state, even when many run in the same isolate.
export function createServer(): McpServer {
	const server = new McpServer({ name: "learn-mcp-step-01", version: "0.1.0" });

	registerGreet(server);
	registerGetTime(server);

	return server;
}
