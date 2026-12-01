import mongoose from 'mongoose'

const budgetSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true },
    user_id: { type: String, required: true, index: true },
    category_id: { type: String, required: true },
    amount_minor: { type: Number, required: true },
    period: { type: String, default: 'monthly' },
    month: { type: String, required: true },
    rollover: { type: Boolean, default: false },
  },
  { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } }
)

export const Budget = mongoose.model('Budget', budgetSchema)
