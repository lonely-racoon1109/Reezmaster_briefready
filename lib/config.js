const DECISIONS = [
  {
    id: 'deliverable',
    label: 'What is being delivered',
    priority: 'High',
    applies: 'all',
    question: 'What exactly are you expecting to be delivered?'
  },
  {
    id: 'structure',
    label: 'Pages, screens or sections',
    priority: 'High',
    applies: 'web',
    question: 'Which pages, screens or sections do you need? Please list them.'
  },
  {
    id: 'features',
    label: 'Features or functions',
    priority: 'High',
    applies: 'all',
    question: 'What should the deliverable let its users do? Which functions are essential?'
  },
  {
    id: 'device',
    label: 'Device compatibility',
    priority: 'High',
    applies: 'web',
    question: 'Which devices and screen sizes must the deliverable support?'
  },
  {
    id: 'deadline',
    label: 'Deadline (specific date)',
    priority: 'High',
    applies: 'all',
    question: 'What is the exact calendar date the work must be completed or launched by?'
  },
  {
    id: 'done',
    label: 'Definition of done',
    priority: 'High',
    applies: 'all',
    question: 'What specific outcomes or acceptance criteria will mean the work is complete?'
  },
  {
    id: 'budget',
    label: 'Budget',
    priority: 'High',
    applies: 'all',
    question: 'What budget or budget range should I plan around, and in which currency?'
  },
  {
    id: 'responsibilities',
    label: 'Who provides content and assets',
    priority: 'Medium',
    applies: 'all',
    question: 'Who will provide the text, images, illustrations and other required assets?'
  },
  {
    id: 'domain',
    label: 'Domain, accounts and access',
    priority: 'Medium',
    applies: 'web',
    question: 'Who owns the domain, and who will arrange hosting accounts and provide the required access?'
  },
  {
    id: 'design',
    label: 'Design style or references',
    priority: 'Medium',
    applies: 'visual',
    question: 'What visual style do you want? Can you share examples or references?'
  },
  {
    id: 'approval',
    label: 'Who approves or makes decisions',
    priority: 'Medium',
    applies: 'all',
    question: 'Who is the final decision-maker, and who will approve the completed work?'
  },
  {
    id: 'hosting',
    label: 'Hosting and maintenance',
    priority: 'Low',
    applies: 'web',
    question: 'Who will arrange hosting, and who will manage the deliverable after launch?'
  },
  {
    id: 'revisions',
    label: 'Revision rounds',
    priority: 'Low',
    applies: 'all',
    question: 'How many rounds of revisions are included?'
  }
];

const VAGUE = [
  'modern', 'simple', 'clean', 'quick', 'quickly', 'fast', 'asap', 'soon', 'urgent', 'urgently', 'expensive', 'fancy',
  'professional', 'good', 'nice', 'beautiful', 'attractive', 'sleek', 'premium', 'sophisticated',
  'robust', 'easy', 'complete', 'working', 'flexible', 'unlimited', 'quality',
  'minimal', 'minimalist', 'elegant', 'stylish', 'intuitive', 'polished', 'reasonable', 'affordable', 'cheap',
  'shortly', 'immediately', 'whenever', 'sometime', 'secure', 'seo', 'friendly', 'perfectly',
  'seo-friendly', 'user-friendly', 'mobile-friendly', 'high-quality', 'fully-featured', 'fully-functional', 'fully-working', 'fully-complete', 'fully-tested',
  'fully', 'prototype', 'jaldi', 'jald', 'thoda', 'achha', 'accha', 'badiya'
];

const MIN_CHARS = 12;
const MAX_CHARS = 5000;

const PRIORITY_ORDER = {
  High: 0,
  Medium: 1,
  Low: 2
};

module.exports = {
  DECISIONS,
  VAGUE,
  PRIORITY_ORDER,
  MIN_CHARS,
  MAX_CHARS
};