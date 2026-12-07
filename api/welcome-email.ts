export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const { email, name } = req.body || {}
  if (!email) {
    return res.status(400).json({ error: 'Email is required' })
  }

  const apiKey = process.env.RESEND_API_KEY
  if (!apiKey) {
    return res.status(500).json({ error: 'RESEND_API_KEY is not configured' })
  }

  const displayName = name?.trim() || 'there'

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: 'Guru - SpendWise AI <onboarding@resend.dev>',
        to: [email],
        subject: 'Welcome to SpendWise AI! — A note from Guru, CEO',
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; color: #111827; line-height: 1.6;">
            <h2 style="color: #10b981;">Welcome to SpendWise AI, ${displayName}!</h2>
            <p>Thank you so much for creating your account with SpendWise AI.</p>
            <p>We built SpendWise AI to give you a clearer picture of every rupee—helping you track spending, stay on top of budgets, and reach your savings goals with confidence.</p>
            <p>If you ever have feedback or ideas, just reply to this email. I'd love to hear from you.</p>
            <p style="margin-top: 24px;">
              Warm regards,<br />
              <strong>Guru</strong><br />
              CEO, SpendWise AI
            </p>
          </div>
        `,
      }),
    })

    const data = await response.json()
    if (!response.ok) {
      return res.status(response.status).json({ error: data?.message || 'Failed to send email' })
    }

    return res.status(200).json({ ok: true, id: data.id })
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'Unexpected error' })
  }
}
