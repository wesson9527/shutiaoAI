const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

const statusEl = document.querySelector("#status");
const petEl = document.querySelector("#pet");
const conversationEl = document.querySelector("#conversation");
const textInput = document.querySelector("#textInput");
const talkBtn = document.querySelector("#talkBtn");
const sendBtn = document.querySelector("#sendBtn");
const clearBtn = document.querySelector("#clearBtn");
const speakToggle = document.querySelector("#speakToggle");
const talkTitle = document.querySelector("#talkTitle");
const talkHint = document.querySelector("#talkHint");
const referenceBtn = document.querySelector("#referenceBtn");
const referenceDialog = document.querySelector("#referenceDialog");
const closeReferenceBtn = document.querySelector("#closeReferenceBtn");
const hideBtn = document.querySelector("#hideBtn");
const quitBtn = document.querySelector("#quitBtn");

let recognition = null;
let recognizing = false;
let speakReplies = localStorage.getItem("hermesVoiceSpeak") !== "0";
let sessionId = localStorage.getItem("hermesVoiceSession") || "";
let preferredVoice = null;
let activeAudio = null;
let pendingStop = false;
let wantsListening = false;
let finalTranscript = "";
let interimTranscript = "";

setSpeakButton();
loadPreferredVoice();
checkHealth();

if (SpeechRecognition) {
  recognition = new SpeechRecognition();
  recognition.lang = "zh-CN";
  recognition.interimResults = true;
  recognition.continuous = true;

  recognition.onstart = () => {
    recognizing = true;
    pendingStop = false;
    talkBtn.classList.add("recording");
    talkTitle.textContent = "正在听你说";
    talkHint.textContent = "说完再点一下";
    setMode("listening", "薯条竖起耳朵，在认真听你说。");
  };

  recognition.onresult = (event) => {
    interimTranscript = "";
    for (const result of event.results) {
      if (result.isFinal) finalTranscript += result[0].transcript;
      else interimTranscript += result[0].transcript;
    }
    textInput.value = `${finalTranscript}${interimTranscript}`.trim();
  };

  recognition.onerror = (event) => {
    if (wantsListening && !pendingStop && ["no-speech", "network", "aborted"].includes(event.error)) {
      setMode("listening", "薯条还在听，刚刚那一下没有听清。");
      return;
    }
    addBubble("error", `语音识别失败：${event.error}`);
    setMode("idle", "薯条刚刚没听清，可以再说一次，也可以悄悄打字。");
  };

  recognition.onend = () => {
    recognizing = false;
    if (wantsListening && !pendingStop) {
      setTimeout(() => {
        if (!wantsListening || recognizing) return;
        try {
          recognition.start();
        } catch {
          setMode("listening", "薯条还在等你说话。");
        }
      }, 180);
      return;
    }

    talkBtn.classList.remove("recording");
    talkTitle.textContent = "点一下开始说话";
    talkHint.textContent = "说完后再点一下，薯条会去问 Hermes";
    pendingStop = false;
    wantsListening = false;
    const text = textInput.value.trim();
    finalTranscript = "";
    interimTranscript = "";
    if (text) sendMessage(text);
    else setMode("idle", "薯条歪了歪头，刚刚好像没有听到。");
  };
} else {
  talkBtn.disabled = true;
  talkBtn.textContent = "语音不可用";
  setMode("idle", "这个浏览器听不见，先打字找薯条也可以。");
}

talkBtn.addEventListener("click", () => {
  if (!recognition) return;
  if (wantsListening) {
    wantsListening = false;
    pendingStop = true;
    talkTitle.textContent = "正在收尾";
    talkHint.textContent = "薯条马上把话听完";
    if (recognizing) recognition.stop();
    return;
  }
  window.speechSynthesis?.cancel();
  activeAudio?.pause();
  textInput.value = "";
  finalTranscript = "";
  interimTranscript = "";
  wantsListening = true;
  try {
    recognition.start();
  } catch {
    wantsListening = false;
    setMode("idle", "薯条的麦克风没有启动成功，可以再点一次。");
  }
});

hideBtn.addEventListener("click", () => desktopAction("hide"));
quitBtn.addEventListener("click", () => desktopAction("quit"));

sendBtn.addEventListener("click", () => {
  const text = textInput.value.trim();
  if (text) sendMessage(text);
});

textInput.addEventListener("keydown", (event) => {
  if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
    const text = textInput.value.trim();
    if (text) sendMessage(text);
  }
});

clearBtn.addEventListener("click", () => {
  conversationEl.innerHTML = "";
  textInput.value = "";
  sessionId = "";
  localStorage.removeItem("hermesVoiceSession");
  setMode("idle", "薯条把小毯子铺平了，我们重新开始。");
});

