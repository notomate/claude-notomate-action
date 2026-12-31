import { test } from "node:test";
import assert from "node:assert/strict";
import { extractCommand } from "./event.js";

test("extractCommand finds the phrase and returns trimmed remainder", () => {
  assert.equal(extractCommand("@claude list my notes", "@claude"), "list my notes");
});

test("extractCommand is case-insensitive", () => {
  assert.equal(extractCommand("Hey @Claude, summarize this", "@claude"), ", summarize this");
});

test("extractCommand returns null when the phrase is absent", () => {
  assert.equal(extractCommand("just a regular comment", "@claude"), null);
});

test("extractCommand returns null when nothing follows the phrase", () => {
  assert.equal(extractCommand("@claude", "@claude"), null);
  assert.equal(extractCommand("@claude   ", "@claude"), null);
});

test("extractCommand finds the phrase mid-sentence", () => {
  assert.equal(
    extractCommand("thanks for the note, @claude can you pin it?", "@claude"),
    "can you pin it?",
  );
});

test("extractCommand recognizes a notomate mention token for the trigger phrase", () => {
  assert.equal(
    extractCommand(
      "@[claude](019f84fd-b262-7806-a10b-36f8acfc50a3) \n幫我摘要這個筆記",
      "@claude",
    ),
    "幫我摘要這個筆記",
  );
});

test("extractCommand ignores mention tokens for other members", () => {
  assert.equal(
    extractCommand("@[Jane Doe](2f6a) can you take a look?", "@claude"),
    null,
  );
});

test("extractCommand returns null for a mention token with nothing following it", () => {
  assert.equal(extractCommand("@[claude](019f84fd)", "@claude"), null);
  assert.equal(extractCommand("@[claude](019f84fd)   ", "@claude"), null);
});

test("extractCommand uses the text before the phrase when nothing follows it", () => {
  assert.equal(extractCommand("幫我摘要這篇 @[claude](019f84fd)", "@claude"), "幫我摘要這篇");
  assert.equal(extractCommand("summarize this, @claude!", "@claude"), "summarize this,");
  assert.equal(extractCommand("@[Jane](2f6a) 的筆記幫我整理 @[claude](019f84fd)。", "@claude"), "@[Jane](2f6a) 的筆記幫我整理");
});

test("extractCommand ignores the phrase inside a longer word", () => {
  for (const body of [
    "mail a@claude.com please",
    "@Claudette hi",
    "@claude-bot do it",
    "@claude_2 do it",
    "@claude.ai is a site",
  ]) {
    assert.equal(extractCommand(body, "@claude"), null, body);
  }
  assert.equal(extractCommand("a@claude.com asked, @claude reply", "@claude"), "reply");
});

test("extractCommand finds the phrase next to Chinese text and punctuation", () => {
  assert.equal(extractCommand("請@claude幫我摘要", "@claude"), "幫我摘要");
  assert.equal(extractCommand("(@claude) list notes", "@claude"), ") list notes");
  assert.equal(extractCommand("@claude. List notes", "@claude"), ". List notes");
});

test("extractCommand reads names with brackets, escaped or from older comments", () => {
  assert.equal(extractCommand("@[Claude \\[AI\\]](019f84fd) hi", "@Claude [AI]"), "hi");
  assert.equal(extractCommand("@[Claude [AI]](019f84fd) hi", "@Claude [AI]"), "hi");
  assert.equal(extractCommand("@[Bob \\[@claude\\]](2f6a) hi", "@claude"), null);
});
