# Twist Lab · 皮克斯 CUBIEC 魔方工作室

由 Peizhong Ju 和他的 Codex 共同制作。网页版包含系列中的九款二阶魔方。网页内置三维模型、实物角块图卡、求解器和动画资源。浏览器需支持 JavaScript，交互式三维视图使用 WebGL 2。

## 版权与使用条件

**仅供教育用途。禁止商业使用。请勿分发。**  
**For educational use only. No commercial use. Do not distribute.**

角色、商品造型、名称和标识的著作权及商标权归相应权利人所有。请勿转发、镜像或重新上传网页、角色模型、角块图卡或压缩包，包括免费分享。完整声明和第三方许可证说明见 [NOTICE.txt](NOTICE.txt)。

## 配置 GitHub Pages

公开的 GitHub Pages 站点允许访问者获取网页和模型文件。以下是面向具有相应授权的维护者的部署步骤。个人学习可使用下方的本机预览。

1. 解压网页包，把里面的文件和文件夹上传到 GitHub 仓库的根目录。确认仓库首页能直接看到 `index.html`。
2. 在仓库的 **Settings → Pages** 打开 **Build and deployment**。
3. 选择 **Deploy from a branch**，选上传文件的分支（通常是 `main`）和 **/(root)**，再点 **Save**。
4. 部署完成后，在 Pages 设置页的 **Visit site** 打开网站。

如果上传的是完整开发仓库，网页文件已经放在 `docs/`，第三步改选 **/docs** 即可。[GitHub Pages 官方说明](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

## 本机预览

在解压后的目录运行以下命令，然后用浏览器打开 [本地预览](http://localhost:8000/)。

```shell
python3 -m http.server 8000
```

## 操作

- 在页顶选择 **中文** 或 **English**。切换语言时会保留已录入的角块和当前还原步骤。下次在同一浏览器打开时会沿用所选语言。
- **模拟器**：选择角色后，点选魔方面或面键转动。按住 Shift 可反向转。拖动模型可环绕查看，滚轮或双指缩放。
- **实物求解**：始终保持同一个前方和上方。选中位置后，按图匹配角块与朝向，再选择「生成解法」。纯色角块和能唯一推断的位置会自动处理。
- 每个角色的模拟状态、实物录入和播放步数分别保存在当前浏览器中。各款的实物参考链接及建模估计可在页脚「造型参考」查看。

三维模型根据实物图和演示重建。Disney、Pixar、POP MART 及角色名称属于其各自权利人。第三方程序和字体的许可证随网页附上。

## Using Twist Lab in English

Made by Peizhong Ju and his Codex. Select **English** at the top of the page. In **Puzzle solver**, match the pieces and their orientations to your physical puzzle, select **Find solution**, then play the animation or follow one turn at a time. Switching between **English** and **中文** keeps your entries and playback position. Your browser remembers the language for your next visit.

To preview the extracted website locally, run `python3 -m http.server 8000` in its folder and open [the local preview](http://localhost:8000/). The package includes its models, fonts, and solver.
