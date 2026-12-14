# Learn English · 从句子出发

从读不懂的句子出发，明确勾选卡点，再回到可复用的语言知识。多个句子可以指向同一个知识点。站点只有首页、句子、知识点、习题四个入口。

## 收录难句

在本仓库的 Codex 会话里直接贴一句英文即可。也可以用自然语言指定卡点，或在上下文中用双中括号选中片段。

> We rehearsed twice. The ending still [[didn’t quite work]].

[add-sentence](.agents/skills/add-sentence/SKILL.md) 会保留上下文，只分析选段，复用知识点并添加迁移题。也可以显式输入 `$add-sentence`。只想讨论时说“只解释，不收录”。技能在项目会话内执行，写入本地内容库，发布遵循仓库流程。

## 本地运行

需要 Node.js 20+，无第三方运行依赖。

```sh
node scripts/test.mjs
node scripts/build.mjs
python3 -m http.server 8080 --directory dist
```

打开 http://localhost:8080。Node.js 22+ 和 Chrome/Chromium 可运行 `CHROME_BIN=/path/to/chrome node scripts/browser-test.mjs`，检查真实浏览器中的标注、勾选、导航和移动端布局。

## 内容组织

- `knowledge/public.json` 是公开内容的单一来源，包含句子、知识点、领域和参考来源。
- 一次阅读问题只有一个入口。选段在上下文中高亮，下面只分析选段。文章附作者和出处，教学改写与直接引语分开标明。对比例句和附带练习折叠在原问题下。
- 词性标注表示词在该句中的功能，不表示用户不懂这个词。点击带卡点的标注会定位到相应诊断问题。
- 知识点页只显示用户本次明确勾选的节点。未勾选的上层节点可作为树的分类背景，但不会作为已掌握或未知的结论。
- 习题页为每个已勾选知识点提供对应的迁移题，并回链原句。勾选与答题状态只在当前打开的页面内存中保留，不上传或持久化。
- `site/` 是无依赖的静态 UI。`scripts/` 负责内容校验、反例测试、四文件构建和浏览器验收。
- `docs/`、`curriculum.json`、`examples/`、`_draft/` 是历史资料或候选材料，不参与构建；未经审阅不迁入公开内容。

## 发布边界

Pages 仅部署构建后的 `index.html`、`styles.css`、`app.js`、`content.json`。不得从仓库根目录或 `docs/` 发布。公开内容必须核查隐私、版权、语言准确性和来源；自动测试不替代人工审阅。见 [design/knowledge-system.md](design/knowledge-system.md) 和仓库规则。

目标地址为 https://english.zenheart.site/。Pages 使用 GitHub Actions，域名通过 Pages 设置绑定并由 `english.zenheart.site` 的 CNAME 指向 `zenheart.github.io`。发布后检查证书、HTTPS、线上四文件与构建产物一致，以及私有路径不可访问。`node scripts/check-pages.mjs --require-https` 与 `node scripts/verify-deployment.mjs` 是发布验收门禁。
