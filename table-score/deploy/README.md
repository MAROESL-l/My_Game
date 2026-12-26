# 部署文件说明

这个目录放的是把 `table-score`(同桌记分)部署到服务器用的配置模板,三选一:

| 文件 | 用途 |
| --- | --- |
| `table-score.service` | systemd 服务文件,让程序开机自启、崩溃自动重启。适合大多数 Linux 服务器。 |
| `ecosystem.config.cjs` | PM2 进程管理配置,效果类似 systemd,但不需要 root 权限配置系统服务。 |
| `Caddyfile.example` | 反向代理示例,用来挂域名并自动签发 HTTPS 证书。可选,只有打算用域名公开访问时才需要。 |

## 最小部署步骤

1. 确认服务器已安装 **Node.js 24 或更高版本**(`node -v`),因为 `server.mjs` 用到的 `node:sqlite` 需要这个版本。
2. 把整个 `table-score` 目录(包含 `dist/`、`*.mjs`、这个 `deploy/` 文件夹)上传到服务器,比如 `/opt/table-score`。
3. 选 `table-score.service` 或 `ecosystem.config.cjs` 其中一种方式,把里面标了 `TODO` 的路径改成服务器上的实际路径,然后按文件里的注释启动。
4. 如果要用域名和 HTTPS 访问,再配置 `Caddyfile.example`(或换成 Nginx 也可以,原理一样:反代到 `127.0.0.1:4187`)。
5. `ROOM_DB` 环境变量指向的 SQLite 文件就是全部的房间数据,记得定期备份这个文件。

## 重要提醒

项目的开发任务文档里写明,当前版本只做了本地开发阶段的功能,**还没有实现正式账号的登录鉴权会话、CSRF 防护、强制 HTTPS 等正式上线所需的安全措施**。如果这次部署是要向公网开放(而不是仅限内网/个人测试),建议先确认这些安全项是否已经补齐,避免真实数据被盗用。
