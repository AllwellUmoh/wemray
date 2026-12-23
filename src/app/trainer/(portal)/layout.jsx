import '../../admin/(protected)/raynovation/learning.css';
import TrainerShell from './TrainerShell';
import { requireTrainer } from '@/lib/raynovation/trainer-auth';

export default async function TrainerPortalLayout({ children }) {
  const trainer = await requireTrainer();
  return <TrainerShell name={trainer.user.name} tracks={trainer.tracks}>{children}</TrainerShell>;
}
