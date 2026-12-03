import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

const migration = readFileSync(
  new URL("../prisma/migrations/202612020001_merge_ai_course_issues/migration.sql", import.meta.url),
  "utf8",
);

function createDatabase() {
  const db = new DatabaseSync(":memory:");
  db.exec(`
    CREATE TABLE Content (
      id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT, type TEXT, isProject INTEGER DEFAULT 0,
      scene TEXT, topics TEXT, description TEXT DEFAULT '', sortOrder INTEGER DEFAULT 0,
      parentId INTEGER, updatedAt TEXT
    );
    CREATE TABLE ProjectAccess (userId INTEGER, projectId INTEGER, canEditResearch INTEGER DEFAULT 0, PRIMARY KEY (userId, projectId));
    CREATE TABLE TripPlan (projectId INTEGER);
    CREATE TABLE HealthWorkspace (projectId INTEGER);
    CREATE TABLE ResearchStudy (projectId INTEGER);
    CREATE TABLE PrecisionBriefRun (projectId INTEGER);
    CREATE TABLE LiteraryWriter (projectId INTEGER);
  `);
  return db;
}

test("AI course migration merges both projects under one tools project", () => {
  const db = createDatabase();
  try {
    const insert = db.prepare("INSERT INTO Content VALUES (?,?,?,?,?,?,?,?,?,?)");
    insert.run(12, "工具方法", "folder", 0, "tools", null, "", 0, null, "now");
    insert.run(35, "AI应用 | AI 使用技能及技巧分享｜系列课程", "folder", 1, "tools", '["长期性","AI","learning"]', "", 40, 12, "now");
    insert.run(244, "AI应用 | 第二期：少花 Token，多干活｜AI 工作效率训练营", "folder", 1, "tools", '["长期性","AI","learning"]', "", 41, 12, "now");
    insert.run(36, "课程文档", "text", 0, "tools", '["AI"]', "正文", 1, 35, "now");
    insert.run(245, "第二期讲义", "text", 0, "tools", '["AI"]', "二期", 1, 244, "now");
    db.prepare("INSERT INTO ProjectAccess VALUES (?,?,?)").run(7, 35, 0);
    db.prepare("INSERT INTO ProjectAccess VALUES (?,?,?)").run(7, 244, 0);
    insert.run(250, "无关资料", "text", 0, "tools", null, "保持原样", 1, 12, "now");
    db.exec(migration);
    db.exec(migration);
    const roots = db.prepare("SELECT id,title,isProject FROM Content WHERE parentId = 12 AND type = 'folder' ORDER BY sortOrder").all();
    assert.deepEqual(roots.map((row) => [row.title, row.isProject]), [
      ["AI应用｜每日一课：AI 新应用与技能分享", 1],
    ]);
    const project = db.prepare("SELECT id FROM Content WHERE title = 'AI应用｜每日一课：AI 新应用与技能分享'").get();
    assert.equal(project?.id, 35);
    const issues = db.prepare("SELECT id,title,isProject FROM Content WHERE parentId = ? ORDER BY sortOrder").all(35);
    assert.deepEqual(issues.map((row) => [row.title, row.isProject]), [
      ["第01期｜AI 使用技能及技巧分享：从会问到能交付", 0],
      ["第02期｜少花 Token，多干活：AI 工作效率训练营", 0],
    ]);
    assert.equal(db.prepare("SELECT parentId FROM Content WHERE id = 36").get()?.parentId, issues[0].id);
    assert.equal(db.prepare("SELECT parentId FROM Content WHERE id = 245").get()?.parentId, 244);
    assert.equal(db.prepare("SELECT description FROM Content WHERE id = 36").get()?.description, "正文");
    assert.equal(db.prepare("SELECT description FROM Content WHERE id = 250").get()?.description, "保持原样");
    assert.deepEqual(db.prepare("SELECT userId,projectId FROM ProjectAccess").all().map(row => [row.userId, row.projectId]), [[7, 35]]);
  } finally {
    db.close();
  }
});

test("AI course migration stops when the two projects have different grants", () => {
  const db = createDatabase();
  try {
    const insert = db.prepare("INSERT INTO Content VALUES (?,?,?,?,?,?,?,?,?,?)");
    insert.run(12, "工具方法", "folder", 0, "tools", null, "", 0, null, "now");
    insert.run(35, "AI应用 | AI 使用技能及技巧分享｜系列课程", "folder", 1, "tools", null, "", 40, 12, "now");
    insert.run(244, "AI应用 | 第二期：少花 Token，多干活｜AI 工作效率训练营", "folder", 1, "tools", null, "", 41, 12, "now");
    db.prepare("INSERT INTO ProjectAccess VALUES (?,?,?)").run(7, 35, 0);
    assert.throws(() => db.exec(migration), /ai_course_grants_must_match/);
    db.exec("ROLLBACK;");
    assert.equal(db.prepare("SELECT count(*) AS n FROM Content WHERE parentId = 12 AND isProject = 1").get()?.n, 2);
  } finally {
    db.close();
  }
});
