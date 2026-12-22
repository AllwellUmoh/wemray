import { addCalendarDays } from './learning-calendar.js';

// Each week contains two classes, a practice exercise and a short knowledge quiz.
const CURRICULA = {
  'web-design-development': [
    ['Web design foundations', 'HTML structure and semantic elements', 'Sketch a landing page and build its semantic HTML outline.', 'Which element identifies the main content of a page?', ['main', 'footer', 'aside'], 0],
    ['CSS selectors and styling', 'Layout with Flexbox and Grid', 'Style the landing page and arrange its cards in a responsive grid.', 'Which CSS property enables a flex container?', ['position: flex', 'display: flex', 'layout: flex'], 1],
    ['Responsive design', 'Accessible forms and navigation', 'Build a form with labels and test it at two screen sizes.', 'What does a media query help you do?', ['Adapt styles to conditions', 'Store form data', 'Create a database'], 0],
    ['JavaScript fundamentals', 'DOM events and interaction', 'Build a button that updates a message when clicked.', 'Which method listens for a click on an element?', ['addEventListener', 'querySelectorAll', 'setAttribute'], 0],
    ['Working with data and APIs', 'Building a small web interface', 'Display a list from a local JSON file and handle an empty list.', 'Which JavaScript method reads a JSON string as an object?', ['JSON.stringify', 'JSON.parse', 'Array.join'], 1],
    ['Testing and polishing a website', 'Project presentations', 'Finish and review a responsive site, then explain your design choices.', 'Which check helps a keyboard user navigate a page?', ['Visible focus indicators', 'Removing all labels', 'Hiding the navigation'], 0],
  ],
  'graphics-product-design': [
    ['Design principles and visual hierarchy', 'Colour, typography and composition', 'Create a simple poster with a clear headline and visual hierarchy.', 'What does visual hierarchy guide?', ['The order viewers notice elements', 'The file size alone', 'The number of layers'], 0],
    ['Design tools and reusable components', 'Layouts, grids and spacing', 'Create a reusable button and a small grid-based layout.', 'Why use a reusable component?', ['To keep repeated elements consistent', 'To eliminate all text', 'To make every screen identical'], 0],
    ['User research fundamentals', 'Personas and user journeys', 'Map a user journey for a simple booking experience.', 'What is a user journey?', ['A sequence of steps toward a goal', 'A colour palette', 'A list of file names'], 0],
    ['Wireframes and information architecture', 'Interactive prototyping', 'Build a low-fidelity prototype with three connected screens.', 'What is a wireframe mainly used for?', ['Planning structure and layout', 'Printing final artwork', 'Measuring ad spend'], 0],
    ['Usability testing', 'Accessible and inclusive design', 'Test a prototype with a clear task and record observations.', 'What should a usability test observe?', ['How people complete a task', 'Only the designer’s preference', 'The number of fonts installed'], 0],
    ['Design systems and handoff', 'Portfolio presentations', 'Prepare a small design case study with decisions and revisions.', 'What should a design handoff include?', ['Reusable specifications and context', 'Only a project title', 'Unlabelled screenshots only'], 0],
  ],
  'ai-essential': [
    ['Introduction to AI and machine learning', 'Everyday uses and limitations of AI', 'List three useful AI applications and one limitation of each.', 'What is a limitation of generative AI?', ['It can produce inaccurate information', 'It always verifies facts', 'It never needs context'], 0],
    ['Writing clear prompts', 'Evaluating and refining responses', 'Write and refine a prompt for a short lesson summary.', 'What makes a prompt easier to follow?', ['A clear goal and relevant context', 'Removing all context', 'Using only punctuation'], 0],
    ['Working with data and examples', 'Recognising bias and uncertainty', 'Compare two AI responses and note where evidence is needed.', 'What should you do with an uncertain factual claim?', ['Check reliable sources', 'Assume it is correct', 'Repeat it without review'], 0],
    ['AI for writing and research', 'AI-assisted images and presentations', 'Prepare a draft presentation and review it for accuracy and clarity.', 'Who should review an AI-assisted draft before sharing?', ['The person responsible for the work', 'Nobody', 'Only the software vendor'], 0],
    ['Building repeatable AI workflows', 'Responsible use and privacy', 'Map a repeatable workflow with a human review step.', 'What belongs in a responsible workflow?', ['Reviewing outputs before use', 'Sharing private data freely', 'Skipping all checks'], 0],
    ['Planning an AI-assisted project', 'Project demonstrations', 'Present a useful workflow, its limitations and the review steps.', 'How should an AI project be evaluated?', ['Against its goal and observed results', 'By response length alone', 'By the number of prompts only'], 0],
  ],
  'digital-marketing': [
    ['Introduction to Digital Marketing', 'Audience Research & Basic Marketing Strategy', 'Describe a customer and one measurable marketing goal.', 'What is a target audience?', ['The people an offer is intended to reach', 'A colour palette', 'A website footer'], 0],
    ['Social Media Management Essentials', 'Social Media Strategy & Content Planning', 'Draft a content calendar for a small business.', 'What should guide channel selection?', ['Audience and goals', 'The longest caption', 'Random choice'], 0],
    ['Copywriting Fundamentals', 'Practical Copywriting Across Digital Channels', 'Write two captions with clear calls to action.', 'What does a call to action do?', ['Invites the reader to take a next step', 'Lists every font', 'Removes the offer'], 0],
    ['Content Marketing & Storytelling', 'Content Distribution & Repurposing', 'Adapt one idea into a post and a short email.', 'What is content repurposing?', ['Adapting an idea for another format', 'Deleting every old post', 'Buying an audience'], 0],
    ['Introduction to Digital Advertising', 'Lead Generation & Conversion Basics', 'Outline a mock campaign and a follow-up journey.', 'What is a conversion?', ['A desired action by a visitor', 'A change of font', 'A page colour'], 0],
    ['SEO Fundamentals & Measurement', 'Campaign Integration & Presentations', 'Choose useful metrics and explain a campaign plan.', 'What is a KPI?', ['A measure linked to a goal', 'A social platform', 'A page template'], 0],
  ],
};

