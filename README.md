<p align="center">
  <img src="site/brand/logo.svg" alt="HotNews" width="400">
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-2f4f4e?style=flat-square" alt="MIT License"></a>
  <img src="https://img.shields.io/badge/Node.js-24-2f4f4e?style=flat-square&logo=nodedotjs&logoColor=white" alt="Node.js 24">
  <img src="https://img.shields.io/badge/PostgreSQL-17-2f4f4e?style=flat-square&logo=postgresql&logoColor=white" alt="PostgreSQL 17">
  <img src="https://img.shields.io/badge/Docker-Compose-2f4f4e?style=flat-square&logo=docker&logoColor=white" alt="Docker Compose">
</p>

<p align="center">
  <b>互联网行业热点站：替你盯着信源，挑出值得看的，每天出一份日报。</b><br>
  采集、精选、聚簇、热点、日报周报月报，再加一个每周的 GitHub 热点项目榜。
</p>

<p align="center">
  <a href="#部署方法与要点">部署</a> ·
  <a href="docs/customize.md">改成你的行业</a> ·
  <a href="#它是怎么工作的">它是怎么工作的</a> ·
  <a href="#文档">文档</a>
</p>

<br>

## 这是什么

HotNews 是一个互联网行业热点站。它每天从一批互联网信源里收资料，用大模型先筛一遍、再独立打两次分，挑出真正值得看的，写成中文标题和摘要；把不同来源说的同一件事聚成一个事件，按有多少人在说排出热点；每天早上 8 点出一份日报，每周一 10 点出周报，每月 1 日 10 点半出月报。

