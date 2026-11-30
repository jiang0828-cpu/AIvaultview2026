import "../src/config.js";
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();
const unifiedTitle = "AI应用｜每日一课：AI 新应用与技能分享";
const issueDate = process.argv[2] || new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Shanghai",
}).format(new Date());
const topic = process.argv.slice(3).join(" ") || "一个值得今天试用的 AI 应用";

if (!/^\d{4}-\d{2}-\d{2}$/.test(issueDate))
  throw new Error("期次日期请使用 YYYY-MM-DD，例如 2026-11-26。");

const imageSet = [
  "/media/cases/ai/slide-1.png",
  "/media/cases/ai/slide-2.png",
  "/media/cases/ai/slide-3.png",
  "/media/cases/ai/slide-4.png",
];

try {
  const root = await db.content.findFirst({
    where: { title: "工具方法", scene: "tools", type: "folder", parentId: null },
  });
  if (!root) throw new Error("工具方法模块尚未初始化，请先运行 npm run setup。");

  let project = await db.content.findFirst({
    where: { title: unifiedTitle, type: "folder" },
  });
  if (!project) {
    project = await db.content.create({
      data: {
        title: unifiedTitle,
        type: "folder",
        isProject: true,
        scene: "tools",
        topics: ["长期性", "AI", "daily"],
        description:
          "每日围绕一个主题介绍 AI 新应用，沉淀思维导图、知识笔记、长图海报、授课 PPT 和动画视频。",
        sortOrder: 40,
        parentId: root.id,
      },
    });
  }

  // The unified project already contains copies of the two historical courses.
  // Remove only their obsolete project roots so the library exposes one entry.
  const legacyTitles = [
    "AI应用 | AI 使用技能及技巧分享｜系列课程",
    "AI应用 | 第二期：少花 Token，多干活｜AI 工作效率训练营",
  ];
  for (const title of legacyTitles) {
    const legacy = await db.content.findFirst({
      where: { title, type: "folder", isProject: true },
    });
    if (!legacy || legacy.id === project.id) continue;
    const ids: number[] = [legacy.id];
    for (let index = 0; index < ids.length; index++) {
      const children = await db.content.findMany({
        where: { parentId: ids[index] },
        select: { id: true },
      });
      ids.push(...children.map((child) => child.id));
    }
    await db.projectAccess.deleteMany({ where: { projectId: { in: ids } } });
    for (const id of ids.reverse()) await db.content.delete({ where: { id } });
  }

  const issueTitle = `每日 ${issueDate}｜${topic}`;
  const legacyIssueTitle = `第${issueDate.replaceAll("-", "")}期｜${topic}`;
  const existing = await db.content.findFirst({
    where: {
      parentId: project.id,
      type: "folder",
      OR: [{ title: issueTitle }, { title: legacyIssueTitle }],
    },
  });
  if (existing) {
    if (existing.title !== issueTitle)
      await db.content.update({ where: { id: existing.id }, data: { title: issueTitle } });
    console.log(JSON.stringify({ projectId: project.id, issueId: existing.id, created: false }));
    process.exit(0);
  }

  const issue = await db.content.create({
    data: {
      title: issueTitle,
      type: "folder",
      isProject: false,
      scene: "tools",
      topics: ["AI", "daily", "tools"],
      description: `每日一期 · ${issueDate}\n\n本期主题：${topic}\n固定产出：思维导图、知识笔记、长图海报、授课 PPT、动画视频。`,
      sortOrder: Number(issueDate.replaceAll("-", "")),
      parentId: project.id,
    },
  });
  const common = { scene: "tools", parentId: issue.id } as const;
  await db.content.createMany({
    data: [
      {
        ...common,
        title: "思维导图｜本期主题全景",
        type: "mindmap",
        topics: ["AI", "mindmap"],
        sortOrder: 0,
        description:
          `<!-- AI_MINDMAP -->\n${JSON.stringify({
            root: topic,
            subtitle: `${issueDate} · 从问题到可执行动作`,
            branches: [
              { label: "问题", color: "#2f7d68", items: ["用户是谁", "问题是什么", "完成标准是什么"] },
              { label: "应用", color: "#4d7691", items: ["核心能力", "操作步骤", "输入与输出"] },
              { label: "核验", color: "#a66f4c", items: ["官方来源", "版本与价格", "隐私与边界"] },
              { label: "行动", color: "#75639a", items: ["今天试一次", "记录结果", "决定是否复用"] },
            ],
          })}`,
      },
      {
        ...common,
        title: "知识笔记｜本期主题拆解与操作步骤",
        type: "text",
        topics: ["AI", "notes"],
        sortOrder: 1,
        description:
          `# ${topic}\n\n## 结论\n\n先用一个真实但脱敏的任务试用，再决定是否纳入工作流。记录输入、步骤、输出、人工修改和复核结果。\n\n## 操作清单\n\n1. 写清目标、受众、约束和验收标准。\n2. 查官方资料，确认当前版本、权限、价格和数据边界。\n3. 用最小样例跑通一次，保存原始输入和结果。\n4. 人工核验事实、计算、引用和隐私风险。\n5. 把有效步骤写成模板，注明适用范围和失效条件。\n\n## 今日行动\n\n在 20 分钟内完成一次端到端试用，并写下明天是否继续使用的理由。`,
      },
      {
        ...common,
        title: "长图海报｜本期五步法",
        type: "longimage",
        topics: ["AI", "visual"],
        sortOrder: 2,
        description: "选题 → 查证 → 试用 → 复盘 → 分享；每一步保留一个证据和一个可执行动作。",
        imagesJson: ["/media/cases/ai/course-roadmap.png"],
      },
      {
        ...common,
        title: "授课 PPT｜本期 10 分钟分享",
        type: "ppt",
        topics: ["AI", "presentation"],
        sortOrder: 3,
        description: "8 页建议结构：问题、场景、演示、模板、示例、限制、练习、行动清单。",
        imagesJson: imageSet,
      },
      {
        ...common,
        title: "动画视频｜本期 60 秒导览",
        type: "video",
        topics: ["AI", "video"],
        sortOrder: 4,
        description: "10 秒提出问题，20 秒展示应用，15 秒演示步骤，10 秒说明限制，5 秒给出行动。",
        coverUrl: "/media/cases/ai/slide-1.png",
        fileUrl: "/media/cases/ai/course-intro.mp4",
      },
    ],
  });
  console.log(JSON.stringify({ projectId: project.id, issueId: issue.id, created: true, issueDate, topic }));
} finally {
  await db.$disconnect();
}
