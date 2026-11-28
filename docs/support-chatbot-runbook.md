# Support chatbot runbook

The Braxel Markets AI support assistant answers customer questions from a fixed
approved knowledge base. It is a text-only assistant: it has no tools, no
database access and no ability to change a payment, account, activation or
connection status.

## What it is

- **Edge Function:** `support-chat` (`verify_jwt = false`).
- **UI:** a circular headset launcher fixed at the bottom-right of the home
  page and the dashboard, opening a branded support window on desktop and a
  near-full-width bottom sheet on mobile (`src/components/SupportChatbot.tsx`).
  It includes suggested questions, a loading state, an error state with retry,
  a human-handoff action, focus management and reduced-motion support.
- **Client:** `src/lib/supportChat.ts`.
- **Server logic:** `supabase/functions/_shared/chat/`.
- **Kill switch:** `SUPPORT_CHAT_ENABLED` (exact `"false"` disables it).

The function is public because visitors who cannot sign in still need help with
account creation, email confirmation and password recovery. A bearer JWT is
optional; when present it is verified against Supabase Auth and used only as a
rate-limit key. The request body never supplies a user id.

## Provider and secret

The chatbot talks to a model through a small server-side provider abstraction
(`supabase/functions/_shared/chat/provider.ts`). Two providers are supported and
selected by configuration; both use the same server-only key posture.

| Provider | Status | Endpoint | Key |
| --- | --- | --- | --- |
| `openrouter` | **Default** | `https://openrouter.ai/api/v1/chat/completions` (OpenAI-compatible) | `CHAT_AI_API_KEY` only |
| `gemini` | Optional | `generativelanguage.googleapis.com` | `CHAT_AI_API_KEY`, else `KYC_AI_API_KEY` |

The OpenRouter request sends the key in the `Authorization: Bearer …` header,
never in the URL, and adds the optional attribution headers
`HTTP-Referer: https://braxelmarkets.vercel.app` and
`X-OpenRouter-Title: Braxel Markets`. The key is never logged and never
returned in an error: a failure surfaces as a stable code
(`ai_provider_unauthorized`, `ai_provider_rate_limited`, `ai_provider_http_<n>`,
`ai_provider_network`, `ai_provider_timeout`).

| Variable | Required | Default | Purpose |
| --- | --- | --- | --- |
| `CHAT_AI_PROVIDER` | No | `openrouter` | `openrouter` (default) or `gemini`. An unknown id fails closed. |
| `CHAT_AI_API_KEY` | Yes (for AI answers) | — | Server-side OpenRouter key. The only key OpenRouter ever receives. |
| `CHAT_AI_MODEL` | No | `openrouter/free` (openrouter) / `gemini-2.0-flash` (gemini) | Model id passed to the provider. |
| `KYC_AI_API_KEY` | No | — | Existing **Gemini** key. Reused only by the gemini provider; never sent to OpenRouter. |
| `SUPPORT_CHAT_ENABLED` | No | on | Only the exact string `"false"` disables the function. |
| `SUPPORT_CHAT_TIMEOUT_MS` | No | `20000` | Provider timeout, clamped to 2000–30000 ms. |
| `APP_URL` | No | `https://braxelmarkets.vercel.app` | Origin used to build official source links. |
| `SUPPORT_INBOX_EMAIL` | No | `marketsbraxel@ouvidor.net` | Human handoff address. |

Provider resolution order when `CHAT_AI_PROVIDER` is unset: a `CHAT_AI_API_KEY`
selects `openrouter`; otherwise a legacy `KYC_AI_API_KEY` selects `gemini`;
otherwise the default `openrouter` (with no key, which yields the deterministic
fallback).

Set the key as a **Supabase Edge Function secret**, never in a `VITE_*`
variable. Vite inlines `VITE_*` values into the browser bundle.

**Without a key the chatbot still works** using deterministic answers from the
approved knowledge base. It never fabricates an answer.

## Knowledge sources

`supabase/functions/_shared/chat/knowledge.ts` is the single approved source.
It was audited against `src/App.tsx`, the public pages, `src/i18n.ts`,
`src/lib/plans.ts`, the canonical server `PLANS` table and `AGENTS.md`, and
covers:

