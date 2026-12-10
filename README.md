# BriefReady

### Turning vague project requests into clear, evidence-backed project briefs.

BriefReady is a lightweight AI-assisted tool that helps freelancers and project teams understand what a client has actually requested before starting work.

A client request may describe an idea without clearly defining its scope, budget, deadline, features or expectations. BriefReady analyses the request, identifies the information that is explicit or uncertain, and highlights what still needs clarification.

**Core principle: The LLM proposes; application code verifies.**

Rather than treating AI-generated output as fact, BriefReady checks extracted quotations against the original request and applies additional validation before presenting the results.

---

## The problem

Vague project requirements create avoidable misunderstandings.

Important details can be overlooked:
- What exactly needs to be delivered?
- Which pages, screens or features are expected?
- What is the client's budget?
- Is the deadline a specific date?
- Who provides the required content and assets?
- What does successful completion actually mean?

When these details remain unresolved, freelancers risk inaccurate estimates, scope creep and disagreements with clients.

## The solution

BriefReady turns one pasted project request into three useful outputs:

1. **A structured review** — separates information into Confirmed, Unclear and Missing.
2. **An editable project brief** — organises established information and identifies details that still need confirmation.
3. **Prioritised clarifying questions** — helps users ask the client the most important questions before work begins.

Every extracted statement is linked to its original quotation whenever supporting text exists.

## Key features

- **Evidence-backed extraction:** Displays exact quotations from the original request.
- **Three classification statuses:** Confirmed, Unclear and Missing.
- **Two-way highlighting:** Selecting a review item highlights its supporting phrase in the original text, and selecting a highlighted phrase selects its corresponding result.
- **Eleven project decisions:** Checks the essential information needed to understand a project, including budget.
- **Readiness indicator:** Shows how many applicable decisions have been settled.
- **Editable outputs:** Allows users to modify the generated brief and questions.
- **Prioritised questions:** Groups unresolved questions by importance.
- **Markdown export:** Supports copying and downloading project information.
- **Demo mode:** Includes pre-computed sample results that work without an API key.

## The 11 decisions BriefReady checks

| # | Decision | Priority |
|---|---|---|
| 1 | What is being delivered? | High |
| 2 | Pages, screens or sections | High |
| 3 | Features and functions | High |
| 4 | Deadline as a specific date | High |
| 5 | Definition of done | High |
| 6 | Budget | High |
| 7 | Domain, access, content and asset responsibilities | Medium |
| 8 | Design style and references | Medium |
| 9 | Approval and decision-maker | Medium |
| 10 | Hosting and maintenance | Low |
| 11 | Revision rounds | Low |

Applicability is considered when calculating readiness. For example, pages and hosting may not apply to every project, while design references are relevant primarily to visual work.

Not-applicable decisions are excluded from the readiness denominator.

## How it works

BriefReady follows a verification-first pipeline:

1. The user pastes a project request.
2. The backend sends the request to the configured Gemini model.
3. The model returns structured JSON containing proposed extracted information and quotations.
4. Application code checks whether each quotation exists in the original request.
5. Additional checks identify vague wording and validate evidence for certain fields, such as dates, numeric budgets and numeric counts.
6. Missing decisions are added by application code.
7. The application calculates readiness and generates the brief and questions using templates.

The LLM does not write the final brief or independently determine which statements become confirmed facts.

**Important limitation:** Finding a quotation in the original request proves that the text exists. It does not prove that the model interpreted the quotation correctly. Human review is still necessary.

## Technology

- **Frontend:** HTML, CSS and vanilla JavaScript.
- **Backend:** Node.js serverless function.
- **AI provider:** Google Gemini Developer API.
- **Default model:** Gemini 2.5 Flash.
- **Testing:** Node.js built-in test runner with simulated LLM responses.
- **Deployment target:** Vercel.

The provider integration is isolated in `lib/llm.js`, allowing another model provider to be substituted without redesigning the application.

The application makes one LLM request per live analysis. Quotation verification, vague-word checks, missing-decision detection, readiness calculation, brief generation and question generation are handled by JavaScript.

No database, authentication system or persistent request storage is required.

