// تنها منبع نام نمایشی پلتفرم در سایت.
// `env.appName` همین مقدار را می‌خواند و `vite.config.ts` هم با transformIndexHtml
// جای `%APP_NAME%` را در index.html (عنوان و توضیح اولیه برای سئو/اولین پینت) پر می‌کند؛
// پس هیچ نسخه‌ی دومی از نام در HTML یا کامپوننت‌ها نگه‌داری نمی‌شود.
export const APP_NAME = 'Hamvatan.se'
