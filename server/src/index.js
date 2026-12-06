import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import mongoose from 'mongoose'
import authRoutes from './routes/auth.js'
import transactionRoutes from './routes/transactions.js'
import budgetRoutes from './routes/budgets.js'
import goalRoutes from './routes/goals.js'
import saveModeRoutes from './routes/saveMode.js'
import aiChatRoutes from './routes/aiChat.js'

const app = express()
const PORT = process.env.PORT || 5000
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/spendwise'

app.use(
  cors({
    origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
    credentials: true,
  })
)
app.use(express.json())

let connectPromise = null
function connectDB() {
  if (mongoose.connection.readyState === 1) return Promise.resolve()
  if (!connectPromise) {
    connectPromise = mongoose.connect(MONGODB_URI).catch((err) => {
      connectPromise = null
      throw err
    })
  }
  return connectPromise
}

app.use(async (_req, res, next) => {
  try {
    await connectDB()
    next()
  } catch (err) {
    console.error('[SpendWise Server] MongoDB connection error:', err)
    res.status(500).json({ error: 'Database connection failed' })
  }
})

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, dbState: mongoose.connection.readyState })
})

app.use('/api/auth', authRoutes)
app.use('/api/transactions', transactionRoutes)
app.use('/api/budgets', budgetRoutes)
app.use('/api/goals', goalRoutes)
app.use('/api/save-mode', saveModeRoutes)
app.use('/api/ai-chat', aiChatRoutes)

if (!process.env.VERCEL) {
  connectDB()
    .then(() => {
      console.log('[SpendWise Server] Connected to MongoDB')
      app.listen(PORT, () => {
        console.log(`[SpendWise Server] Listening on http://localhost:${PORT}`)
      })
    })
    .catch((err) => {
      console.error('[SpendWise Server] MongoDB connection error:', err)
      process.exit(1)
    })
}

export default app
