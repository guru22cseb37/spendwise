import express from 'express'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { User } from '../models/User.js'
import { requireAuth } from '../middleware/auth.js'

const router = express.Router()

function signToken(userId) {
  return jwt.sign({ userId }, process.env.JWT_SECRET || 'dev-secret', { expiresIn: '30d' })
}

router.post('/register', async (req, res) => {
  try {
    const { email, password, display_name } = req.body
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' })
    }

    const existing = await User.findOne({ email: email.toLowerCase().trim() })
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists' })
    }

    const passwordHash = await bcrypt.hash(password, 10)
    const user = await User.create({
      email: email.toLowerCase().trim(),
      passwordHash,
      display_name: display_name?.trim() || email.split('@')[0],
    })

    const token = signToken(user._id.toString())
    return res.status(201).json({ token, user: user.toProfileJSON() })
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Registration failed' })
  }
})

router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' })
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() })
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password' })
    }

    const valid = await bcrypt.compare(password, user.passwordHash)
    if (!valid) {
      return res.status(401).json({ error: 'Invalid email or password' })
    }

    const token = signToken(user._id.toString())
    return res.json({ token, user: user.toProfileJSON() })
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Login failed' })
  }
})

router.get('/me', requireAuth, async (req, res) => {
  try {
    const user = await User.findById(req.userId)
    if (!user) {
      return res.status(404).json({ error: 'User not found' })
    }
    return res.json({ user: user.toProfileJSON() })
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to fetch user' })
  }
})

router.put('/profile', requireAuth, async (req, res) => {
  try {
    const allowed = [
      'display_name',
      'avatar_url',
      'currency',
      'locale',
      'opening_balance_minor',
      'theme',
      'onboarding_complete',
      'ai_consent',
    ]
    const updates = {}
    for (const key of allowed) {
      if (req.body[key] !== undefined) updates[key] = req.body[key]
    }

    const user = await User.findByIdAndUpdate(req.userId, updates, { new: true })
    if (!user) {
      return res.status(404).json({ error: 'User not found' })
    }
    return res.json({ user: user.toProfileJSON() })
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to update profile' })
  }
})

export default router
