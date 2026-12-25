import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { Link } from 'react-router-dom'
import { X } from 'lucide-react'
import { useChat } from '@/hooks/useChat'
import { CHAT_COPY } from './chatCopy'
import RobotAvatar from './RobotAvatar'
import './ChatPanel.css'

const MIN_MESSAGE_LENGTH = 2
const MAX_MESSAGE_LENGTH = 500

// همان قاعدهٔ سرور (`2..500` نویسه پس از trim) تا پیام نامعتبر اصلاً فرستاده نشود.
const isSendable = (value: string) => value.trim().length >= MIN_MESSAGE_LENGTH

interface ChatPanelProps {
  /** باز بودن پنل؛ در حالت بسته در DOM می‌ماند تا پیام‌ها از دست نروند. */
  open: boolean
  onClose: () => void
}

/**
 * پنل گفتگو و تمام منطق چت. این ماژول عمداً از `ChatWidget` جدا و با
 * `React.lazy` بارگذاری می‌شود: دکمهٔ شناور در چانک اولیه می‌ماند (بدون پرش
 * یا تأخیر در ظاهر شدن) و کد/استایل/درخواست‌های چت فقط وقتی لازم شد می‌آید.
 *
 * ویجت فقط متن ساده رندر می‌کند، لینک‌ها را با `react-router` می‌سازد و هیچ
 * HTML دریافتی را اجرا نمی‌کند. پیام‌ها در حافظهٔ همین تب می‌مانند.
 */
export default function ChatPanel({ open, onClose }: ChatPanelProps) {
  const [draft, setDraft] = useState('')
  const initialCopy = CHAT_COPY.fa
  const { messages, language, suggestions, pending, failed, errorMessage, send } = useChat({
    greeting: initialCopy.greeting,
    initialSuggestions: initialCopy.suggestions,
  })

  const copy = CHAT_COPY[language]
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const messagesRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (open) inputRef.current?.focus()
  }, [open])

  useEffect(() => {
    // ظرف پیام‌ها در همین رندر همیشه mount است؛ گارد «نبودن» مرده بود.
    const container = messagesRef.current!
    container.scrollTop = container.scrollHeight
  }, [messages, pending, failed])

  const submit = (event?: FormEvent) => {
    event?.preventDefault()
    if (!isSendable(draft) || pending) return
    const text = draft
    setDraft('')
    void Promise.resolve(send(text)).then((ok) => {
      if (ok === false) setDraft((prev) => prev || text)
    })
  }

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    // Enter می‌فرستد، Shift+Enter خط جدید می‌گذارد و حالت ترکیب IME دست‌نخورده می‌ماند.
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return
    event.preventDefault()

    // مقدار مستقیم از خود textarea خوانده می‌شود؛ state ممکن است در همان تیک
    // هنوز به‌روز نشده باشد (تایپ سریع یا ورودی خودکار).
    const value = event.currentTarget.value
    if (!isSendable(value) || pending) return
    setDraft('')
    void Promise.resolve(send(value)).then((ok) => {
      if (ok === false) setDraft((prev) => prev || value)
    })
  }

  return (
    // دستیار فارسی است حتی وقتی سند (صفحهٔ /sv خبر) sv/ltr می‌شود.
    <section
      id="site-chat-panel"
      className="chat__panel"
      role="dialog"
      aria-label={copy.title}
      hidden={!open}
      lang="fa"
      dir="rtl"
      onKeyDown={(event) => {
        if (event.key === 'Escape') onClose()
      }}
    >
      <header className="chat__header">
        <RobotAvatar size={42} thinking={pending} className="chat__header-robot" />
        <div className="chat__heading">
          <span className="chat__title">{copy.title}</span>
          <span className="chat__meta">
            <span className="chat__online" aria-hidden="true" />
            {copy.online} · {copy.agent}
          </span>
        </div>
        <button type="button" className="chat__close" aria-label={copy.close} onClick={onClose}>
          <X size={18} strokeWidth={2.6} aria-hidden="true" />
        </button>
      </header>

      <div className="chat__messages" ref={messagesRef} role="log" aria-live="polite">
        {messages.map((message) => (
          <div key={message.id} className={`chat__message chat__message--${message.role}`}>
            {message.role === 'assistant' && (
              <RobotAvatar size={28} className="chat__message-robot" />
            )}
            <div className="chat__message-body">
              <p className="chat__bubble" dir="auto">
                {message.text}
              </p>
              {message.links.length > 0 && (
                <ul className="chat__links">
                  {message.links.map((link) => (
                    <li key={`${message.id}-${link.to}`}>
                      <Link className="chat__link" to={link.to} dir="auto">
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        ))}

        {pending && (
          <div className="chat__message chat__message--assistant">
            <RobotAvatar size={28} thinking className="chat__message-robot" />
            <p className="chat__bubble chat__bubble--typing" role="status">
              <span className="chat__dots" aria-hidden="true">
                <span />
                <span />
                <span />
              </span>
              <span className="chat__typing-label">{copy.thinking}</span>
            </p>
          </div>
        )}

        {failed && (
          <p className="chat__status chat__status--error" role="alert">
            {errorMessage || copy.error}
          </p>
        )}
      </div>

      {!pending && suggestions.length > 0 && (
        <div className="chat__suggestions">
          {suggestions.map((suggestion) => (
            <button
              key={suggestion.label}
              type="button"
              className="chat__chip"
              onClick={() => void send(suggestion.message)}
            >
              {suggestion.label}
            </button>
          ))}
        </div>
      )}

      <form className="chat__form" onSubmit={submit}>
        <label className="chat__sr-only" htmlFor="site-chat-input">
          {copy.placeholder}
        </label>
        <textarea
          id="site-chat-input"
          ref={inputRef}
          className="chat__input"
          value={draft}
          onChange={(event) => setDraft(event.target.value.slice(0, MAX_MESSAGE_LENGTH))}
          onKeyDown={onKeyDown}
          placeholder={copy.placeholder}
          rows={1}
          maxLength={MAX_MESSAGE_LENGTH}
          dir="auto"
          autoComplete="off"
        />
        <button type="submit" className="chat__send" disabled={!isSendable(draft) || pending}>
          {copy.send}
        </button>
      </form>

      <p className="chat__hint">{copy.hint}</p>
    </section>
  )
}
