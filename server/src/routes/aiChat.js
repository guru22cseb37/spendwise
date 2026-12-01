import express from 'express'
import { Transaction } from '../models/Transaction.js'
import { Budget } from '../models/Budget.js'
import { SavingsGoal } from '../models/SavingsGoal.js'
import { requireAuth } from '../middleware/auth.js'

const router = express.Router()
router.use(requireAuth)

router.post('/', async (req, res) => {
  try {
    const { message } = req.body
    if (!message) {
      return res.status(400).json({ error: 'Message is required' })
    }

    const [transactions, budgets, goals] = await Promise.all([
      Transaction.find({ user_id: req.userId }).sort({ date: -1 }).limit(100).lean(),
      Budget.find({ user_id: req.userId }).lean(),
      SavingsGoal.find({ user_id: req.userId }).lean(),
    ])

    const income = transactions.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount_minor, 0) / 100
    const expense = transactions.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount_minor, 0) / 100
    const net = income - expense

    const apiKey = process.env.GROQ_API_KEY
    if (apiKey) {
      const prompt = `You are Smart Money AI, a concise personal finance coach. User data: Income ₹${income}, Expenses ₹${expense}, Net Savings ₹${net}, Budgets: ${budgets.length}, Goals: ${goals.length}. User question: ${message}`
      const groqRes = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: 'llama-3.1-8b-instant',
          messages: [{ role: 'user', content: prompt }],
          temperature: 0.4,
        }),
      })
      if (groqRes.ok) {
        const json = await groqRes.json()
        const reply = json.choices?.[0]?.message?.content
        if (reply) return res.json({ reply })
      }
    }

    // Data-driven fallback if GROQ_API_KEY is not configured
    const reply = `Based on your MongoDB ledger: you have ₹${income.toLocaleString('en-IN')} in income, ₹${expense.toLocaleString('en-IN')} in expenses, and ₹${net.toLocaleString('en-IN')} in net savings across ${transactions.length} recent transactions.`
    return res.json({ reply })
  } catch (err) {
    return res.status(500).json({ error: err.message || 'AI Coach request failed' })
  }
})

export default router
