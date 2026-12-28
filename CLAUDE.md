@AGENTS.md

## 本机本地开发环境（Windows）

- PostgreSQL 17 免安装版：`E:\tools\pgsql`，数据目录 `E:\tools\pgdata`，监听 `127.0.0.1:5432`，本地 trust 认证。
  - 开发库：`myhot`；测试库：`myhot_test`（`.env` 里的 `DATABASE_URL=postgres://postgres@127.0.0.1:5432/myhot`）。
  - 手动启动/停止：`/e/tools/pgsql/bin/pg_ctl.exe -D E:/tools/pgdata -l E:/tools/pgdata/server.log -o "-p 5432 -h 127.0.0.1" start`
    与 `.../pg_ctl.exe -D E:/tools/pgdata stop`。
- 一键启动/停止（PostgreSQL + API 3001 + Web 3000 + worker）：`bash /e/tools/dev-start.sh` / `bash /e/tools/dev-stop.sh`。
  - 日志在 `C:\Users\xj\AppData\Local\Temp\{api,web,worker}.log`（Git Bash 下 `/tmp/*.log`）。
  - 网页 <http://localhost:3000>，API <http://127.0.0.1:3001>。
- 运行测试：`DATABASE_URL=postgres://postgres@127.0.0.1:5432/myhot_test npm test`。
- 详细说明见 `E:\tools\README-local-dev.md`。Node 位于 `D:\node.js`（v24.16.0）。
