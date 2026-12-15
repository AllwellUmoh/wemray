export default function QuizScheduleFields({ opensAt = '', closesAt = '' }) {
  const [openDate = '', openTime = ''] = opensAt.split('T');
  const [closeDate = '', closeTime = ''] = closesAt.split('T');

  return (
    <div className="ra-quiz-schedule-fields">
      <div className="ra-quiz-schedule-window">
        <span>Open the quiz</span>
        <label>Date<input name="opensDate" type="date" required defaultValue={openDate} /></label>
        <label>Time<input name="opensTime" type="time" step="300" required defaultValue={openTime} /></label>
      </div>
      <div className="ra-quiz-schedule-window">
        <span>Stop new attempts</span>
        <label>Date<input name="closesDate" type="date" required defaultValue={closeDate} /></label>
        <label>Time<input name="closesTime" type="time" step="300" required defaultValue={closeTime} /></label>
      </div>
      <p>Times use Nigeria time (Africa/Lagos). New attempts stop at the selected end time; students who already started can finish their timed attempt.</p>
    </div>
  );
}
