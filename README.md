<p align="center">
  <img src="favicon.svg" width="76" height="76" alt="梦语的弯月图标">
</p>

<h1 align="center">梦语 · Dreamchat</h1>

<p align="center">
  直接提问、查阅网页，和一个角色私聊，或让几位角色按你选的顺序接着写故事。<br>
  支持 DeepSeek 和兼容 OpenAI 的模型服务，聊天记录保存在本机。
</p>

<p align="center">
  <a href="https://github.com/mingyuezai0/Dreamchat/releases/tag/v0.5.3"><strong>v0.5.3 发布说明</strong></a> ·
  <a href="#实机截图">实机截图</a> ·
  <a href="#第一次对话">第一次对话</a> ·
  <a href="docs/使用指南.md">使用指南</a> ·
  <a href="docs/重构与升级.md">构建与升级</a>
</p>

## 下载 v0.5.3

| 平台 | 下载 | 使用方法 |
| --- | --- | --- |
| Windows x64 | [**便携版 EXE**](https://github.com/mingyuezai0/Dreamchat/releases/download/v0.5.3/dreamchat-portable-0.5.3.exe) · 90.1 MiB | 关闭旧版，在原 Windows 账户下双击运行，无需安装。 |
| Android 7.0 及以上 | [**安卓 APK**](https://github.com/mingyuezai0/Dreamchat/releases/download/v0.5.3/dreamchat-android-0.5.3.apk) · 5.3 MiB | 版本码 26，支持覆盖 v0.5.3 测试包。保留原安装，选择「更新」。 |
| 浏览器 | [**单文件网页版**](https://github.com/mingyuezai0/Dreamchat/raw/refs/tags/v0.5.3/index.html) | 保存为 `index.html`，双击打开。升级时放回原位置。 |

首次使用请自备模型服务的 API Key。生成回复时，梦语会把本轮所需的对话、设定和附件发给你配置的服务商。各端存档独立，换设备前请先[导出会话](docs/使用指南.md#备份与恢复)。

## 这一版可以做什么

- **直接提问。** 点「＋ → 新建聊天」，可以发文字、图片或附件。点齿轮，在「API」页修改会话名称、切换模型或关闭联网。
- **查阅网页。** 试试「搜索 故宫博物院 开放时间」，再追问「那门票多少钱呢？」。展开「网页来源」即可核对检索词、网址，以及哪些网页读到了正文。
- **按会话选模型。** 模型按接口分组，可设默认模型、检测识图或调整上下文长度。选择窗口跟随当前主题。字体大小和台词强调色可在「设置 → 界面设置」中预览。
- **继续创作。** 酒馆可以从同一本世界书一次生成 1–6 张角色卡。图库内置 16 张人物头像和 3 张风景封面。重置单条 AI 回复时保留后续消息。

「聊天」默认开启联网，私聊和群聊默认关闭。公开搜索会把检索词发给必应和 DuckDuckGo。可选的 DeepSeek 搜索与网页读取默认关闭，开启后可能额外计费。[了解联网范围与限制](docs/使用指南.md#联网搜索)

## 实机截图

**雾港来信 · 剧情群聊**　先选守塔人林灯，再选邮差陆遥。两人依次接话，旁白单独显示，底部的数字标出下一轮的发言顺序。

[![雾港来信群聊中，林灯和陆遥先后讲述一封来自明天的信，右下方可调整发言顺序](docs/screenshots/group.png)](docs/screenshots/group.png)

| 角色卡 · 默认 | 私聊 · 深色 | 酒馆 · 卷轴 |
| :---: | :---: | :---: |
| [![按名称或人设搜索角色卡](docs/screenshots/characters.png)](docs/screenshots/characters.png) | [![和旧书店店主阿柚的一对一对话](docs/screenshots/private.png)](docs/screenshots/private.png) | [![在酒馆中为雾港生成角色，或为林灯生成世界书](docs/screenshots/tavern.png)](docs/screenshots/tavern.png) |

| 已保存的模型 · 默认 | 会话选择模型 · 卷轴 | 字号与强调色 · 深色 |
| :---: | :---: | :---: |
| [![按接口管理模型并选择默认配置](docs/screenshots/models.png)](docs/screenshots/models.png) | [![在会话中搜索模型或跟随默认配置](docs/screenshots/select-model.png)](docs/screenshots/select-model.png) | [![预览字号、台词颜色和深色主题](docs/screenshots/reading.png)](docs/screenshots/reading.png) |

画面截自 Windows 版 v0.5.3，使用示例存档。两排小图展示窄窗口布局，点击截图可查看原图。

## 第一次对话

1. **配置模型。** 在侧栏打开「设置 → 模型配置」，填入接口地址和 API Key，点「识别模型」选择模型，或手动输入模型名，再点「保存」。
2. **选择会话。** 点会话列表的「＋」，选择「新建聊天」即可直接发送。想和角色互动时，选择「新建群聊」或「新建私聊」。新会话没有预设人物，点右上角齿轮，在「AI成员」或「智能体」中填写人设，也可以直接导入角色卡。
3. **写下开场。** 私聊直接发送。群聊先点选在场人物，或在消息中 @ 对方。试试把截图里的问题发给两位角色。

> 信封上写着明天的日期。今晚，谁去过灯塔？

## 接着写一段长故事

- **安排出场。** 在群聊中指定谁先回答，让下一位角色接着上一位的话说。需要切换场景时点选「转场」。已有一段原文时，可从「＋ → 续写剧情」开始。
- **复用设定。** 角色卡保存人物，世界书保存背景和规则。到「酒馆」选一本世界书生成角色，也可以从角色出发补全世界。
- **回看线索。** 用关键词记住约定，打开时间线或人物关系图核对情节。长对话可以压缩上下文，原始消息仍可搜索和导出。

## 从旧版升级

旧版群聊和故事继续归入「群聊」，已有会话保留名称、角色、历史和记忆。原来单独设置的模型会出现在全局模型列表中。新建「聊天」可以直接提问，不用先添加人物。

**安卓升级请保留原安装。** v0.5.1、v0.5.2 和 v0.5.3 测试包（版本码 25）用户可在原手机上打开新版 APK，选择「更新」。旧版无法导出时也可直接覆盖。请勿卸载或清除数据。若系统提示签名冲突，请停止安装并核实旧包来源。

更新后打开原会话，点齿轮 →「重要操作」→「导出备份文件」，在系统窗口选择文件夹和文件名，点「保存」。确认所选文件夹内有对应的 JSON 文件后再换机。角色卡和世界书也支持选择保存位置。

Windows 请使用原账户，网页版请使用原浏览器配置和文件路径。

## 开发与反馈

Rust 核心编译为 WebAssembly 并嵌入单页，Windows 和 Android 分别用 Electron 和 Capacitor 加载同一份页面。修改源码后请重新生成 `index.html`。

[源码结构与构建步骤](docs/重构与升级.md) · [代码索引](docs/code-map.md) · [历史版本](https://github.com/mingyuezai0/Dreamchat/releases) · [提交问题](https://github.com/mingyuezai0/Dreamchat/issues) · [MIT 许可证](LICENSE)
