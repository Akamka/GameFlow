type EmailPayload = {
  to: string;
  subject: string;
  html: string;
  text: string;
};

type SendResult = { ok: true; id?: string } | { ok: false; error: string };

const RESEND_API_KEY = process.env.RESEND_API_KEY ?? "";
const RESEND_FROM =
  process.env.RESEND_FROM ?? "GameFlow <onboarding@resend.dev>";
const APP_URL = process.env.APP_URL ?? "http://localhost:3000";

function buildUrl(path: string) {
  return new URL(path, APP_URL).toString();
}

export async function sendEmail(payload: EmailPayload): Promise<SendResult> {
  if (!RESEND_API_KEY) {
    return { ok: false, error: "Missing RESEND_API_KEY" };
  }

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: RESEND_FROM,
        to: [payload.to],
        subject: payload.subject,
        html: payload.html,
        text: payload.text,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      return { ok: false, error: errorText || "Resend request failed" };
    }

    const json = (await response.json()) as { id?: string };
    return { ok: true, id: json.id };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

export async function sendVerificationEmail(options: {
  to: string;
  name: string;
  token: string;
}) {
  const link = buildUrl(`/verify?token=${options.token}`);
  const subject = "Verify your GameFlow email";
  const text = `Hi ${options.name},\n\nVerify your email to continue: ${link}\n\nIf you did not create an account, you can ignore this message.`;
  const html = `
    <div style="font-family:Arial,sans-serif;line-height:1.6;color:#111;">
      <p>Hi ${options.name},</p>
      <p>Verify your email to continue:</p>
      <p><a href="${link}" style="color:#0f172a;">${link}</a></p>
      <p>If you did not create an account, you can ignore this message.</p>
    </div>
  `;
  return sendEmail({ to: options.to, subject, text, html });
}

export async function sendPasswordResetEmail(options: {
  to: string;
  name: string;
  token: string;
}) {
  const link = buildUrl(`/reset/${options.token}`);
  const subject = "Reset your GameFlow password";
  const text = `Hi ${options.name},\n\nReset your password: ${link}\n\nIf you did not request this, you can ignore this message.`;
  const html = `
    <div style="font-family:Arial,sans-serif;line-height:1.6;color:#111;">
      <p>Hi ${options.name},</p>
      <p>Reset your password:</p>
      <p><a href="${link}" style="color:#0f172a;">${link}</a></p>
      <p>If you did not request this, you can ignore this message.</p>
    </div>
  `;
  return sendEmail({ to: options.to, subject, text, html });
}
