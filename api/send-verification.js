// POST /api/send-verification
// Stores a verification token and sends a verification email via Resend.

const crypto = require('crypto');
const { Resend } = require('resend');
const { createClient } = require('@supabase/supabase-js');

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const { RESEND_API_KEY, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env;
  if (!RESEND_API_KEY || !SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    console.error('[send-verification] Missing env vars');
    return res.status(500).json({ error: 'Server misconfiguration.' });
  }

  const { waitlist_id, email, full_name } = req.body;
  if (!waitlist_id || !email || !full_name) {
    return res.status(400).json({ error: 'Missing required fields.' });
  }

  const sb = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false },
  });

  // Generate and store token
  const token = crypto.randomUUID();
  const { error: dbErr } = await sb
    .from('waitlist')
    .update({ verification_token: token })
    .eq('id', waitlist_id);

  if (dbErr) {
    console.error('[send-verification] DB error:', dbErr.message);
    return res.status(500).json({ error: 'Could not store verification token.' });
  }

  // Send email
  const resend = new Resend(RESEND_API_KEY);
  const verifyUrl = `https://waitlist.humantothepowerofai.com/api/verify-email?token=${token}`;
  const firstName = full_name.split(' ')[0];

  const { error: emailErr } = await resend.emails.send({
    from: 'Mohammad H. Rahman <contact@humantothepowerofai.com>',
    to: email,
    subject: 'Verify your email — AI-Powered Marketer Waitlist',
    html: `
<!DOCTYPE html>
<html>
<head><meta charset="UTF-8"/></head>
<body style="margin:0;padding:0;background:#0C0C12;font-family:'Inter',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#0C0C12;padding:40px 0;">
    <tr><td align="center">
      <table width="560" cellpadding="0" cellspacing="0" style="background:#13131F;border:1px solid rgba(255,255,255,0.08);border-radius:4px;overflow:hidden;">
        <!-- Header -->
        <tr><td style="background:#4B6BFB;padding:6px 32px;">
          <p style="margin:0;font-size:11px;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;color:#fff;opacity:0.8;">Human to the Power of AI</p>
        </td></tr>
        <!-- Body -->
        <tr><td style="padding:40px 32px;">
          <h1 style="margin:0 0 8px;font-size:22px;font-weight:800;color:#fff;letter-spacing:-0.02em;">Confirm your email</h1>
          <p style="margin:0 0 28px;font-size:14px;color:#6E6E88;">One click and your spot is secured.</p>
          <p style="margin:0 0 24px;font-size:15px;color:#C8C8D8;line-height:1.7;">Hi ${firstName},<br/><br/>
          You're almost on the waitlist for the <strong style="color:#fff;">AI-Powered Marketer</strong> live cohort course. Just verify your email to confirm your spot — we'll be in touch the moment enrolment opens, with early bird pricing before it goes public.</p>
          <!-- CTA Button -->
          <table cellpadding="0" cellspacing="0" style="margin:0 0 28px;">
            <tr><td style="background:#4B6BFB;border-radius:2px;">
              <a href="${verifyUrl}" style="display:block;padding:14px 32px;font-size:15px;font-weight:700;color:#fff;text-decoration:none;letter-spacing:-0.01em;">Verify my email →</a>
            </td></tr>
          </table>
          <p style="margin:0 0 8px;font-size:12px;color:#6E6E88;">Or paste this link into your browser:</p>
          <p style="margin:0;font-size:12px;color:#4B6BFB;word-break:break-all;">${verifyUrl}</p>
        </td></tr>
        <!-- Footer -->
        <tr><td style="padding:20px 32px;border-top:1px solid rgba(255,255,255,0.07);">
          <p style="margin:0;font-size:12px;color:#6E6E88;">This email was sent because someone signed up at <a href="https://waitlist.humantothepowerofai.com" style="color:#4B6BFB;text-decoration:none;">waitlist.humantothepowerofai.com</a>. If that wasn't you, ignore this email.</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`,
  });

  if (emailErr) {
    console.error('[send-verification] Resend error:', emailErr);
    return res.status(500).json({ error: 'Could not send verification email.' });
  }

  return res.status(200).json({ success: true });
};
