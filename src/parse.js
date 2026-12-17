// Turn DeepSeek's reply into a clean, routed record. Falls back safely if the model misbehaves.
const ROUTES = {
  new_quote: 'sales@example.com',
  battery_upgrade: 'sales@example.com',
  service_fault: 'service@example.com',
  billing: 'admin@example.com',
  other: 'admin@example.com',
};
const CATEGORIES = Object.keys(ROUTES);

const enquiry = $('Validate enquiry').item.json;

let ai = {};
let parsed = true;
try {
  ai = JSON.parse($json.choices?.[0]?.message?.content ?? '');
} catch (e) {
  parsed = false;
}

const category = CATEGORIES.includes(ai.category) ? ai.category : 'other';
const urgency = ai.urgency === 'high' ? 'high' : 'normal';
const rawSize = ai.system_size_kw;
const size = rawSize === null || rawSize === undefined || rawSize === '' || !Number.isFinite(Number(rawSize))
  ? ''
  : Number(rawSize);
const summary = typeof ai.summary === 'string' && ai.summary.trim()
  ? ai.summary.trim().slice(0, 300)
  : enquiry.message.slice(0, 200);

return {
  json: {
    received_at: enquiry.received_at,
    name: enquiry.name,
    email: enquiry.email,
    phone: enquiry.phone,
    postcode: enquiry.postcode,
    category,
    urgency,
    system_size_kw: size,
    summary,
    message: enquiry.message,
    route_to: ROUTES[category],
    needs_review: !parsed || !CATEGORIES.includes(ai.category),
  },
};
