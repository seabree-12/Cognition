# 02　工程结构
新项目默认使用 Node.js LTS、npm、Vite、React、TypeScript、Mermaid、Markdown 解析器与 YAML 解析器。已有兼容工程可沿用。安装相互兼容的版本并提交锁文件。优先单仓库、单应用。应用代码尚待创建。

## 目标目录
~~~text
zhiye/
  AGENTS.md
  README.md
  docs/                      需求、约定与验收
  content/                   可独立备份的原始资料
    subjects/<学科ID>/index.md
    paths/<学科ID>/<路线短名>.md
    notes/<学科ID>/<文件名>.md
    notes/shared/<文件名>.md
    assets/<笔记ID>/           本地配图，按需创建
    inbox/                   未归类片段，不进入站点
  scripts/                   扫描内容、校验和构建索引
  src/
    content/                 类型、解析、链接与查询
    pages/                   学习入口、笔记、图解索引
    components/              导航、阅读器、图查看器
    styles/                  排版、主题与响应式布局
  tests/fixtures/            负面案例独立存放
  index.html
  package.json
  package-lock.json
  tsconfig.json
  vite.config.ts
  dist/                      构建输出，禁止手改
~~~
先创建实际要用的模块即可。新学科通过文件发现，禁止在组件里硬编码学科、示例标题、图数或路线数。

## 数据流
1. 在 Node 侧扫描三个内容目录。解析前置信息与正文，依据 Markdown 语法树提取笔记链接和图块，排除行内代码、代码示例。开发服务监听增删改名，重新生成内存索引并刷新。生产构建和校验命令共用同一解析逻辑。
2. 建立 subjects、paths、notes、diagrams 四种索引，派生按学科、按路线的查询、反向链接及搜索文本。无需维护第二份手写总目录。只收录明确使用的本地资源，拒绝越出 assets 的路径。禁止把仓库根、草稿或密钥目录当静态目录。
3. 前端使用哈希路由。示例为 #/、#/diagrams?subject=engineering、#/note/feedback?path=learning-practice&figure=loop。解析并校验参数。跨路线跳转时只有目标在当前路线内才沿用路线。无效路径可退回笔记或首页，给出提示。
4. 浏览器用本地打包的 Mermaid 渲染。只为接近视口的图生成 SVG，长列表分批加载。每个渲染实例使用唯一 DOM ID，同一张图在正文与弹窗中不冲突。图注和可访问名称始终存在。通过渲染后的节点标识关联解释，禁止在图源码里注入点击脚本。
5. Markdown 禁用原始 HTML，Mermaid 开启严格安全模式并限制外部配置，拒绝脚本链接和远程资源自动加载。对 SVG 输出做安全处理。仅在回环地址启动开发或预览服务，注意检查开发服务器文件访问范围。

## 命令契约
| 命令 | 结果 |
|---|---|
| npm ci | 锁文件就绪后可重复安装 |
| npm run dev | 本地浏览、内容变更后自动更新 |
| npm run check:content | 报告出错文件、字段、关联目标，严重错误返回非零 |
| npm test | 非交互运行解析、筛选、路线、链接和图解测试 |
| npm run build | 校验内容、类型检查、生成静态 dist |
| npm run preview | 本地查看生产构建 |

加入 .gitignore 排除 node_modules、dist、缓存、临时索引与密钥。保留原始笔记和锁文件。不得要求用户每次学习都启动后端或配置 API。
