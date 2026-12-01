import mongoose from 'mongoose'

const savingsGoalSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true },
    user_id: { type: String, required: true, index: true },
    name: { type: String, required: true },
    icon: { type: String, default: '🎯' },
    color: { type: String, default: '#3b82f6' },
    target_minor: { type: Number, required: true },
    current_minor: { type: Number, default: 0 },
    target_date: { type: String, default: null },
    monthly_contribution_minor: { type: Number, default: null },
  },
  { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } }
)

export const SavingsGoal = mongoose.model('SavingsGoal', savingsGoalSchema)
