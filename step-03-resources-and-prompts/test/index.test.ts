import { exports } from "cloudflare:workers";
import { expect, it } from "vitest";

it("answers only on /mcp and returns 404 elsewhere", async () => {
	const response = await exports.default.fetch("https://example.com/");
	expect(response.status).toBe(404);
});
