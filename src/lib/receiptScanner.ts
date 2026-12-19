import { getGroqApiKey } from '@/lib/groq'

export interface ScannedReceipt {
  merchant: string
  amount: number
  category_id: string
  date: string
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result || ''))
    reader.onerror = reject
    reader.readAsDataURL(file)
  })
}

export async function scanReceiptImage(file: File): Promise<ScannedReceipt | null> {
  const apiKey = getGroqApiKey()
  if (!apiKey) {
    throw new Error('Groq API key is required for Receipt Scanning. Add it in Settings.')
  }

  const dataUrl = await fileToBase64(file)
  const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: 'meta-llama/llama-4-scout-17b-16e-instruct',
      temperature: 0.1,
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'text',
              text: 'Extract the receipt details as strict JSON only: {"merchant": string, "amount": number, "category_id": "food"|"healthcare"|"shopping"|"transport"|"bills"|"entertainment"|"other", "date": "YYYY-MM-DD"}. Use today if date is unclear.',
            },
            {
              type: 'image_url',
              image_url: { url: dataUrl },
            },
          ],
        },
      ],
    }),
  })

  if (!res.ok) {
    throw new Error('Could not scan receipt. Please try a clearer photo.')
  }

  const json = await res.json()
  const content: string = json.choices?.[0]?.message?.content || ''
  const match = content.match(/\{[\s\S]*\}/)
  if (!match) return null

  const parsed = JSON.parse(match[0])
  if (!parsed.amount || Number.isNaN(Number(parsed.amount))) return null

  return {
    merchant: String(parsed.merchant || 'Scanned Receipt'),
    amount: Number(parsed.amount),
    category_id: String(parsed.category_id || 'other'),
    date: String(parsed.date || new Date().toISOString().slice(0, 10)).slice(0, 10),
  }
}
