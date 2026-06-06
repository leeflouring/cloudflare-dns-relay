# DNS Relay

[English](./README.md) | [简体中文](./README.zh-CN.md)

DNS Relay 是一个私有、轻量的 Cloudflare DNS 管理界面。它用于减少修改
DNS 时反复打开 Cloudflare 控制台、登录、选择域名和进入 DNS 页面所需的
操作，同时尽量缩小凭据和误操作风险。

## 功能

- 使用最小权限的 Cloudflare API Token 连接。
- Token 保存在当前浏览器中，刷新或再次打开时自动连接。
- 可通过“断开并清除”显式移除保存的 Token。
- 列出 Token 可访问的区域。
- 查看、新增、编辑和删除 A、AAAA、CNAME、TXT、MX、CAA 记录。
- 按名称、内容和记录类型搜索或筛选。
- 每次写操作前下载一份带时间戳的最新 DNS JSON 快照。
- 应用可复用模板前预览实际变更。
- 将模板记录分类为不变、新增、冲突和非法。
- 对冲突记录逐条选择保留、替换或并行新增。
- 创建、编辑、复制和删除保存在当前浏览器中的自定义模板。
- 前端静态资源和 Hono API 代理统一部署到一个 Cloudflare Worker。

## 与类似项目的对比

以下对比重点关注 DNS 管理能力，依据各项目截至 2026 年 6 月 6 日公开
文档中明确说明的功能。“未说明”表示其 README 或产品说明没有写明该能力，
不代表该项目绝对无法实现。