- every public route and page (`public_routes`)
- company overview, leadership and business address (`company_overview`)
- how the service works (`how_it_works`)
- account creation, email confirmation and password recovery
- profile and two-step signup details (`profile_and_signup`)
- plans and pricing (read from the canonical server `PLANS` table)
- prop-firm accounts and the affiliate disclosure (`accounts_prop_firms`)
- checkout (`checkout`) and card / Wise bank transfer / crypto
  (`payment_methods`)
- payment status (`payment_status`)
- refunds and cancellation, routed to a person (`refunds_cancellation`)
- onboarding (`onboarding`) and account activation (`activation`)
- dashboard features (`dashboard_usage`)
- Tradovate connection and its read-only limits (`tradovate_connection`)
- withdrawals and the server-side KYC gate (`withdrawal_kyc`)
- support procedures (`support_procedures`)
- contact details and business address (`contact_and_company`)
- the public FAQ topics (`faq_help`)
- what the assistant can and cannot do (`account_actions`)
- chat privacy and security (`security_privacy`)
- the 11 supported languages (`languages`)
- Terms, Privacy, Disclaimer and the risk warning (marked as drafts)

The knowledge base never invents prices, wallet addresses, bank details, legal
claims, Tradovate compatibility or company promises. It does not claim to know
an individual customer's payment, activation, account or trading status.

Official links are built server-side from `APP_URL`; the model cannot supply a
URL. An answer with no approved article is returned as **unknown**, never as a
guess.

## Behaviour rules

1. Identifies itself as an AI support assistant.
2. Answers in the language of the customer's **latest message**
   (`en, pt, it, es, fr, de, ru, zh, ja, ar, he`), not the website locale.
3. Says clearly when it does not know.
4. Includes official Braxel links when available.
5. Escalates payment disputes, KYC, account suspension, legal questions,
   provider problems and refund requests to human support.
6. Never gives personalised financial, investment, tax or legal advice.
7. Never promises profits, payouts, account approval, safety or returns.
8. Never asks for passwords, card numbers, Tradovate credentials, API keys, MFA
   codes or private keys. If a customer pastes a secret, the assistant refuses
   and does not echo it.
9. Performs no action: no activation, payment approval, status change,
   connection, order or withdrawal.
10. Never claims a status changed unless the server verified it (it cannot
    verify or change anything).
11. Understands informal, abbreviated, misspelled and conversational messages
    (typos, missing accents, slang, short fragments) by classifying the intent
    against the approved knowledge base before answering.
12. Uses the supplied conversation history for references ("isso", "ele",
    "aquele plano", "já fiz", "e agora?").
13. Asks **one** short clarifying question when the message is genuinely
    ambiguous, instead of guessing or saying "contact support".
14. Conversations are per browser tab; there is no conversation id.
15. Conversations are not stored.

## Language detection

`supabase/functions/_shared/chat/language.ts` is deterministic and pure:

1. Script ranges decide Russian, Chinese, Japanese, Arabic and Hebrew.
2. For Latin scripts, distinctive function words and diacritics are scored;
   the winner needs a minimum score and margin.
3. The latest message wins when it is clear. A short/ambiguous message
   (`ok`, `lo`, `hi`, `sim`) reuses the most recent clearly detected **user**
   language from the supplied history. The website locale is used only when no
   message language can be detected.
4. An explicit switch request (`fala português`, `speak english`, `habla
   español`, `日本語で`, …) is detected by `detectLanguageSwitchRequest`,
   acknowledged with one short sentence in the requested language, and stored
   in the conversation so the following short messages stay in that language.
   A switch that also asks a question (`fala português, como pago?`) answers the
   question in the requested language instead of only acknowledging.
5. The detected language is written explicitly into the system prompt, and a
   model completion that confidently answers in a different language is not
   shown (the localized deterministic fallback is used instead).

All deterministic messages — unknown, timeout, provider error, rate limit,
disabled feature, refusals and every human-handoff category — exist in
`supabase/functions/_shared/chat/messages.ts` for all 11 locales. The function
also localizes its 429/503/504/400 bodies, so a Portuguese customer does not get
an English error because the site locale is English.

