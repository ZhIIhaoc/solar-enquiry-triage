// Validate and normalise the incoming website enquiry, then build the DeepSeek request.
const SYSTEM_PROMPT = [
  'You triage customer enquiries for an Australian solar and battery installer.',
  'Reply with a single JSON object and nothing else, using exactly these keys:',
  '{"category": "new_quote" | "battery_upgrade" | "service_fault" | "billing" | "other",',
  ' "urgency": "high" | "normal",',
  ' "system_size_kw": number or null,',
  ' "summary": "one short sentence for the staff member who will follow up"}',
  'Set urgency to "high" only for safety issues (sparks, burning smell, smoke, physical damage, water getting in)',
  'or when an installed system has completely stopped working. Everything else is "normal".',
  'Only fill system_size_kw if the customer states a size in kW; otherwise use null.',
].join('\n');

const clean = (v) => (typeof v === 'string' ? v.trim() : '');
const out = [];

for (const item of $input.all()) {
  const b = item.json.body ?? item.json;
  const enquiry = {
    received_at: new Date().toISOString(),
    name: clean(b.name),
    email: clean(b.email).toLowerCase(),
    phone: clean(b.phone).replace(/[^\d+]/g, ''),
    postcode: clean(b.postcode),
    message: clean(b.message),
  };

  const errors = [];
  if (!enquiry.name) errors.push('name is required');
  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(enquiry.email);
  if (!emailOk && enquiry.phone.length < 8) errors.push('a valid email or phone number is required');
  if (enquiry.message.length < 5) errors.push('message is too short');
  if (enquiry.postcode && !/^\d{4}$/.test(enquiry.postcode)) errors.push('postcode must be 4 digits');

  out.push({
    json: {
      ...enquiry,
      valid: errors.length === 0,
      errors,
      deepseekBody: {
        model: 'deepseek-chat',
        temperature: 0,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: JSON.stringify({ message: enquiry.message, postcode: enquiry.postcode }) },
        ],
      },
    },
  });
}
return out;
