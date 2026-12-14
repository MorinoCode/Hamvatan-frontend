/** حروف اول نام کسب‌وکار برای وقتی که لوگو ثبت نشده است. */
export function businessInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0))
    .join('')
    .toUpperCase()
}
