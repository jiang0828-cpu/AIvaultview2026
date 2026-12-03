BEGIN;

-- Match only the two legacy AI projects shown directly under 工具方法.
CREATE TEMP TABLE ai_course_merge AS
SELECT
  (SELECT id FROM Content WHERE parentId = tools.id AND scene = 'tools'
    AND isProject = 1 AND type = 'folder'
    AND title = 'AI应用 | AI 使用技能及技巧分享｜系列课程') AS firstId,
  (SELECT id FROM Content WHERE parentId = tools.id AND scene = 'tools'
    AND isProject = 1 AND type = 'folder'
    AND title = 'AI应用 | 第二期：少花 Token，多干活｜AI 工作效率训练营') AS secondId
FROM Content AS tools
WHERE tools.parentId IS NULL AND tools.type = 'folder' AND tools.scene = 'tools'
  AND tools.title = '工具方法'
  AND (SELECT count(*) FROM Content WHERE parentId = tools.id AND scene = 'tools'
    AND isProject = 1 AND type = 'folder' AND title IN (
      'AI应用 | AI 使用技能及技巧分享｜系列课程',
      'AI应用 | 第二期：少花 Token，多干活｜AI 工作效率训练营'
    )) = 2
  AND NOT EXISTS (SELECT 1 FROM Content WHERE parentId = tools.id AND type = 'folder'
    AND title = 'AI应用｜每日一课：AI 新应用与技能分享');

DELETE FROM ai_course_merge WHERE firstId IS NULL OR secondId IS NULL;

-- A shared project grants access to both issues. Never widen access implicitly.
CREATE TEMP TABLE ai_course_guard (
  grant_mismatch INTEGER CONSTRAINT ai_course_grants_must_match CHECK (grant_mismatch = 0),
  project_dependencies INTEGER CONSTRAINT ai_course_second_must_be_movable CHECK (project_dependencies = 0)
);
INSERT INTO ai_course_guard
SELECT EXISTS (
    SELECT 1 FROM ProjectAccess AS a
    WHERE a.projectId IN (merge.firstId, merge.secondId)
    AND NOT EXISTS (SELECT 1 FROM ProjectAccess AS b
      WHERE b.userId = a.userId AND b.canEditResearch = a.canEditResearch
        AND b.projectId = CASE a.projectId
        WHEN merge.firstId THEN merge.secondId ELSE merge.firstId END)
  ),
  EXISTS (SELECT 1 FROM TripPlan WHERE projectId = merge.secondId)
  OR EXISTS (SELECT 1 FROM HealthWorkspace WHERE projectId = merge.secondId)
  OR EXISTS (SELECT 1 FROM ResearchStudy WHERE projectId = merge.secondId)
  OR EXISTS (SELECT 1 FROM PrecisionBriefRun WHERE projectId = merge.secondId)
  OR EXISTS (SELECT 1 FROM LiteraryWriter WHERE projectId = merge.secondId)
FROM ai_course_merge AS merge;

ALTER TABLE ai_course_merge ADD COLUMN firstIssueId INTEGER;
UPDATE ai_course_merge SET firstIssueId = MAX(
  (SELECT MAX(id) FROM Content),
  COALESCE((SELECT seq FROM sqlite_sequence WHERE name = 'Content'), 0)
) + ROWID;

INSERT INTO Content (id, title, type, scene, topics, description, sortOrder, parentId, updatedAt)
SELECT merge.firstIssueId, '第01期｜AI 使用技能及技巧分享：从会问到能交付',
  'folder', 'tools', json_array('AI', 'learning'),
  CASE WHEN first.description = '' THEN '任务拆解、提示词、研究核验、内容生产、编程与团队 SOP。'
    ELSE first.description END, 1, first.id, CURRENT_TIMESTAMP
FROM ai_course_merge AS merge JOIN Content AS first ON first.id = merge.firstId;

UPDATE Content
SET parentId = (SELECT firstIssueId FROM ai_course_merge WHERE firstId = Content.parentId)
WHERE parentId IN (SELECT firstId FROM ai_course_merge)
  AND id NOT IN (SELECT firstIssueId FROM ai_course_merge);

UPDATE Content SET
  title = '第02期｜少花 Token，多干活：AI 工作效率训练营',
  parentId = (SELECT firstId FROM ai_course_merge WHERE secondId = Content.id),
  isProject = 0,
  topics = CASE WHEN json_extract(topics, '$[0]') IN ('长期性', '阶段性', '临时性')
    THEN json_remove(topics, '$[0]') ELSE topics END,
  sortOrder = 2, updatedAt = CURRENT_TIMESTAMP
WHERE id IN (SELECT secondId FROM ai_course_merge);

UPDATE Content SET
  title = 'AI应用｜每日一课：AI 新应用与技能分享',
  description = 'AI 应用系列课程。按期查看思维导图、课程文档及配套展示资料。',
  updatedAt = CURRENT_TIMESTAMP
WHERE id IN (SELECT firstId FROM ai_course_merge);

-- Every removed second-project grant has an identical surviving first-project grant.
DELETE FROM ProjectAccess WHERE projectId IN (SELECT secondId FROM ai_course_merge);

DROP TABLE ai_course_guard;
DROP TABLE ai_course_merge;
COMMIT;