## Intent understanding

The reply is chosen in this order (`supabase/functions/_shared/chat/chat.ts`):

1. Safety gates first — secret request/sharing, advice request, prompt
   injection, human escalation. Unchanged by the intent work.
2. `classifyIntent(message, { history })` (`intent.ts`) normalises the text
   (`normalize.ts`: lower-case, accents stripped, abbreviations expanded,
   filler dropped, repeated letters collapsed) and scores it against the
   knowledge index (`match.ts`: phrase containment, token order, weighted
   aliases/keywords/informal questions, typo tolerance via bounded edit
   distance, prefix matching for truncations).
3. A switch-only request (`fala português`) gets the one-line acknowledgement.
4. Greeting or thank-you -> one short localized line.
5. Genuinely ambiguous (`AMBIGUITY_MARGIN`, `AMBIGUITY_TOP_MAX`) and no usable
   context -> one short clarifying question naming at most two topics.
6. Otherwise the top topic is used: with a provider, the model answers with the
   classified intent, the related topics and the deterministic conversation
   context in the prompt; without a provider, `answers.ts` returns the
   localized short answer for that topic (English uses the canonical article
   answer, or the full body when the customer asked for a simple/step-by-step
   explanation).

### Conversation context

The browser sends the whole visible conversation, bounded by
`MAX_HISTORY_TURNS` (30) and `MAX_HISTORY_CHARS` (16 000) in
`_shared/chat/types.ts`; `transportHistory` in `src/lib/supportChat.ts` applies
the same bounds before the request leaves the browser. The server then runs the
deterministic `compactHistory` (`_shared/chat/context.ts`):

- the whole conversation is used when it fits;
- otherwise it pins, in order, the latest user turn, the previous assistant
  answer, the latest unresolved question, reference anchors (`isso`, `aquele`,
  `e agora?`, `já fiz`) and the turn before each anchor, then fills the
  remaining budget newest-first and re-sorts by original position;
- it reports `truncated`, `droppedTurns`, `hasOpenQuestion` and the retained
  topic list, which the prompt renders as a `CONVERSATION CONTEXT` block;
- every turn is redacted (`redactSecrets`) and capped before it is stored in
  the compacted result, and the current message is redacted again before the
  provider call. Nothing is written anywhere.

Short follow-ups use the most recent **customer** topic before the assistant's
answer, because an answer often mentions several topics. `isso` therefore
resolves to what the customer asked about, and `me explica melhor` expands that
same topic instead of starting an unrelated answer. `já paguei` is treated as a
"what next?" question and routed to the onboarding process; the assistant never
claims to see an individual payment or activation status.

Normalisation never rewrites the message that is sent to the model — it is used
for matching only, so the model still sees exactly what the customer typed,
except that secret-like values (API keys, card numbers, long tokens, private
keys) are replaced with `[redacted]` first.

`answers.ts` holds one short answer per core topic (15 topics) in all 11
locales, plus the topic labels used by the clarifying question and the
greeting/thanks lines. It never hard-codes a price: the plan sentence is built
from the canonical server table (`_shared/plans.ts`) at runtime, so a price
change cannot drift. It contains no wallet, bank detail, payment link or
promise, and the contract gate enforces that.

Known asymmetry: the localized short answers are used only when no model is
configured or the model output is rejected. With a provider, the model writes
the step-by-step explanation in the detected language; without one, a
non-English "explain simply" request gets the localized short answer for the
topic plus the localized short answers of its related approved topics (and the
official source links).

## Privacy and retention

- **Stored:** nothing. No table, no log of message content, no conversation id.
- **Logged:** reply type, provider name, escalation flag, whether the caller
  was authenticated, the detected locale, where the language decision came
  from, the number of turns received and the first approved article id. No
  message text, no user id, no email.
- **Sent to the provider:** the compacted conversation (whole conversation when
  it fits, otherwise the bounded pinned summary described above) and the
  approved knowledge prompt. Secret-like values are redacted first. No account
  data, no secrets.
