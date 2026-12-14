/// <reference types="vite/client" />

// متغیرهای محیطی که پروژه واقعاً می‌خواند؛ تایپو شدنشان جلوی تایپوی نام را می‌گیرد.
interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string
  readonly VITE_API_PROXY_TARGET?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
