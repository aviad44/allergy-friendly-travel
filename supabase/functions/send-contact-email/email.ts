// Helpers for send-contact-email, kept apart from index.ts so they can be
// tested without starting the server. Test: deno test supabase/functions/send-contact-email/
// Strict enough to be safe in a Reply-To header: one plain address, no
// display name, no separators, no line breaks.
const EMAIL_RE = /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$/;

export function cleanReplyToEmail(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const email = value.trim();
  if (email.length === 0 || email.length > 254) return null;
  if (!EMAIL_RE.test(email)) return null;
  const [local, domain] = email.split("@");
  if (local.length > 64 || !/\.[A-Za-z]{2,}$/.test(domain)) return null;
  return email;
}

export function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