speakToggle.addEventListener("click", () => {
  speakReplies = !speakReplies;
  localStorage.setItem("hermesVoiceSpeak", speakReplies ? "1" : "0");
  if (!speakReplies) window.speechSynthesis?.cancel();
  setSpeakButton();
});

referenceBtn.addEventListener("click", () => {
  if (referenceDialog?.showModal) referenceDialog.showModal();
});

closeReferenceBtn.addEventListener("click", () => {
  referenceDialog.close();
});

referenceDialog.addEventListener("click", (event) => {
  if (event.target === referenceDialog) referenceDialog.close();
});

function stopRecognition() {
  if (recognition && recognizing) recognition.stop();
}

async function desktopAction(action) {
  try {
    await fetch(`/desktop/${action}`, { method: "POST" });
  } catch {
    if (action === "hide") window.close();
  }
}

async function sendMessage(text) {
  addBubble("user", text);
  textInput.value = "";
  setBusy(true);
  setMode("thinking", "薯条正在轻轻扒拉 Hermes，等它把答案带回来。");

  try {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: text, resume: sessionId }),
    });
    const data = await response.json();
    if (!response.ok || !data.ok) {
      throw new Error(data.error || "Hermes request failed");
    }

    if (data.sessionId) {
      sessionId = data.sessionId;
      localStorage.setItem("hermesVoiceSession", sessionId);
    }

    addBubble("assistant", data.reply);
    setMode("speaking", "薯条叼着答案回来了，轻轻念给你听。");
    if (speakReplies) speak(data.reply);
    else setMode("idle", "薯条趴好了，可以继续说。");
  } catch (error) {
    addBubble("error", error.message);
    setMode("idle", "薯条被卡住了一下，先看看服务日志。");
  } finally {
    setBusy(false);
  }
}

function addBubble(type, text) {
  const bubble = document.createElement("div");
  bubble.className = `bubble ${type}`;
  bubble.textContent = text;
  conversationEl.appendChild(bubble);
  conversationEl.scrollTop = conversationEl.scrollHeight;
}

function setMode(mode, status) {
  petEl.className = "pet-card";
  if (mode !== "idle") petEl.classList.add(mode);
  statusEl.textContent = status;
}

function setBusy(busy) {
  sendBtn.disabled = busy;
  talkBtn.disabled = busy || !recognition;
}

async function speak(text) {
  activeAudio?.pause();
  activeAudio = null;
  try {
    const response = await fetch("/api/tts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
    });
    const data = await response.json();
    if (!response.ok || !data.ok || !data.audioUrl) {
      throw new Error(data.error || "TTS failed");
    }
    activeAudio = new Audio(data.audioUrl);
    activeAudio.onended = () => setMode("idle", "薯条趴好了，可以继续说。");
    activeAudio.onerror = () => speakWithSystemVoice(text);
    await activeAudio.play();
    return;
  } catch {
    speakWithSystemVoice(text);
  }
}

function speakWithSystemVoice(text) {
  if (!window.speechSynthesis) {
    setMode("idle", "浏览器不支持朗读，薯条只好安静递纸条。");
    return;
  }
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "zh-CN";
  utterance.rate = 0.9;
  utterance.pitch = 1.08;
  utterance.volume = 0.92;
  if (preferredVoice) utterance.voice = preferredVoice;
  utterance.onend = () => setMode("idle", "薯条趴好了，可以继续说。");
  utterance.onerror = () => setMode("idle", "朗读失败了，薯条把字留在屏幕上。");
  window.speechSynthesis.speak(utterance);
}

function setSpeakButton() {
  speakToggle.textContent = speakReplies ? "温柔朗读开" : "温柔朗读关";
  speakToggle.setAttribute("aria-pressed", String(speakReplies));
}

function loadPreferredVoice() {
  if (!window.speechSynthesis) return;
  const choose = () => {
    const voices = window.speechSynthesis.getVoices();
    preferredVoice =
      voices.find((voice) => /zh|cmn|Chinese|普通话|中文/i.test(`${voice.lang} ${voice.name}`) && /female|xiaoxiao|tingting|mei|hanhan|siri/i.test(voice.name)) ||
      voices.find((voice) => /zh|cmn|Chinese|普通话|中文/i.test(`${voice.lang} ${voice.name}`)) ||
      voices.find((voice) => /female|siri/i.test(voice.name)) ||
      null;
  };
  choose();
  window.speechSynthesis.onvoiceschanged = choose;
}

async function checkHealth() {
  try {
    const response = await fetch("/api/health");
    const data = await response.json();
    if (!data.hermesExists) {
      addBubble("error", `找不到 Hermes CLI：${data.hermesBin}`);
    }
  } catch {
    addBubble("error", "后端服务未连接");
  }
}
