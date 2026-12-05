# Twist Lab · Pixar CUBIEC Cube Studio

[Open the simulator](https://functionadvanced.github.io/twist-lab/) · [English](#english) · [中文版](#中文版)

## English

Made by Peizhong Ju and his Codex. Twist Lab lets you turn all nine Pixar CUBIEC 2×2 puzzles in 3D or enter the pieces of a physical cube and follow an animated solution. The 3D models were reconstructed from product photos and demonstrations. The site includes the models, corner pictures, fonts, and solver. Enable JavaScript to use it. The interactive 3D view uses WebGL 2.

### Play and solve

- Select **English** or **中文** at the top of the page. Switching languages preserves your entries and current solution step. Your browser remembers your language the next time you visit.
- In **Simulator**, choose a character and click a face or its on-screen button to turn it. Hold **Shift** while clicking the model to reverse the turn. Drag to orbit the cube, and scroll or pinch to zoom.
- In **Puzzle solver**, keep the same front and top as you inspect your cube. Select a corner position, then match its piece and orientation to the pictures. The solver handles interchangeable plain corners and fills in positions it can infer. Select **Find solution** to play the animation or step through the turns.
- Your browser saves each character’s simulator state, physical entries, and playback position separately. Open **Model references** in the footer to see the photos used and which details were estimated.

### Copyright and use

**For educational use only. No commercial use. Do not distribute.**

Disney, Pixar, POP MART, and the respective rights holders retain their rights to the characters, toy designs, names, and marks. Please do not redistribute, mirror, or re-upload the site, models, corner pictures, or archive, including for free. The full notice covers the third-party software and font licenses. [Read the copyright and use notice](NOTICE.txt).

### GitHub Pages

A public Pages site makes the website and model files accessible to visitors. These publishing steps are for maintainers with permission from the relevant rights holders. For personal study, you can use the local preview below.

1. Extract the website archive and place its contents at the root of your GitHub repository. Confirm that `index.html` appears at the top level.
2. In **Settings → Pages**, find **Build and deployment**.
3. Choose **Deploy from a branch**, select the branch containing the files (usually `main`), choose **/(root)**, and select **Save**.
4. When deployment finishes, select **Visit site**.

If you publish from the full development repository, choose **/docs** in step 3, since that folder contains the website. [GitHub Pages documentation](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).

### Local preview

From the folder containing `index.html`, run the following command and open the [local preview](http://localhost:8000/).

```shell
python3 -m http.server 8000
```

---

## 中文版

[打开模拟器](https://functionadvanced.github.io/twist-lab/) · [English](#english)

由 Peizhong Ju 和他的 Codex 共同制作。网页版包含系列中的九款二阶魔方。网页内置三维模型、实物角块图卡、求解器和动画资源。浏览器需支持 JavaScript，交互式三维视图使用 WebGL 2。

### 操作

- 在页顶选择 **中文** 或 **English**。切换语言时会保留已录入的角块和当前还原步骤。下次在同一浏览器打开时会沿用所选语言。
- **模拟器**：选择角色后，点选魔方面或面键转动。按住 **Shift** 点击模型可反向转动。拖动模型可环绕查看，滚轮或双指缩放。
- **实物求解**：始终保持同一个前方和上方。选中位置后，按图匹配角块与朝向，再选择「生成解法」。纯色角块和能唯一推断的位置会自动处理。
- 每个角色的模拟状态、实物录入和播放步数分别保存在当前浏览器中。各款的实物参考链接及建模估计可在页脚「造型参考」查看。

三维模型根据实物图和演示重建。Disney、Pixar、POP MART 及角色名称属于其各自权利人。第三方程序和字体的许可证随网页附上。

### 版权与使用条件

**仅供教育用途。禁止商业使用。请勿分发。**

角色、商品造型、名称和标识的著作权及商标权归相应权利人所有。请勿转发、镜像或重新上传网页、角色模型、角块图卡或压缩包，包括免费分享。完整声明和第三方许可证说明见 [NOTICE.txt](NOTICE.txt)。

### 配置 GitHub Pages

公开的 GitHub Pages 站点允许访问者获取网页和模型文件。以下是面向具有相应授权的维护者的部署步骤。个人学习可使用下方的本机预览。

1. 解压网页包，把里面的文件和文件夹上传到 GitHub 仓库的根目录。确认仓库首页能直接看到 `index.html`。
2. 在仓库的 **Settings → Pages** 打开 **Build and deployment**。
3. 选择 **Deploy from a branch**，选上传文件的分支（通常是 `main`）和 **/(root)**，再点 **Save**。
4. 部署完成后，在 Pages 设置页的 **Visit site** 打开网站。

如果上传的是完整开发仓库，网页文件已经放在 `docs/`，第三步改选 **/docs** 即可。[GitHub Pages 官方说明](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

### 本机预览

在解压后的目录运行以下命令，然后用浏览器打开 [本地预览](http://localhost:8000/)。

```shell
python3 -m http.server 8000
```
