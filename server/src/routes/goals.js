import express from 'express'
import crypto from 'crypto'
import { SavingsGoal } from '../models/SavingsGoal.js'
import { requireAuth } from '../middleware/auth.js'

const router = express.Router()
router.use(requireAuth)

router.get('/', async (req, res) => {
  try {
    const data = await SavingsGoal.find({ user_id: req.userId }).sort({ created_at: -1 }).lean()
    return res.json({ data })
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to fetch goals' })
  }
})

router.post('/', async (req, res) => {
  try {
    const goal = await SavingsGoal.create({
      ...req.body,
      id: req.body.id || crypto.randomUUID(),
      user_id: req.userId,
    })
    return res.status(201).json({ data: goal })
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to create goal' })
  }
})

router.patch('/:id', async (req, res) => {
  try {
    const { id: _id, user_id: _uid, created_at: _ca, ...updates } = req.body
    const goal = await SavingsGoal.findOneAndUpdate(
      { id: req.params.id, user_id: req.userId },
      updates,
      { new: true }
    )
    return res.json({ data: goal })
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to update goal' })
  }
})

router.delete('/:id', async (req, res) => {
  try {
    await SavingsGoal.deleteOne({ id: req.params.id, user_id: req.userId })
    return res.json({ success: true })
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to delete goal' })
  }
})

export default router
