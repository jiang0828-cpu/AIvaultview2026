import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { execFileSync } from "node:child_process";
import { PrismaClient } from "@prisma/client";
import request from "supertest";
import { createApp } from "../src/app.js";
import { projectRoot } from "../src/config.js";
import { loadWritingStudioSections, seedWritingStudio } from "../prisma/seed-writing-studio.js";
import { writingStudioSections, writingStudioTitle } from "../prisma/writing-studio-content.js";
import { seedTestUsers, type TestConfig } from "./helpers.js";

const config: TestConfig = { adminUsername: "admin", secret: "writing-studio-test-secret-with-32-characters", adminPassword: "admin-test-password", adminHashed: false,
  sitePassword: "visitor-test-password", siteHashed: false, production: false, origin: "http://localhost:5173" };
let db: PrismaClient;
let directory: string;
let projectId: number;
let app: ReturnType<typeof createApp>;
before(async () => {
  directory = await mkdtemp(join(tmpdir(), "vault-writing-"));
  const url = `file:${join(directory, "test.db").replaceAll("\\", "/")}`;
  execFileSync(process.execPath, [resolve(projectRoot, "backend/prisma/migrate.mjs")], { env: { ...process.env, DATABASE_URL: url }, stdio: "pipe", windowsHide: true });
  db = new PrismaClient({ datasources: { db: { url } } });
  projectId = (await seedWritingStudio(db)).projectId;
  await seedTestUsers(db, config); app = createApp(db, config);
});
after(async () => { await db?.$disconnect(); if (directory) await rm(directory, { recursive: true, force: true }); });
async function login(username: string, password: string) {
  const agent = request.agent(app); await agent.post("/api/auth/login").send({ username, password }).expect(200); return agent;
}

test("writing studio is a hobbies project with ordered sections and substantive documents", async () => {
  const project = await db.content.findUniqueOrThrow({ where: { id: projectId } });
  assert.equal(project.title, writingStudioTitle); assert.equal(project.isProject, true); assert.equal(project.scene, "hobbies");
  const root = await db.content.findUniqueOrThrow({ where: { id: project.parentId! } });
  assert.equal(root.title, "兴趣爱好"); assert.equal(root.parentId, null);
  assert.deepEqual(project.topics, ["长期性", "writing", "literature"]);
  const sections = await db.content.findMany({ where: { parentId: projectId }, orderBy: { sortOrder: "asc" } });
  assert.deepEqual(sections.map(row => row.title), writingStudioSections.map(row => row.title));
  const docs = await db.content.findMany({ where: { parentId: { in: sections.map(row => row.id) } } });
  assert.equal(docs.length, (await loadWritingStudioSections()).reduce((sum, row) => sum + row.documents.length, 0));
  assert.ok(docs.every(row => row.type === "text" && !row.isProject && row.description.length > 100));
  const sample = docs.find(row => row.title.includes("无人来取"))!;
  assert.ok(sample.description.length > 1800);
  assert.match(docs.find(row => row.title === "项目指令｜沈远")!.description, /虚构的创作身份/);
});

test("legacy studio moves in place with edited manuscripts, custom folders and visitor access", async () => {
  const legacy = await db.content.create({ data: { title: "生活场景", type: "folder", scene: "life" } });
  const separate = await db.content.create({ data: { title: "不相关项目", type: "folder", isProject: true, scene: "life", parentId: legacy.id } });
  const project = await db.content.findUniqueOrThrow({ where: { id: projectId } });
  const visitor = await login("visitor", config.sitePassword);
  await db.content.update({ where: { id: projectId }, data: { parentId: legacy.id, scene: "life" } });
  const folders = await db.content.findMany({ where: { parentId: projectId } });
  const folderIds = folders.map(row => row.id);
  await db.content.updateMany({ where: { OR: [{ id: { in: folderIds } }, { parentId: { in: folderIds } }] }, data: { scene: "life" } });
  const ownFolder = await db.content.create({ data: { title: "自建目录", type: "folder", scene: "life", parentId: folders[0].id } });
  const manuscript = await db.content.create({ data: { title: "手改文稿", type: "text", description: "# 私人草稿", scene: "life", parentId: ownFolder.id } });
  assert.equal((await visitor.get(`/api/contents/${manuscript.id}`).expect(200)).body.scene, "life");
  assert.deepEqual(await seedWritingStudio(db), { projectId, created: 0, moved: true });
  assert.equal((await db.content.findUniqueOrThrow({ where: { id: projectId } })).parentId, project.parentId);
  const saved = (await visitor.get(`/api/contents/${manuscript.id}`).expect(200)).body;
  assert.equal(saved.scene, "hobbies"); assert.equal(saved.parentId, ownFolder.id); assert.equal(saved.description, manuscript.description);
  assert.equal(await db.content.count({ where: { scene: "life", id: { notIn: [legacy.id, separate.id] } } }), 0);
  assert.deepEqual(await seedWritingStudio(db), { projectId, created: 0, moved: false });
});

