import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { execFileSync } from "node:child_process";
import { PrismaClient } from "@prisma/client";
import request from "supertest";
import { createApp } from "../src/app.js";
import { projectRoot } from "../src/config.js";
import { seedRomanticStudio } from "../prisma/seed-romantic-studio.js";
import { romanticSections, romanticStudioTitle } from "../prisma/romantic-studio-content.js";
import { seedTestUsers, type TestConfig } from "./helpers.js";

const config: TestConfig = { adminUsername: "admin", secret: "romantic-studio-test-secret-with-32-characters", adminPassword: "admin-test-password", adminHashed: false, sitePassword: "visitor-test-password", siteHashed: false, production: false, origin: "http://localhost:5173" };
let db: PrismaClient; let directory: string; let projectId: number; let app: ReturnType<typeof createApp>;
before(async () => { directory = await mkdtemp(join(tmpdir(), "vault-romantic-")); const url = `file:${join(directory, "test.db").replaceAll("\\", "/")}`; execFileSync(process.execPath, [resolve(projectRoot, "backend/prisma/migrate.mjs")], { env: { ...process.env, DATABASE_URL: url }, stdio: "pipe", windowsHide: true }); db = new PrismaClient({ datasources: { db: { url } } }); await db.content.create({ data: { title: "兴趣爱好", type: "folder", scene: "hobbies", sortOrder: 4 } }); projectId = (await seedRomanticStudio(db)).projectId; await seedTestUsers(db, config); app = createApp(db, config); });
after(async () => { await db?.$disconnect(); if (directory) await rm(directory, { recursive: true, force: true }); });
async function login(name: string, password: string) { const agent = request.agent(app); await agent.post("/api/auth/login").send({ username: name, password }).expect(200); return agent; }

test("romantic studio is a hobbies project with classic study, original exercise and quality control", async () => {
  const project = await db.content.findUniqueOrThrow({ where: { id: projectId } });
  assert.equal(project.title, romanticStudioTitle); assert.equal(project.scene, "hobbies"); assert.deepEqual(project.topics, ["长期性", "writing", "literature"]);
  const folders = await db.content.findMany({ where: { parentId: projectId }, orderBy: { sortOrder: "asc" } });
  assert.deepEqual(folders.map(row => row.title), [...romanticSections.map(row => row.title), "工作室指令"]);
  const exercise = await db.content.findFirstOrThrow({ where: { title: "钟楼下的雨｜模仿练习定稿" } });
  const review = await db.content.findFirstOrThrow({ where: { title: "钟楼下的雨｜四维质控" } });
  assert.match(exercise.description, /不复制原文/); assert.match(exercise.description, /钥匙/); assert.match(review.description, /人物主体性/); assert.match(review.description, /奇迹/);
  assert.ok(exercise.description.length > 1200); assert.ok(review.description.length > 500);
});

test("romantic studio is idempotent and reader access remains read-only", async () => {
  const before = await db.content.count(); const first = await seedRomanticStudio(db); const second = await seedRomanticStudio(db); assert.equal(first.created, 0); assert.equal(second.created, 0); assert.equal(await db.content.count(), before);
  const visitor = await login("visitor", config.sitePassword); await visitor.get(`/api/contents/${projectId}`).expect(200); await visitor.post("/api/contents").send({ title: "越权", type: "text", parentId: projectId }).expect(403);
  await request(app).get(`/api/contents/${projectId}`).expect(401);
});

test("the existing name changes in place and four finished manuscripts match the source files", async () => {
  const before = await db.content.count();
  const project = await db.content.findUniqueOrThrow({ where: { id: projectId } });
  await db.content.update({ where: { id: projectId }, data: { title: "浪漫主义写作室" } });
  assert.deepEqual(await seedRomanticStudio(db), { projectId, created: 0 });
  assert.equal(await db.content.count(), before);
  const visitor = await login("visitor", config.sitePassword);
  const response = await visitor.get(`/api/contents/${projectId}`).expect(200);
  assert.equal(response.body.title, romanticStudioTitle);
  assert.equal(response.body.description, project.description);
  const folder = await db.content.findFirstOrThrow({ where: { parentId: projectId, title: "原创作品" } });
  const docs = romanticSections.find(section => section.key === "original")!.docs.filter(doc => doc.key.startsWith("cycle_"));
  assert.equal(docs.length, 4);
  for (const doc of docs) {
    const row = await db.content.findFirstOrThrow({ where: { parentId: folder.id, title: doc.title } });
    const source = (await readFile(resolve(projectRoot, "docs/romantic-writing", doc.file), "utf8")).replaceAll("\r\n", "\n");
    assert.equal(row.description, `<!-- ROMANTIC_${doc.key.toUpperCase()} -->\n\n${source}`);
    if (doc.file === "river-atlas.md") {
      assert.equal(source.match(/^## [一二三四五六七八九十]+、.+$/gm)?.length, 10);
      assert.match(source, /我还没走到河。\s*$/);
    }
  }
});
