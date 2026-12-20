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
    pattern: /\b(amazon|flipkart|myntra|ajio|meesho|nykaa|trends|mall|store|shopping|netflix|spotify|prime|hotstar|bookmyshow|pvr|inox|cinema|movie|game|youtube)\b/i,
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

export function parseUpiSms(smsText: string): ParsedUpiSms | null {
  const text = smsText.replace(/\s+/g, ' ').trim()
  if (!text) return null

  // Match Rs. 450, Rs.1.00, INR 450.00, ₹450, - ₹1
  const amountMatch =
    text.match(/(?:rs\.?|inr|₹)\s*([\d,]+(?:\.\d{1,2})?)/i) ||
    text.match(/([\d,]+(?:\.\d{1,2})?)\s*(?:rs\.?|inr|₹)/i)
  if (!amountMatch) return null

  const amount = Number(amountMatch[1].replace(/,/g, ''))
  if (!amount || Number.isNaN(amount)) return null

  const isIncome =
    /\b(credited|received|deposited|refund|cashback)\b/i.test(text) &&
    !/\b(debited|paid|sent|spent|withdrawn)\b/i.test(text)
  const type: 'income' | 'expense' = isIncome ? 'income' : 'expense'

  // Supports KVB, HDFC, SBI, Axis, ICICI, GPay ("Paid to X from Account 9182"), PhonePe, Paytm
  const merchantMatch =
    text.match(/(?:paid to|sent to|to vpa|vpa|to|at|towards)\s+([A-Za-z0-9@._\- ]{2,40}?)(?:\s+(?:from account|from a\/c|on|via|ref|upi|avl|bal|info|not you|$))/i) ||
    text.match(/UPI\/(?:DR|CR)\/\d+\/([A-Za-z0-9._\- ]{2,30})/i) ||
    text.match(/(?:paid to|to)\s+([A-Za-z0-9@._\-]+)/i)

  let merchant = merchantMatch?.[1]?.trim() || ''
  if (merchant.includes('@')) {
    merchant = merchant.split('@')[0].replace(/[._-]+/g, ' ').trim()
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

  const payment_method: ParsedUpiSms['payment_method'] = /\b(upi|vpa|gpay|phonepe|paytm|bhim|okaxis|okicici|okhdfcbank|oksbi|ybl|ibl)\b/i.test(text)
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
