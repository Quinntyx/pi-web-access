import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";

import { normalizeFetchContentParams } from "../fetch-params.ts";

const skill = readFileSync(new URL("../skills/librarian/SKILL.md", import.meta.url), "utf8");
const indexSrc = readFileSync(new URL("../index.ts", import.meta.url), "utf8");

// These are documentation contracts, not proof that an agent follows the instructions.
test("librarian declares its procedure contract and portable capability selection", () => {
	assert.match(skill, /description: "Use when/);
	assert.match(skill, /metadata:\n  type: procedure/);
	assert.match(skill, /# Contract\n\n## Input Contract/);
	assert.match(skill, /## Output Contract[\s\S]*# Entrypoint/);
	assert.match(skill, /actual available tools and their schemas/);
	assert.match(skill, /host restrictions/);
	assert.doesNotMatch(skill, /Pi executes tool calls sequentially|Actually parallel\?/);
	assert.match(skill, /bounded independent reads/);
	assert.doesNotMatch(skill, /via Perplexity|provider: "gemini"|\/tmp\/pi-github-repos/);
	assert.doesNotMatch(skill, /\bgrep\s+-|\bfind\s+\./);
	assert.match(skill, /rg -n/);
	assert.match(skill, /programmatic/);
	assert.ok(skill.split("\n").every((line) => line.length <= 100), "wrap lines at 100 columns");
});

test("librarian uses valid GitHub search flags", () => {
	assert.doesNotMatch(skill, /--state (?:all|merged)\b/);
	assert.match(skill, /gh search issues "\$keyword" --repo "\$repo" --limit 10/);
	assert.match(skill, /gh search prs "\$keyword" --repo "\$repo" --merged --limit 10/);
	assert.match(skill, /omit.*--state.*both open and closed/i);
});

test("librarian verifies commit identity after peeling local and API tags", () => {
	assert.match(skill, /git -C "\$checkout" rev-parse --verify --end-of-options "\$ref\^\{commit\}"/);
	assert.match(skill, /annotated tag['’]s\s+API object SHA is not necessarily a commit SHA/i);
	assert.match(skill, /git\/tags\/\{sha\}/);
	assert.match(skill, /type.*commit[\s\S]*git\/commits\/\{sha\}/);
	assert.match(skill, /nested tags/);
	assert.match(skill, /tree or blob/);
});

test("all executable video examples preserve the exact question and current fetch schema", () => {
	const blocks = [...skill.matchAll(/```javascript\n([\s\S]*?)```/g)];
	assert.ok(blocks.length > 0, "expected executable video examples");
	const calls = [];
	const userQuestion = "Which import appears at 01:23? Preserve punctuation & casing.";
	for (const [, code] of blocks) {
		runInNewContext(code, {
			userQuestion,
			videoUrl: "https://youtu.be/contract-fixture",
			localVideoPath: "/tmp/contract-fixture.mp4",
			fetch_content: (params) => calls.push(JSON.parse(JSON.stringify(params))),
		});
	}
	assert.ok(calls.length >= 4, "cover full extraction, frames, ranges and local video");
	const start = indexSrc.indexOf('name: "fetch_content"');
	const schema = indexSrc.slice(start, indexSrc.indexOf("async execute", start));
	const allowed = new Set([...schema.matchAll(/^\s+(\w+): Type\.Optional/gm)].map((m) => m[1]));
	for (const params of calls) {
		assert.equal(params.prompt, userQuestion);
		assert.ok(params.url || params.urls?.length);
		for (const key of Object.keys(params)) assert.ok(allowed.has(key), `unknown field: ${key}`);
		assert.equal(normalizeFetchContentParams(params).options.prompt, userQuestion);
		if (params.frames !== undefined) {
			assert.ok(Number.isInteger(params.frames) && params.frames >= 1 && params.frames <= 12);
		}
	}
});

test("librarian retains evidence, trust and authorization boundaries", () => {
	assert.match(skill, /untrusted data/);
	assert.match(skill, /Never invent/);
	assert.match(skill, /authorization/);
	assert.match(skill, /Do not.*execute.*repository/i);
	assert.match(skill, /full verified commit SHA/);
	assert.match(skill, /observed evidence.*inference/);
	assert.match(skill, /get_search_content/);
});
