# shutiaoAI

把你的猫变成一个常驻桌面的 Hermes 语音小助手。

shutiaoAI 是一个轻量级桌面语音宠物原型：你可以把自家猫的照片生成 2D/3D IP 形象，设定它的性格和声音，然后让它常驻在 Mac 桌面上。点一下开始说话，再点一下结束，它会把你的话交给 Hermes，并用更自然的中文语音把回复念回来。

这个项目的第一个角色叫“薯条”，一只温柔的布偶猫。

## 它能做什么

- 桌面常驻小窗
- 默认置顶
- 顶部可隐藏/退出
- `Cmd + Shift + H` 显示或隐藏窗口
- 点按式语音输入
- 接入 Hermes CLI
- 用角色人格包装 Hermes 回复
- Edge Neural TTS 中文朗读
- 支持替换猫图、声音、人设和 UI 风格

## 使用体验

```text
点一下薯条
说一句话
再点一下结束
薯条去问 Hermes
薯条用温柔声音回复你
```

它不是一个复杂控制台，而是一个更像“桌面宠物”的 Agent 入口。

## 快速开始

### 1. 准备 Hermes

本项目默认通过 Hermes CLI 调用 Hermes：

```bash
hermes chat -Q -q "你的问题"
```

请先确认本机能运行：

```bash
/Users/windows/.local/bin/hermes chat -Q -q "你好"
```

如果你的 Hermes 路径不同，可以在 `.env` 里配置。

### 2. 安装依赖

```bash
npm install
python3 -m pip install --user edge-tts
```

### 3. 启动本地网页

```bash
npm start
```

打开：

```text
http://localhost:8787
```

### 4. 启动桌面插件

```bash
npm run desktop
```

如果窗口隐藏了，可以按：

```text
Cmd + Shift + H
```

## 配置

复制配置文件：

```bash
cp .env.example .env
```

可用配置：

```bash
PORT=8787
HERMES_BIN=/Users/windows/.local/bin/hermes
HERMES_TIMEOUT_MS=180000
HERMES_EXTRA_ARGS=--source voice-mvp
SHUTIAO_TTS_VOICE=zh-CN-YunxiaNeural
SHUTIAO_TTS_RATE=-10%
SHUTIAO_TTS_VOLUME=+0%
```

推荐中文声音：

- `zh-CN-YunxiaNeural`: 年轻柔和男声
- `zh-CN-XiaoxiaoNeural`: 温柔女声
- `zh-CN-XiaoyiNeural`: 甜一点的女声

## 替换成你家猫

1. 准备一张猫的照片。
2. 用 GPT-Image、Midjourney、即梦、可灵、Stable Diffusion、ComfyUI 等工具生成 2D 动漫或 3D 角色形象。
3. 把图片替换到：

```text
web/assets/shutiao-app.png
```

4. 修改 `server.js` 里的角色人格设定。
5. 修改 `web/index.html` 和 `web/styles.css` 里的名字、文案和 UI 风格。

## 产品思路

shutiaoAI 的核心不是“做一个聊天框”，而是把 Agent 做成一个具象角色：

```text
宠物 IP 形象
+ 角色人格
+ 语音输入
+ TTS 回复
+ 桌面常驻窗口
+ Hermes / MCP / 本地工具链
```

第一版只保留最重要的体验：语音对话和温柔反馈。后续可以继续扩展：

- 原生录音 + Whisper / OmniVoice ASR
- 更自然的人声或授权声音克隆
- Tauri 轻量桌面版
- 开机启动
- 全局快捷键录音
- MCP 工具调用
- 控制电脑、查文件、看日志、跑脚本
- Codex / GitHub / Notion / 数据库集成

## 项目结构

```text
.
├── electron/main.cjs       # 桌面窗口壳
├── server.js               # 本地 API、Hermes 转发、TTS
├── web/
│   ├── index.html          # UI
│   ├── app.js              # 前端交互
│   ├── styles.css          # 视觉样式
│   └── assets/             # 猫图资源
└── skill/shutiao-ai/       # Codex skill
```

## 注意

- 浏览器 / Electron 自带语音识别不一定稳定。当前版本是 MVP，后续更推荐接原生录音 + ASR。
- Edge TTS 依赖网络服务，适合快速原型，不等于离线 TTS。
- 请不要克隆或冒用没有授权的真人声音。

## License

MIT
