import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import { Category, Expense } from './models.js';
import { categorize } from './categorize.js';

const app = express();
app.use(cors({ origin: process.env.CLIENT_ORIGIN }), express.json());
// Replace with real auth before deploying
app.use((req, res, next) => { req.userId = process.env.DEV_USER_ID; next(); });

const fail = (status, message) => Object.assign(new Error(message), { status });
const pick = (body = {}, keys) =>
  Object.fromEntries(keys.filter((k) => body[k] !== undefined).map((k) => [k, body[k]]));

function crud(path, Model, fields, { sort, check, beforeDelete } = {}) {
  app.get(path, async (req, res) => res.json(await Model.find({ userId: req.userId }).sort(sort)));
  app.post(path, async (req, res) => {
    const data = pick(req.body, fields);
    await check?.(data, req.userId);
    res.status(201).json(await Model.create({ ...data, userId: req.userId }));
  });
  app.patch(`${path}/:id`, async (req, res) => {
    const data = pick(req.body, fields);
    await check?.(data, req.userId);
    const doc = await Model.findOneAndUpdate(
      { _id: req.params.id, userId: req.userId }, data, { new: true, runValidators: true });
    if (!doc) throw fail(404, 'Not found');
    res.json(doc);
  });
  app.delete(`${path}/:id`, async (req, res) => {
    await beforeDelete?.(req.params.id, req.userId);
    const doc = await Model.findOneAndDelete({ _id: req.params.id, userId: req.userId });
    if (!doc) throw fail(404, 'Not found');
    res.status(204).end();
  });
}

app.post('/api/categorize', categorize);
crud('/api/categories', Category, ['name', 'keywords'], {
  sort: { name: 1 },
  beforeDelete: async (id, userId) => {
    if (await Expense.exists({ categoryId: id, userId }))
      throw fail(409, 'This category has expenses. Move or delete them first.');
  },
});
crud('/api/expenses', Expense, ['amount', 'categoryId', 'note', 'spokenText', 'date'], {
  sort: { date: -1 },
  check: async ({ categoryId }, userId) => {
    if (categoryId && !(await Category.exists({ _id: categoryId, userId })))
      throw fail(400, 'Unknown category');
  },
});

app.use((err, req, res, next) => {
  const status = err.status
    || (err.code === 11000 ? 409 : ['ValidationError', 'CastError'].includes(err.name) ? 400 : 500);
  if (status === 500) console.error(err);
  res.status(status).json({ message: err.code === 11000 ? 'That name already exists'
    : status === 500 ? 'Server error' : err.message });
});

await mongoose.connect(process.env.MONGO_URI);
app.listen(process.env.PORT || 4000, () => console.log('API ready'));
