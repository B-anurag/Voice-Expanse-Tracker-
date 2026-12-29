import mongoose from 'mongoose';
const { Schema, model } = mongoose;
const userId = { type: Schema.Types.ObjectId, ref: 'User', required: true };

export const User = model('User', new Schema({ name: String, email: String }, { timestamps: true }));

const categorySchema = new Schema({
  userId,
  name: { type: String, required: true, trim: true },
  keywords: { type: [String], default: [] },
}, { timestamps: true });
categorySchema.index({ userId: 1, name: 1 }, { unique: true, collation: { locale: 'en', strength: 2 } });
export const Category = model('Category', categorySchema);

const expenseSchema = new Schema({
  userId,
  amount: { type: Number, required: true, min: 1, validate: Number.isInteger }, // paise
  categoryId: { type: Schema.Types.ObjectId, ref: 'Category', required: true },
  note: { type: String, trim: true, default: '' },
  spokenText: { type: String, default: '' },
  date: { type: Date, required: true, default: Date.now },
}, { timestamps: true });
expenseSchema.index({ userId: 1, date: -1 });
export const Expense = model('Expense', expenseSchema);
