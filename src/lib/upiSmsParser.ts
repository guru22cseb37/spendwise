export interface ParsedUpiSms {
  amount: number
  type: 'income' | 'expense'
  merchant: string
  category_id: string
  payment_method: 'upi' | 'bank_transfer' | 'cash'
  date: string
  raw: string
}

const CATEGORY_RULES: Array<{ category: string; pattern: RegExp }> = [
  {
    category: 'healthcare',
    pattern: /\b(pharmacy|apollo|medplus|1mg|pharmeasy|netmeds|clinic|hospital|medical|medicine|doctor|health|lab)\b/i,
  },
  {
    category: 'food',
    pattern: /\b(swiggy|zomato|eats|food|restaurant|cafe|coffee|tea|bakery|biryani|pizza|burger|dominos|kfc|mcdonald|hotel|mess|canteen)\b/i,
  },
  {
    category: 'transport',
    pattern: /\b(uber|ola|rapido|metro|irctc|redbus|petrol|fuel|diesel|parking|toll|fastag|auto|cab|bus|train|flight)\b/i,
  },
  {
    category: 'shopping',
    pattern: /\b(amazon|flipkart|myntra|ajio|meesho|nykaa|dmart|reliance|trends|mall|store|mart|supermarket|kirana)\b/i,
  },
  {
    category: 'bills',
    pattern: /\b(airtel|jio|vi|bsnl|electricity|bescom|tneb|water|gas|broadband|wifi|recharge|dth|bill|rent)\b/i,
  },
  {
    category: 'entertainment',
    pattern: /\b(netflix|spotify|prime|hotstar|bookmyshow|pvr|inox|cinema|movie|game|youtube)\b/i,
  },
]

export function parseUpiSms(smsText: string): ParsedUpiSms | null {
  const text = smsText.trim()
  if (!text) return null

  // Match Rs. 450, INR 450.00, ₹450, etc.
  const amountMatch =
    text.match(/(?:rs\.?|inr|₹)\s*([\d,]+(?:\.\d{1,2})?)/i) ||
    text.match(/([\d,]+(?:\.\d{1,2})?)\s*(?:rs\.?|inr|₹)/i)
  if (!amountMatch) return null

  const amount = Number(amountMatch[1].replace(/,/g, ''))
  if (!amount || Number.isNaN(amount)) return null

  const lower = text.toLowerCase()
  const isIncome = /\b(credited|received|deposited|refund|cashback)\b/.test(lower)
  const type: 'income' | 'expense' = isIncome ? 'income' : 'expense'

  // Extract merchant / VPA after "to", "at", "from", or "VPA"
  const merchantMatch =
    text.match(/(?:to|at|towards|vpa)\s+([A-Za-z0-9@._\-\s]{2,30}?)(?:\s+(?:on|via|ref|upi|avl|bal|$))/i) ||
    text.match(/to\s+([A-Za-z0-9@._\-]+)/i)

  let merchant = merchantMatch?.[1]?.trim() || ''
  if (merchant.includes('@')) {
    merchant = merchant.split('@')[0].replace(/[._-]+/g, ' ').trim()
  }
  if (!merchant) {
    merchant = isIncome ? 'UPI Credit' : 'UPI Payment'
  }

  let category_id = 'other'
  for (const rule of CATEGORY_RULES) {
    if (rule.pattern.test(text)) {
      category_id = rule.category
      break
    }
  }

  const payment_method: ParsedUpiSms['payment_method'] = /\b(upi|vpa|gpay|phonepe|paytm|bhim)\b/i.test(text)
    ? 'upi'
    : 'bank_transfer'

  return {
    amount,
    type,
    merchant,
    category_id,
    payment_method,
    date: new Date().toISOString().slice(0, 10),
    raw: text,
  }
}
