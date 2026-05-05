// GET /api/verify-email?token=xxx
// Marks email as verified in Supabase, sends welcome email, redirects to success page.

const { Resend } = require('resend');
const { createClient } = require('@supabase/supabase-js');

module.exports = async (req, res) => {
  if (req.method !== 'GET') return res.status(405).send('Method not allowed');

  const { RESEND_API_KEY, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env;
  if (!RESEND_API_KEY || !SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    return res.redirect(302, 'https://waitlist.humantothepowerofai.com/?verify=error');
  }

  const { token } = req.query;
  if (!token) return res.redirect(302, 'https://waitlist.humantothepowerofai.com/?verify=error');

  const sb = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false },
  });

  // Find the row, mark verified, clear token
  const { data, error } = await sb
    .from('waitlist')
    .update({ email_verified: true, verification_token: null })
    .eq('verification_token', token)
    .eq('email_verified', false)
    .select('full_name, email')
    .single();

  if (error || !data) {
    console.error('[verify-email] Token lookup failed:', error?.message);
    return res.redirect(302, 'https://waitlist.humantothepowerofai.com/?verify=error');
  }

  // Send welcome email
  const resend = new Resend(RESEND_API_KEY);
  const firstName = data.full_name.split(' ')[0];

  await resend.emails.send({
    from: 'Mohammad H. Rahman <contact@humantothepowerofai.com>',
    to: data.email,
    subject: "You're on the list — AI-Powered Marketer",
    html: `
<!DOCTYPE html>
<html>
<head><meta charset="UTF-8"/></head>
<body style="margin:0;padding:0;background:#0C0C12;font-family:'Inter',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#0C0C12;padding:40px 0;">
    <tr><td align="center">
      <table width="560" cellpadding="0" cellspacing="0" style="background:#13131F;border:1px solid rgba(255,255,255,0.08);border-radius:4px;overflow:hidden;">
        <!-- Header -->
        <tr><td style="background:#E8940E;padding:6px 32px;">
          <p style="margin:0;font-size:11px;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;color:#fff;opacity:0.9;">You're on the waitlist ⚡</p>
        </td></tr>
        <!-- Body -->
        <tr><td style="padding:40px 32px;">
          <h1 style="margin:0 0 8px;font-size:22px;font-weight:800;color:#fff;letter-spacing:-0.02em;">You're in, ${firstName}.</h1>
          <p style="margin:0 0 28px;font-size:14px;color:#6E6E88;">Your spot on the AI-Powered Marketer waitlist is confirmed.</p>
          <p style="margin:0 0 20px;font-size:15px;color:#C8C8D8;line-height:1.75;">
            Thank you for your interest in the <strong style="color:#fff;">AI-Powered Marketer</strong> course. You'll hear from us the moment live cohort sign-up begins — with early bird pricing before it opens to the public.
          </p>
          <p style="margin:0 0 28px;font-size:15px;color:#C8C8D8;line-height:1.75;">
            In the meantime, feel free to reach out with any questions — about the curriculum, the format, or whether this course is right for you.
          </p>
          <!-- CTA Buttons -->
          <table cellpadding="0" cellspacing="0">
            <tr>
              <td style="background:#4B6BFB;border-radius:2px;padding-right:12px;">
                <a href="https://wa.me/919833585378" style="display:block;padding:12px 24px;font-size:14px;font-weight:700;color:#fff;text-decoration:none;">WhatsApp us →</a>
              </td>
              <td width="12"></td>
              <td style="border:1px solid rgba(255,255,255,0.12);border-radius:2px;">
                <a href="mailto:contact@humantothepowerofai.com" style="display:block;padding:12px 24px;font-size:14px;font-weight:600;color:#C8C8D8;text-decoration:none;">Send an email</a>
              </td>
            </tr>
          </table>
        </td></tr>
        <!-- What to expect -->
        <tr><td style="padding:24px 32px;background:rgba(75,107,251,0.06);border-top:1px solid rgba(75,107,251,0.15);">
          <p style="margin:0 0 12px;font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#4B6BFB;">What happens next</p>
          <p style="margin:0 0 8px;font-size:13px;color:#C8C8D8;line-height:1.65;">✦ &nbsp;We'll notify you on WhatsApp and email as soon as the next cohort date is confirmed.</p>
          <p style="margin:0 0 8px;font-size:13px;color:#C8C8D8;line-height:1.65;">✦ &nbsp;Waitlist members get early bird pricing — locked in before it opens publicly.</p>
          <p style="margin:0;font-size:13px;color:#C8C8D8;line-height:1.65;">✦ &nbsp;6 live modules. Real cohort. Taught by Mohammad H. Rahman.</p>
        </td></tr>
        <!-- Footer -->
        <tr><td style="padding:20px 32px;border-top:1px solid rgba(255,255,255,0.07);">
          <p style="margin:0;font-size:12px;color:#6E6E88;">© 2026 Human to the Power of AI · <a href="https://humantothepowerofai.com" style="color:#4B6BFB;text-decoration:none;">humantothepowerofai.com</a></p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`,
  });

  return res.redirect(302, 'https://waitlist.humantothepowerofai.com/?verify=success');
};
