# 实验明鉴 LabClarity · 独立实验版 v2.5

基于 https://github.com/goat-yang/labclarity 的只读提交 `530d380e16102caaeabf4060b0d395a677aadf6e` 中的 `开发源码/` 制作，保留上游应用与内容来源。本地工作副本没有 Git 远程；没有推送、PR 或合并。合并需用户同意。

双击 `启动实验明鉴.html` 可体验离线规则闭环。PDF 与模型功能请运行本机服务，详见 [使用说明](使用说明.txt)。

```powershell
npm ci
npm run build
npm start
```

打开 http://127.0.0.1:4173/ 。验证环境 Node.js v24.14.0 / npm 11.9.0。

```powershell
npm test
npm run test:smoke
```

当前 63 项测试通过；集成测试只连接本机 mock，没有使用真实密钥或外部模型。本轮尚未完成人工浏览器视觉、中文复杂 PDF 或真实供应商验收。根目录附审阅结论、后续优化方案、验收清单及相对上游的审阅补丁。

生产服务默认仅限本机。开发 Vite 中间件尚未与生产的全部限制统一，课堂演示使用 `npm start`。模型密钥只在页面会话内存保存；草稿仍保存在浏览器。PDF 不提供 OCR。工具执行有限的设计规则，输出供研究者复核，不证明科研结论或统计功效。
