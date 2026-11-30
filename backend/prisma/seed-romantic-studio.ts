import type { PrismaClient } from "@prisma/client";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { projectRoot } from "../src/config.js";
import { romanticInstructions, romanticSections, romanticStudioLegacyTitle, romanticStudioMarker, romanticStudioTitle } from "./romantic-studio-content.js";

export async function seedRomanticStudio(db: PrismaClient) {
  return db.$transaction(async tx => {
    const root = await tx.content.findFirst({ where: { title: "兴趣爱好", scene: "hobbies", type: "folder", parentId: null } });
    if (!root) throw new Error("Hobbies scene root is missing");
    const projects = await tx.content.findMany({ where: { OR: [{ description: { startsWith: romanticStudioMarker } }, { title: { in: [romanticStudioTitle, romanticStudioLegacyTitle] }, parentId: root.id }] } });
    if (projects.length > 1) throw new Error("Romantic studio identity is ambiguous");
    let project = projects[0];
    if (project && (!project.isProject || project.type !== "folder" || project.scene !== "hobbies" || project.parentId !== root.id)) throw new Error("Romantic studio identity is incompatible");
    if (project?.title === romanticStudioLegacyTitle)
      project = await tx.content.update({ where: { id: project.id }, data: { title: romanticStudioTitle } });
    project ??= await tx.content.create({ data: { title: romanticStudioTitle, type: "folder", isProject: true, scene: "hobbies", parentId: root.id, sortOrder: 60,
      topics: ["长期性", "writing", "literature"], description: `${romanticStudioMarker}\n文学作品写作、经典研习、模仿练习、协作讨论与质量控制。` } });
    const docs = new Map<string, string>();
    for (const section of romanticSections) for (const doc of section.docs) docs.set(doc.key, (await readFile(resolve(projectRoot, "docs/romantic-writing", doc.file), "utf8")).replaceAll("\r\n", "\n"));
    docs.set("instructions", romanticInstructions);
    const sections = [...romanticSections, { key: "rules", title: "工作室指令", summary: "协作边界与公版经典使用规则。", docs: [{ key: "instructions", title: "项目指令｜浪漫主义写作室", file: "" }] }];
    let created = 0;
    for (const [index, section] of sections.entries()) {
      const marker = `<!-- ROMANTIC_${section.key.toUpperCase()} -->`;
      const folder = await tx.content.findFirst({ where: { parentId: project.id, OR: [{ title: section.title }, { description: { contains: marker } }] } }) ?? await tx.content.create({ data: { parentId: project.id, title: section.title, type: "folder", scene: "hobbies", topics: ["writing", "literature"], sortOrder: index, description: `${marker}\n\n${section.summary}` } });
      for (const [order, doc] of section.docs.entries()) {
        const docMarker = `<!-- ROMANTIC_${doc.key.toUpperCase()} -->`;
        const body = docs.get(doc.key)!;
        const existing = await tx.content.findFirst({ where: { parentId: folder.id, OR: [{ title: doc.title }, { description: { contains: docMarker } }] } });
        if (!existing) { await tx.content.create({ data: { parentId: folder.id, title: doc.title, type: "text", scene: "hobbies", topics: ["writing", "literature"], sortOrder: order, description: `${docMarker}\n\n${body}` } }); created++; }
      }
    }
    return { projectId: project.id, created };
  }, { timeout: 30000 });
}
