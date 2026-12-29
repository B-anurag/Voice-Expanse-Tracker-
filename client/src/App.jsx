import { useEffect, useState } from 'react';
import VoiceInput from './VoiceInput.jsx';
import { parseExpense } from './parse.js';

async function api(url, method = 'GET', body) {
  const res = await fetch(`/api/${url}`, {
    method, headers: { 'Content-Type': 'application/json' }, body: body && JSON.stringify(body),
  });
  if (res.status === 204) return;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || 'Could not reach the server');
  return data;
}

const day = (d) => new Date(d).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
const rupees = (p) => (p / 100).toLocaleString('en-IN', { style: 'currency', currency: 'INR' });
const blank = () => ({ amount: '', categoryId: '', note: '', date: day(Date.now()) });

export default function App() {
  const [categories, setCategories] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [form, setForm] = useState(blank);
  const [error, setError] = useState('');
  const [hint, setHint] = useState(null);

  const load = async () => {
    const [c, e] = await Promise.all([api('categories'), api('expenses')]);
    setCategories(c); setExpenses(e);
  };
  const run = async (task) => {
    try { setError(''); await task(); await load(); } catch (e) { setError(e.message); }
  };
  useEffect(() => { run(async () => {}); }, []);

  const field = (key) => ({ value: form[key], onChange: (e) => setForm({ ...form, [key]: e.target.value }) });

  const save = (e) => {
    e.preventDefault();
    const { id, ...rest } = form;
    const body = { ...rest, amount: Math.round(Number(rest.amount) * 100), date: `${rest.date}T12:00:00+05:30` };
    run(async () => {
      await api(id ? `expenses/${id}` : 'expenses', id ? 'PATCH' : 'POST', body);
      await learn();
      setForm(blank()); setHint(null);
    });
  };

  const hear = async (said) => {
    const parsed = parseExpense(said, categories);
    setForm(parsed); setHint(null); setError('');
    if (parsed.categoryId) return;
    try {
      const found = await api('categorize', 'POST', { text: parsed.spokenText });
      setHint({ ...found, text: parsed.spokenText });
      if (found.categoryId) setForm((f) =>
        f.spokenText === parsed.spokenText && !f.categoryId ? { ...f, categoryId: found.categoryId } : f);
    } catch (e) { setError(e.message); }
  };

  const createSuggested = () => run(async () => {
    const c = await api('categories', 'POST', { name: hint.newName, keywords: hint.keyword ? [hint.keyword] : [] });
    setForm((f) => ({ ...f, categoryId: c._id }));
    setHint({ ...hint, newName: '' });
  });

  // Remember the word for whichever category was confirmed, so AI isn't needed next time
  const learn = async () => {
    const c = categories.find((x) => x._id === form.categoryId);
    if (!c || !hint?.keyword || hint.text !== form.spokenText || c.keywords.includes(hint.keyword)) return;
    await api(`categories/${c._id}`, 'PATCH', { keywords: [...c.keywords, hint.keyword] });
  };

  const editCategory = (c) => {
    const name = prompt('Category name', c?.name || '');
    if (!name?.trim()) return;
    const words = prompt('Keywords, separated by commas', c?.keywords.join(', ') || '');
    if (words === null) return;
    const keywords = words.split(',').map((w) => w.trim().toLowerCase()).filter(Boolean);
    run(() => api(c ? `categories/${c._id}` : 'categories', c ? 'PATCH' : 'POST', { name, keywords }));
  };

  const remove = (url, label) => confirm(`Delete ${label}?`) && run(() => api(url, 'DELETE'));
  const nameOf = (id) => categories.find((c) => c._id === id)?.name;

  return (
    <main>
      <h1>Kharcha</h1>
      {error && <p role="alert">{error}</p>}

      <VoiceInput onText={hear} />
      {form.spokenText && <p role="status">Heard “{form.spokenText}”. Check the details, then confirm.</p>}

      {hint?.newName && hint.text === form.spokenText && !form.categoryId && (
        <button type="button" onClick={createSuggested}>Create category “{hint.newName}”</button>
      )}

      <form onSubmit={save}>
        <input type="number" min="0.01" step="0.01" placeholder="Amount (₹)" aria-label="Amount" required {...field('amount')} />
        <select aria-label="Category" required {...field('categoryId')}>
          <option value="">Choose category</option>
          {categories.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
        </select>
        <input placeholder="Note" aria-label="Note" {...field('note')} />
        <input type="date" aria-label="Date" required {...field('date')} />
        <button>{form.id ? 'Save changes' : form.spokenText ? 'Confirm and save' : 'Add expense'}</button>
        {(form.id || form.spokenText) && <button type="button" onClick={() => setForm(blank())}>Cancel</button>}
      </form>

      <h2>Expenses</h2>
      {!expenses.length && <p>No expenses yet. Add a category, then your first expense.</p>}
      <ul>
        {expenses.map((x) => (
          <li key={x._id}>
            <span><b>{nameOf(x.categoryId)}</b> {x.note}<small>{day(x.date)}</small></span>
            <strong>{rupees(x.amount)}</strong>
            <button onClick={() => setForm({ id: x._id, amount: x.amount / 100, categoryId: x.categoryId, note: x.note, date: day(x.date) })}>Edit</button>
            <button onClick={() => remove(`expenses/${x._id}`, 'this expense')}>Delete</button>
          </li>
        ))}
      </ul>

      <h2>Categories</h2>
      <button onClick={() => editCategory()}>Add category</button>
      <ul>
        {categories.map((c) => (
          <li key={c._id}>
            <span><b>{c.name}</b><small>{c.keywords.join(', ')}</small></span>
            <button onClick={() => editCategory(c)}>Edit</button>
            <button onClick={() => remove(`categories/${c._id}`, c.name)}>Delete</button>
          </li>
        ))}
      </ul>
    </main>
  );
}
