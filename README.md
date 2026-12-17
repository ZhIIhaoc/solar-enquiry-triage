# Solar Enquiry Triage: n8n + DeepSeek

![CI](https://github.com/ZhIIhaoc/solar-enquiry-triage/actions/workflows/ci.yml/badge.svg)

An n8n workflow that takes website enquiries for a solar and battery business, classifies each one with the DeepSeek LLM, logs it to Google Sheets and emails the right team. It replaces manually reading, sorting and re-typing every enquiry.

```
Website form ─► Validate & clean ─► valid? ──no──► 400 + list of errors
                                       │
                                      yes
                                       ▼
                         DeepSeek classifies (JSON)
                                       ▼
                    Parse & route (safe fallbacks)
                                       ▼
                    Append row to Google Sheet
                                       ▼
            Email Sales / Service / Admin ([URGENT] if safety issue)
                                       ▼
                    200 {"status":"received","category":...}
```

## What it does

| Step | Detail |
|---|---|
| **Validate** | Trims and normalises name, email, phone and postcode. Needs a name, a valid email *or* phone, a message, and a 4-digit postcode if one is given. Bad input gets an HTTP 400 with the reasons. |
| **Classify** | DeepSeek (`deepseek-chat`, JSON mode, temperature 0) returns `category` (new_quote, battery_upgrade, service_fault, billing, other), `urgency`, `system_size_kw` and a one-line `summary`. Retries up to 3 times. |
| **Parse & route** | Never trusts the model blindly. Unknown categories become `other`, bad sizes are left blank, and unreadable replies are flagged `needs_review = true` with the original message kept. |
| **Log** | Appends one row per enquiry to a Google Sheet (a stand-in for a CRM such as Pipedrive). |
| **Notify** | Emails the team for that category, with `[URGENT]` in the subject for safety faults (smoke, sparks, damage) or a system that has stopped. |

## Setup (about 20 minutes)

1. **Import:** in n8n, go to *Workflows → Import from File* and pick `solar-enquiry-triage.json`.
2. **DeepSeek key:** open *Classify with DeepSeek*, create a **Header Auth** credential with name `Authorization` and value `Bearer YOUR_DEEPSEEK_API_KEY`.
3. **Google Sheet:** create a sheet with a tab called `Enquiries` and these headers in row 1:
   `received_at, name, email, phone, postcode, category, urgency, system_size_kw, summary, message, route_to, needs_review`.
   Paste its URL into *Log to Google Sheet* and connect your Google account.
4. **Email:** connect Gmail in *Notify the right team*. Change the addresses in the `ROUTES` map at the top of *Parse & route* (use your own address for testing).
5. **Test:** click *Execute workflow*, then send:

```bash
curl -X POST <your-n8n-url>/webhook-test/solar-enquiry \
  -H 'Content-Type: application/json' \
  -d '{"name":"Sam Lee","email":"sam@mail.com","postcode":"5000","message":"Quote for a 6.6kW system with a battery please"}'

curl -X POST <your-n8n-url>/webhook-test/solar-enquiry \
  -H 'Content-Type: application/json' \
  -d '{"name":"Jo","phone":"0412 345 678","message":"My inverter is making a burning smell"}'
```

## Tests

`src/` holds the two Code-node scripts as plain files, plus unit tests:

```bash
node src/test.js   # 7 tests: normalisation, validation, routing, and fallbacks for bad AI replies
```

## How it was built

Built with an AI coding agent (Claude), split into small, separately checkable tasks: validation, LLM classification, parsing and routing, then packaging. Nothing was trusted until it was checked:

- 7 unit tests cover the validation and routing logic, including malformed AI replies (`src/test.js`).
- The workflow was imported into a real n8n instance and exercised end to end through its webhook, with DeepSeek replaced by a stand-in, for valid, urgent, invalid and malformed-AI cases.
- GitHub Actions re-runs the unit tests and checks the workflow's wiring on every push and pull request.

## Ideas to extend it

- Swap the Google Sheets node for the **Pipedrive** node to create a lead or deal directly.
- Add an auto-reply email to the customer.
- Add a weekly Schedule trigger that summarises enquiry volumes by category (automated reporting).
