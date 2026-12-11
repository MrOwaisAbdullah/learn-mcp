import { createMcpHandler } from "agents/mcp/server";
import { createServer } from "./server.ts";

// Created once, when the Worker starts. The handler holds no request data:
// it calls buildServer for every request it answers.
const handler = createMcpHandler(buildServer, { route: "/mcp" });

// Each request's server gets the handler's notifier, so a tool call can announce
// "the note list changed" to clients holding a subscriptions/listen stream on this handler.
function buildServer() {
	return createServer(handler.notify);
}

export default {
	fetch(request, env, ctx) {
		const url = new URL(request.url);
		if (url.pathname !== "/mcp") {
			return new Response("Not found. The MCP endpoint is /mcp.", { status: 404 });
		}
		return handler(request, env, ctx);
	},
} satisfies ExportedHandler<Env>;
