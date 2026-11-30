import type { PrismaClient } from "@prisma/client";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { projectRoot } from "../src/config.js";
import { writingStudioMarker, writingStudioSections, writingStudioTitle } from "./writing-studio-content.js";

const writingCycle = [
  { section: "works", key: "CYCLE_ESSAY", title: "散文｜没录进去的十分钟", file: "essay.md" },
  { section: "works", key: "CYCLE_SHORT", title: "短篇小说｜最后一班合影", file: "short-story.md" },
  { section: "works", key: "CYCLE_NOVELLA", title: "中篇小说｜夜里还有一扇门", file: "novella.md" },
  { section: "ideas", key: "CYCLE_BRIEF", title: "三体裁联写｜创作任务书", file: "brief.md" },
  { section: "revision", key: "CYCLE_REVIEW", title: "三体裁联写｜编审与修订记录", file: "editorial-review.md" },
  { section: "novel", key: "CYCLE_HANDOFF", title: "《夜里还有一扇门》｜长篇档案与交接卡", file: "novella-handoff.md" },
] as const;

export async function loadWritingStudioSections() {
  const documents = await Promise.all(writingCycle.map(async ({ file, ...document }) => ({
    ...document, body: (await readFile(resolve(projectRoot, "docs/writing-studio", file), "utf8")).replaceAll("\r\n", "\n"),
  })));
  return writingStudioSections.map(section => ({
    ...section, documents: [...section.documents, ...documents.filter(document => document.section === section.key)],
  }));
}

export async function seedWritingStudio(db: PrismaClient) {
  const sections = await loadWritingStudioSections();
  return db.$transaction(async tx => {
    const roots = await tx.content.findMany({ where: { parentId: null, scene: { in: ["life", "hobbies"] }, type: "folder", isProject: false }, select: { id: true, scene: true } });
    const hobbyRoots = roots.filter(row => row.scene === "hobbies");
    if (hobbyRoots.length > 1) throw new Error("Hobbies scene root is ambiguous");
    const root = hobbyRoots[0] ?? await tx.content.create({ data: { title: "兴趣爱好", type: "folder", scene: "hobbies", sortOrder: 4 } });
    const legacyRootIds = roots.filter(row => row.scene === "life").map(row => row.id);
    const projects = await tx.content.findMany({ where: { OR: [
      { description: { contains: writingStudioMarker } }, { title: writingStudioTitle, parentId: { in: [root.id, ...legacyRootIds] } },
    ] } });
    if (projects.length > 1) throw new Error("Writing studio identity is ambiguous");
    let project = projects[0];
    let moved = false;
    if (project) {
      const atDestination = project.scene === "hobbies" && project.parentId === root.id;
      const atLegacyRoot = project.scene === "life" && project.parentId !== null && legacyRootIds.includes(project.parentId);
      if (!project.isProject || project.type !== "folder" || (!atDestination && !atLegacyRoot))
        throw new Error("Writing studio identity belongs to incompatible content");
      let parents = [project.id];
      while (parents.length) {
        const children = await tx.content.findMany({ where: { parentId: { in: parents } }, select: { id: true, scene: true, isProject: true } });
        if (children.some(row => row.isProject)) throw new Error("Writing studio contains a nested project");
        const legacyIds = children.filter(row => row.scene !== "hobbies").map(row => row.id);
        if (legacyIds.length) await tx.content.updateMany({ where: { id: { in: legacyIds } }, data: { scene: "hobbies" } });
        parents = children.map(row => row.id);
      }
      if (!atDestination) {
        project = await tx.content.update({ where: { id: project.id }, data: { parentId: root.id, scene: "hobbies" } });
        moved = true;
      }
    }
    project ??= await tx.content.create({ data: { title: writingStudioTitle, type: "folder", isProject: true, scene: "hobbies", parentId: root.id,
      topics: ["长期性", "writing", "literature"], sortOrder: 50,
      description: `${writingStudioMarker}\n原创、构思、诊断、润色、重写与长篇续写。留住日常观察，也留住自己的声音。` } });
    let created = 0;
    async function ensure(parentId: number, key: string, title: string, type: string, description: string, sortOrder: number) {
      const marker = `<!-- SHENYUAN_${key.toUpperCase()} -->`;
      const matches = await tx.content.findMany({ where: { parentId, OR: [{ title }, { description: { contains: marker } }] } });
      if (matches.length > 1 || matches.some(row => row.type !== type || row.isProject || row.scene !== "hobbies"))
        throw new Error(`Writing studio node is ambiguous: ${key}`);
      if (matches[0]) return matches[0];
      created++;
      return tx.content.create({ data: { parentId, title, type, scene: "hobbies", topics: ["writing", "literature"],
        description: `${marker}\n\n${description}`, sortOrder } });
    }
    for (const [index, section] of sections.entries()) {
      const folder = await ensure(project.id, section.key, section.title, "folder", section.summary, index);
      for (const [order, document] of section.documents.entries())
        await ensure(folder.id, document.key, document.title, "text", document.body, order);
    }
    return { projectId: project.id, created, moved };
  }, { timeout: 30000 });
}
