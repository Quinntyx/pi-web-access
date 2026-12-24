import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const indexSrc = readFileSync(new URL("../index.ts", import.meta.url), "utf8");

test("curator browser never auto-opens outside interactive TUI sessions", () => {
	assert.match(
		indexSrc,
		/function resolveWorkflow\(input: unknown, canOpenBrowser: boolean\)[\s\S]*?if \(!canOpenBrowser\) return "none";/,
	);
	assert.match(
		indexSrc,
		/resolveWorkflow\(params\.workflow \?\? configWorkflow, ctx\?\.mode === "tui"\)/,
	);
});

test("websearch curator command refuses non-TUI sessions instead of opening a browser", () => {
	assert.match(
		indexSrc,
		/registerCommand\("websearch"[\s\S]*?if \(ctx\.mode !== "tui"\)[\s\S]*?return;/,
	);
});
