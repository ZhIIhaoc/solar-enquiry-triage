const fs = require('fs'); const assert = require('assert');
const run = (file, ctx) => new Function(...Object.keys(ctx), fs.readFileSync(file, 'utf8'))(...Object.values(ctx));
const validate = (bodies) => run(__dirname + '/validate.js', { $input: { all: () => bodies.map(b => ({ json: { body: b } })) } });
const parse = (enq, content) => run(__dirname + '/parse.js', { $json: { choices: [{ message: { content } }] }, $: () => ({ item: { json: enq } }) }).json;

// 1. valid enquiry, normalisation
let [v] = validate([{ name: ' Sam Lee ', email: 'SAM@Mail.com ', phone: '0412 345 678', postcode: '5000', message: 'Need a quote for 6.6kW system' }]);
assert.equal(v.json.valid, true); assert.equal(v.json.email, 'sam@mail.com'); assert.equal(v.json.phone, '0412345678'); assert.equal(v.json.name, 'Sam Lee');
assert.equal(v.json.deepseekBody.response_format.type, 'json_object');
// 2. invalid enquiry
let [bad] = validate([{ name: '', email: 'nope', message: 'hi', postcode: '50' }]);
assert.equal(bad.json.valid, false); assert.equal(bad.json.errors.length, 4);
// 3. phone only is fine
assert.equal(validate([{ name: 'A', phone: '0412345678', message: 'battery please' }])[0].json.valid, true);
// 4. good model reply
let p = parse(v.json, JSON.stringify({ category: 'service_fault', urgency: 'high', system_size_kw: 6.6, summary: 'Inverter showing smoke.' }));
assert.equal(p.category, 'service_fault'); assert.equal(p.route_to, 'service@example.com'); assert.equal(p.urgency, 'high'); assert.equal(p.system_size_kw, 6.6); assert.equal(p.needs_review, false);
// 5. null size stays blank (not 0)
assert.equal(parse(v.json, JSON.stringify({ category: 'new_quote', urgency: 'normal', system_size_kw: null, summary: 'x' })).system_size_kw, '');
// 6. garbage reply -> safe fallback
p = parse(v.json, 'Sorry, I cannot help');
assert.equal(p.category, 'other'); assert.equal(p.needs_review, true); assert.equal(p.summary, v.json.message); assert.equal(p.urgency, 'normal');
// 7. unknown category / bad urgency
p = parse(v.json, JSON.stringify({ category: 'spam', urgency: 'URGENT!!', system_size_kw: 'big' }));
assert.equal(p.category, 'other'); assert.equal(p.urgency, 'normal'); assert.equal(p.system_size_kw, ''); assert.equal(p.needs_review, true);
console.log('All 7 logic tests passed');
