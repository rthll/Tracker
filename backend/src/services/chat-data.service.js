import { db } from "../config/firebase-admin.js";

const HISTORY_LIMIT = 20;
const CONVERSATIONS_LIMIT = 30;
const N8N_TIMEOUT_MS = 12_000;

function createExposedError(message, statusCode) {
  const err = new Error(message);
  err.statusCode = statusCode;
  err.expose = true;
  return err;
}

function chatsRef(userId) {
  return db.collection(`users/${userId}/chats`);
}

function chatRef(userId, chatId) {
  return db.doc(`users/${userId}/chats/${chatId}`);
}

function messagesRef(userId, chatId) {
  return db.collection(`users/${userId}/chats/${chatId}/messages`);
}

function notFound(msg) {
  const err = new Error(msg);
  err.statusCode = 404;
  return err;
}

export async function listConversations(userId) {
  const snap = await chatsRef(userId)
    .orderBy("updatedAt", "desc")
    .limit(CONVERSATIONS_LIMIT)
    .get();

  return snap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
}

export async function createConversation(userId) {
  const now = new Date().toISOString();
  const ref = chatsRef(userId).doc();
  const data = { title: "Nova conversa", createdAt: now, updatedAt: now };
  await ref.set(data);
  return { id: ref.id, ...data };
}

export async function getMessages(userId, chatId) {
  const snap = await chatRef(userId, chatId).get();
  if (!snap.exists) throw notFound("Conversa não encontrada.");

  const msgsSnap = await messagesRef(userId, chatId)
    .orderBy("createdAt", "asc")
    .get();

  return msgsSnap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
}

export async function sendMessage(userId, chatId, content, n8nWebhookUrl) {
  const ref = chatRef(userId, chatId);
  const chatSnap = await ref.get();
  if (!chatSnap.exists) throw notFound("Conversa não encontrada.");

  const msgs = messagesRef(userId, chatId);
  const userTimeMs = Date.now();
  const userNow = new Date(userTimeMs).toISOString();

  // Fetch recent history before calling the agent
  const historySnap = await msgs
    .orderBy("createdAt", "desc")
    .limit(HISTORY_LIMIT)
    .get();

  const history = historySnap.docs
    .map((doc) => doc.data())
    .reverse()
    .map((m) => ({ role: m.role, content: m.content }));

  // Call N8N before persisting so errors/timeouts do not pollute Firestore history
  let responseContent;
  try {
    const n8nRes = await fetch(n8nWebhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, conversationId: chatId, message: content, history }),
      signal: AbortSignal.timeout(N8N_TIMEOUT_MS),
    });
    if (!n8nRes.ok) throw new Error(`N8N status ${n8nRes.status}`);
    const data = await n8nRes.json();
    const payload = Array.isArray(data) ? data[0] : data;
    const text = typeof payload?.response === "string" ? payload.response.trim() : "";
    if (!text) throw new Error("N8N returned empty response");
    responseContent = text;
  } catch (err) {
    console.error("[chat] N8N error:", err.message);
    if (err.name === "TimeoutError" || err.name === "AbortError") {
      throw createExposedError("O agente demorou muito para responder. Tente novamente.", 504);
    }
    throw createExposedError("Não foi possível obter resposta do agente no momento. Tente novamente.", 502);
  }

  // Persist user + assistant messages and metadata atomically
  const assistantTimeMs = Math.max(Date.now(), userTimeMs + 1);
  const assistantNow = new Date(assistantTimeMs).toISOString();
  const userMsgRef = msgs.doc();
  const assistantMsgRef = msgs.doc();
  const assistantMsg = { role: "assistant", content: responseContent, createdAt: assistantNow };

  const chatData = chatSnap.data();
  const update = { updatedAt: assistantNow };
  if (chatData.title === "Nova conversa") {
    update.title = content.trim().slice(0, 50) + (content.length > 50 ? "…" : "");
  }

  const batch = db.batch();
  batch.set(userMsgRef, { role: "user", content, createdAt: userNow });
  batch.set(assistantMsgRef, assistantMsg);
  batch.update(ref, update);
  await batch.commit();

  return { id: assistantMsgRef.id, ...assistantMsg };
}
