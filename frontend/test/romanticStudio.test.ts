import { test } from "node:test";
import assert from "node:assert/strict";
import { isRomanticStudio, visibleWritingText } from "../src/writingStudioModel";
import type { Content } from "../src/types";
const project: Content = { id: 2, title: "浪漫主义写作室", type: "folder", isProject: true, scene: "hobbies", topics: ["长期性", "writing", "literature"], description: "<!-- ROMANTIC_WRITING_STUDIO_V1 -->\n写作", parentId: 1, sortOrder: 1, coverUrl: null, fileUrl: null, hlsUrl: null, pdfUrl: null, imagesJson: [], assetsJson: [], createdAt: "", updatedAt: "" };
test("romantic identity is isolated from realist studio", () => { assert.equal(isRomanticStudio(project), true); assert.equal(isRomanticStudio({ ...project, scene: "life" }), false); assert.equal(isRomanticStudio({ ...project, title: "沈远｜现实主义写作室", description: "<!-- SHENYUAN_WRITING_STUDIO_V1 -->" }), false); assert.equal(visibleWritingText("<!-- ROMANTIC_EXERCISE -->\n\n# 雨"), "# 雨"); });