| 项目 | DNS 管理定位 | 公开文档中的记录管理能力 | 凭据方式 | 部署方式 | 模板与变更预览 | 写入前快照 |
| --- | --- | --- | --- | --- | --- | --- |
| **DNS Relay** | 强调操作速度与写入安全的手动 DNS 管理 | 区域列表、搜索筛选、A/AAAA/CNAME/TXT/MX/CAA 增删改查 | Token 保存在当前站点的浏览器 localStorage，直到用户显式清除 | 单个 Cloudflare Worker，无数据库、无需 Docker | 本地模板、变量、四类差异状态、逐条冲突决策 | 每次写入前强制生成 |
| [Dashflare](https://github.com/SukkaW/dashflare) | 功能较广的非官方 Cloudflare 控制台 | 区域、搜索筛选、DNS 增删改查，支持更多记录类型 | 使用 Cloudflare API；README 未说明会话存储方式 | Web 应用构建 | 未说明 | 未说明 |
| [CFMan-UI](https://github.com/morkid/cfmanui) | 简单的 Cloudflare DNS 管理站点 | 区域、A/AAAA/CNAME/TXT/MX 增删改查、缓存清理 | Token 写入 `.env.local` 或 Docker 环境变量 | Yarn 或 Docker | 未说明 | 未说明 |
| [单文件 Cloudflare DNS UI](https://gist.github.com/pabloko/2914470a8957c125e838bea1d330d2e8) | 单文件 DNS UI 与 API 代理 | 枚举区域、新增和编辑记录、清理缓存 | 本地 Node.js 反向代理使用 API Token | 单个 Node.js 文件 | 未说明 | 未说明 |
| [Cloudflare DDNS UI](https://hub.docker.com/r/martijnf/cloudflare-ddns-ui) | 动态 DNS 和公网 IP 同步 | 自动更新，同时提供手动创建、删除和管理记录 | Token 随应用配置持久化 | Docker 或 Kubernetes，并挂载配置与日志目录 | 未说明 | 未说明 |
| [DockFlare](https://github.com/ChrispyBacon-dev/DockFlare) | Docker、Tunnel、Access、入口和 DNS 自动化控制平面 | 声明式 DNS 自动化、手动规则、高级 DNS 与 DKIM | 持久化并加密的平台配置 | Docker Compose 及多个配套服务 | 状态协调以及更广泛的备份恢复流程 | 不是逐次写入前下载浏览器快照的模式 |

### DNS Relay 的定位

这些项目分别适合不同场景：

- **Dashflare** 更适合需要更多 DNS 记录类型，以及更广 Cloudflare 控制台
  功能的用户。
- **CFMan-UI** 和 **单文件 UI** 更适合重视极简自托管，但不要求临时凭据、
  模板和写入保护的场景。
- **Cloudflare DDNS UI** 主要解决公网 IP 变化时自动同步 DNS 的问题。
- **DockFlare** 更适合 Docker 和 Cloudflare Tunnel 自动编排，但它是一个
  明显更大的控制平面。

DNS Relay 刻意保持较小范围：常用 DNS 增删改查、浏览器本地凭据、每次写入前的
恢复快照，以及经过差异预览的模板应用。

## 安全模型

本项目面向私有、自托管、单用户场景。

- 浏览器通过同源请求头 `X-Cloudflare-Api-Token` 将 Token 发送给 Worker。
- 首次连接成功后，Token 会写入当前站点的 localStorage，以便下次自动连接。
- Token 不会进入 Worker 存储、数据库、KV、日志、URL、分析服务、模板或快照。
- 能访问浏览器配置文件的人或被入侵的同源脚本可能读取保存的 Token。应使用
  可信设备、Cloudflare Access 和最小权限 Token。
- 自定义 DNS 模板存放在 localStorage 中，模板内不得保存 Token 等秘密。
- 生产部署必须使用 Cloudflare Access 保护。
- 项目不实现自己的账户、密码、长期凭据存储或自动回滚。

更多操作要求见 [SECURITY.md](./SECURITY.md)。

## 创建 API Token

前往 [Cloudflare API Tokens 页面](https://dash.cloudflare.com/profile/api-tokens)
创建 Token，并只授权该工具需要管理的区域。

建议的区域权限：

- `Zone / Zone / Read`
- `Zone / DNS / Edit`

Cloudflare 推荐使用 API Token。不要使用权限范围过大的 Global API Key。

参考资料：

- [创建 API Token](https://developers.cloudflare.com/fundamentals/api/get-started/create-token/)
- [API Token 权限](https://developers.cloudflare.com/fundamentals/api/reference/permissions/)
- [DNS Records API](https://developers.cloudflare.com/api/resources/dns/subresources/records/)

## 本地开发

环境要求：

- Node.js 22 或更高版本
- pnpm 10

```bash
pnpm install
pnpm dev
```

打开 Vite 输出的本地地址。Cloudflare Vite 插件会在本地运行 Worker，
`/api/*` 请求由 Hono 处理。

## 质量检查

```bash
pnpm typecheck
pnpm lint
pnpm test
pnpm test:coverage
pnpm build
```

覆盖率门槛重点检查 Cloudflare API 代理、快照生成、前端 API 客户端和模板
规则。

## 部署

先登录 Wrangler，再进行部署：

```bash
pnpm exec wrangler login
pnpm deploy
```

无需把 Cloudflare DNS Token 配置成 Worker Secret，因为 Token 由使用者在
浏览器端输入并保存。

Cloudflare Vite 插件会一起构建 React 静态资源和 Worker。静态资源按单页
应用处理，`/api/*` 请求优先进入 Hono。

参考资料：

- [Cloudflare Workers Vite 静态资源](https://developers.cloudflare.com/workers/vite-plugin/reference/static-assets/)

## 使用 Cloudflare Access 保护部署

不要让部署后的 Worker 处于任何人都可访问的状态。

1. 在 Cloudflare Zero Trust 中添加 Cloudflare 身份提供商。
2. 启用仅允许指定 Cloudflare 账户成员登录的限制。
3. 为 Worker 或其自定义域名创建 Self-hosted Access Application。
4. 创建 Allow 策略，并使用 `Cloudflare Account Member` 选择器。
5. 只选择目标账户，避免设置范围过大的绕过策略。
6. 使用无痕窗口验证 Access 生效后，再输入 DNS Token。

参考资料：

- [Cloudflare 身份提供商](https://developers.cloudflare.com/cloudflare-one/integrations/identity-providers/cloudflare/)
- [Access Application](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/)
- [Access Policy](https://developers.cloudflare.com/cloudflare-one/access-controls/policies/)

## 快照与恢复

执行新增、更新、删除或应用模板前，DNS Relay 会：

1. 从 Cloudflare 重新获取当前区域的最新记录。
2. 生成带版本和时间戳的 JSON 快照。
3. 启动浏览器下载。
4. 确认快照生成成功后，才发送 DNS 变更。

快照是人工恢复参考，并不是自动回滚文件。需要恢复时，可通过 DNS Relay、
Cloudflare 控制台或 Cloudflare API 手动还原记录。

## 架构

```text
浏览器
  ├─ React 界面
  ├─ localStorage 和内存中的 API Token
  ├─ localStorage 中的自定义模板
  └─ 写入前下载 JSON 快照
        │ 同源 /api/*
        ▼
Cloudflare Worker
  ├─ Hono 路由
  ├─ Zod 输入校验
  ├─ 安全的结构化错误
  └─ Cloudflare REST API 代理
```

## 当前范围

MVP 暂不包含 OAuth、服务端凭据存储、多个已保存账户、多用户、其他 DNS
服务商、BIND 导入导出、高级记录类型和一键自动回滚。