test("three finished works and their editorial records import without losing text", async () => {
  const sections = await loadWritingStudioSections();
  const collection = sections.flatMap(section => section.documents).filter(doc => doc.key.startsWith("CYCLE_"));
  assert.equal(collection.length, 6);
  for (const doc of collection) {
    const saved = await db.content.findFirstOrThrow({ where: { title: doc.title } });
    assert.equal(saved.description, `<!-- SHENYUAN_${doc.key} -->\n\n${doc.body}`);
  }
  const prose = collection.find(doc => doc.key === "CYCLE_ESSAY")!.body;
  const short = collection.find(doc => doc.key === "CYCLE_SHORT")!.body;
  const novella = collection.find(doc => doc.key === "CYCLE_NOVELLA")!.body;
  const han = (value: string) => [...value.matchAll(/\p{Script=Han}/gu)].length;
  assert.ok(han(prose) >= 1200 && han(short) >= 2000 && han(novella) >= 16500);
  assert.equal(novella.match(/^## [一二三四五六七八九十]+、.+$/gm)?.length, 10);
  assert.match(prose, /是哨子响。\s*$/u);
  assert.match(short, /六个人放上头，小伙的单照放下面/u);
  assert.match(novella, /二十七晚全程开放，两晚中断，一晚取消/u);
  assert.match(novella, /留，已经进巷了。\s*$/u);
});

test("repeat initialization preserves edited and renamed manuscripts without duplicating nodes", async () => {
  const doc = await db.content.findFirstOrThrow({ where: { title: "新作品｜原稿与修订记录" } });
  const description = doc.description + "\n作者自己补充的段落。";
  await db.content.update({ where: { id: doc.id }, data: { title: "作者修改的标题", description } });
  const before = await db.content.count(); const result = await seedWritingStudio(db);
  assert.equal(result.projectId, projectId); assert.equal(result.created, 0); assert.equal(await db.content.count(), before);
  assert.equal((await db.content.findUniqueOrThrow({ where: { id: doc.id } })).description, description);
});

test("studio uses existing project grants and rejects anonymous, ungranted and reader writes", async () => {
  await request(app).get(`/api/contents/${projectId}`).expect(401);
  const visitor = await login("visitor", config.sitePassword);
  await visitor.get(`/api/contents/${projectId}`).expect(200);
  const user = await db.user.findUniqueOrThrow({ where: { username: "visitor" } });
  await db.projectAccess.delete({ where: { userId_projectId: { userId: user.id, projectId } } });
  await visitor.get(`/api/contents/${projectId}`).expect(404);
  await db.projectAccess.create({ data: { userId: user.id, projectId } });
  await visitor.post("/api/contents").send({ title: "越权稿", type: "text", parentId: projectId }).expect(403);
});

test("administrator can create and edit studio notes through the content API", async () => {
  const agent = await login("admin", config.adminPassword!);
  const folder = await db.content.findFirstOrThrow({ where: { parentId: projectId, title: "日常交流" } });
  const data = { title: "一次阅读交流", type: "text", isProject: false, scene: "hobbies", parentId: folder.id,
    topics: ["writing", "literature"], sortOrder: 10, description: "# 阅读交流\n\n我的观察。" };
  const created = await agent.post("/api/contents").send(data).expect(201);
  await agent.put(`/api/contents/${created.body.id}`).send({ ...data, description: "# 阅读交流\n\n补充了实际交流记录。" }).expect(200);
  const reader = await login("visitor", config.sitePassword);
  assert.match((await reader.get(`/api/contents/${created.body.id}`).expect(200)).body.description, /实际交流记录/);
  await reader.put(`/api/contents/${created.body.id}`).send(data).expect(403);
  await reader.delete(`/api/contents/${created.body.id}`).send({}).expect(403);
  await agent.delete(`/api/contents/${created.body.id}`).send({}).expect(204);
});

test("ambiguous studio identity fails instead of creating a second project", async () => {
  const project = await db.content.findUniqueOrThrow({ where: { id: projectId } });
  const duplicate = await db.content.create({ data: { title: writingStudioTitle, type: "folder", scene: "hobbies", parentId: project.parentId } });
  try { await assert.rejects(seedWritingStudio(db), /identity is ambiguous/); }
  finally { await db.content.delete({ where: { id: duplicate.id } }); }
});