这个仓库是它的全部代码和配置：网站、后台、精选流程、聚簇和热度算法，**所有提示词的原文和入选门槛**，都在这里。框架来自 [AIHOT](https://github.com/KKKKhazix/AIHOT)，按 [把它改成你的行业](docs/customize.md) 换过站名、品牌、分类、主题、信源和提示词，并加了一个 GitHub 周榜模块。

| | |
|---|---|
| **分类** | 大模型与AI应用、算力与芯片、数码与消费电子、社交与内容社区、互联网与平台动态、安全与数据合规、CS2热点资讯 |
| **主题** | 76 个主题页：公司 49 个、方向 19 个、内容形态 8 个 |
| **信源** | 50 个：45 个 RSS、5 个网页列表；官方一手（T1）11 个、媒体与个人（T2）39 个 |

## 它是怎么工作的

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/how-dark.png">
  <img src="docs/assets/how-light.png" alt="六步：采集、预筛、两次评分、写作、聚簇、热点与成刊" width="100%">
</picture>

一条资料从信源进来，先判重，再预筛；可能重要的独立打两次分，写好中文标题和摘要，和别的报道聚成事件，算进热度。分数过了门槛、又不是精选里已有新闻的重复，才进精选；日报按规则编出当天要闻，周报、月报再从日报里汇编。每一步的提示词都在 [`industry/prompts/`](industry/prompts/)，改标准不用改代码。详见 [精选与校准](docs/selection.md)。

### 聚簇与热点

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/cluster-dark.png">
  <img src="docs/assets/cluster-light.png" alt="五个来源的报道聚成一个事件，事件进入当前热点榜" width="100%">
</picture>

同一件事，官网发一篇、媒体转十篇、X 上吵一天，读者只需要看到一次。HotNews 把它们聚成一个**事件**：先用标题摘要的向量（没配向量服务时比文字重合度）在最近两周里找候选，再让模型判断是同一件事、后续进展，还是两件事；拿不准的合并，写入前再让模型复核一遍（复核可以单独换一家模型，设 `GROUP_REVIEW_MODEL`）。

**热度**按事件算，不按文章算：48 小时内，每个独立来源只算一次，24 小时减半。重复抓取不会多算，一家媒体发十篇也只算一次，所以排在前面的，是真正有很多人在说的事。

## 你会得到什么

| | |
|---|---|
| **六种信源** | 框架支持 RSS、网页列表、JSON 接口、X 账号、由外部采集工具推送的微信公众号，以及你自己脚本推送进来的其他内容。信源分三级（官方一手、官方账号与准官方、媒体与个人），各级入选门槛不同。定时抓取的信源按产出自动调整频率。本仓库已配置的 50 个信源用的是 RSS 和网页列表 |
| **精选** | 预筛，同一份评分标准独立打两次分，再按信源分级的门槛决定入选；同一条新闻只占一条，换个说法的重复不进。提示词和门槛全部公开，全部可以改；用你自己标注的样本在 SelectBench 里校准 |
| **写作** | 中文标题、答案先行的摘要、推荐理由，外文全文翻译；分类、标签和新闻事实单独抽取；防止模型把原文没提到的公司写进标题 |
| **聚簇** | 不同来源报道的同一件事聚成一个事件，后续进展挂在同一个事件下，事件页有综述；进展和报道时间线可一起切换“最新在前”或“最早在前”；人工改过的归属不会被覆盖 |
| **热点** | 按事件算热度：独立来源越多越靠前，X 上的讨论也算进来；和 6 小时前比，涨得快的标上升，新出现的标“新” |
| **日报、周报、月报** | 每天 08:00 出日报，按规则编出当天要闻：一件事一条，报过的事只在有新进展时跟进，不调模型。每周一 10:00 出周报、每月 1 日 10:30 出月报，从日报里汇编，模型只写总述和栏目导读。几点出刊在 `site/site.ts` 的 `EDITION_TIMES` 里改 |
| **GitHub 周榜** | 每周一 08:20 抓 GitHub Trending 周榜的 Top 10（取不到时改用 GitHub Search API），用模型按项目 README 写两三句中文介绍，保留每周的快照。点击项目名可查看完整 README（优先中文版，其次英文版）。从侧栏“发现”和手机底栏“周榜”进入 |
| **管理员登录** | 站主本人通过 `.env` 配置的账号登录后，可在未开放 `site_fulltext` 的信源文章页看到完整正文；未登录访客只看到摘要与原文链接。入口在“我的 → 管理员登录”或 `/private-login` |
| **主题与搜索** | 公司、方向、内容形态三类主题页；标题摘要搜索和全文相关搜索 |
| **阅读设置** | 深浅色外观、网站默认字体或浏览器默认字体；收藏和阅读设置只保存在本机，可以导出、导入备份 |
| **给 Agent 用** | RSS（精选、全部、全文、日报、周报、月报）、公开 API、MCP、Agent Markdown、`llms.txt`，同一份内容给人看也给 Agent 用 |
| **后台** | 信源管理与试抓、内容诊断与人工评分更正、精选评测、每一步单独换模型、付费服务的预算熔断、运行记录与告警 |

## 部署方法与要点

推荐用 Docker Compose 部署，需要 [Docker](https://docs.docker.com/get-started/get-docker/)（带 Compose）、[Node.js 24](https://nodejs.org/en/download)（仅生成 `.env` 时用到）和一个 OpenAI 兼容的模型 API Key（DeepSeek、千问、智谱都可以）。云服务器建议至少 2 核、4 GB 内存，构建镜像时要用到。

### 1. 准备配置

```bash
git clone https://github.com/xjwukk/HotNews.git hotnews
cd hotnews
node scripts/init-env.ts --llm-key <你的模型 API Key>
```

`init-env.ts` 会生成 `.env` 并填好随机密钥，默认按 DeepSeek 配置。用千问、智谱等别家时，照 `.env.example` 里的例子改 `.env` 的 `LLM_BASE_URL`、`LLM_MODEL` 和 `LLM_EXTRA_JSON`；用推理模型（先想再答）时，还要设 `LLM_REASONING_TOKENS` 给推理留出输出额度。机器上没有 Node 时，把 `.env.example` 复制成 `.env`，手动填写 `SESSION_SECRET`、`IMG_PROXY_SIGN_SECRET`、`POSTGRES_PASSWORD`（各用 `openssl rand -hex 32` 生成）和 `LLM_API_KEY`。

部署前重点检查这些配置：

| 配置 | 说明 |
|---|---|
| `SITE_URL` | 读者实际访问的地址，例如 `http://服务器IP:3000` 或 `https://example.com`。RSS、站点地图、分享图、MCP 和 Agent Markdown 里的绝对链接都用它，不会随浏览器访问的地址自动改变。 |
| `LLM_*` | 模型服务地址、Key 和默认模型；某一步要单独换模型时，用 `.env.example` 里列出的对应变量，例如周榜项目介绍用 `GITHUB_WEEKLY_INTRO_MODEL`。 |
| `GITHUB_TOKEN` | 选填。GitHub 周榜读取仓库内容、生成项目介绍时用，配置后 GitHub API 配额更高。 |
| `PRIVATE_READER_USERNAME`、`PRIVATE_READER_PASSWORD_HASH`、`PRIVATE_READER_SESSION_SECRET` | 个人管理员登录配置。登录后可在未开放 `site_fulltext` 的信源文章页查看完整正文，访客只看到摘要和原文链接。密码哈希用 `node scripts/private-reader-hash.ts '你的密码'` 生成，会话密钥至少 16 位。入口在“我的 → 管理员登录”或 `/private-login`。 |
| `COLLECT_ENABLED`、`MODEL_CALLS_ENABLED` | 采集和模型调用的安全阀，只有写成小写 `true` 才开启；只调试页面时设为 `false`。周榜定时刷新依赖采集开关，周榜项目介绍生成依赖模型调用开关。 |
| 推送开关 | `FEISHU_*_ENABLED`、`DINGTALK_CONTENT_PUSH_ENABLED`、`INDEXNOW_SUBMIT_ENABLED`、`BAIDU_PUSH_ENABLED` 默认关闭，按需开启。 |
| 中国大陆服务器 | 海外信源抓不到或很慢时设置 `EGRESS_PROXY_URL`；构建时可用 `docker compose build --build-arg NPM_REGISTRY=https://registry.npmmirror.com` 走国内 npm 镜像，并在 `site/site.ts` 填好 ICP 备案号。 |

### 2. 启动

```bash
docker compose up -d --build
```

打开 `http://服务器地址:3000`。`docker compose` 会启动四个容器：`db`（PostgreSQL 17）、`setup`（每次启动先执行数据库迁移和种子数据，然后退出）、`api`（网页 SSR、API、RSS 和 MCP，监听 3000 端口）、`worker`（抓取、模型处理、定时任务）。

第一次启动会导入 `industry/sources.json` 里的信源，一两分钟后开始出现内容；第一次导入的一百多条资料大约半小时处理完。`industry/sources.json` 是本站私有配置，不随 Git 仓库发布：部署前需要在本地或服务器上按 `docs/customize.md` 准备好该文件，否则站点会以空信源启动。信源和日常运营通过 `industry/sources.json` 及 `packages/backend/src/admin/` 下的后端运维函数脚本管理。

数据都在 Docker 卷里：`db`（数据库）、`data`（上传文件、图片缓存、本地备份）、`caddy`（证书）。`docker compose down` 不会删除它们，`docker compose down -v` 会。

### 3. 域名与 HTTPS

先把域名解析到服务器，然后在 `.env` 里设置：

```dotenv
SITE_URL=https://example.com
SITE_DOMAIN=example.com
PORT=127.0.0.1:3000
```

再启动带 HTTPS 的 Caddy，它会自动申请和续期证书：

```bash
docker compose --profile https up -d --build
```

已经有 Nginx 时，不用 Caddy，把站点反向代理到 `http://127.0.0.1:3000`，传递 `X-Forwarded-For`、`X-Forwarded-Proto` 和 `X-Real-IP`。前面的 Nginx/CDN 要遵循应用返回的 `Cache-Control` 期限，不要延长缓存期，也不要在到期后缓存旧内容；MCP 额外域名用 `MCP_ALLOWED_HOSTS` 配置。

### 4. 更新与运维

更新前先备份数据库（可配置 `DB_BACKUP_STORE_*` 每天自动备份到 S3 兼容存储，或手动 `pg_dump`）。然后按“构建、停止、迁移、启动”的顺序更新：

```bash
git pull
docker compose build
docker compose stop api worker
docker compose run --rm setup
docker compose up -d
```

`setup` 会按文件名顺序执行新迁移和种子数据；迁移失败时先查看错误，不要跳过迁移或修改迁移账本。使用 HTTPS 的站点继续保留 `--profile https`。查看日志：

```bash
docker compose logs -f --tail 100 api worker
```

通知目的地、备份恢复、费用控制等完整说明见 [部署文档](docs/deploy.md)。

### 不用 Docker

Linux、macOS（Windows 用 WSL2）也可以直接运行，需要 Node.js 24 和 PostgreSQL 16 或 17：

```bash
npm ci
node scripts/init-env.ts --llm-key <你的模型 API Key>
createdb myhot
```

在 `.env` 加上 `DATABASE_URL=postgres://你的用户名@127.0.0.1:5432/myhot`，然后：

```bash
node --env-file=.env scripts/migrate.ts
node --env-file=.env scripts/seed.ts
npm run build -w @aihot/web

NODE_ENV=production API_PORT=3000 node --env-file=.env apps/api/src/main.ts
NODE_ENV=production node --env-file=.env apps/worker/src/main.ts
```

两个进程都要带 `NODE_ENV=production`，生产环境用 systemd 或 pm2 守护；停止 worker 时给足 515 秒（systemd 的 `TimeoutStopSec=515`、`KillMode=mixed`），让进行中的付费调用和备份收尾。开发时用带热更新的 `npm run dev:api`、`npm run dev:worker`、`npm run dev:web`。详细步骤见 [不用 Docker](docs/deploy.md#不用-docker)。

站点跑起来后，打开 `/agent` 可以复制 MCP、RSS 或 API 的接入方式；只能读网页的 Agent 从 `/api/v1/agent` 开始；接口说明在 `/openapi-v1.json`。

改了代码，至少跑这几条检查：

```bash
npm run typecheck
DATABASE_URL=postgres://127.0.0.1:5432/hotnews_test npm test   # 库名以 _test 或 _ci 结尾，没有会自动建好并迁移
npm run build -w @aihot/web && npm run test:web
node scripts/smoke.ts --base http://localhost:3000             # 站点跑起来以后
```

## 把它改成你的行业

最省事的办法：打开你的 Agent（Claude Code、Codex 都可以），把这个仓库交给它，然后说：

```text
请读 AGENTS.md 和 docs/customize.md，把这个站改成「XX 行业」的热点站。
我关心的是：……（写你想盯的信源、你觉得什么消息重要、什么不重要，越具体越好）。
改完帮我跑 npm run typecheck、npm test 和 node scripts/smoke.ts，并告诉我还需要我自己决定哪些事。
```

要改的东西几乎都在 [`site/`](site/) 和 [`industry/`](industry/) 这两个文件夹里，代码基本不用动：

| 文件 | 改什么 |
|---|---|
| `site/site.ts` | 站名、行业词、出刊时间、首页文案、关于页、条目与日报周报月报上的说法、公开接口的分类 |
| `industry/taxonomy.ts`、`industry/topics.json` | 分类、标签、主题 |
| `industry/sources.json` | 首次启动时导入的信源（私有配置，不提交到 Git） |
| `industry/prompts/` | 精选标准和写作要求。**你的行业 KnowHow，就写在这里** |
| `industry/selection.ts` | 入选门槛 |
| `site/models.ts` | 每一步默认用哪个模型（不改也行：都用 `.env` 里配的那一个） |
| `site/brand/`、`site/pages/`、`site/public/`、`site/changelog.json` | 图标与 Logo，使用规则和隐私说明，`robots.txt` 这类发布在网站根目录的文件，更新日志 |
| `modules/` | 框架里没有、只有你的站要的功能，做成模块放在这里，见 [架构](docs/architecture.md#模块) 的“模块” |

最值得花时间的是评分标准（`industry/prompts/selection-score.md`）和门槛：拿一两百条你自己标注过的资料，用 `scripts/eval-selection.ts` 跑一遍，看它选得准不准，再回去改。怎么做写在 [精选与校准](docs/selection.md) 里。

## 文档

| 文档 | 内容 |
|---|---|
| [把它改成你的行业](docs/customize.md) | 站名、分类、主题、信源、提示词、门槛、模型、品牌，一步一步来 |
| [信源](docs/sources.md) | 六种信源怎么配，分级和全文，抓取频率，旧文和存档，固定起点 `publishedAfter`，外部推送接口 |
| [精选与校准](docs/selection.md) | 一条资料怎么变成精选、怎么编进日报周报月报，怎么用自己的样本校准 |
| [事件归组与关系评测](docs/grouping.md) | 事件关系怎么判断，怎么用自己标注的成对样本评测 |
| [综述评测](docs/story-digest-evaluation.md) | 改事件综述提示词前，怎么在同一批事件上并排比较 |
| [部署](docs/deploy.md) | Docker、域名和 HTTPS、中国大陆、更新、备份、花多少钱，不用 Docker 时在 Linux、macOS（Windows 用 WSL2）上怎么跑 |
| [架构](docs/architecture.md) | 三个进程、几条不变的规则、目录、模块、数据库迁移、对外出口、测试 |

技术栈：Node.js 24 · TypeScript · React Router（服务端渲染）· Fastify · PostgreSQL · pg-boss · Tailwind CSS · Docker Compose。

## 交流与贡献

发现 Bug 或有明确的功能建议，可以 [提交 Issue](https://github.com/xjwukk/HotNews/issues/new/choose)。准备改代码前，先看 [贡献说明](CONTRIBUTING.md)；安全漏洞请走 [私密报告入口](SECURITY.md)。

## 致谢

本项目基于 [AIHOT](https://github.com/KKKKhazix/AIHOT) 框架二次开发：采集、精选、聚簇、热点和成刊的整套流程都来自它。

## 许可

代码使用 [MIT 许可证](LICENSE)。AIHOT 的名字和 Logo 不在许可范围内。字体有自己的许可，见 [NOTICE](NOTICE)。
