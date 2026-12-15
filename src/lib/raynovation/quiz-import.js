const SUBJECTS = new Set(['computer', 'maths', 'english', 'problem_solving']);
const QUESTION_TYPES = new Set(['single_choice', 'true_false', 'multi_select', 'short_answer']);

function normalizeOptions(options) {
  if (!Array.isArray(options)) return [];
  return options.map((option) => {
    if (Array.isArray(option)) return { id: String(option[0] ?? ''), label: String(option[1] ?? '') };
    return { id: String(option?.id ?? ''), label: String(option?.label ?? '') };
  });
}

export function validateRaynovationQuestionBank(input) {
  if (!Array.isArray(input) || input.length < 200 || input.length > 2000) {
    return { valid: false, error: 'The question file must contain between 200 and 2,000 questions.' };
  }

  const questions = [];
  const numbers = new Set();
  const subjects = new Map([...SUBJECTS].map((subject) => [subject, 0]));

  for (const [index, raw] of input.entries()) {
    const number = Number(raw?.number ?? raw?.question_number);
    const subject = String(raw?.subject ?? '');
    const type = String(raw?.type ?? raw?.question_type ?? '');
    const prompt = typeof raw?.prompt === 'string' ? raw.prompt.trim() : '';
    const options = normalizeOptions(raw?.options);
    const answer = raw?.answer ?? raw?.correct_answer;

    if (!Number.isInteger(number) || number < 1 || number > 2000 || numbers.has(number)) {
      return { valid: false, error: `Question ${index + 1} needs a unique number from 1 to 2,000.` };
    }
    if (!SUBJECTS.has(subject)) return { valid: false, error: `Question ${number} has an unsupported subject.` };
    if (!QUESTION_TYPES.has(type)) return { valid: false, error: `Question ${number} has an unsupported question type.` };
    if (prompt.length < 5 || prompt.length > 1000) return { valid: false, error: `Question ${number} needs a prompt from 5 to 1,000 characters.` };
    if (options.length > 8 || options.some((option) => !option.id || !option.label.trim()) ||
        new Set(options.map((option) => option.id)).size !== options.length) {
      return { valid: false, error: `Question ${number} has invalid or duplicate options.` };
    }

    if (type === 'single_choice' && (options.length < 2 || typeof answer !== 'string' || !options.some((option) => option.id === answer))) {
      return { valid: false, error: `Question ${number} needs at least two options and one matching answer ID.` };
    }
    if (type === 'true_false' && typeof answer !== 'boolean') {
      return { valid: false, error: `Question ${number} needs a true or false answer.` };
    }
    if (type === 'multi_select' && (!Array.isArray(answer) || answer.length < 1 ||
        new Set(answer).size !== answer.length || answer.some((id) => typeof id !== 'string' || !options.some((option) => option.id === id)))) {
      return { valid: false, error: `Question ${number} needs one or more distinct answer IDs that exist in its options.` };
    }
    if (type === 'short_answer' && (!Array.isArray(answer) || answer.length < 1 ||
        answer.some((accepted) => typeof accepted !== 'string' || !accepted.trim() || accepted.length > 256))) {
      return { valid: false, error: `Question ${number} needs one or more accepted short-answer strings.` };
    }

    numbers.add(number);
    subjects.set(subject, subjects.get(subject) + 1);
    questions.push({ number, subject, type, prompt, options, answer });
  }

  for (const [subject, count] of subjects) {
    if (count < 50) return { valid: false, error: `The question file needs at least 50 ${subject.replaceAll('_', ' ')} questions; found ${count}.` };
  }

  questions.sort((left, right) => left.number - right.number);
  return { valid: true, questions };
}

export function parseRaynovationQuestionFile(value) {
  let parsed;
  try {
    parsed = JSON.parse(value);
  } catch {
    return { valid: false, error: 'The question file is not valid JSON.' };
  }
  const questions = Array.isArray(parsed) ? parsed : parsed?.questions;
  return validateRaynovationQuestionBank(questions);
}
