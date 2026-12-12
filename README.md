# BriefReady

**Turn unstructured client requests into clear, evidence-backed project briefs.**

BriefReady is an AI-assisted requirements analysis tool for freelancers, developers and agencies. It converts informal client requests into a structured review, identifies missing or ambiguous requirements, and generates a project brief with prioritised clarification questions.

Its central principle is simple: **The AI proposes. Code verifies.**

## Problem

Client requests often contain vague expectations, incomplete details and conflicting instructions. A request such as "build a modern website quickly" may sound clear at first, but leaves important decisions unresolved.

When developers fill these gaps with assumptions, misunderstandings can lead to scope creep, rework and disagreements about what was actually agreed.

BriefReady addresses this problem by distinguishing between what the client explicitly stated, what needs clarification, and what was never mentioned.

## Workflow

![alt text](image.png)

**Analysis pipeline**

1. The user submits a project description.
2. The backend validates the input and sends it to the configured AI model.
3. The model proposes requirements, classifications and supporting quotations.
4. The verifier checks quotations against the original request, applies deterministic rules and rejects unsupported findings.
5. The application organises findings into decision categories and calculates completeness.
6. The frontend displays the review, generated brief and clarification questions.

The language model does not independently decide what becomes a confirmed fact. The verification layer controls the final classification.

## Features

- **Natural-language input:** Analyse informal project descriptions without filling out a lengthy form.
- **13 decision categories:** Deliverables, pages, features, devices, deadlines, definition of done, budget, assets, domain and access, design, approval, hosting and revisions.
- **Three main finding statuses:** Confirmed, Unclear and Missing, with Not applicable used for irrelevant categories.
- **Evidence verification:** Checks whether supporting quotations exist in the original request.
- **Ambiguity and conflict detection:** Handles vague wording, tentative requirements, conflicting dates, budgets, responsibilities and stakeholder preferences.
- **Bidirectional highlighting:** Selecting a review finding highlights its source text; selecting highlighted text identifies the corresponding finding.
- **Structured brief generation:** Separates confirmed information from items that still need confirmation.
- **Prioritised questions:** Organises clarification questions by High, Medium and Low priority.
- **Readiness meter:** Shows how many applicable decisions are fully settled.
- **Export:** Copy results or download the brief as Markdown.
- **Demo mode:** Pre-computed examples work without making an AI provider request.

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | HTML, CSS, JavaScript |
| Backend | Node.js |
| API architecture | Serverless functions |
| AI provider | Groq |
| AI model | `openai/gpt-oss-20b` |
| Verification | JavaScript rule-based checks |
| Testing | Node.js built-in test runner |
| Deployment | Vercel |
| Version control | Git and GitHub |

## Installation

### Prerequisites

- Node.js and npm
- Git
- Groq API key for live analysis

Clone the repository:

```bash
git clone https://github.com/YOUR_USERNAME/BriefReady.git
cd BriefReady
```

Install dependencies:

```bash
npm install
```

### Environment variables

Create a `.env` file in the project root:

```env
GROQ_API_KEY=your_groq_api_key
GROQ_MODEL=openai/gpt-oss-20b
```

`GROQ_MODEL` is optional if the application already defines a default.

Keep API credentials on the server. Never commit `.env` or expose the API key in frontend code.

### Run locally

Check the available scripts:

```bash
npm run
```

Run the development or start script defined in `package.json`.

Run the automated test suite:

```bash
npm test
```

Demo mode does not require an API key. Live analysis requires a valid key and available provider quota.

## Demo

**Live application:** 

**Video walkthrough:** 

## Screenshots


## Results

The current automated test suite contains **55 test cases** covering the application's main functionality and failure scenarios.

Coverage includes:

- Evidence and quotation validation.
- Missing and unsupported findings.
- Vague, tentative and future-phase requirements.
- Conflicting deadlines, budgets and stakeholder instructions.
- Project-type applicability.
- Brief and question generation.
- Readiness calculations.
- Prompt injection resistance.
- API authentication, quota and provider failures.
- Demo-mode behaviour and regression samples.

The test suite is designed to check that unsupported information is not silently presented as confirmed.

## Testing

BriefReady uses Node.js's built-in test runner.

Run all tests:

```bash
npm test
```

The tests use controlled model responses and sample requests to evaluate the verification logic without depending on a live AI provider for every test.

They cover quotation matching, duplicate handling, vague language, contradictions, classification rules, unsupported claims, output consistency and provider failure handling.

## Future Work

- **Stronger verifier:** Improve semantic classification, context awareness and contradiction detection.
- **Client reply workflow:** Allow clients to answer outstanding clarification questions.
- **Evidence-aware re-analysis:** Combine original requests and client replies while preserving their separate sources.
- **Dynamic readiness:** Update completeness as new answers are verified.
- **Improved brief generation:** Consolidate related findings into cleaner, client-ready documents.
- **Expanded evaluation:** Build a larger manually labelled dataset and measure false-confirmed rates, classification accuracy and response time.

## Limitations

BriefReady is a requirements clarification tool, not a replacement for human review.

A quotation check proves that words appear in the source text; it does not guarantee that their interpretation or classification is correct. Rule-based checks cannot identify every possible ambiguity, and AI extraction can still miss context or misclassify unusual wording.

The current version analyses one request at a time and does not include accounts, persistent project storage, client replies or collaborative workflows. Live analysis also depends on the configured AI provider and its availability.

Generated briefs are drafts for discussion, not contracts or proof of client approval.

Submitted text is sent to the configured third-party AI provider for live analysis. Users should not submit passwords, sensitive personal information or confidential material they are not authorised to share. The application does not require a database or user accounts to perform an analysis.