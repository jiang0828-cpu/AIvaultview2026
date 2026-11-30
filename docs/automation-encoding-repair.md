# 自动化编码修复记录

2026-11-18，Asia/Shanghai。

## 已确认

`automation-2/automation.toml` 的名称及指令已经包含 U+FFFD。原始文字无法靠切换编码无损恢复。已依据可辨认配置、现有部署文档和运行记忆重建任务源，未声称逐字恢复原文。

## 本地修复材料

- `docs/automation-2-prompt-utf8.txt`：UTF-8 中文任务源，保留备份、数据边界、冻结验证和人工确认要求。
- `docs/automation-2-recovery.json`：恢复现有任务时使用的设置，启动指令与名称使用 ASCII；每天 17:00、项目、模型及推理强度保持现有值，不新建重复任务。此文件是恢复材料，不会自动导入 Codex。
- `scripts/check-automation-encoding.mjs`：只读检查严格 UTF-8、替换字符、双重编码的替换字符、空文件和异常控制字符。默认定位 CODEX_HOME 或用户主目录中的 automation-2，也可传入文本路径。不解析完整 TOML，也不能识别所有可能的语义乱码。

## 尚未生效的应用配置

本次尝试通过 Codex 自动化接口读取及更新现有任务，接口均拒绝：`MCP tool call requires approval, but approval policy is never`。没有绕过限制，也没有修改自动化原文件或运行记忆。原任务仍为 ACTIVE、仍含乱码，本地校验器尚未接入它；本地文件不能代表应用任务已经修好。

需要在 Codex 的现有 automation-2 设置中使用恢复材料的名称和启动指令重新保存，保留原来的项目、时间、模型及通知偏好。恢复前建议先暂停此乱码任务。不要创建第二个同时间任务，不要手改 model_prompt_sha256，交由应用生成元数据。

恢复后运行 `npm run check:automation-encoding` 和 `node scripts/check-automation-encoding.mjs docs/automation-2-prompt-utf8.txt`，并从应用回读名称、指令及时间。确认正常后再恢复运行。手动试跑只核对启动阶段与编码检查，不因此授权备份、打包、Git 推送或上线。旧聊天里的乱码不会随新配置自动恢复。

## 防复发限制

优先使用应用结构化接口更新任务。不要通过依赖系统默认编码的 shell 管道传递中文；项目文本统一 UTF-8。ASCII 启动指令要求每次运行先检查配置及中文任务源，检查失败停止。该检查由自动化执行，不能替代 Codex 调度器自身的校验，也不能保证未来任意编辑不会引入损坏。