- **Response header:** `Cache-Control: no-store`.
- **Client:** messages live in React state only; no `localStorage`,
  `sessionStorage` or cookie persistence. The short greeting is also state-only:
  it is shown once when the chat is first opened (or after Clear) and never
  repeated by closing, minimizing or reopening.

Because the server is stateless and never reads a user id from the body, one
user cannot read another user's conversation through this API.

## Limits

- JSON body cap: 32 KB.
- Message cap: 2000 characters.
- Context: 30 turns / 16 000 characters, compacted deterministically when the
  conversation is longer (one turn is capped at 1200 characters).
- Reply cap: 4000 characters.
- Rate limit: 30 messages / 10 min per verified user and 40 / 10 min per IP
  (soft, per Edge instance). A 429 response carries `Retry-After: 600`.
- Timeout: 20 s by default; a timeout returns HTTP 504 and a localized error.

## Escalation categories

`payment_dispute`, `kyc`, `account_suspension`, `legal`, `provider_problem`,
`refund`, `human_request`. Every escalation returns the support email and a
link to `/contact`.

## Manual configuration

1. Apply the migration/deploy workflow as usual. `support-chat` has no new
   table and no migration.
2. Deploy the function:
   `supabase functions deploy support-chat` (or paste
   `docs/edge-functions/support-chat.ts` into the dashboard editor).
3. Set the secrets:
   ```bash
   supabase secrets set CHAT_AI_PROVIDER=openrouter
   supabase secrets set CHAT_AI_MODEL=openrouter/free
   supabase secrets set CHAT_AI_API_KEY=<server-side OpenRouter key>
   ```
   `openrouter/free` is the documented default; set `CHAT_AI_MODEL` to any
   OpenRouter model id your account can use. To keep using Gemini instead:
   `CHAT_AI_PROVIDER=gemini` with a Gemini key in `CHAT_AI_API_KEY`.
4. Optional: set `SUPPORT_CHAT_TIMEOUT_MS`, `APP_URL`.
5. Verify: open the site, send “How do I reset my password?” and confirm the
   answer and the `/reset-password` source link. Then check the function log for
   `[support-chat] { type, provider: "openrouter", … }` — it must never contain
   the key or message text.
6. To disable: `supabase secrets set SUPPORT_CHAT_ENABLED=false`. The endpoint
   returns 503 and the UI hides the panel on the next load.

## Tests

```bash
deno run -A supabase/functions/_test/support-chat-tests.ts   # or: make test-support-chat
npm run check:chatbot
```

The suite (1445 checks) covers grounded answers, unknown questions, prompt
injection, financial-advice requests, secret requests and sharing, cross-user
access, timeouts, rate limiting, human escalation, the absence of any privileged
payment/account action, and all 11 locales. Sections [15]–[17] cover
deterministic language detection (English, Portuguese, Spanish, Italian, French,
German, Russian, Chinese, Japanese, Arabic, Hebrew, mixed input, short ambiguous
input, history fallback, website-locale last resort), localized fallbacks and
provider failure in every language. Section [18] covers the expanded knowledge
base and the public questions for every major site section. Section [19] covers
the widget UI contract (headset icon, states, accessibility, mobile/desktop,
reduced motion).

Sections [20]–[27] cover the informal-understanding work: normalisation and fuzzy
matching unit tests, informal Portuguese/English/Spanish messages, typos and
missing accents, abbreviations and slang, personalised questions, conversation
references, the clarifying question (exactly one, localized, at most two
topics, never a "contact support" brush-off), and the localized answer tables
(all 11 locales, canonical prices, no placeholders, no invented data) plus the
knowledge-base structure (category, aliases, informal questions, related topics,
links for every article). The provider sections [12]–[12b] cover OpenRouter provider
selection and the request shape (endpoint, bearer header,
`HTTP-Referer`/`X-OpenRouter-Title`, model default and override) plus success,
invalid key (401), rate limit (429), 5xx, network failure and timeout, asserting
no key or provider body ever reaches the user.

Sections [28]–[33] cover the conversation-experience work: the short localized
greeting in all 11 locales and its once-per-session widget behaviour, language
switching (`Fala português`, Spanish question then Portuguese switch, a switch
that also asks a question, persistence for a short follow-up), contextual
answers (`e agora?`, `isso`, `me explica melhor`, `já paguei`, `ainda não
paguei`), long-conversation compaction (turn/character budgets, pinned turns,
order, provider context), secrets removed from the provider context, and the
no-persistence / no-message-logging checks.

