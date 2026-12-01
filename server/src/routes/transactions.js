import express from 'express'
import crypto from 'crypto'
import { Transaction } from '../models/Transaction.js'
import { requireAuth } from '../middleware/auth.js'

const router = express.Router()
router.use(requireAuth)

router.get('/', async (req, res) => {
  try {
    const page = Number(req.query.page)
    const limit = Number(req.query.limit)

    if (page > 0 && limit > 0) {
      const skip = (page - 1) * limit
      const [data, count] = await Promise.all([
        Transaction.find({ user_id: req.userId }).sort({ date: -1, created_at: -1 }).skip(skip).limit(limit).lean(),
        Transaction.countDocuments({ user_id: req.userId }),
      ])
      return res.json({ data, count })
    }

    const data = await Transaction.find({ user_id: req.userId }).sort({ date: -1, created_at: -1 }).lean()
    return res.json({ data, count: data.length })
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to fetch transactions' })
  }
})

router.post('/', async (req, res) => {
  try {
    const tx = await Transaction.create({
      ...req.body,
      id: req.body.id || crypto.randomUUID(),
      user_id: req.userId,
    })
    return res.status(201).json({ data: tx })
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to create transaction' })
  }
})

router.patch('/:id', async (req, res) => {
  try {
    const { id: _id, user_id: _uid, created_at: _ca, ...updates } = req.body
    const tx = await Transaction.findOneAndUpdate(
      { id: req.params.id, user_id: req.userId },
      updates,
      { new: true }
    )
    if (!tx) {
      return res.status(404).json({ error: 'Transaction not found' })
    }
    return res.json({ data: tx })
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to update transaction' })
  }
})

router.get('/summary', async (req, res) => {
  try {
    const month = req.query.month // optional YYYY-MM prefix
    const match = { user_id: req.userId }
    if (month && typeof month === 'string') {
      match.date = { $regex: `^${month}` }
    }

    const summary = await Transaction.aggregate([
      { $match: match },
      {
        $group: {
          _id: '$type',
          total_minor: { $sum: '$amount_minor' },
          count: { $sum: 1 },
        },
      },
    ])

    const byCategory = await Transaction.aggregate([
      { $match: { ...match, type: 'expense' } },
      {
        $group: {
          _id: '$category_id',
          total_minor: { $sum: '$amount_minor' },
          count: { $sum: 1 },
        },
      },
      { $sort: { total_minor: -1 } },
    ])

    return res.json({ summary, byCategory })
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to compute summary' })
  }
})

router.delete('/:id', async (req, res) => {
  try {
    await Transaction.deleteOne({ id: req.params.id, user_id: req.userId })
    return res.json({ success: true })
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to delete transaction' })
  }
})

export default router
