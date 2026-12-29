const table = (s) => Object.fromEntries(s.split(' ').map((p) => p.split(':')).map(([w, n]) => [w, Number(n)]));

const NUMBERS = table('ek:1 do:2 teen:3 char:4 chaar:4 paanch:5 panch:5 chhe:6 chah:6 saat:7 aath:8 nau:9 das:10 gyarah:11 barah:12 pandrah:15 bees:20 pachees:25 pachis:25 tees:30 paintis:35 chalis:40 chaalis:40 paintalis:45 pachas:50 pachaas:50 saath:60 sattar:70 pachattar:75 assi:80 nabbe:90 dedh:1.5 dhai:2.5 adhai:2.5 एक:1 दो:2 तीन:3 चार:4 पांच:5 पाँच:5 दस:10 बीस:20 तीस:30 चालीस:40 पचास:50 साठ:60 सत्तर:70 अस्सी:80 नब्बे:90 डेढ़:1.5 ढाई:2.5');
const SCALES = table('sau:100 so:100 hundred:100 hazar:1000 hazaar:1000 thousand:1000 सौ:100 हज़ार:1000 हजार:1000');
const MODIFIERS = table('sawa:0.25 sade:0.5 saade:0.5 सवा:0.25 साढ़े:0.5');
const RUPEE = /^(₹|rs|rupees?|rupay|rupaye|rupaiye|rupiya|रुपये|रुपए|रुपया)$/;

function findAmount(text) {
  const tokens = text.replace(/(\d),(?=\d)/g, '$1').replace(/₹/g, ' ₹ ')
    .split(/[^\p{L}\p{M}\p{N}.₹]+/u).map((t) => t.replace(/^\.+|\.+$/g, '')).filter(Boolean);
  const found = [];
  let run = null;
  const close = (end) => {
    if (run?.seen) found.push({ value: run.total + run.part, start: run.start, end, digits: run.digits });
    run = null;
  };
  tokens.forEach((t, i) => {
    const isDigit = /^\d+(\.\d+)?$/.test(t);
    const n = isDigit ? Number(t) : NUMBERS[t];
    if (n === undefined && !(t in SCALES) && !(t in MODIFIERS)) return close(i);
    if (t === 'so' && !run?.seen) return close(i);
    if (isDigit && run?.part) close(i); // "likh do 60" is 60, not 62
    run ||= { total: 0, part: 0, extra: 0, start: i, seen: false, digits: false };
    if (t in MODIFIERS) run.extra = MODIFIERS[t];
    else if (t in SCALES) {
      const value = ((run.part || 1) + run.extra) * SCALES[t];
      run.total += value; run.part = 0; run.extra = 0; run.seen = true;
    } else { run.part += n; run.seen = true; run.digits ||= isDigit; }
  });
  close(tokens.length);

  const nearRupee = found.find((f) => RUPEE.test(tokens[f.end] || '') || RUPEE.test(tokens[f.start - 1] || ''));
  // "do" alone usually means "give/do it", not the number 2
  const best = nearRupee || found.findLast((f) => f.digits)
    || found.findLast((f) => !['do', 'दो'].includes(tokens.slice(f.start, f.end).join(' ')));
  return best?.value ?? '';
}

const has = (text, word) =>
  new RegExp(`(^|[^\\p{L}\\p{M}])${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^\\p{L}\\p{M}])`, 'u').test(text);

export function parseExpense(spoken, categories, now = Date.now()) {
  const text = spoken.toLowerCase().trim();
  const daysAgo = ['parso', 'parson', 'परसों'].some((w) => has(text, w)) ? 2
    : ['kal', 'yesterday', 'कल'].some((w) => has(text, w)) ? 1 : 0;
  const category = categories.find((c) => [c.name.toLowerCase(), ...c.keywords].some((w) => w && has(text, w)));
  return {
    amount: findAmount(text),
    categoryId: category?._id || '',
    note: spoken.trim(),
    spokenText: spoken.trim(),
    date: new Date(now - daysAgo * 86400000).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }),
  };
}