## Conversational first-line layer

- `_shared/chat/conversation.ts` classifies the message shape before an article
  is chosen: greeting, farewell, thanks, acknowledgement, language switch,
  company overview, what we do, how it works, customer interest, plans, pricing,
  benefits, eligibility, requirements, onboarding, payment info, account
  creation, support, complaint, unclear and off-topic. `responses.ts` holds the
  localized conversational answers for all 11 locales.
- Prospective customers get one short, friendly answer that names the plans,
  the checkout/onboarding next steps and the risk disclaimer, then asks a single
  follow-up question. It never promises results and never gives financial,
  legal, tax or trading advice.
- A clearly unrelated question is declined with the localized scope line
  ("I can help with Braxel Markets… what would you like to know?"), not with the
  generic unknown text. A short, vague or keyboard-mash message gets one
  clarifying question. An in-domain question we do not cover keeps the
  "verified answer" line and offers human support.
- Follow-ups ("qual deles?", "esse de 200", "me explica melhor", "já criei",
  "já paguei", "não entendi", "pode continuar?") resolve to the topic in play.
  The assistant never claims to read a private payment, activation, account or
  trading status.
- Normalisation collapses elongated letters ("Oiiiiiiiiii", "Hellooooo",
  "Holaaaaa"), repeated punctuation and emoji-only greetings; keyboard mash is
  detected Latin-only, so other scripts are never treated as noise.
- The layer is stateless: no provider, no DB, no storage, no message logging.
  The safety gates (advice, secrets, injection, escalation) still run first.

## Known limitations

- Without `CHAT_AI_API_KEY` / `KYC_AI_API_KEY` the deterministic answer is the
  full approved article for English. For the other 10 locales the reply is the
  localized short answer for the topic; an "explain more" request adds the
  localized short answers of the related approved topics on the same subject.
  The model path is what produces a full prose answer in those languages.
- The default OpenRouter model `openrouter/free` is a free-tier route and can be
  rate limited or slow. Set `CHAT_AI_MODEL` to a paid model for production
  traffic. A provider 429 degrades to the approved-knowledge answer (it does not
  fail the request); a provider timeout returns the localized timeout state.
- The legal pages are drafts pending legal review. The assistant links to them
  and escalates legal questions; it does not give legal advice.
- Rate limiting is per Edge instance (soft). The hard ceiling remains the
  platform gateway and the optional verified JWT.
- There is no conversation transcript for human support. If a customer needs a
  human, the handoff is by email and they should restate the issue there.
- The assistant cannot look up an individual payment, account or activation
  status. It explains the process and directs status questions to the dashboard
  and human support.
- An unaccented Spanish/Portuguese tie in a short phrase can still fall back to
  the most recent clear language or the website locale. Explicit requests
  ("fala português", "speak English", "habla español") always switch.
- `make test-support-chat` covers the unit and pipeline behaviour;
  `make test-chatbot-eval` runs the deterministic multi-turn evaluation suite
  (`supabase/functions/_test/chatbot-eval-conversations.ts`): 100+ realistic
  conversations covering greetings, customer interest, company questions,
  plans, context/follow-ups, account, payments, product, robustness, safety,
  language switching, off-topic, unclear and all 11 locales. It fails on a
  premature generic fallback, a wrong reply language, an unresolved contextual
  reference, an unnecessary repeated answer, an ungrounded price or a safety
  regression. `npm run check:chatbot` includes section [14] for the state,
  strategy, knowledge safety classification and evaluation suite.

## Conversation state and response strategies

- `_shared/chat/state.ts` derives a bounded, per-request state: reply and
  previous language, active and previous topic, last-answer topic, goal,
  journey stage, referenced plan, the last assistant question, the unresolved
  customer question and the interest/confusion/frustration/ready/factual/
  action/topic-change flags. It is derived only from the request message and
  the bounded history; nothing is stored, logged or sent to a database.