const FOLLOW_UP = {
  'web-design-development': [
    ['What does an HTML label do for a form control?', ['Identifies the control', 'Changes its colour', 'Submits the form'], 0],
    ['Which layout tool is designed for rows and columns together?', ['CSS Grid', 'Text decoration', 'Font weight'], 0],
    ['Which image detail helps describe meaningful content?', ['Alternative text', 'A decorative border', 'A larger margin'], 0],
    ['Which value represents a true or false condition?', ['Boolean', 'String', 'Array'], 0],
    ['What should an interface show when a list is empty?', ['A useful empty-state message', 'An unrelated image', 'A blank error page'], 0],
    ['What is a useful first step when testing a form?', ['Try valid and invalid entries', 'Remove every label', 'Change all text to images'], 0],
  ],
  'graphics-product-design': [
    ['Which choice improves the readability of body text?', ['Clear contrast and spacing', 'Very small type', 'Low contrast'], 0],
    ['What does consistent spacing help establish?', ['A coherent layout', 'Random alignment', 'More file formats'], 0],
    ['What should a persona be based on?', ['Research about intended users', 'A favourite colour', 'A random name alone'], 0],
    ['What makes a prototype interactive?', ['Connected screens with usable controls', 'A flattened image alone', 'An unlabelled file'], 0],
    ['Which change supports users with low vision?', ['Readable contrast', 'Fainter text', 'Smaller controls'], 0],
    ['What belongs in a design case study?', ['The problem, process and outcome', 'Only a final image', 'Only tool names'], 0],
  ],
  'ai-essential': [
    ['What is machine learning commonly used to find?', ['Patterns in data', 'Guaranteed truths', 'File names only'], 0],
    ['Which instruction gives a useful output format?', ['Return the answer as three bullets', 'Be something', 'Use no instructions'], 0],
    ['Why compare an AI response with evidence?', ['Outputs may contain errors', 'All outputs are verified', 'Sources never matter'], 0],
    ['What should be checked in an AI-generated summary?', ['Accuracy and missing context', 'Only the word count', 'Only the font'], 0],
    ['What is a good way to handle personal information?', ['Avoid sharing unnecessary sensitive details', 'Paste every private record', 'Publish all inputs'], 0],
    ['What should a project demonstration explain?', ['The goal and human review process', 'Only the tool name', 'Only the prompt length'], 0],
  ],
  'digital-marketing': [
    ['Which is a measurable marketing objective?', ['Increase qualified enquiries by 10%', 'Be everywhere', 'Make a nice logo'], 0],
    ['What belongs in a content calendar?', ['Planned topics and publishing dates', 'Only font names', 'Only follower totals'], 0],
    ['What makes a headline useful?', ['A clear benefit for the audience', 'Unrelated claims', 'An empty message'], 0],
    ['What should change when adapting content to a channel?', ['The format and presentation as needed', 'The facts without review', 'The business identity entirely'], 0],
    ['What does click-through rate compare?', ['Clicks with impressions', 'Sales with colours', 'Posts with fonts'], 0],
    ['What helps a page match search intent?', ['Content answering the searcher’s need', 'Repeating unrelated words', 'Hiding the main heading'], 0],
  ],
};

function quizQuestion(question, options, correct, rotation) {
  const offset = rotation % options.length;
  return { question, options: [...options.slice(offset), ...options.slice(0, offset)],
    correct: (correct - offset + options.length) % options.length };
}

export function trackClasses(track, startDate, weeks) {
  const curriculum = CURRICULA[track];
  if (!curriculum) return null;
  return Array.from({ length: weeks }, (_, index) => {
    const row = curriculum[index % curriculum.length];
    return [
      { title: row[0], date: addCalendarDays(startDate, index * 7) },
      { title: row[1], date: addCalendarDays(startDate, index * 7 + 3) },
    ];
  }).flat();
}

export function trackActivities(track, startDate, weeks = 6) {
  const curriculum = CURRICULA[track];
  if (!curriculum || weeks !== 6) return [];
  return curriculum.flatMap((row, index) => {
    const date = (day) => addCalendarDays(startDate, index * 7 + day);
    const prefix = 'track-week-' + (index + 1) + '-';
    return [
      { key: prefix + 'practice', kind: 'practice', title: 'Week ' + (index + 1) + ' practice',
        instructions: row[2], date: date(1) },
      { key: prefix + 'quiz', kind: 'quiz', title: 'Week ' + (index + 1) + ' knowledge quiz',
        instructions: 'Choose the best answer to complete this short knowledge check.', date: date(2),
        questions: [quizQuestion(row[3], row[4], row[5], index),
          quizQuestion(...FOLLOW_UP[track][index], index + 1)] },
      { key: prefix + 'project', kind: 'project', title: row[1] + ' exercise',
        instructions: 'Apply this week’s class topics. ' + row[2] + ' Review your work before marking it done.', date: date(4) },
    ];
  });
}

export function hasTrackCurriculum(track) {
  return Object.hasOwn(CURRICULA, track);
}
