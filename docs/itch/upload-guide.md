# itch.io 上架步骤（矿灯未熄 v0.2）

本目录的材料：

| 文件 | 用途 |
|---|---|
| `artifacts/itch/last-lantern-v0.2.0-html5.zip` | 上传包（本地生成，不进 Git；`npm run package:itch` 重新生成） |
| `docs/itch/cover.png` | 封面 630×500（`npm run cover` 重新生成） |
| `docs/screenshots/*.png` | 6 张实机截图（中英文各 3 张） |
| `docs/itch/store-page.md` | 标题、短描述、正文、标签、嵌入设置、主题配色，直接复制粘贴 |
| `docs/itch/playtest-sheet.md` | 五人试玩观察表 |

---

## 第 0 步：本地生成上传包

```bash
cd /Users/nwjump/Desktop/myProjects/LastLantern
npm run package:itch
```

成功输出示例：

```text
dist 检查通过：8 个文件，2.09 MB
itch 上传包已生成：artifacts/itch/last-lantern-v0.2.0-html5.zip
  8 个文件，解压后 2.09 MB，ZIP 1.05 MB；校验 5 个资源引用通过
```

脚本已检查：`index.html` 在 ZIP 根目录、文件数与大小在 itch 限制内（1000 个文件 / 500 MB / 单文件 200 MB / 路径 240 字符）、所有资源引用都是相对路径且大小写与文件名一致、正式包不含测试钩子。

## 第 1 步：创建项目（草稿）

1. 登录 itch.io → 右上角头像旁的箭头 → **Upload new project**（或 Dashboard → **Create new project**）。
2. 按 `store-page.md` 填写：
   - **Title**：`Last Lantern`
   - **Project URL**：`last-lantern`
   - **Short description or tagline**：复制 `store-page.md` 中的那一行
   - **Classification**：Games
   - **Kind of project**：**HTML**
   - **Release status**：Prototype
   - **Pricing**：No payments
3. 先点页面底部 **Save & view page** 保存一次（新项目默认 **Draft**，只有你自己能看到）。

## 第 2 步：上传游戏

1. 回到编辑页 → **Uploads** → **Upload files** → 选 `artifacts/itch/last-lantern-v0.2.0-html5.zip`。
2. 上传完成后，在文件行勾选 **This file will be played in the browser**。
3. 出现 **Embed options** 后按下表设置：

| 选项 | 值 |
|---|---|
| Embed in page | 选中 |
| Viewport dimensions | **960 × 540** |
| Mobile friendly | 不勾 |
| Automatically start on page load | **不勾**（保留 Click to play：页面打开时不占用资源；浏览器本来就要求第一次点击或按键之后才允许发声） |
| Fullscreen button | 勾选 |
| Enable scrollbars | 不勾 |
| SharedArrayBuffer support | 不勾 |

> 960×540 是游戏内部分辨率 480×270 的整 2 倍，像素清晰；自动化测试已在 960×540 的跨站 iframe 中验证缩放、按键不滚动外层页面、失焦自动暂停。

## 第 3 步：图片与正文

1. **Cover image**：上传 `docs/itch/cover.png`。
2. **Screenshots**：上传 `docs/screenshots/en-1-walk-and-shoot.png`、`en-2-lantern-trap.png`、`en-3-level-up.png`（可再加 3 张 `zh-CN-*`）。
3. **Description**：粘贴 `store-page.md` 的正文代码块；把 `How to play`、`What's in this demo (v0.2)`、`Feedback wanted`、`矿灯未熄`、`Credits` 这几行用 ¶ 设为 **Header 2**；在 `[Screenshot: …]` 处用编辑器的图片按钮插入对应截图，再删掉这几行占位文字。
4. **Genre**：Survival；**Tags**：按 `store-page.md` 填，输入时优先选下拉里出现的推荐标签。

## 第 4 步：AI 披露与元数据

1. **AI generation disclosure**：选 **Yes**，勾选 **Code** 和 **Text & Dialog**，不勾 Graphics 与 Sound。
   - 依据：游戏代码、测试和中英文界面文字都由 AI 编写；美术是 0x72 的 CC0 素材，光圈和提示图形由代码实时绘制，音效由 Web Audio 实时合成，没有使用图像或音频生成模型。
   - 封面是 AI 编写的脚本用同一套 CC0 素材拼出来的，也没有使用图像生成模型。如果你想更保守，可以再勾上 Graphics。
2. 保存后进入顶部 **Metadata** 页：
   - **Languages**：English、Chinese (Simplified)
   - **Inputs**：Keyboard、Mouse
   - **Average session**：A few minutes
   - **Made with**：Phaser
   - **Platforms**：不要勾 Windows / macOS / Linux（这是网页游戏，不是可执行程序）

## 第 5 步：主题（可选）

编辑页右上 **Edit theme**：背景 `#0b090e`、内层背景 `#14101a`、文字 `#f4e9d0`、链接与按钮 `#ffcc55`。Click to play 的背景图可以用 `en-1-walk-and-shoot.png`。

## 第 6 步：草稿页自测（发布前必须做）

在草稿页 **View page** 中，Chrome 和 Safari 各做一次：

- [ ] 点 **Run game**，看到标题页，中英文字清晰、没有缺字方块
- [ ] 按回车或空格能开始（没反应就先点一下画面再按）；方向键和空格不会让外层页面滚动
- [ ] 能听到射击音（如果没声音，先确认系统音量和标签页没有静音）
- [ ] 按 Esc 打开暂停菜单，调音量、切换语言都生效
- [ ] 点 iframe 外的页面空白处，游戏自动暂停
- [ ] 点右下角全屏按钮，画面放大且像素清晰；按 Esc 退出全屏
- [ ] 刷新页面后，音量和语言设置还在
- [ ] Safari 打开 **开发 → 显示 JavaScript 控制台**（需在设置 → 高级中启用“显示网页开发者功能”），没有红色报错

草稿页链接可以直接发给试玩者，配合 `playtest-sheet.md` 观察。

## 第 7 步：发布

自测通过后：编辑页 → **Visibility & access** → 选 **Public** → **Save**。

> 第一次公开发布时，项目会进入 itch 的 “Most Recent” 列表，而且只会进入这一次。itch 的质量指南建议页面完全准备好（封面、截图、分类都填好）再公开。只想给特定人试玩时，保持 Draft，或用 **Restricted** 加密码。

## 更新版本

1. 改完代码，跑 `npm run check` 通过。
2. `package.json` 的 `version` 加一（例如 `0.2.1`），再跑 `npm run package:itch`。
3. itch 编辑页 → Uploads：上传新 ZIP，勾选 played in the browser，删除旧 ZIP，保存。嵌入设置会保留。
4. 可在 **Devlog** 写一条更新说明，关注者会收到通知。

## 常见问题

| 现象 | 原因与处理 |
|---|---|
| 页面一直显示加载，或控制台报 `403` | 上传的不是本脚本生成的 ZIP，或 ZIP 里多套了一层目录。用 `npm run package:itch` 重新打包上传 |
| 按键没反应 | 键盘焦点在外层页面。点一下游戏画面再按键 |
| 没有声音 | 浏览器要求在游戏画面里第一次点击或按键之后才允许发声，此前的音效会被跳过。另外检查暂停菜单里的音量和系统音量 |
| 画面模糊 | Viewport 没设成 960×540，或开了 Mobile friendly。改回表中的设置 |
