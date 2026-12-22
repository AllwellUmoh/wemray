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

const READINGS = {
  'web-design-development': [
    'HTML describes the purpose of content. Use a main element for the central content, headings to organise sections and labels to identify form fields. A good structure helps people navigate the page with assistive technology. Review a page you use regularly and sketch its heading order.',
    'CSS controls presentation. Flexbox works well for arranging items along one axis, while Grid helps organise rows and columns together. Use spacing and alignment consistently. Sketch a card layout, then decide which parts belong in a grid and which can use a flexible row.',
    'Responsive layouts adapt to available space. Start with a narrow layout, then use media queries when the content needs more room. Test text, forms and navigation at several widths. Explain one change you would make when a phone layout grows to desktop size.',
    'JavaScript can respond to user actions through event listeners. Keep the state of an interface clear, update only what changes and give users useful feedback. Describe how a button could update a message, including what should happen on repeated clicks.',
    'JSON represents structured data as text. A program can read it into objects and arrays, then render a list. Plan for loading, empty and error states so the interface remains understandable. Draw the three states for a small course list.',
    'Testing a website includes checking its content, keyboard navigation and layout at different widths. Record what failed, make a focused change and test again. In your presentation, show one improvement and explain how you verified it.',
  ],
  'graphics-product-design': [
    'Visual hierarchy guides attention through size, contrast, spacing and placement. Choose a clear primary message, then arrange supporting details around it. Compare two posters and identify the first element you notice in each. Explain which design choices influenced your attention.',
    'A component is a reusable design element such as a button or input. Consistent spacing and states make repeated elements easier to recognise. Sketch a button in its default, focused and disabled states, then explain how you would reuse it across screens.',
    'A persona summarises patterns found in research. A journey map describes the steps a person takes toward a goal, including friction and opportunities. Choose a booking task and map its main steps. Separate observations from assumptions you still need to test.',
    'A wireframe shows the structure of a screen before visual details are final. A prototype connects screens so people can try a flow. Sketch three screens for a booking journey and identify which interaction will help you learn whether the flow makes sense.',
    'Usability testing observes how people complete a task. Give a participant a realistic goal, avoid leading them and record where they hesitate. Check contrast, readable text and control labels as part of the review. Write one improvement based on an observation.',
    'A design handoff should explain reusable components, states and important decisions. A case study connects the original problem to research, iterations and outcomes. Choose one design decision and describe the evidence that informed it.',
  ],
  'ai-essential': [
    'Machine learning finds patterns from examples. Generative models can produce text or images based on learned patterns, and their outputs can be inaccurate. List a useful application and a limitation. Explain where a human review step would make the result more useful.',
    'A clear prompt states the goal, relevant context and desired format. Examples can clarify the expected result. Write a prompt for a short lesson summary, review the response and revise the prompt to address one missing detail.',
    'Models can differ in their training, capabilities and outputs. Compare responses against the same criteria and verify important claims using reliable sources. Record one difference in two responses and explain what evidence would help you choose between them.',
    'AI tools can help draft text and organise research, but a person remains responsible for checking accuracy and context. Avoid including unnecessary personal information. Review a draft presentation and mark any claims that need a source or clearer wording.',
    'A repeatable workflow defines its inputs, the steps taken and where a person checks the result. Document limitations and decide what to do when output is uncertain. Draw a workflow that includes a review step and a way to correct mistakes.',
    'An AI project should be judged against a clear goal and observed results. Explain what the tool did, what people reviewed and what limitations remain. Prepare a short demonstration that includes one example of a useful output and one improvement.',
  ],
  'digital-marketing': [
    'Digital marketing connects an offer with an audience through online channels. Start with the audience’s needs and a measurable objective. Describe one customer group, its problem and a goal that would show whether the campaign is helping.',
    'A content calendar connects topics, channels, dates and goals. Choose platforms based on audience behaviour and the content you can produce consistently. Draft a week of posts and explain the purpose of each one.',
    'Useful copy makes the offer and next step clear. A headline can introduce a benefit, while a call to action invites a specific response. Draft two captions for the same offer and explain which audience need each addresses.',
    'A strong content idea can be adapted for a blog, email or social post. Change the format and level of detail to suit the channel while keeping the core message consistent. Plan three versions of one idea.',
    'A conversion is a desired action, such as an enquiry or purchase. A campaign brief should define the audience, offer, message and measurement plan. Sketch a lead journey and identify the point where a visitor takes the next step.',
    'A KPI is a measure linked to an objective. Choose a small set of metrics that show both reach and meaningful actions. Review a mock campaign and explain what you would change if visits increased but enquiries stayed flat.',
  ],
};

export function weeklyMaterials(track, startDate) {
  if (!VIDEOS[track] || !READINGS[track]) return [];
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
      items.push({ key: 'weekly-week-' + week + '-reading', kind: 'reading', date: date(4),
        title: 'Week ' + week + ' Friday reading',
        instructions: READINGS[track][index], resources: [] });
    }
  }
  return items;
}
