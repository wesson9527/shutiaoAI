---
name: shutiao-ai
description: Use when creating or customizing a desktop pet voice assistant that turns a user's cat/pet/IP character into a Hermes/Codex/Agent voice companion with local web UI, desktop wrapper, persona prompt, speech input, and TTS output.
---

# shutiao-ai

Build a lightweight desktop pet voice assistant: a character image + persona prompt + speech input + TTS + local Agent/Hermes backend + desktop wrapper.

## Core workflow

1. **Define the character**
   - Ask for or use a pet/IP image.
   - Keep one clean main visual for the app.
   - Avoid adding unrelated poses, stickers, or decorative elements unless requested.
   - Store project assets under `web/assets/`.

2. **Write the persona**
   - Give the assistant a name, gender/voice direction, temperament, catchphrases, and response constraints.
   - Keep spoken replies short, warm, and natural.
   - Put persona instructions server-side before forwarding user messages to Hermes/Agent.

3. **Create the local web MVP**
   - Build a single-screen UI with: character visual, voice button, status, optional text fallback, show/hide/quit controls.
   - Avoid dashboard-like AI control panels.
   - Use a warm character-led design, stable dimensions, and simple states: idle, listening, thinking, speaking, error.

4. **Wire Agent/Hermes**
   - Add a local server endpoint such as `POST /api/chat`.
   - Forward the user's text to Hermes CLI or the user's Agent API.
   - Preserve session IDs when the backend supports them.

5. **Add voice**
   - For quick prototypes, use Web Speech for speech-to-text only if stable enough.
   - If Web Speech is unstable in Electron, switch to native recording + ASR.
   - For TTS, prefer a natural provider over browser `speechSynthesis`. Fast MVP option: Edge Neural TTS.
   - Cache generated audio files locally.

6. **Make it desktop**
   - Wrap the local web app in Electron or Tauri.
   - Add an always-on-top small window, hide/quit controls, tray/menu item, and a show/hide shortcut.
   - Start or reuse the local server from the desktop wrapper.

## Recommended quick stack

- Local server: Node.js + Express
- Desktop MVP: Electron
- Lower-footprint desktop later: Tauri
- Hermes bridge: `hermes chat -Q -q`
- TTS MVP: Python `edge-tts`
- Future ASR: Whisper, Faster-Whisper, OmniVoice, or platform-native recording + ASR

## Guardrails

- Do not clone real human voices without explicit authorization.
- Do not overbuild tools before the voice loop works.
- Keep the first version focused on: speak → agent reply → natural voice playback.
- If the user asks for a GitHub-ready project, include a product README, `.env.example`, install/run commands, and screenshots if available.
