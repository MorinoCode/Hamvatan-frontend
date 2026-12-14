import type { ChatLanguage, ChatSuggestion } from '@/services/chatService'

export interface ChatCopy {
  title: string
  agent: string
  online: string
  thinking: string
  open: string
  close: string
  placeholder: string
  send: string
  hint: string
  error: string
  greeting: string
  suggestions: ChatSuggestion[]
}

// متن رابط کاربری چت. پاسخ‌ها از سرور و به زبان تشخیص‌داده‌شده می‌آیند؛
// این فایل فقط برچسب‌ها و حالت‌های خود ویجت را ترجمه می‌کند.
export const CHAT_COPY: Record<ChatLanguage, ChatCopy> = {
  fa: {
    title: 'دستیار هموطن',
    agent: 'ربات هوش مصنوعی',
    online: 'آنلاین',
    thinking: 'در حال فکر کردن…',
    open: 'گفتگو با دستیار هوش مصنوعی',
    close: 'بستن دستیار سایت',
    placeholder: 'سؤالت را دربارهٔ سایت بنویس…',
    send: 'ارسال',
    hint: 'پاسخ‌ها فقط دربارهٔ همین سایت است و گفتگو ذخیره نمی‌شود.',
    error: 'ارتباط با دستیار برقرار نشد؛ کمی بعد دوباره تلاش کن.',
    greeting:
      'سلام! من ربات هوش مصنوعی هموطن هستم و همین حالا آنلاینم. دربارهٔ بخش‌های سایت بپرس: خبر، کاریابی، آگهی‌های متفرقه، کسب‌وکارها و تبلیغات. به فارسی، سوئدی یا انگلیسی پاسخ می‌دهم.',
    suggestions: [
      { label: 'بخش اخبار چه دسته‌هایی دارد؟', message: 'بخش اخبار چه دسته‌هایی دارد؟' },
      { label: 'چطور آگهی کاری ثبت کنم؟', message: 'چطور آگهی کاری ثبت کنم؟' },
      { label: 'چطور در سایت تبلیغ کنم؟', message: 'چطور در سایت تبلیغ کنم؟' },
    ],
  },
  sv: {
    title: 'Hamvatan-assistenten',
    agent: 'AI-assistent',
    online: 'Online',
    thinking: 'Tänker…',
    open: 'Chatta med AI-assistenten',
    close: 'Stäng sajtens assistent',
    placeholder: 'Skriv din fråga om sajten…',
    send: 'Skicka',
    hint: 'Svaren handlar bara om den här sajten och chatten sparas inte.',
    error: 'Kunde inte nå assistenten. Försök igen om en stund.',
    greeting:
      'Hej! Jag är Hamvatans AI-assistent och är online nu. Fråga om sajtens delar: nyheter, jobb, annonser, företag och annonsering. Jag svarar på persiska, svenska eller engelska.',
    suggestions: [
      { label: 'Vilka nyhetskategorier finns?', message: 'Vilka nyhetskategorier finns?' },
      { label: 'Hur lägger jag upp en jobbannons?', message: 'Hur lägger jag upp en jobbannons?' },
      { label: 'Hur annonserar jag på sajten?', message: 'Hur annonserar jag på sajten?' },
    ],
  },
  en: {
    title: 'Hamvatan assistant',
    agent: 'AI assistant',
    online: 'Online',
    thinking: 'Thinking…',
    open: 'Chat with the AI assistant',
    close: 'Close the site assistant',
    placeholder: 'Ask about the site…',
    send: 'Send',
    hint: 'Answers cover this site only, and the chat is not stored.',
    error: 'Could not reach the assistant. Try again in a moment.',
    greeting:
      "Hi! I'm Hamvatan's AI assistant, and I'm online now. Ask about the site: news, jobs, classifieds, businesses and advertising. I answer in Persian, Swedish or English.",
    suggestions: [
      { label: 'Which news categories are there?', message: 'Which news categories are there?' },
      { label: 'How do I post a job ad?', message: 'How do I post a job ad?' },
      { label: 'How do I advertise on the site?', message: 'How do I advertise on the site?' },
    ],
  },
}
