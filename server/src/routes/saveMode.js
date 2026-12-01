import express from 'express'
import { SaveMode } from '../models/SaveMode.js'
import { requireAuth } from '../middleware/auth.js'

const router = express.Router()
router.use(requireAuth)

router.get('/', async (req, res) => {
  try {
    let doc = await SaveMode.findOne({ user_id: req.userId }).lean()
    if (!doc) {
      doc = await SaveMode.create({ user_id: req.userId })
    }
    return res.json({ data: doc })
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to load Save Mode' })
  }
})

router.put('/', async (req, res) => {
  try {
    const allowed = [
      'saveModeEnabled',
      'dailyLimitMinor',
      'weeklyTargetMinor',
      'savedThisWeekMinor',
      'challenges',
      'cooldowns',
    ]
    const updates = {}
    for (const key of allowed) {
      if (req.body[key] !== undefined) updates[key] = req.body[key]
    }
    const doc = await SaveMode.findOneAndUpdate(
      { user_id: req.userId },
      { $set: updates },
      { new: true, upsert: true }
    )
    return res.json({ data: doc })
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to save Save Mode' })
  }
})

export default router
