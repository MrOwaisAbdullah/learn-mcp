import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

export const GetTimeInput = z.object({
	timezone: z
		.string()
		.trim()
		.min(1)
		.max(64)
		.optional()
		.describe('An IANA time zone name, such as "Asia/Karachi" or "Europe/London". Leave it out to get UTC.'),
});

export const GetTimeOutput = z.object({
	timezone: z.string().describe("The time zone the time is given in."),
	iso: z.string().describe("The current instant in UTC, in ISO 8601 format."),
	local: z.string().describe("The current date and time in that time zone, written out for people."),
});

export type GetTimeResult = z.infer<typeof GetTimeOutput>;

// Intl throws a RangeError for a name it does not know, which is how we check the input.
export function isValidTimeZone(timezone: string): boolean {
	try {
		new Intl.DateTimeFormat("en-GB", { timeZone: timezone });
		return true;
	} catch {
		return false;
	}
}

// `now` is a parameter so tests can pass a fixed date.
export function getTime(timezone: string, now: Date = new Date()): GetTimeResult {
	const local = new Intl.DateTimeFormat("en-GB", {
		timeZone: timezone,
		dateStyle: "full",
		timeStyle: "long",
	}).format(now);
	return { timezone, iso: now.toISOString(), local };
}

export function registerGetTime(server: McpServer): void {
	server.registerTool(
		"get_time",
		{
			title: "Get the current time",
			description:
				"Get the current date and time, in UTC or in a given IANA time zone. Use this when the user asks what time or date it is, anywhere in the world.",
			inputSchema: GetTimeInput,
			outputSchema: GetTimeOutput,
			annotations: { readOnlyHint: true, openWorldHint: false },
		},
		async ({ timezone }) => {
			const zone = timezone ?? "UTC";
			if (!isValidTimeZone(zone)) {
				// A clear, recoverable error: the model can fix the input and call again.
				return {
					isError: true,
					content: [
						{
							type: "text",
							text: `"${zone}" is not a valid IANA time zone. Call get_time again with a name such as "Asia/Karachi" or "America/New_York", or leave timezone out for UTC.`,
						},
					],
				};
			}
			const result = getTime(zone);
			return {
				content: [{ type: "text", text: `It is ${result.local} (${result.timezone}).` }],
				structuredContent: result,
			};
		},
	);
}