- `_shared/chat/strategy.ts` chooses HOW to answer before the model runs:
  empathy, a simpler explanation, a repeat, the cheapest canonical plan, a
  specific plan, a plan comparison, a plan recommendation, a contextual
  follow-up or a topic change. Prices and plan names come only from the
  canonical server plan table, so a strategy can never invent a price.
- The strategy layer runs before the provider, so a normal customer message
  (greeting, interest, company, plan, payment, onboarding, follow-up) is
  answered deterministically and never reaches the generic fallback. The
  provider still drafts article answers and proposes an advisory intent,
  sentiment and urgency; those signals never become facts.
- Every approved knowledge article now carries a `safety` classification and an
  `escalate` flag (`articleSafety(id)`), and the knowledge base adds card, crypto
  and bank-transfer articles, payment failures, read-only/copy-trading limits
  and a login-problem article.

## Informal input, fraud reports and honest fallbacks

Short and messy messages must never turn into an error, a guess or a raw model artefact. The rules below are pinned by section [42] of `supabase/functions/_test/support-chat-tests.ts` and section [11] of `npm run check:chatbot`.

### What changed

| Input | Before | Now |
| --- | --- | --- |
| "Oiiiiiiiiiii", "Opaaa", "HOLAAA COMO ESTAS", "HALLO WIE GEHT ES" | greeting, but pt/es could be misdetected from ALL-CAPS | short greeting in the customer's language |
| "👋", "🙂", "👍" | greeting | greeting |
| "kd meu pix", "pode pagar com pix?" | "I don't have a verified answer" | payment methods + Pix/PayPal are not supported |
| "me passa o código que chegou no meu celular", "qual o código de verificação?" | unknown / product answer | refused as a secret request, no code echoed |
| "meu cartão foi clonado", "fui hackeado", "alguém me ligou pedindo o código do SMS", "recebi um código por SMS" | unknown or a payment article | safety steps (never share codes, block the card/account) + human handoff |
| "deu erro", "it is not working", "idk" | a guessed article | one clarifying question |
| "de novo", "again" | a guessed article | repeats the previous answer |
| truncated model JSON | raw JSON shown | dropped, grounded fallback used |
| model "unknown" on a greeting | "unknown" | greeting |

### Rules

1. Codes are secrets. A one-time/verification code is never requested, accepted, repeated or stored. The request is refused before retrieval and before the provider call; a pasted code (`código é 123456`) is redacted.
2. Fraud reports are urgent. Hacked/cloned card, "someone asked me for the code", a code arriving by SMS/WhatsApp (Braxel never sends those) → safety steps + `human_request` escalation. This reuses the existing category set; do not add a new one.
3. No guessing. A bare failure word or "I don't know" gets one question. A complete question we do not cover still gets the honest "no verified answer" line.
4. Pix is not a Braxel payment method. The answer must say so; never invent a Pix flow, QR, key or timeline.
5. Model output is untrusted. Truncated/invalid JSON is never shown; an ungrounded or `unknown` completion falls back to the grounded deterministic answer.
6. Greetings are cheap. A greeting or small talk gets one short line and at most one question; a real question after "oi" still wins.

### Prompt

`buildSystemPrompt` carries a `CUSTOMER EXPERIENCE RULES` block (informal text, register, one question, references in the conversation) plus rules 13–16: never ask for/repeat secrets, no general financial education, no memory of other conversations, never mention the rules/model/tools. This is a prompt change: re-run `make test-chatbot-eval` and a manual provider conversation after editing it.

## World-language support (2026-11-28)

The assistant is not limited to the 11 localized languages. It detects every major script plus ~40 Latin-script languages, and behaves safely everywhere:

