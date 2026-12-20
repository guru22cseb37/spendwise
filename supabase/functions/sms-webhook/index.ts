import { createClient } from 'npm:@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-webhook-secret',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

function jsonResponse(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

const CATEGORY_RULES: Array<{ category: string; pattern: RegExp }> = [
  {
    category: 'cat-healthcare',
    pattern: /\b(pharmacy|apollo|medplus|1mg|pharmeasy|netmeds|clinic|hospital|medical|medicine|doctor|health|lab)\b/i,
  },
  {
    category: 'cat-food',
    pattern: /\b(swiggy|zomato|eats|food|restaurant|cafe|coffee|tea|bakery|biryani|pizza|burger|dominos|kfc|mcdonald|hotel|mess|canteen)\b/i,
  },
  {
    category: 'cat-groceries',
    pattern: /\b(blinkit|zepto|instamart|bigbasket|dmart|grocery|groceries|supermarket|kirana|mart)\b/i,
  },
  {
    category: 'cat-transport',
    pattern: /\b(uber|ola|rapido|metro|irctc|redbus|petrol|fuel|diesel|parking|toll|fastag|auto|cab|bus|train|flight)\b/i,
  },
  {
    category: 'cat-entertainment',
    pattern: /\b(amazon|flipkart|myntra|ajio|meesho|nykaa|trends|mall|shopping|netflix|spotify|prime|hotstar|bookmyshow|pvr|inox|cinema|movie)\b/i,
  },
  {
    category: 'cat-utilities',
    pattern: /\b(airtel|jio|vi|bsnl|electricity|bescom|tneb|water|gas|broadband|wifi|recharge|dth|bill)\b/i,
  },
  {
    category: 'cat-housing',
    pattern: /\b(rent|landlord|pg|hostel|flat|maintenance)\b/i,
  },
]

interface ParsedSms {
  amount_minor: number
  type: 'income' | 'expense'
  merchant: string
  category_id: string
  payment_method: 'upi' | 'bank_transfer'
  date: string
  time: string
}

function parseBankSms(rawText: string): ParsedSms | null {
  const text = rawText.replace(/\s+/g, ' ').trim()
  if (!text) return null

  // Never log OTP / login / promo messages
  if (/\b(otp|one time password|verification code|do not share|valid for \d+ min)\b/i.test(text)) {
    return null
  }

  // Must look like a debit / credit / payment SMS
  const hasTxVerb = /\b(debited|credited|paid|sent|received|spent|withdrawn|deposited|transferred)\b/i.test(text)
  if (!hasTxVerb) return null

  // Match "Rs.1.00", "Rs 450", "INR 1,250.50", "₹1", "- ₹1"
  const amountMatch =
    text.match(/(?:rs\.?|inr|₹)\s*([\d,]+(?:\.\d{1,2})?)/i) ||
    text.match(/([\d,]+(?:\.\d{1,2})?)\s*(?:rs\.?|inr|₹)/i)
  if (!amountMatch) return null

  const amountMajor = Number(amountMatch[1].replace(/,/g, ''))
  if (!amountMajor || Number.isNaN(amountMajor) || amountMajor <= 0) return null

  const isIncome = /\b(credited|received|deposited|refund|cashback)\b/i.test(text) &&
    !/\b(debited|paid|sent|spent|withdrawn)\b/i.test(text)
  const type: 'income' | 'expense' = isIncome ? 'income' : 'expense'

  // Extract merchant / VPA from common Indian bank & GPay formats:
  // - "Paid to Gurupandianmuruganokaxis from Account 9182"
  // - "debited ... to VPA swiggy@axisbank on ..."
  // - "debited ... Info: UPI/DR/12345/SWIGGY/..."
  let merchant = ''
  const vpaMatch =
    text.match(/(?:paid to|sent to|to vpa|vpa|to|at|towards)\s+([A-Za-z0-9@._\- ]{2,40}?)(?:\s+(?:from account|from a\/c|on|via|ref|upi|avl|bal|info|not you|$))/i) ||
    text.match(/UPI\/(?:DR|CR)\/\d+\/([A-Za-z0-9._\- ]{2,30})/i) ||
    text.match(/(?:paid to|to)\s+([A-Za-z0-9@._\-]+)/i)

  if (vpaMatch?.[1]) {
    merchant = vpaMatch[1].trim()
    if (merchant.includes('@')) {
      merchant = merchant.split('@')[0].replace(/[._-]+/g, ' ').trim()
    }
    merchant = merchant.replace(/\s+/g, ' ').slice(0, 60)
  }
  if (!merchant) {
    merchant = isIncome ? 'UPI Credit' : 'UPI Payment'
  }

  let category_id = isIncome ? 'cat-salary' : 'cat-other'
  if (!isIncome) {
    for (const rule of CATEGORY_RULES) {
      if (rule.pattern.test(text)) {
        category_id = rule.category
        break
      }
    }
  }

  const payment_method: 'upi' | 'bank_transfer' = /\b(upi|vpa|gpay|phonepe|paytm|bhim|okaxis|okicici|okhdfcbank|oksbi|ybl|ibl)\b/i.test(text)
    ? 'upi'
    : 'bank_transfer'

  // Convert current time to Asia/Kolkata (IST)
  const now = new Date()
  const istParts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(now)
  const get = (t: string) => istParts.find((p) => p.type === t)?.value || '00'
  const date = `${get('year')}-${get('month')}-${get('day')}`
  const time = `${get('hour')}:${get('minute')}`

  return {
    amount_minor: Math.round(amountMajor * 100),
    type,
    merchant,
    category_id,
    payment_method,
    date,
    time,
  }
}

Deno.serve(async (request: Request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (request.method !== 'POST') return jsonResponse({ error: 'Method not allowed' }, 405)

  const expectedSecret = Deno.env.get('SMS_WEBHOOK_SECRET')
  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  const defaultUserId = Deno.env.get('SMS_DEFAULT_USER_ID')

  if (!supabaseUrl || !serviceRoleKey || !expectedSecret) {
    return jsonResponse({ error: 'Webhook is missing required Supabase secrets.' }, 503)
  }

  let payload: Record<string, unknown> = {}
  try {
    payload = await request.json()
  } catch {
    const raw = await request.text()
    payload = { text: raw }
  }

  const providedSecret =
    request.headers.get('x-webhook-secret') ||
    (typeof payload.secret === 'string' ? payload.secret : '')

  if (!providedSecret || providedSecret !== expectedSecret) {
    return jsonResponse({ error: 'Unauthorized webhook secret' }, 401)
  }

  const smsText = String(payload.text || payload.message || payload.sms || payload.body || '').trim()
  const userId = String(payload.user_id || defaultUserId || '').trim()

  if (!userId) {
    return jsonResponse({ error: 'Missing user_id' }, 400)
  }

  const parsed = parseBankSms(smsText)
  if (!parsed) {
    return jsonResponse({ ok: true, skipped: true, reason: 'Not a bank/UPI transaction SMS' }, 200)
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey)
  const { data, error } = await supabase
    .from('transactions')
    .insert({
      user_id: userId,
      amount_minor: parsed.amount_minor,
      type: parsed.type,
      category_id: parsed.category_id,
      date: parsed.date,
      time: parsed.time,
      merchant: parsed.merchant,
      description: parsed.merchant,
      payment_method: parsed.payment_method,
      tags: ['auto-sms'],
      notes: smsText.slice(0, 240),
    })
    .select()
    .single()

  if (error) {
    console.error('[sms-webhook] Insert error:', error)
    return jsonResponse({ error: error.message }, 500)
  }

  return jsonResponse({ ok: true, transaction: data }, 201)
})
