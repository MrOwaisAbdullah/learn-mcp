import { describe, expect, it } from "vitest";
import { getTime, isValidTimeZone } from "../src/tools/get-time.ts";
import { greet } from "../src/tools/greet.ts";
import { callMcp } from "./mcp.ts";

describe("tool functions", () => {
	it("greet uses the name it is given", () => {
		expect(greet("Ayesha").greeting).toBe("Hello, Ayesha! Welcome to Stockroom.");
	});

	it("getTime formats a fixed instant in the requested zone", () => {
		const result = getTime("Asia/Karachi", new Date("2026-12-10T18:00:00Z"));
		expect(result.iso).toBe("2026-12-10T18:00:00.000Z");
		expect(result.local).toContain("23:00:00"); // Karachi is UTC+5
	});

	it("isValidTimeZone accepts IANA names and rejects made-up ones", () => {
		expect(isValidTimeZone("Asia/Karachi")).toBe(true);
		expect(isValidTimeZone("Mars/Olympus_Mons")).toBe(false);
	});
});

describe("over /mcp", () => {
	it("lists both tools", async () => {
		const { status, body } = await callMcp("tools/list");
		expect(status).toBe(200);
		const names = body.result.tools.map((tool: { name: string }) => tool.name);
		expect(names).toEqual(expect.arrayContaining(["greet", "get_time"]));
	});

	it("greet returns text and structured content", async () => {
		const { body } = await callMcp("tools/call", { name: "greet", arguments: { name: "Bilal" } });
		expect(body.result.structuredContent).toEqual({ greeting: "Hello, Bilal! Welcome to Stockroom." });
	});

	it("get_time defaults to UTC", async () => {
		const { body } = await callMcp("tools/call", { name: "get_time", arguments: {} });
		expect(body.result.structuredContent.timezone).toBe("UTC");
	});

	it("get_time returns a recoverable error for an unknown zone", async () => {
		const { body } = await callMcp("tools/call", {
			name: "get_time",
			arguments: { timezone: "Mars/Olympus_Mons" },
		});
		expect(body.result.isError).toBe(true);
		expect(body.result.content[0].text).toContain("not a valid IANA time zone");
	});

	it("rejects a greet call with an empty name", async () => {
		const { body } = await callMcp("tools/call", { name: "greet", arguments: { name: "" } });
		// The SDK checks the input against the Zod schema before our code runs.
		expect(body.error ?? body.result?.isError).toBeTruthy();
	});
});