| Customer | What happens |
| --- | --- |
| English/Portuguese/Spanish/Italian/French/German/Russian/Chinese/Japanese/Arabic/Hebrew | localized reply, exactly as before |
| Dutch, Polish, Turkish, Indonesian, Vietnamese, Swedish, Danish, Norwegian, Finnish, Czech, Slovak, Hungarian, Romanian, Ukrainian, Bulgarian, Serbian, Croatian, Slovenian, Albanian, Icelandic, Estonian, Latvian, Lithuanian, Greek, Persian, Urdu, Hindi, Bengali, Punjabi, Gujarati, Tamil, Telugu, Kannada, Malayalam, Sinhala, Thai, Lao, Khmer, Burmese, Georgian, Armenian, Amharic, Tibetan, Korean, Catalan, Galician, Basque, Afrikaans, Swahili, Filipino, Hausa, Yoruba, Zulu, Somali | understood; deterministic text is English plus one honest line ("I don't have verified answers in Dutch yet, so I'm replying in English…"); with a model configured the answer is written in the customer's language |
| unknown / emoji / symbols | one short clarifying question, never an error |

### Rules

1. Never machine-translate approved copy. The deterministic strings exist in 11 languages; for the others, English + the notice is the honest answer. Do not add a locale to the notice unless its strings exist.
2. The model may answer in the customer's language only after the system prompt says `Write the ENTIRE answer in <Language> (<code>)`. Prices, statuses and legal facts still come from the approved knowledge (the model is never the fact source).
3. Secret and fraud handling is language-independent: "send me the verification code" is refused in 20 languages, a pasted code (`รหัสคือ 123456`, `인증 코드 445566`) is redacted in any script, and fraud ("gehackt", "hacked", "hacklendi", "diretas", "被黑", …) escalates with safety steps.
4. Pix/PayPal are not Braxel methods in any language. The answer must say so.
5. Greetings are answered as greetings in every language, including "Hallo, ik heb een vraag" and "こんにちは、質問があります". A bare `hello` still exercises the model path.
6. The notice appears once per conversation. Do not repeat it on every turn.

### Verification

- `make test-support-chat` → section [43], 3023 checks total.
- `make test-chatbot-eval` → 1295 checks, 100% language/topic/context/safety.
- `npm run check:chatbot` → section [14].
- `tsc`, `lint`, `build`, `deno check` and the other contract gates.

### Known limits

- Deterministic copy only exists in 11 languages; everything else is English + notice or the model.
- Danish/Norwegian (`hej`/`hei`) and Czech/Slovak (`ahoj`) greetings can be ambiguous without a distinctive word; the detector prefers no decision over a wrong one.
- Explicit language-switch requests ("fala português") are recognized for the 11 localized languages only.
- "Where is my balance" is still a knowledge gap; the dashboard reads live balance only through a read-only provider.

## Social intents and pending clarification (2026-11-28)

The reported conversation (UI in Spanish, customer writing Portuguese) is now a fixed regression test: `oikiiiiiiiiiii` → `oiiiiiiiiiii` → `aloooooooooooo` → `Q TALLLLLLLLLLL???` → `howare you?`.

| Message | Reply |
| --- | --- |
| `oikiiiiiiiiiii`, `oiiiiiiiiiii`, `aloooooooooooo` | short Portuguese greeting, no sources |
| `Q TALLLLLLLLLLL???` | short Portuguese small talk ("Tudo ótimo, obrigado! Como posso ajudar?"), no sources, no prices |
| `howare you?` | short English small talk, no sources |

The same result is asserted with UI locales `es, pt, en, fr, de`.

### Rules

1. Small talk and greetings are answered before knowledge retrieval, pricing, the model and clarify. `_shared/chat/smalltalk.ts` matches compact text (missing spaces and 3+ repeats are fine) in pt/en/es/fr/de/it. A phrase shared by two languages uses the conversation language, then the UI locale.
2. Greetings accept diminutives (`oiki`, `oikinha`, `oizinho`) and variants (`alo/alô`, `eae/e aí`, `opa`, `fala`, `salve`, `bom dia/boa tarde/boa noite`, repeated letters).
3. A pending clarification is resolved only by a number, ordinal or a real topic label. Anything else is a new message: the previous options are dropped. "Q TAL" must never return the pricing list.
4. No sources on social or clarify replies: not from `clarifyReply`, not from the model's clarify, not from `conversationReply`, not from `baseReply`.

### Verification

- `make test-support-chat` → section [44], 3149 checks total.
- `npm run check:chatbot` → section [15].
- `make test-chatbot-eval` → 1295 checks, 100% language/topic/context/safety.
