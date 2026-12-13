# BriefReady

**Turn unstructured client requests into clear, evidence-backed project briefs.**

BriefReady is an AI-assisted requirements analysis tool for freelancers, developers and agencies. It converts informal client requests into structured project reviews, identifies missing or ambiguous requirements, and generates prioritised clarification questions.

Its core principle is:

> **The AI proposes. Code verifies.**

## The Problem

Client requests often contain vague expectations, incomplete details and conflicting instructions.

A request such as *"Build a modern website quickly"* may sound straightforward, but it leaves important questions unanswered:

- What exactly needs to be delivered?
- Which pages and features are required?
- What is the deadline and budget?
- Who is responsible for providing content and assets?
- What does successful completion look like?

When developers fill these gaps with assumptions, misunderstandings can lead to scope creep, rework and disagreements.

BriefReady helps prevent this by separating what the client explicitly stated from what needs clarification and what has not been mentioned.

## How It Works

**Analysis pipeline**

1. The user submits a natural-language project description.
2. The backend validates the input and sends it to the configured AI model.
3. The AI proposes requirements, classifications and supporting quotations.
4. A JavaScript verification layer checks quotations against the original request and applies deterministic rules.
5. Unsupported findings are rejected or corrected, and the remaining findings are organised into decision categories.
6. The application calculates project readiness and generates a structured brief with clarification questions.

The AI does not independently determine which requirements are accepted as confirmed. The verification layer checks the proposed findings before they are displayed.

## Features

- **Natural-language input:** Analyse informal project descriptions without completing a lengthy form.
- **13 decision categories:** Covers deliverables, structure, features, devices, deadlines, definition of done, budget, responsibilities, domain, design, approval, hosting and revisions.
- **Finding classifications:** Distinguishes between Confirmed, Unclear and Missing requirements, with Not applicable for irrelevant categories.
- **Evidence verification:** Checks whether supporting quotations actually appear in the original request.
- **Ambiguity and conflict detection:** Applies verification rules to vague wording, tentative requirements and conflicting information.
- **Bidirectional highlighting:** Selecting a finding highlights its source text, while selecting highlighted text identifies the corresponding finding.
- **Structured brief generation:** Separates established requirements from unresolved decisions.
- **Prioritised clarification questions:** Groups questions into High, Medium and Low priority.
- **Readiness meter:** Shows how many applicable project decisions have been settled.
- **Export options:** Copy analysis results or download the generated brief as Markdown.
- **Demo mode:** Includes pre-computed examples that can be explored without an AI provider request.

## Technology Stack

| Layer            | Technology                   |
| ---------------- | ---------------------------- |
| Frontend         | HTML, CSS, JavaScript        |
| Backend          | Node.js                      |
| API architecture | Serverless functions         |
| AI provider      | Groq                         |
| AI model         | `openai/gpt-oss-20b`         |
| Verification     | JavaScript rule-based checks |
| Deployment       | Vercel                       |
| Version control  | Git and GitHub               |

## Getting Started

### Prerequisites

- Node.js and npm
- Git
- A Groq API key for live analysis

### Installation

Clone the repository:

```bash
git clone https://github.com/lonely-raccon2006/BriefReady.git
cd BriefReady
```

Install dependencies:

```bash
npm install
```

### Environment Variables

For live AI analysis, create a `.env` file in the project root:

```env
GROQ_API_KEY=your_groq_api_key
GROQ_MODEL=openai/gpt-oss-20b
```

`GROQ_MODEL` is optional if the application already defines a default.

Keep API credentials on the server. Never commit your `.env` file or expose API keys in frontend code.

### Running Locally

Check the available scripts:

```bash
npm start
```

Run the development or start command defined in `package.json`.

**Demo mode does not require an API key.** Live analysis requires a valid API key and available provider quota.

## Screenshots

**![demo]\(<u>demo.png</u>)**

## Current Implementation

The current version provides a working requirements-analysis workflow, including:

- Natural-language project input.
- AI-assisted requirement extraction.
- Evidence checking and rule-based verification.
- Requirement classification across 13 decision categories.
- Project readiness calculation.
- Structured brief and clarification-question generation.
- A pre-computed bakery example for demonstrating the workflow without an API request.

The bakery example can be used to explore the application's analysis and review interface without relying on live AI provider availability.

## Limitations

BriefReady is a requirements clarification tool, not a replacement for human review.

A quotation check confirms that words appear in the source text. It does not guarantee that their interpretation or classification is correct. Rule-based verification cannot identify every possible ambiguity, and AI extraction may still miss context or misclassify unusual wording.

The current version analyses one project request at a time. It does not yet include user accounts, persistent project storage, client replies or collaborative project workflows.

Live analysis also depends on the configured AI provider, API credentials and provider availability.

Generated briefs are drafts for discussion. They are not contracts or proof of client approval.

For live analysis, submitted text is sent to the configured third-party AI provider. Users should avoid submitting passwords, sensitive personal information or confidential material they are not authorised to share.

## Future Development

- **Client reply workflow:** Allow clients to answer outstanding clarification questions.
- **Evidence-aware re-analysis:** Combine original requests and client replies while preserving their separate sources.
- **Dynamic readiness:** Update project completeness as new answers are verified.
- **Improved brief presentation:** Generate cleaner, more client-ready project documents.
- **Expanded evaluation:** Evaluate classification accuracy, false-confirmed findings and response time using a manually labelled dataset.

## Project Philosophy

BriefReady is built around one important distinction:

**AI can interpret a request, but it should not be trusted to establish facts without verification.**

By combining language-model extraction with deterministic checks, BriefReady aims to make project requirements more transparent, traceable and easier to agree upon.
