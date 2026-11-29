import assert from "node:assert/strict";
import { test } from "node:test";
import {
  isTableSeparator,
  parseMarkdownTable,
  splitTableRow,
} from "../src/features/chat/messageMarkdown.ts";

test("markdown tables keep their structure for the chat renderer", () => {
  const lines = [
    "| 要求 | 结论 | 依据 |",
    "| --- | --- | --- |",
    "| 申请表 | 通过 | 第 1 页 |",
    "| 成绩单 | 通过 | 第 1 页 |",
    "",
    "下一步",
  ];
  assert.deepEqual(parseMarkdownTable(lines, 0), {
    headers: ["要求", "结论", "依据"],
    rows: [
      ["申请表", "通过", "第 1 页"],
      ["成绩单", "通过", "第 1 页"],
    ],
    next: 4,
  });
});

test("table parsing accepts aligned separators and rejects prose", () => {
  assert.equal(isTableSeparator("| :--- | :---: | ---: |"), true);
  assert.equal(isTableSeparator("| 要求 | 结论 |"), false);
  assert.deepEqual(splitTableRow("| A | B |"), ["A", "B"]);
  assert.equal(parseMarkdownTable(["普通文本", "---"], 0), null);
});
