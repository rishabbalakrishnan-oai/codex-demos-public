import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { summarizePullRequestDetail, summarizePullRequests } from "../src/prSummary.js";

const pullRequests = JSON.parse(
  readFileSync(new URL("../fixtures/pr-review/pr-list-response.json", import.meta.url), "utf8"),
);

test("list summaries preserve each pull request comment count", () => {
  assert.deepEqual(summarizePullRequests(pullRequests), [
    { number: 812, title: "Recover expired checkout sessions", commentCount: 3 },
    { number: 819, title: "Clarify receipt retention", commentCount: 1 },
  ]);
});

test("detail summaries preserve the detail response comment count", () => {
  const detail = JSON.parse(
    readFileSync(new URL("../fixtures/pr-review/pr-detail-response.json", import.meta.url), "utf8"),
  );

  assert.deepEqual(summarizePullRequestDetail(detail), {
    number: 812,
    title: "Recover expired checkout sessions",
    body: "Bound recovery to the explicit session-expired classification.",
    commentCount: 3,
  });
});
