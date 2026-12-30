import assert from "node:assert/strict";
import { test } from "node:test";
import { finalText } from "../lib/santa/model";

const message = (text: string, phase: string) => ({ type: "message", phase, content: [{ type: "output_text", text }] });
const read = (...output: unknown[]) => finalText({ output } as never);

test("a draft before the answer is ignored", () => {
  assert.equal(read({ type: "reasoning" }, message('{"a":1}', "commentary"), message('{"a":2}', "final_answer")), '{"a":2}');
  assert.equal(read(message('{"a":1}', "final_answer")), '{"a":1}');
  assert.equal(read({ type: "reasoning" }), "");
});
