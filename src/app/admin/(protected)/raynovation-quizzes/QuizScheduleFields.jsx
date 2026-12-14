export default function QuizScheduleFields({ opensAt = '', closesAt = '' }) {
  return (
    <div className="ra-quiz-schedule-fields">
      <label>
        Open date and time
        <input name="opensAt" type="datetime-local" required defaultValue={opensAt} />
      </label>
      <label>
        Stop date and time
        <input name="closesAt" type="datetime-local" required defaultValue={closesAt} />
      </label>
      <p>Times use Nigeria time (Africa/Lagos). New attempts stop at the selected end time; students who already started can finish their timed attempt.</p>
    </div>
  );
}
