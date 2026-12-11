import { exports } from "cloudflare:workers";

// Sends one JSON-RPC request to the Worker's /mcp endpoint, the way an MCP client would,
// and returns the parsed reply. The handler may answer as JSON or as one SSE "message" event.
export async function callMcp(method: string, params: Record<string, unknown> = {}, id = 1) {
	const response = await exports.default.fetch("https://example.com/mcp", {
		method: "POST",
		headers: {
			"content-type": "application/json",
			accept: "application/json, text/event-stream",
		},
		body: JSON.stringify({ jsonrpc: "2.0", id, method, params }),
	});
	const text = await response.text();
	const json = text.startsWith("{")
		? text
		: (text
				.split("\n")
				.find((line) => line.startsWith("data: "))
				?.slice("data: ".length) ?? "");
	return { status: response.status, body: JSON.parse(json) };
}
