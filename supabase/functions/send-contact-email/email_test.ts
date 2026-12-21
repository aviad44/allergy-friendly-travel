// Run: deno test supabase/functions/send-contact-email/
import { cleanReplyToEmail, escapeHtml } from "./email.ts";

function assertEquals(a: unknown, b: unknown, msg = "") {
  if (a !== b) throw new Error(`${msg} expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
}

Deno.test("valid addresses are kept (trimmed)", () => {
  assertEquals(cleanReplyToEmail("dp@example.gr"), "dp@example.gr");
  assertEquals(cleanReplyToEmail("  first.last+tag@sub.example.co.uk "), "first.last+tag@sub.example.co.uk");
});

Deno.test("anything that could add a header or a second recipient is refused", () => {
  for (const bad of [
    "", "   ", "no-at-sign", "a@b", "a@b.c", "a@@b.com", "a b@c.com",
    "a@b.com\r\nBcc: x@y.com", "a@b.com\nx", "a@b.com, c@d.com", "a@b.com;c@d.com",
    "Name <a@b.com>", "\"q\"@b.com", "a@-b.com", "a@b-.com", "a@.b.com",
    "x".repeat(65) + "@b.com", "a@" + "b".repeat(250) + ".com",
  ]) {
    assertEquals(cleanReplyToEmail(bad), null, JSON.stringify(bad));
  }
  assertEquals(cleanReplyToEmail(undefined), null);
  assertEquals(cleanReplyToEmail(42), null);
});

Deno.test("HTML is escaped", () => {
  assertEquals(escapeHtml(`<a href="x">'&'</a>`), "&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;");
});
