import { addCalendarDays } from './learning-calendar.js';

// Each video is paired with the week's lesson. Links are editable in Tasks.
const VIDEOS = {
  'web-design-development': [
    ['HTML and HTML5 walkthrough', 'e2xupbFDaNI'],
    ['CSS Tutorial – Full Course for Beginners', 'OXGznpKZ_sA'],
    ['Media queries and container queries', '2rlWBZ17Wes'],
    ['JavaScript DOM Manipulation – Full Course', '5fb2aPlgoys'],
    ['Fetch API crash course', 'Oive66jrwBs'],
  ],
  'graphics-product-design': [
    ['Figma Design Basics for Beginners', 'j3OT68wzlYo'],
    ['Figma auto layout and components', 'HwiHqfax7Uk'],
    ['How to Make User Personas in UX and Product Design', '3T86uhmicdM'],
    ['Figma for Beginners – Build Prototypes', 'lTIeZ2ahEkQ'],
    ['Usability Testing 101', 'MPKLHDKzHQM'],
  ],
  'ai-essential': [
    ['Introduction to Generative AI and LLMs', 'lFXQkBvEe0o'],
    ['Understanding Prompt Engineering Fundamentals', 'GElCu2kUlRs'],
    ['Exploring and Comparing Different LLMs', 'KIRUeDKscfI'],
    ['Using Generative AI Responsibly', 'YOp-e1GjZdA'],
    ['Building Text Generation Applications', '0Y5Luf5sRQA'],
  ],
  'digital-marketing': [
    ['Digital Marketing Full Course for Beginners', 'I7zvPoQRVYA'],
    ['Social Media Marketing Full Course', 'oG6HXDpsu9o'],
    ['Practical Copywriting Course for Beginners', 'Pum2gV7N_9A'],
    ['Blogging Full Course', '7_HKv2wZntg'],
    ['Google Ads Full Course', 'FuOmpoZjZ2s'],
  ],
};

const FRIDAY_TASKS = {
  'web-design-development': [
    'Create a semantic HTML outline for a small business landing page. Include a main heading, two section headings, a form with labelled fields and a clear call to action. Submit your code or a link and briefly explain how the structure helps people navigate.',
    'Build a card layout for three services using Flexbox or CSS Grid. Keep spacing consistent and make the cards readable on a narrow screen. Submit a link or screenshots and name the layout method you chose.',
    'Create an accessible contact form with labels and useful field types. Test it at phone and desktop widths, then submit a link or screenshots and describe one change you made after testing.',
    'Build a button that updates a message when clicked. Add a clear label and make repeated clicks behave predictably. Submit your link or code and explain how you tested the interaction.',
    'Render a small list from JSON data. Show a loading message, a helpful empty state and the list when data is available. Submit your code or link and describe how each state is displayed.',
  ],
  'graphics-product-design': [
    'Design a simple promotional poster with one clear headline, supporting details and a call to action. Submit a shareable link or image and explain two choices that guide the viewer’s attention.',
    'Create a reusable button component with default, focused and disabled states. Submit a shareable design link or screenshots and explain how consistent spacing supports reuse.',
    'Create a short user persona and journey map for a booking task. Mark research observations separately from assumptions. Submit your map and describe one question you would investigate next.',
    'Wireframe a three-screen booking flow and connect it as a simple prototype. Submit a link or screenshots and explain one interaction you want a user to test.',
    'Ask someone to try a simple task in your prototype. Record one point where they pause, make one improvement and submit before-and-after screens with a brief note about the observation.',
  ],
  'ai-essential': [
    'Describe a useful AI application and one limitation. Create a small example workflow with a human review step, then submit a screenshot or short explanation of how the person checks the result.',
    'Write a prompt with a clear goal, context and output format. Try it, revise one part and submit both versions with a note explaining what changed in the response.',
    'Compare two AI responses to the same prompt. Identify one meaningful difference and verify one factual claim with a reliable source. Submit the comparison and the source you used.',
    'Prepare a short AI-assisted draft on a familiar topic. Check its claims, add a source where needed and submit the revised draft with one example of a correction you made.',
    'Map a repeatable AI workflow with inputs, steps, a human review point and a fallback for uncertain results. Submit the workflow and explain how it avoids sharing unnecessary personal information.',
  ],
  'digital-marketing': [
    'Choose a small business and describe its audience, one audience need and a measurable marketing objective. Submit a short profile and explain how your objective could be measured.',
    'Create a seven-day content calendar for a small business. Include the platform, topic, goal and call to action for each post. Submit the calendar and three sample captions.',
    'Write two captions for the same offer using either AIDA or PAS. Include a clear call to action and explain which audience need each caption addresses.',
    'Take one useful customer question and adapt it into a social post, an email and a short blog outline. Submit all three formats and explain how the message stays consistent.',
    'Prepare a mock campaign brief with an audience, offer, objective, channel choice, lead journey and three KPIs. Submit the brief and explain how each KPI relates to the objective.',
  ],
};

export function weeklyMaterials(track, startDate) {
  if (!VIDEOS[track] || !FRIDAY_TASKS[track]) return [];
  const items = [];
  for (let index = 0; index < 6; index += 1) {
    const week = index + 1;
    const date = (day) => addCalendarDays(startDate, index * 7 + day);
    if (index < 5) {
      const [title, videoId] = VIDEOS[track][index];
      items.push({ key: 'weekly-week-' + week + '-video', kind: 'video', date: date(1),
        title: 'Week ' + week + ' video · ' + title,
        instructions: 'Watch the lesson. Note one idea you can apply in this week’s practice.',
        resources: [{ label: 'Watch on YouTube', url: 'https://www.youtube.com/watch?v=' + videoId }] });
    }
    if (index < 5) {
      items.push({ key: 'weekly-week-' + week + '-friday-task', kind: 'project', date: date(4),
        dueDate: date(6), submissionMode: 'submit',
        title: 'Week ' + week + ' Friday task',
        instructions: FRIDAY_TASKS[track][index], resources: [] });
    }
  }
  return items;
}
