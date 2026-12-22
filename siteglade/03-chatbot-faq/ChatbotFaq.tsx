"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { FormEvent } from "react";
import faqData from "./faq-data.json";
import styles from "./ChatbotFaq.module.css";

const suggestions = faqData.slice(0, 5);
const fallback = "Mình chưa tìm được câu trả lời phù hợp. Bạn có thể hỏi ngắn hơn hoặc chọn Gặp nhân viên.";

function normalize(text: string) {
  return text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "")
    .replace(/đ/g, "d").replace(/[^a-z0-9]+/g, " ").trim();
}

function findAnswer(question: string) {
  const query = normalize(question);
  if (!query) return fallback;

  const exact = faqData.find((intent) => normalize(intent.question) === query);
  if (exact) return exact.answer;

  const phrase = ` ${query} `;
  let bestScore = 0;
  let answer = fallback;
  for (const intent of faqData) {
    const score = Math.max(0, ...intent.keywords.map((keyword) => {
      const normalized = normalize(keyword);
      return phrase.includes(` ${normalized} `) ? normalized.split(" ").length : 0;
    }));
    if (score > bestScore) {
      bestScore = score;
      answer = intent.answer;
    } else if (score > 0 && score === bestScore) {
      answer = fallback;
    }
  }
  return answer;
}

type Message = { from: "bot" | "user"; text: string };

export default function ChatbotFaq() {
  const panelId = useId();
  const launcher = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [messages, setMessages] = useState<Message[]>([
    { from: "bot", text: "Chào bạn! Hãy chọn một câu hỏi hoặc nhập điều bạn muốn biết." },
  ]);

  useEffect(() => {
    if (open) input.current?.focus();
  }, [open]);

  useEffect(() => {
    if (open && log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [messages, open]);

  function close() {
    setOpen(false);
    launcher.current?.focus();
  }

  function ask(text: string) {
    const question = text.trim();
    if (!question) return;
    const answer = findAnswer(question);
    setMessages((current) => [...current, { from: "user", text: question }, { from: "bot", text: answer }]);
    setDraft("");
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    ask(draft);
  }

  function requestHuman() {
    setMessages((current) => [...current, {
      from: "bot",
      text: "Kênh chuyển nhân viên chưa được kết nối; chưa có yêu cầu nào được gửi.",
    }]);
  }

  return (
    <aside className={styles.widget} aria-label="Chatbot FAQ" lang="vi">
      {open && (
        <section id={panelId} className={styles.panel} aria-labelledby={`${panelId}-title`}
          onKeyDown={(event) => { if (event.key === "Escape") close(); }}>
          <header className={styles.header}>
            <h2 id={`${panelId}-title`}>Hỏi đáp OpenRemoteHub</h2>
            <button type="button" onClick={close}>Đóng</button>
          </header>
          <div className={styles.log} role="log" aria-label="Cuộc trò chuyện" ref={log} tabIndex={0}>
            {messages.map((message, index) => (
              <p key={index} className={message.from === "user" ? styles.user : styles.bot}>
                <strong>{message.from === "user" ? "Bạn: " : "FAQ: "}</strong>{message.text}
              </p>
            ))}
          </div>
          <div className={styles.suggestions} aria-label="Câu hỏi gợi ý" role="group">
            {suggestions.map((intent) => (
              <button type="button" key={intent.id} onClick={() => ask(intent.question)}>{intent.question}</button>
            ))}
          </div>
          <form className={styles.form} onSubmit={submit}>
            <input ref={input} aria-label="Câu hỏi của bạn" placeholder="Nhập câu hỏi…"
              maxLength={300} value={draft} onChange={(event) => setDraft(event.target.value)} />
            <button type="submit" disabled={!draft.trim()}>Gửi</button>
          </form>
          <button type="button" className={styles.handoff} onClick={requestHuman}>Gặp nhân viên</button>
        </section>
      )}
      <button ref={launcher} type="button" className={styles.launcher} aria-expanded={open}
        aria-controls={open ? panelId : undefined} onClick={() => open ? close() : setOpen(true)}>
        {open ? "Thu gọn chat" : "Mở chat FAQ"}
      </button>
    </aside>
  );
}
