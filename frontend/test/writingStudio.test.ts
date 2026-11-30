import { test } from "node:test";
import assert from "node:assert/strict";
import { buildWritingPrompt, isWritingStudio, visibleWritingText, writingDocuments, writingModes, writingPayload } from "../src/writingStudioModel";
import type { Content } from "../src/types";

const row = (overrides: Partial<Content>): Content => ({ id: 1, title: "沈远｜现实主义写作室", scene: "hobbies", type: "folder", isProject: true,
  description: "<!-- SHENYUAN_WRITING_STUDIO_V1 -->\n写作", parentId: null, topics: ["长期性", "writing", "literature"],
  sortOrder: 0, coverUrl: null, fileUrl: null, hlsUrl: null, pdfUrl: null, imagesJson: [], createdAt: "2026-11-14", updatedAt: "2026-11-14", ...overrides });

test("only the hobbies project opens the studio and folder filtering cannot select external documents", () => {
  assert.ok(isWritingStudio(row({})));
  assert.ok(!isWritingStudio(row({ scene: "life" })));
  assert.ok(!isWritingStudio(row({ isProject: false })));
  const doc = row({ id: 3, type: "text", isProject: false, parentId: 2 });
  const project = row({ children: [row({ id: 2, isProject: false, children: [doc] })] });
  assert.deepEqual(writingDocuments(project, 2).map(item => item.id), [3]);
  assert.deepEqual(writingDocuments(project, 999), []);
});

test("each task carries the project instruction, editing boundaries and correct deliverables", () => {
  for (const mode of writingModes) {
    const result = buildWritingPrompt("<!-- SHENYUAN_INSTRUCTIONS -->\n虚构身份，不冒充亲历。", mode.id, "本次具体请求", "参考的原文", "保留第三人称");
    assert.match(result, /虚构身份，不冒充亲历/); assert.match(result, /本次具体请求/);
    assert.match(result, /保留第三人称/); assert.ok(result.includes(mode.requirement));
    assert.ok(result.includes(JSON.stringify({ referenceText: "参考的原文" }, null, 2)));
    assert.ok(!result.includes("<!--"));
  }
  assert.throws(() => buildWritingPrompt("", "original", "请求", "", ""));
  assert.throws(() => buildWritingPrompt("约定", "diagnosis", "  ", "", ""));
  assert.match(buildWritingPrompt("约定", "continue", "续写", "", ""), /列出缺项/);
});

test("editing hides internal markers but preserves identity and media metadata on save", () => {
  const doc = row({ type: "text", isProject: false, description: "<!-- SHENYUAN_DRAFT -->\n\n# 原稿", assetsJson: ["/media/projects/writing/notes.pdf"], sortOrder: 5 });
  assert.equal(visibleWritingText(doc.description), "# 原稿");
  const data = writingPayload(doc, " 新标题 ", "# 修订正文");
  assert.equal(data.title, "新标题"); assert.equal(data.description, "<!-- SHENYUAN_DRAFT -->\n\n# 修订正文");
  assert.deepEqual(data.assetsJson, doc.assetsJson); assert.equal(data.sortOrder, 5);
});
