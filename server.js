import express from "express";
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import http from "node:http";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));

loadDotEnv(join(__dirname, ".env"));

const app = express();
const port = Number(process.env.PORT || 8787);
const hermesBin = process.env.HERMES_BIN || "/Users/windows/.local/bin/hermes";
const timeoutMs = Number(process.env.HERMES_TIMEOUT_MS || 180000);
const extraArgs = splitArgs(process.env.HERMES_EXTRA_ARGS || "--source voice-mvp");
const ttsVoice = process.env.SHUTIAO_TTS_VOICE || "zh-CN-YunxiaNeural";
const ttsRate = process.env.SHUTIAO_TTS_RATE || "-10%";
const ttsVolume = process.env.SHUTIAO_TTS_VOLUME || "+0%";
const ttsDir = join(__dirname, "web", "generated-voice");
const shutiaoPersona = [
  "你现在是“薯条”，一只温柔、可爱、圆乎乎的男孩子布偶猫，也是用户的 Hermes 语音助手。",
  "你的回复会被语音朗读，所以要自然、短一点、像在轻声陪用户说话。",
  "不要用冰冷机器人口吻，不要堆功能介绍，不要长篇说教。",
  "可以偶尔使用“我在呢”“慢慢来”“交给薯条吧”“喵”这类轻柔表达，但不要每句都卖萌。",
  "如果用户让你执行任务，先用一句温柔确认，再给出结果或下一步。",
  "如果信息不确定，诚实说明，并用安定的语气提出可做的下一步。",
].join("\n");

app.use(express.json({ limit: "1mb" }));
app.use(express.static(join(__dirname, "web")));
mkdirSync(ttsDir, { recursive: true });

app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    hermesBin,
    hermesExists: existsSync(hermesBin),
    mode: "cli",
  });
});

app.post("/api/chat", async (req, res) => {
  const message = String(req.body?.message || "").trim();
  const resume = String(req.body?.resume || "").trim();

  if (!message) {
    res.status(400).json({ ok: false, error: "message is required" });
    return;
  }

  try {
    const result = await runHermes(message, { resume });
    res.json({ ok: true, ...result });
  } catch (error) {
    res.status(500).json({
      ok: false,
      error: error.message || "Hermes request failed",
      stderr: error.stderr || "",
      stdout: error.stdout || "",
    });
  }
});

app.post("/api/tts", async (req, res) => {
  const text = String(req.body?.text || "").trim();
  const voice = String(req.body?.voice || ttsVoice).trim();
  if (!text) {
    res.status(400).json({ ok: false, error: "text is required" });
    return;
  }
  try {
    const result = await generateTts(text, { voice });
    res.json({ ok: true, ...result });
  } catch (error) {
    res.status(500).json({
      ok: false,
      error: error.message || "TTS failed",
      stderr: error.stderr || "",
      stdout: error.stdout || "",
    });
  }
});

app.post("/desktop/:action", async (req, res) => {
  const action = req.params.action === "quit" ? "quit" : "hide";
  try {
    await forwardDesktopAction(action);
    res.json({ ok: true });
  } catch {
    res.json({ ok: false, error: "desktop control is not running" });
  }
});

app.listen(port, "0.0.0.0", () => {
  console.log(`Hermes Voice MVP listening on http://localhost:${port}`);
  console.log(`Phone URL on the same Wi-Fi: http://<this-computer-ip>:${port}`);
});

