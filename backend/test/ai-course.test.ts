import { test } from "node:test";
import assert from "node:assert/strict";
import {
  caseProjects,
  firstAiDocumentTitle,
  firstAiIssueTitle,
} from "../prisma/cases.js";

test("first AI issue keeps one course document and four media entries", () => {
  const project = caseProjects.find((item) =>
    item.title.startsWith("AI应用｜每日一课"),
  );
  const issue = project?.children?.find(
    (item) => item.title === firstAiIssueTitle,
  );
  assert.ok(issue);
  assert.deepEqual(
    issue.children?.map((item) => item.type),
    ["mindmap", "text", "ppt", "longimage", "video"],
  );
  const document = issue.children?.find(
    (item) => item.title === firstAiDocumentTitle,
  );
  assert.ok(document?.description);
  const [overview, chapters] = document.description.split("<!-- AI_COURSE_SECTIONS -->");
  assert.match(overview, /^## 00 课程总览｜/m);
  assert.ok(chapters);
  assert.deepEqual(
    [...chapters.matchAll(/^## \d{2} ([^｜]+)｜/gm)].map((match) => match[1]),
    ["基础", "研究", "文档", "数据", "内容", "编程", "团队 SOP"],
  );
});
