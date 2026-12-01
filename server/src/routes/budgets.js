import express from 'express'
import crypto from 'crypto'
import { Budget } from '../models/Budget.js'
import { requireAuth } from '../middleware/auth.js'

const router = express.Router()
router.use(requireAuth)

router.get('/', async (req, res) => {
  try {
    const data = await Budget.find({ user_id: req.userId }).sort({ created_at: -1 }).lean()
    return res.json({ data })
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to fetch budgets' })
  }
})

router.post('/', async (req, res) => {
  try {
    const budget = await Budget.create({
      ...req.body,
      id: req.body.id || crypto.randomUUID(),
      user_id: req.userId,
    })
    return res.status(201).json({ data: budget })
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to create budget' })
  }
})

router.patch('/:id', async (req, res) => {
  try {
    const { id: _id, user_id: _uid, created_at: _ca, ...updates } = req.body
    const budget = await Budget.findOneAndUpdate(
      { id: req.params.id, user_id: req.userId },
      updates,
      { new: true }
    )
    return res.json({ data: budget })
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to update budget' })
  }
})

router.delete('/:id', async (req, res) => {
  try {
    await Budget.deleteOne({ id: req.params.id, user_id: req.userId })
    return res.json({ success: true })
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to delete budget' })
  }
})

export default router
