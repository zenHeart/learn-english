# Previous repository pull requests

These records preserve the descriptions of pull requests in the former private repository. Its code is represented by the imported master snapshot and this repository’s rebuild branch. There were no separate Issues, PR comments, or reviews at migration.

## PR #1 — feat: 添加英语音标(IPA)完整学习指南 (MERGED)

## Summary

添加英语音标完整学习指南，包含：

### 新增文件

**docs/ipa-guide.md** (6KB+)
- IPA 国际音标完整介绍
- 20个元音详解（前/中/后 + 双元音）
- 24个辅音详解（爆破/摩擦/破擦/鼻音/边音/半元音）
- 中国人学习英语音标的常见难点分析
- 重音规则与学习路径建议

**examples/ipa/ipa-chart-demo.html** (16KB+)
- Tab 导航交互式页面
- 音标对照表与发音要点
- 常见错误对比卡片（错误 VS 正确）
- 长短元音对比练习

## 关联任务
- 源任务: recveSZon007mA

## PR #2 — Rebuild Learn English as a gap-driven language knowledge atlas (OPEN)

## Purpose
Gap-driven language knowledge atlas; private repository, public reviewed teaching corpus only.

## Verified
- Seven domains, six reusable nodes, four cases, ten reference sources; interactive search, case links, quizzes, and local-only drafts.
- [CI run 49079698443](https://github.com/zenHeart/learn-english/actions/runs/49079698443): content schema and 10 negative tests, JS syntax, Chrome browser smoke, four-file artifact and production-gate tests all passed.
- Read-only live configuration probe returned Pages API HTTP 404; custom domain not confirmed; DNS ENOTFOUND; authoritative nameservers dns1.hichina.com and dns2.hichina.com. No deployment occurred.

## Required production target: https://english.zenheart.site/
The workflow now gates manual master-branch publication on a correctly configured GitHub Actions Pages site and CNAME english.zenheart.site → zenheart.github.io, then verifies exact bytes of all four HTTPS assets, sampled private paths returning 404/410, and HTTPS enforcement. Keep repo private; never publish root or docs. Custom domain must be bound to GitHub before adding DNS; verify ownership as recommended by GitHub. GitHub Actions ignores a CNAME file for domain setup.

## Remaining gates
1. Independent content/privacy/copyright review and inspect existing Pages settings; confirm plan supports private-repo Pages.
2. In repository Settings → Pages select GitHub Actions, set custom domain; configure only the english CNAME in authoritative Aliyun DNS after binding. Configure deployment environment protection and HTTPS enforcement.
3. After review, merge and manually dispatch on master with publish acknowledgement. Production acceptance requires green verify-production and actual HTTPS access.

The current connection cannot modify GitHub Pages settings or authoritative Aliyun DNS. Do not treat a green PR CI as deployed production.
