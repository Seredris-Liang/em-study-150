# 工程电磁场复习与自测

一套能离线使用的中文练习网页。题库含 60 道单选、60 道填空和 30 道问答，另有 8 个复习专题与两份简答题材料。题目用于自测，实际考试范围以课程通知为准。

[**在线刷题**](https://seredris-liang.github.io/em-study-150/) · [考场简答](https://seredris-liang.github.io/em-study-150/answers.html) · [背诵提纲](https://seredris-liang.github.io/em-study-150/review.html)

## 打开网页

下载并解压仓库，用浏览器打开 `dist/index.html`。在「复习提纲」中可以打开 PDF 和两份简答页。GitHub 的文件预览只展示源码。

| 文件 | 用途 |
| --- | --- |
| [dist/index.html](dist/index.html) | 全部功能入口。保留同一目录的配套文件 |
| [dist/em-offline.html](dist/em-offline.html) | 独立刷题页，可单独发送，内含题库、解析和复习提纲 |
| [dist/answers.html](dist/answers.html) | 12 题考场简答。6-19 的微分式和积分式可分别默写 |
| [dist/review.html](dist/review.html) | 详细背诵提纲，含麦克斯韦方程组的推导与补充例题 |
| [dist/guide.pdf](dist/guide.pdf) | 8 页 A4 复习提纲 |

每轮随机排列所有题目。单选自动判分，填空和问答核对答案后自评。完成 150 题后进入新一轮，进度归零，错题本保留。答题进度和草稿只存放在当前浏览器，移动文件、切换浏览器或清理站点数据可能导致进度无法恢复。

## 修改内容

- `src/questions.json` 保存题干、选项、答案、解析和章节。`t` 依次用 0、1、2 表示单选、填空、问答。单选的正确选项 `a` 从 0 起算。
- `src/topics.json` 保存 8 个专题。`src/recall/` 保存两份简答材料及样式。题目和正文中的数学式用 `$...$` 包围，`@E` 等同于 `\mathbf{E}`。
- `src/view.html`、`src/view.css`、`src/client.js` 为自测页面模板、样式和交互。`src/sw.js` 负责静态站点的离线缓存。
- `scripts/` 生成成品和可打印提纲。修改后请一并提交更新的 `dist/` 文件。

## 构建与测试

使用 Node.js 22.12 或更高版本，在仓库根目录运行以下命令。

```sh
npm ci
npm run build
npm test
```

构建会校验题目数、题型、重复项及公式，并把 KaTeX 和所需字体写入 HTML。普通构建沿用已提交的 PDF。更新专题后，先运行 `npm run guide` 重新生成 PDF，再运行 `npm run build` 更新缓存版本。

浏览器测试与生成 PDF 默认使用本机 Microsoft Edge。安装了 Google Chrome 时，可将环境变量 `BROWSER_CHANNEL` 设为 `chrome`。生成 PDF 需要本机有中文字体。测试会检查断网重载、简答折叠、草稿恢复、150 题完整轮次和错题本。

本地预览可在仓库根目录运行 `python -m http.server 8000 --bind 127.0.0.1 --directory dist`，然后打开 `http://127.0.0.1:8000/`。通过本地文件打开时使用内嵌资源，通过本地服务器或 HTTPS 打开时还支持离线缓存。

## 第三方组件

数学公式由 KaTeX 渲染，许可声明见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。Playwright Core 用于本地测试和打印。
