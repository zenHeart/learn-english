# Learn English · 语言知识地图

从实际理解障碍出发，持续积累可复用的语言知识，而不是保存大量独立翻译。

## 本地运行（Node.js 20+，无第三方依赖）

```sh
node scripts/test.mjs
node scripts/build.mjs
python3 -m http.server 8080 --directory dist
```

打开 http://localhost:8080。另可使用 Node.js 22+ 与已安装的 Chrome/Chromium 执行 `node scripts/browser-test.mjs`，进行真实浏览器冒烟验收。站点使用相对资源路径，适合 GitHub Pages 项目路径。

## 目录与发布边界

- `knowledge/public.json`：公开候选知识单一来源（领域、节点、案例、来源）。
- `site/`：站点 UI；案例、地图、节点、迁移练习、私有草稿下载。
- `scripts/`：严格结构校验、反例测试、独立发布构建。
- `dist/`：临时生成的仅四个文件的发布产物；不要提交。
- `docs/`、`curriculum.json`、`examples/`、`_draft/`：历史资料与私人候选区，不参与构建。未经审核不迁移。
- `design/knowledge-system.md`：语言学设计、内容与安全规范。

## 持续增量

遇到难句 → 在私有环境记录原文及困惑 → 检索知识节点 → 明确候选障碍与验证问题 → 复用/补充节点 → 创作去标识化案例和迁移练习 → 核查语言、来源、隐私、版权 → PR → 发布。

不能通过一句难句推断个人能力等级；不把学习状态、原始对话、身份信息或未经授权的长文本加入公开候选内容。

## GitHub Pages（首次需要管理员设置）

仓库和 GitHub Pages 均公开。**不得选择 master 根目录或 /docs 作为发布源。**
确认账户支持私有仓库 Pages、核查旧发布源和访问权限后，在 Settings → Pages → Build and deployment → Source 选择 GitHub Actions。
本项目的 Pages workflow 对 PR 校验，对 master 推送自动发布，也支持手动发布。部署 job 仅上传经校验的 dist/。保护 github-pages 环境并限制 master，建议设置人工发布审批。
初次发布前审阅 dist 中所有内容及历史发布状态；自动扫描不能替代人工隐私/版权审查。

## 固定生产入口

目标地址：https://english.zenheart.site/ 。GitHub Actions 发布时 CNAME 文件不会自动设置自定义域名，必须通过 Pages Settings 或有 Administration + Pages 写权限的 GitHub API 设置。

首次上线顺序：

1. 审查公开产物和旧 Pages 设置；确认账户支持私有仓库 Pages。优先在 GitHub 账户 Pages 设置完成域名所有权验证（使用 GitHub 生成的 TXT 值，不硬编码令牌）。
2. 仓库 Settings → Pages → Source: GitHub Actions；Custom domain: english.zenheart.site。先绑定 GitHub 再添加 DNS，避免悬空 CNAME。
3. 在 zenheart.site 权威 DNS 中仅新增/核对 english 的 CNAME，目标 zenheart.github.io；如已存在冲突记录先核对归属，不覆盖其他服务。
4. 确认 PR 验收并合入 master；master 推送自动发布。环境保护限制 master。
5. 证书签发后启用 Enforce HTTPS。生产验收检查 HTTPS、实际 DNS、四个线上文件与本次 dist 逐字节一致，并确认抽查的私有路径返回 404/410。必要时重新运行部署验收。

`node scripts/check-pages.mjs` 输出只读配置状态；发布前必须通过 `--require-ready`，发布后必须通过 `--require-https`。它使用 Actions 的只读 Pages token，不修改 DNS 或仓库设置。`node scripts/verify-deployment.mjs` 在构建后核验固定生产入口，校验失败不得标记上线成功。`node scripts/deployment-test.mjs` 验证门禁反例。
