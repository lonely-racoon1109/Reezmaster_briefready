const DECISIONS = [
  { id:'deliverable', label:'What is being delivered', priority:'High', applies:'all', question:'What exactly are you expecting to be delivered?' },
  { id:'structure', label:'Pages, screens or sections', priority:'High', applies:'web', question:'How many pages, screens or sections do you need? Please list them if possible.' },
  { id:'features', label:'Features or functions', priority:'High', applies:'all', question:'What should the deliverable let its users do? Which functions are essential?' },
  { id:'deadline', label:'Deadline (specific date)', priority:'High', applies:'all', question:'What is the exact calendar date the work must be completed or launched by?' },
  { id:'done', label:'Definition of done', priority:'High', applies:'all', question:'What specific outcomes or acceptance criteria will mean the work is complete?' },
  { id:'budget', label:'Budget', priority:'High', applies:'all', question:'What budget or budget range should I plan around, and in which currency?' },
  { id:'responsibilities', label:'Content, assets and domain/access responsibility', priority:'Medium', applies:'all', question:'Who will provide the content and assets, and who will arrange the domain, accounts and required access?' },
  { id:'design', label:'Design style or references', priority:'Medium', applies:'visual', question:'What visual style do you want? Can you share examples or references?' },
  { id:'approval', label:'Who approves or makes decisions', priority:'Medium', applies:'all', question:'Who is the final decision-maker, and who will approve the completed work?' },
  { id:'hosting', label:'Hosting and maintenance', priority:'Low', applies:'web', question:'Who will arrange hosting, and is ongoing maintenance or support expected?' },
  { id:'revisions', label:'Revision rounds', priority:'Low', applies:'all', question:'How many rounds of revisions are included?' }
];
const VAGUE = ['modern','simple','clean','quickly','quick','asap','soon','professional','good','nice','beautiful','premium','sophisticated','robust','complete','working','flexible','jaldi','jald'];
const PRIORITY_ORDER = { High:0, Medium:1, Low:2 };
module.exports = { DECISIONS, VAGUE, PRIORITY_ORDER };
