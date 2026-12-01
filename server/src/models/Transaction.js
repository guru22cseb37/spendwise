import mongoose from 'mongoose'

const transactionSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true },
    user_id: { type: String, required: true, index: true },
    amount_minor: { type: Number, required: true },
    type: { type: String, enum: ['income', 'expense'], required: true },
    category_id: { type: String, default: null },
    date: { type: String, required: true },
    time: { type: String, default: null },
    merchant: { type: String, default: null },
    description: { type: String, default: '' },
    payment_method: { type: String, default: 'cash' },
    tags: { type: [String], default: [] },
    notes: { type: String, default: null },
  },
  { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } }
)

export const Transaction = mongoose.model('Transaction', transactionSchema)
