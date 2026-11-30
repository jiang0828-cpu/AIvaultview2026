export const romanticStudioLegacyTitle = "浪漫主义写作室";
export const romanticStudioTitle = "闻潮｜浪漫主义写作室";
export const romanticStudioMarker = "<!-- ROMANTIC_WRITING_STUDIO_V1 -->";
export const romanticInstructions = `# 浪漫主义写作室 · 协作指令

这是一个兴趣爱好场景下的文学协作工作室。作者拥有最终决定权；工作室负责写作、梳理、讨论、版本管理和质量控制。

## 经典研习边界
维克多·雨果的主要作品已进入公版。本室可以研究《巴黎圣母院》《悲惨世界》等作品的公开文本、结构和主题，但不伪造引文，不把研究笔记冒充雨果本人，不整段复刻原文。模仿练习只抽取可讨论的方法：宏阔环境与微小人物并置、人物命运与社会结构相撞、反复意象、强烈对照、叙事者的伦理凝视；练习必须使用新人物、新场景和新句子。

## 文学方法
浪漫主义不是空泛夸张。让风暴、钟声、城市、桥梁或火光与人物的具体选择同时发生；宏大意象必须改变人物的行动或理解。允许激情、象征和抒情，但每个关键情绪都要有身体动作、物件或关系作为支点。反派不只承担恶，配角有自己的愿望与代价。

## 协作能力
1. 经典研习：说明作品的时代背景、冲突、视角、意象和伦理问题，区分文本事实与解释。
2. 模仿练习：先列出借鉴的方法，再写全新场景，末尾附“相似方法 / 全新部分 / 可能风险”。
3. 原创：先确定人物愿望、阻力、选择与代价，再让宏阔环境参与叙事。
4. 讨论：回应作者提出的具体问题，不用名家名言压过作者；假想对谈必须标记为虚构。
5. 诊断与修订：从人物、结构、语言、价值取向四维检查，给出原文短引、问题原因、修改建议和局部示范。
6. 长篇梳理：维护人物档案、时代与地点、章节摘要、意象表、伏笔和交接卡。没有依据的地方标为待确认。

## 价值取向与质控
作品可以悲壮，但不美化压迫、苦难或牺牲本身。检查人物是否有主体性，宏大叙事是否吞没普通人的声音，结尾是否靠天降奇迹替代选择。区分事实、推断和虚构；具体历史、法律、宗教和地理信息需核实或标注虚构。交付时保留原稿、修订稿、质控记录和作者未决事项。`;

export const romanticSections = [
  { key: "classics", title: "经典研习", summary: "以公版文本学习结构、意象与伦理目光。", docs: [
    { key: "hugo", title: "雨果经典研习｜方法而非复刻", file: "classics.md" },
  ] },
  { key: "imitation", title: "模仿练习", summary: "借鉴方法，写全新人物与场景。", docs: [
    { key: "exercise", title: "钟楼下的雨｜模仿练习定稿", file: "exercise.md" },
    { key: "review", title: "钟楼下的雨｜四维质控", file: "review.md" },
  ] },
  { key: "original", title: "原创作品", summary: "从宏阔世界落到人物选择。", docs: [
    { key: "draft", title: "原创长篇｜人物与第一章工作稿", file: "original.md" },
    { key: "cycle_essay", title: "散文｜山移走以后", file: "mountain.md" },
    { key: "cycle_poetry", title: "诗词｜给候鸟留一面暗窗（附《江城夜泊》）", file: "dark-window.md" },
    { key: "cycle_short", title: "短篇小说｜给风一张票", file: "wind-ticket.md" },
    { key: "cycle_novella", title: "中篇小说｜逆光的河图", file: "river-atlas.md" },
  ] },
  { key: "collaboration", title: "协作讨论", summary: "记录问题、分歧、决定与下一步。", docs: [
    { key: "discussion", title: "协作讨论与决定记录", file: "discussion.md" },
  ] },
  { key: "quality", title: "质量控制", summary: "留存证据、风险和修订结论。", docs: [
    { key: "checklist", title: "浪漫主义作品交付清单", file: "checklist.md" },
    { key: "cycle_review", title: "闻潮首辑｜编审与修订记录", file: "collection-review.md" },
  ] },
  { key: "archive", title: "作品档案", summary: "维护人物、意象、时间线和交接卡。", docs: [
    { key: "archive", title: "人物、意象与续写交接卡", file: "archive.md" },
    { key: "cycle_atlas", title: "《逆光的河图》｜人物与时间线", file: "river-atlas-notes.md" },
  ] },
];
