# omp-superkit

[English](README.md) | [한국어](README.ko.md) | 简体中文

在 [Oh My Pi (OMP)](https://github.com/can1357/oh-my-pi) 中，用 `/super` 指定一个要完成的目标，用 `/superstack` 让助手为每次请求选择合适的工作方法。需要具体交付物时，也可以直接要求制定计划、执行计划、撰写有出处的研究报告，或按依赖关系完成任务。

## 快速开始

安装 Git、Bun 和 OMP 后，克隆扩展并生成前端参考资料。

```sh
git clone --recurse-submodules https://github.com/dbc-hbin/omp-superkit.git
cd omp-superkit
bun upstream/frontend-source-pins.mjs
bun run build
omp -e .
```

要在其他项目中使用，请在该项目目录中运行 `omp -e /absolute/path/to/omp-superkit`。

**如果 `/agents` 中没有 `moonshot-task`：** 请将 Superkit 目录传给 `-e`，而不是 `index.ts`。仅加载 `index.ts`，或在 `~/.omp/agent/extensions/` 下创建指向该目录的符号链接，可能让 `/superstack` 正常运行，但 OMP 不会扫描包中的 `agents/` 目录。若不想每次都指定 `-e`，请运行 `omp plugin link /absolute/path/to/omp-superkit`，然后启动新的 OMP 会话。

在交互终端中可以这样提问。

```text
/super 修复通知重复发送的问题，并验证重试时只发送一次。
/superstack 查明重试时为什么会发送两条通知。保留代码原样。
/super-research 比较这两家服务商对重试行为的保证，并引用各自的文档。
```

## 选择工作流

| 命令 | 产出 | 由谁管理 |
| --- | --- | --- |
| `/super <任务>` | 围绕单个目标完成并验证工作 | 在交互终端中使用 OMP 的原生目标。已有目标优先，包括已暂停的目标。 |
| `/superstack [任务]` | 与请求匹配的工作方法，例如诊断故障或审查改动 | Superstack 在当前会话分支上选择 pstack/Poteto 工作流程和技能。 |
| `/super-plan <请求>` | 包含决策、实施阶段和验收方法的计划 | OMP 的终端规划模式负责只读限制、计划文件和审批。无法切换原生模式时，技能以文本返回计划。 |
| `/super-run <计划>` | 选定计划的实施和验证结果 | OMP 使用原生待办事项和任务编排跟踪进度。 |
| `/super-research <问题>` | 附出处的回答或报告，包含对主张的支持与反驳证据 | Research 在同一运行目录中管理研究日志、目标、证据和结果。 |
| `/super-graph <任务>` | 按依赖顺序执行一个阶段，并验证交接的产物 | Graph 在 `doc/super-graph/<run-id>/` 下用 `graph.json` 保存节点状态，用 `ledger.jsonl` 记录状态变更。 |

请把命令放在输入开头。以上六个命令均可省略开头的斜杠，例如 `super-plan <请求>`。单独使用 `/super` 不会自动选择专项工作流。RPC 客户端通过 OMP 的目标 API 创建和控制原生目标。

在相应命令中，Plan 默认使用 OMP 关键词 `ultrathink`，Run 使用 `orchestrate`，Research 和 Graph 使用 `workflowz`。显式指定的原生关键词优先。OMP 决定哪些关键词和工具可用，并管理权限与执行。[OMP 工作流约定](skills/super/references/omp-contract.md)

## 研究记录

研究启动后，记录保存在当前项目的 `doc/super-research/<host-session-id>/` 下。研究提纲、目标和进度日志、来源记录、主张核查及 `outcome.json` 均在同一目录中。初始化时会把开始时间写入 `outcome.json` 的 `startedAt` 字段。手动运行时如果没有宿主会话 ID，请选择唯一的运行 ID 作为目录名。[Research 工作流](skills/super-research/SKILL.md)

在开展研究的项目中，用以下命令复核各项目标的验收条件和最终结果。请替换扩展路径和实际运行 ID。

```sh
bun /absolute/path/to/omp-superkit/skills/super-research/scripts/verify-state.mjs doc/super-research/RUN_ID/goals.json --final
```

## Superstack 与专项技能

`/superstack` 会为当前分支的后续请求选择工作方法。例如，在上面的只读调查结束后，可接着说“现在修复它，并验证重试结果”来授权修改。使用 `/superstack off` 关闭。需要仅在一次请求中启用时，把关键词写在任务描述中，例如“请用 superstack 审查本次重试逻辑的改动”。

Superstack 默认关闭。要默认启用，在 OMP 的用户配置（`~/.omp/agent/config.yml`，或正在使用的 `config.yaml`）中加入以下设置。分支上已保存的选择优先。子代理继承父代理分派任务时的 Superstack 状态，包括仅对本次请求生效的设置。这不会启动 SUPER 目标，也不会改变子代理的权限。

```yaml
superstack:
  defaultEnabled: true
```

开启 Superstack 后，可以使用源自 pstack 的 38 个工作流技能，例如 `/refactor`、`/skill:trace-forensics` 和 `/skill:skill-authoring`。性能问题调查、迭代优化、方案比较和 PR 验证分别可通过 `/skill:perf-issue`、`/skill:hillclimb`、`/skill:compare-approaches` 和 `/skill:verify-pull-requests` 直接调用。

即使 Superstack 已关闭，这些技能仍会出现在 OMP 的斜杠命令建议和 `skill://` 补全候选项中。你仍可直接读取技能文件，但要通过命令或别名运行技能，请先用 `/superstack` 在当前分支上启用 Superstack。

24 项决策原则是按需读取的参考文档，不是命令。TypeScript 规则和基准检查分别由 Programming 和 Debugging 的参考文档维护。目录将每个原始名称映射到当前位置。[pstack 技能目录](skills/superstack/references/pstack-catalog.md) · [Poteto 工作流程与来源](skills/superstack/ATTRIBUTION.md)

入口已列出决策条件，无需先读目录。只读适用的流程，复用对话中已有的最新全文。按用户要求的格式说明影响决策的原则及相应选择，不必列出读过的技能。

以下专项技能可独立使用。

- 用 `/debugging` 排查缺陷，`/skill:programming` 实现改动，`/review-work` 审查结果。
- 用 `/frontend` 构建或调整界面，用 `/visual-qa` 检查实际渲染效果。设计以需求、真实内容和现有设计系统为依据。[设计指南](skills/frontend/references/design/anti-slop.md)
- 在功能实现、行为/契约变更及跨模块重构之前，Superstack 会指示模型先阅读 `spec-driven-development`；常规修复、机械编辑和只读工作不适用。`/skill:spec-driven-development` 无需 Superstack 即可直接运行。它保持改动小、保留现有行为并对照请求检查结果，不要求单独的计划或生成的规格。
- 浏览器交互用 `/web-browser`，数据分析用 `/data-scientist`，有明确衡量标准的高难度工程目标用 `/skill:moonshot`。[技能目录](skills/)

## 运行控制

| 命令或选项 | 作用 |
| --- | --- |
| `/stop-continuation` 和 `/resume-continuation` | 停止自动继续，或显式恢复满足条件的 SUPER 工作。在终端中，也可以暂停和恢复本会话通过 `/super` 启动的原生目标。 |
| `--super-disabled` | 禁用 SUPER 激活以及交互终端中自动进入原生目标的行为。 |
| `--super-workflows-disabled` | 禁用工作流自动选择和 Superstack 路由。 |
| `--super-continuation-disabled` | 禁用 Superkit 提供的自动继续功能。OMP 自行管理原生目标模式。 |

Superkit 为支持的主会话和子会话提供模型专用提示词。会话期间，模型选择器中含有 `gpt` 时使用 `apply_patch` 编辑，其他选择器使用 `replace`。可用工具、编辑限制和审批仍由 OMP 管理。[模型配置](prompts/models/)

使用 [Agent evals](skills/agent-evals/SKILL.md) 进行评估，使用 [Hillclimb](skills/hillclimb/SKILL.md) 迭代优化。Superkit 不会更改 OMP 的 `ratchet.enabled` 设置。仅在明确要求使用 Ratchet 时才进入其审批流程。

## 更新与开发

如果通过 Git 安装，请在 OMP 的交互式主会话中运行 `/superkit-update`。无需运行 `bun link`。如果 Git 跟踪的文件有改动，更新会停止。核对 OMP 加载的 Superkit 工作副本路径和最新稳定版本号后，确认更新。命令会检出发布标签，进入分离头指针状态（detached HEAD），并重新生成前端参考资料。完成后重启 OMP。

如果通过 ZIP 安装，请改为下载[最新发布的 ZIP 包](https://github.com/dbc-hbin/omp-superkit/releases/latest)。

如需手动更新，请先更新 Git 工作副本，再运行以下命令获取固定版本的前端源文件并重新生成参考资料。完成后重启 OMP。

[前端上游工作流](.github/workflows/frontend-upstreams.yml)每天检查各上游的默认分支。只有参考资料构建和相关测试通过后，才会提交更新。本地构建使用已记录的提交，不访问远程仓库。

```sh
git submodule update --init --recursive
bun upstream/frontend-source-pins.mjs
bun run build
```

在仓库根目录安装开发依赖，然后运行本地检查和 OMP 集成测试。

```sh
bun install
bun run check
bun run test:host
```

`check` 检查测试代码的规范、执行 TypeScript 类型检查并运行 Bun 测试。`test:host` 下载适用于 macOS、Linux 或 Windows（arm64 或 x64）的 OMP 最新稳定版，验证 SHA-256 后运行集成测试。在 Windows 上，Go 规则测试使用 Git for Windows 的 Bash 运行检查脚本。交互终端也可以提示 Superkit 的新版本。如需关闭版本检查，请使用 `--offline` 或将 `startup.checkUpdate` 设为 `false`。

## 许可证

Superkit 的原创代码和文档采用 [MIT 许可证](LICENSE)。第三方材料仍适用各自的许可证和归属说明。