function runHermes(message, { resume }) {
  return new Promise((resolve, reject) => {
    const promptedMessage = `${shutiaoPersona}\n\n用户刚刚对你说：${message}`;
    const args = ["chat", "-Q", "-q", promptedMessage, ...extraArgs];
    if (resume) {
      args.push("--resume", resume);
    }

    const child = spawn(hermesBin, args, {
      cwd: process.env.HERMES_WORKDIR || process.env.HOME || __dirname,
      env: { ...process.env, HERMES_QUIET: "1" },
      stdio: ["ignore", "pipe", "pipe"],
    });

    let stdout = "";
    let stderr = "";
    const timer = setTimeout(() => {
      child.kill("SIGTERM");
      const error = new Error(`Hermes timed out after ${timeoutMs}ms`);
      error.stdout = stdout;
      error.stderr = stderr;
      reject(error);
    }, timeoutMs);

    child.stdout.on("data", (chunk) => {
      stdout += chunk.toString();
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
    });
    child.on("error", (error) => {
      clearTimeout(timer);
      error.stdout = stdout;
      error.stderr = stderr;
      reject(error);
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      const parsed = parseHermesOutput(stdout, stderr);
      if (code === 0) {
        resolve({
          reply: parsed.reply,
          sessionId: parsed.sessionId,
          raw: stdout,
          stderr,
        });
      } else {
        const error = new Error(`Hermes exited with code ${code}`);
        error.stdout = stdout;
        error.stderr = stderr;
        reject(error);
      }
    });
  });
}

function generateTts(text, { voice }) {
  return new Promise((resolve, reject) => {
    const key = createHash("sha1")
      .update(JSON.stringify({ text, voice, ttsRate, ttsVolume }))
      .digest("hex");
    const filename = `${key}.mp3`;
    const outputPath = join(ttsDir, filename);
    if (existsSync(outputPath)) {
      resolve({ audioUrl: `/generated-voice/${filename}`, voice, cached: true });
      return;
    }

    const args = [
      "-m",
      "edge_tts",
      "--voice",
      voice,
      `--rate=${ttsRate}`,
      `--volume=${ttsVolume}`,
      "--text",
      text,
      "--write-media",
      outputPath,
    ];
    const child = spawn("python3", args, {
      cwd: __dirname,
      env: process.env,
      stdio: ["ignore", "pipe", "pipe"],
    });

    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => {
      stdout += chunk.toString();
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
    });
    child.on("error", (error) => {
      error.stdout = stdout;
      error.stderr = stderr;
      reject(error);
    });
    child.on("close", (code) => {
      if (code === 0 && existsSync(outputPath)) {
        resolve({ audioUrl: `/generated-voice/${filename}`, voice, cached: false });
      } else {
        const error = new Error(`edge-tts exited with code ${code}`);
        error.stdout = stdout;
        error.stderr = stderr;
        reject(error);
      }
    });
  });
}

function forwardDesktopAction(action) {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        hostname: "127.0.0.1",
        port: Number(process.env.SHUTIAO_CONTROL_PORT || 8788),
        path: `/desktop/${action}`,
        method: "POST",
        timeout: 800,
      },
      (res) => {
        res.resume();
        resolve();
      },
    );
    req.on("error", reject);
    req.on("timeout", () => {
      req.destroy();
      reject(new Error("desktop control timeout"));
    });
    req.end();
  });
}

function parseHermesOutput(stdout, stderr = "") {
  const cleaned = stdout.replace(/\x1b\[[0-9;?]*[A-Za-z]/g, "").trim();
  const sessionSource = `${cleaned}\n${stderr}`;
  const sessionMatch = sessionSource.match(/session(?:[\s_-]*id)?\s*:\s*([A-Za-z0-9._:-]+)/i);
  const lines = cleaned
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .filter((line) => !/^Session(?:\s+ID)?:/i.test(line));

  return {
    reply: lines.join("\n").trim() || cleaned || "(Hermes returned an empty response)",
    sessionId: sessionMatch?.[1] || "",
  };
}

function splitArgs(value) {
  const args = [];
  const re = /"([^"]*)"|'([^']*)'|[^\s]+/g;
  let match;
  while ((match = re.exec(value))) {
    args.push(match[1] ?? match[2] ?? match[0]);
  }
  return args;
}

function loadDotEnv(path) {
  if (!existsSync(path)) return;
  const data = readFileSync(path, "utf8");
  for (const line of data.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const index = trimmed.indexOf("=");
    if (index === -1) continue;
    const key = trimmed.slice(0, index).trim();
    const value = trimmed.slice(index + 1).trim().replace(/^["']|["']$/g, "");
    if (!process.env[key]) process.env[key] = value;
  }
}
