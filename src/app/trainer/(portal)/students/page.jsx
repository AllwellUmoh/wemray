import StudentRoster from './StudentRoster';
import { UsersRound } from 'lucide-react';
import { listTrainerStudents } from '@/lib/raynovation/trainer-data';
import { requireTrainer } from '@/lib/raynovation/trainer-auth';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Trainer Students | Raynovation' };

export default async function TrainerStudentsPage({ searchParams }) {
  const trainer = await requireTrainer();
  const params = await searchParams;
  const selectedTrack = trainer.trackKeys.includes(params?.track) ? params.track : '';
  const students = await listTrainerStudents(trainer.trackKeys);
  return <main className="trainer-content roster-page">
    <header className="trainer-page-header">
      <p className="trainer-kicker"><UsersRound size={16} aria-hidden="true" /> TRAINER WORKSPACE</p>
      <h1>Students</h1>
      <p>Open a student’s profile to read their work, write feedback and assign marks.</p>
    </header>
    <StudentRoster students={students} tracks={trainer.tracks} initialTrack={selectedTrack} />
  </main>;
}
