# 知页 · 多学科学习笔记

用本地 Markdown 保存知识、路线和图解的只读阅读器。基于 React、TypeScript、Vite 和本地 Mermaid，无须账户、数据库或大模型密钥。

## 启动

需要 Node.js 22 或更高版本（本次验证为 Node.js 24）。在项目目录运行：

```sh
npm ci
npm run dev
```

开发服务仅监听回环地址，终端显示本机访问地址。修改 `content/` 后自动重新校验并刷新。生产版运行 `npm run build`，然后 `npm run preview`。停止服务按 Ctrl+C。云环境中的回环地址不能直接当作个人电脑上的地址；需要查看云端页面时另行配置 Cloud 预览，不自动部署。

`.npmrc` 将 npm 缓存设在 `/workspace/.cache/zhiye-npm`，适配当前云环境的写入权限。在其他机器可用 `npm ci --cache .cache/npm` 覆盖缓存位置。

## 已实现

- 按学科展示路线、独立完成进度、当前笔记及下次问题；浏览不会修改学习进度。
- Markdown 阅读、路线前后篇、独立笔记访问、标题/别名/正文/图名搜索、反向链接。
- 哈希地址保留笔记、路线与图锚点；不合法路线退回独立阅读。
- 图解索引、学科筛选、分批加载、接近视口时渲染；独立缩放、复位、展开拖动、Esc 关闭并恢复焦点。
- flowchart 节点解释，同时提供可键盘操作的等价按钮；单图失败显示原因与源码。
- 390px 手机目录与 1440px 桌面布局。
- Node 侧统一解析、内容校验、生成内存索引；只打包使用到的本地配图（PNG/JPEG/WebP/GIF），拒绝远程图片与越界资源。
- 禁用原始 HTML、严格 Mermaid、安全清理 SVG；无外部渲染服务或遥测。`inbox/` 不进入索引与构建内容。

原始示例保持不变：2 门学科、2 条路线、3 篇笔记、4 张图。学习方法为 0/2，控制工程为 1/2；这些进度仅是启动包演示。

## 开第三门学科

无需修改前端。在 `content/` 新建下面三个文件（完整格式见 [内容规范](docs/03-content.md)）：

`subjects/economics/index.md`：

```markdown
---
id: economics
title: 经济学
---
从价格与供需开始。
```

`notes/economics/prices.md`：

```markdown
---
id: prices
title: 价格如何形成
subjects: [economics]
---
价格变化可以关联 [[feedback]]，具体机制需要另行分析。
```

`paths/economics/prices.md`：

```markdown
---
id: economics-prices
title: 价格如何形成
subject: economics
steps: [prices]
done: []
current: prices
next_question: 供给变化会怎样影响价格？
---
```

运行 `npm run check:content`，开发服务会自动发现。每篇笔记的 ID 唯一且保持稳定，允许不同 ID 使用相同标题。多个学科共同使用的笔记存于 `notes/shared/`。进度只写各自路线文件。

## 验证

| 命令 | 验证内容 |
| --- | --- |
| `npm ci` | 使用锁文件重复安装 |
| `npm run check:content` | YAML、ID、目录、学科归属、进度、链接、图锚与资源安全 |
| `npm test` | 12 项自动化测试，包含第三学科、同名笔记、独立进度、负面夹具、inbox 排除 |
| `npm run build` | 内容校验、TypeScript 检查、生产构建 |
| `npm run test:e2e` | 3 项 Chromium 测试，390px/1440px 阅读、图操作、深链接刷新、搜索、筛选及外部请求检查 |
| `npm run test:stress` | 临时副本中生成 50 张有效图和 1 张错误图，验证懒渲染、末尾图、重复展开、错误降级、内容热更新 |

浏览器测试默认使用 `/usr/bin/chromium`；其他位置设置 `CHROMIUM_PATH`。压力测试只操作临时副本，结束后删除。测试截图保存在忽略目录 `.cache/screenshots/`。本次上述检查均已实际通过；大量图解首屏仅渲染附近 2–3 张（取决于当前布局）。

尚未验证 Safari、Firefox、实体手机触摸操作或全新云实例恢复。Mermaid 支持多种图类型，生产构建有大分块提示，后续可继续拆包优化。应用不会自动同步、上传或在线编辑笔记；没有部署或发布。

## 项目导航

- `src/`：阅读界面、图查看器与响应式样式。
- `scripts/content.mjs`：内容解析、校验、索引和查询。
- `tests/`：内容与浏览器测试，负面夹具独立存放。
- `content/`：原始笔记、学科和路线，建议独立备份。
- [产品范围](docs/01-product.md) · [工程结构](docs/02-architecture.md) · [内容规范](docs/03-content.md) · [验收](docs/04-acceptance.md) · [日常学习](docs/05-workflow.md)
