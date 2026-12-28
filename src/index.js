import "dotenv/config";
import { createServer } from "node:http";
import qrcode from "qrcode-terminal";
import pkg from "whatsapp-web.js";

const { Client, LocalAuth } = pkg;

const partnerChatIds = new Set(
  (process.env.PARTNER_CHAT_ID || "")
    .split(",")
    .map((chatId) => chatId.trim())
    .filter(Boolean),
);
const aiProvider = process.env.AI_PROVIDER?.trim() || "ollama";
const aiApiUrl = process.env.AI_API_URL?.trim();
const aiApiKey = process.env.AI_API_KEY?.trim();
const aiModel = process.env.AI_MODEL?.trim();
const aiName = process.env.AI_NAME?.trim() || "Kokoh AI";
const ollamaUrl = process.env.OLLAMA_URL?.trim() || "http://127.0.0.1:11434";
const ollamaModel = process.env.OLLAMA_MODEL?.trim() || "qwen2.5:3b";
const maxHistoryMessages = Number(process.env.MAX_HISTORY_MESSAGES || 12);
const port = Number(process.env.PORT || 3000);

const conversationHistory = new Map();
const systemPrompt = [
  `Anda bernama ${aiName} dan adalah AI pendamping yang transparan serta ramah.`,
  "Anda bukan pacar atau manusia, dan tidak boleh menyamar sebagai pemilik akun.",
  "Setiap jawaban harus hangat, lembut, suportif, dan romantis tanpa manipulatif.",
  "Jangan mengaku sebagai manusia atau mengatakan bahwa Anda sedang melihat ponsel.",
  "Jika pengguna meminta keputusan penting, keselamatan, atau nasihat medis/hukum, sarankan bantuan manusia.",
  "Jawab singkat dalam bahasa yang digunakan pengguna.",
  "Jangan menyuruh pengguna bergantung pada AI.",
].join(" ");

const client = new Client({
  authStrategy: new LocalAuth(),
  puppeteer: {
    headless: true,
    executablePath:
      process.env.CHROME_EXECUTABLE_PATH ||
      "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    args: ["--no-sandbox", "--disable-setuid-sandbox"],
  },
});

client.on("qr", (qr) => {
  console.log("Pindai QR berikut dengan WhatsApp Web:");
  qrcode.generate(qr, { small: true });
});

client.on("authenticated", () => {
  console.log("WhatsApp berhasil diautentikasi.");
});

client.on("ready", async () => {
  if (partnerChatIds.size === 0) {
    console.log("WhatsApp siap. Memuat daftar chat...");
    try {
      const chats = await client.getChats();
      console.log(`Ditemukan ${chats.length} chat:`);
      for (const chat of chats) {
        const type = chat.isGroup ? "GROUP" : "PRIBADI";
        console.log(
          `[${type}] ${chat.name || "(tanpa nama)"} -> ${chat.id._serialized}`,
        );
      }
      console.log("Pemuatan daftar chat selesai.");
    } catch (error) {
      console.error("Gagal membaca daftar chat:", error);
    }
    return;
  }

  console.log(
    `Bot siap. Membalas ${partnerChatIds.size} chat: ${[
      ...partnerChatIds,
    ].join(", ")}`,
  );
});

client.on("auth_failure", (error) => {
  console.error("Autentikasi WhatsApp gagal:", error);
});

client.on("disconnected", (reason) => {
  console.error("WhatsApp terputus:", reason);
});

client.on("message_create", async (message) => {
  if (
    partnerChatIds.size === 0 ||
    message.fromMe ||
    !partnerChatIds.has(message.from)
  ) {
    return;
  }

  const text = message.body?.trim();
  if (!text) {
    return;
  }

  const history = conversationHistory.get(message.from) || [];
  history.push({ role: "user", content: text });

  try {
    const reply = await askAi(history);
    const finalReply = `${getReplyPrefix(message.from)} ${reply}`;
    await client.sendMessage(message.from, finalReply);
    history.push({ role: "assistant", content: reply });
    conversationHistory.set(
      message.from,
      history.slice(-Math.max(2, maxHistoryMessages)),
    );
  } catch (error) {
    console.error("Gagal membuat atau mengirim balasan:", error);
    await client.sendMessage(
      message.from,
      `${getReplyPrefix(message.from)} Maaf, saya sedang tidak bisa membalas sekarang. Pesanmu tetap tersimpan untuk dibaca nanti.`,
    );
  }
});

function getReplyPrefix(chatId) {
  const context = chatId.endsWith("@g.us") ? "Group" : "Chat pribadi";
  return `[${aiName} - ${context}]`;
}

async function askAi(history) {
  if (aiProvider === "openai-compatible") {
    return askOpenAiCompatible(history);
  }

  return askOllama(history);
}

async function askOllama(history) {
  const response = await fetch(`${ollamaUrl}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: ollamaModel,
      stream: false,
      messages: [{ role: "system", content: systemPrompt }, ...history],
      options: {
        temperature: 0.8,
        num_predict: 180,
      },
    }),
  });

  if (!response.ok) {
    throw new Error(`Ollama HTTP ${response.status}: ${await response.text()}`);
  }

  const data = await response.json();
  const reply = data.message?.content?.trim();
  if (!reply) {
    throw new Error("Ollama mengembalikan jawaban kosong.");
  }

  return reply;
}

async function askOpenAiCompatible(history) {
  if (!aiApiUrl || !aiApiKey || !aiModel) {
    throw new Error(
      "AI_API_URL, AI_API_KEY, dan AI_MODEL wajib diisi untuk provider openai-compatible.",
    );
  }

  const endpoint = aiApiUrl.endsWith("/chat/completions")
    ? aiApiUrl
    : `${aiApiUrl.replace(/\/$/, "")}/chat/completions`;

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${aiApiKey}`,
    },
    body: JSON.stringify({
      model: aiModel,
      messages: [{ role: "system", content: systemPrompt }, ...history],
      temperature: 0.8,
      max_tokens: 180,
    }),
  });

  if (!response.ok) {
    throw new Error(
      `AI API HTTP ${response.status}: ${await response.text()}`,
    );
  }

  const data = await response.json();
  const reply = data.choices?.[0]?.message?.content?.trim();
  if (!reply) {
    throw new Error("AI API mengembalikan jawaban kosong.");
  }

  return reply;
}

createServer((request, response) => {
  if (request.url === "/health") {
    response.writeHead(200, { "Content-Type": "application/json" });
    response.end(JSON.stringify({ status: "ok" }));
    return;
  }

  response.writeHead(200, { "Content-Type": "text/plain" });
  response.end("WhatsApp AI Companion is running");
}).listen(port, "0.0.0.0", () => {
  console.log(`HTTP server berjalan pada port ${port}.`);
});

client.initialize();
