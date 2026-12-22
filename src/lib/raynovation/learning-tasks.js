import { addCalendarDays } from './learning-calendar.js';

export const LEARNING_KINDS = ['video', 'practice', 'project', 'quiz', 'reading', 'collaboration'];
export const CAPSTONE_RUBRIC = [
  { label: 'Business, audience and objective', weight: 20 },
  { label: 'Channel and content plan', weight: 20 },
  { label: 'Copywriting', weight: 15 },
  { label: 'Paid campaign and lead journey', weight: 15 },
  { label: 'Measurement and KPIs', weight: 15 },
  { label: 'Presentation and explanation', weight: 15 },
];

const WEEKS = [
  {
    video: 'Digital channels and the customer journey',
    prep: 'Choose a familiar business and describe its ideal customer.',
    practice: 'Compare two competitors and write one measurable marketing objective.',
    review: 'Audience research and SMART objectives',
    project: 'Business and Audience Snapshot',
    brief: 'Submit a one-page business and audience profile, two competitor observations and one SMART marketing objective.',
  },
  {
    video: 'Planning social media content',
    prep: 'Choose two social platforms that fit the business audience and explain why.',
    practice: 'Draft a seven-day content calendar with a clear goal for each post.',
    review: 'Social media engagement and reporting',
    project: 'Seven-Day Social Media Plan',
    brief: 'Submit a seven-day calendar with at least five post ideas and three draft captions. Include the platform, purpose and call to action.',
  },
  {
    video: 'AIDA and PAS copywriting',
    prep: 'List the audience’s needs, benefits and objections for one offer.',
    practice: 'Write and edit two versions of a promotional message for different channels.',
    review: 'Writing clear calls to action',
    project: 'Copywriting Mini-Pack',
    brief: 'Submit three social captions, one short promotional message and one product or service description. Apply at least one copywriting framework.',
  },
  {
    video: 'Repurposing content across channels',
    prep: 'Turn one customer question into three content ideas.',
    practice: 'Map one source idea into a post, an email, a caption and a carousel outline.',
    review: 'Reviewing AI-assisted marketing drafts',
    project: 'One Idea, Multiple Formats',
    brief: 'Submit one source idea, four adapted pieces and a short note explaining the audience and purpose of each.',
  },
  {
    video: 'Meta campaign structure and lead generation',
    prep: 'Choose an offer, audience and objective for a mock paid campaign.',
    practice: 'Draw a lead-to-customer journey with a respectful follow-up step.',
    review: 'Reading introductory advertising metrics',
    project: 'Mock Lead-Generation Campaign',
    brief: 'Submit a one- to two-page mock campaign brief and a lead journey map. Include the offer, objective, message, call to action and follow-up. No ad spend is required.',
  },
  {
    video: 'SEO basics and reading campaign metrics',
    prep: 'Review a sample business page for useful titles, headings and search intent.',
    practice: 'Choose three to five KPIs and explain how they measure the campaign objective.',
    review: 'Presenting an integrated marketing campaign',
    project: 'Final Integrated Digital Marketing Campaign',
    brief: 'Submit the campaign brief, audience, objective, channel choices, seven-day content plan, three copy samples, repurposing example, mock paid campaign, lead journey, KPIs and a short presentation.',
  },
];

export function digitalMarketingActivities(startDate) {
  return WEEKS.flatMap((week, index) => {
    const offset = index * 7;
    const date = (day) => addCalendarDays(startDate, offset + day);
    const prefix = 'week-' + (index + 1) + '-';
    return [
      { key: prefix + 'tuesday', kind: 'video', title: 'Watch: ' + week.video,
        instructions: 'Watch the selected video and note one idea you can apply to the course business.',
        mode: 'complete', releaseDate: date(1), releaseTime: '09:00' },
      { key: prefix + 'wednesday', kind: 'practice', title: 'Practice: Week ' + (index + 1) + ' preparation',
        instructions: week.prep, mode: 'complete', releaseDate: date(1), releaseTime: '12:00' },
      { key: prefix + 'friday', kind: 'practice', title: 'Practice: ' + week.project,
        instructions: week.practice, mode: 'complete', releaseDate: date(4), releaseTime: '09:00' },
      { key: prefix + 'saturday', kind: 'video', title: 'Watch: ' + week.review,
        instructions: 'Watch the selected video and note how it supports this week’s project.',
        mode: 'complete', releaseDate: date(4), releaseTime: '12:00' },
      { key: prefix + 'project', kind: 'project', title: week.project, instructions: week.brief,
        mode: 'submit', releaseDate: date(0), releaseTime: '00:00', dueDate: date(4), dueTime: '18:00',
        rubric: index === 5 ? CAPSTONE_RUBRIC : [] },
    ];
  });
}

export function calculateRubricScore(rubric, scores) {
  if (!Array.isArray(rubric) || !Array.isArray(scores) || rubric.length !== scores.length || !rubric.length) return null;
  if (rubric.reduce((sum, item) => sum + Number(item.weight), 0) !== 100) return null;
  if (scores.some((score) => !Number.isFinite(score) || score < 0 || score > 100)) return null;
  return Math.round(rubric.reduce((sum, item, index) => sum + Number(item.weight) * scores[index] / 100, 0) * 100) / 100;
}

export function learningTaskState(task) {
  if (task.status === 'cancelled') return 'cancelled';
  if (task.review_state) return task.review_state;
  if (task.completed_at) return 'complete';
  if (!task.is_open) return 'upcoming';
  if (task.is_overdue) return 'overdue';
  return 'open';
}

export const LEARNING_STATE_LABELS = {
  cancelled: 'Cancelled',
  complete: 'Completed',
  upcoming: 'Upcoming',
  overdue: 'Past deadline',
  open: 'Ready to start',
  submitted: 'Awaiting review',
  returned: 'Revision requested',
  reviewed: 'Reviewed',
};
