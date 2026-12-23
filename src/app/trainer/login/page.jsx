import Image from 'next/image';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import TrainerLoginForm from './TrainerLoginForm';
import { getTrainerSession } from '@/lib/raynovation/trainer-auth';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Trainer Sign In | Raynovation', robots: { index: false, follow: false } };

export default async function TrainerLoginPage({ searchParams }) {
  if (await getTrainerSession()) redirect('/trainer');
  const params = await searchParams;
  return <main className="trainer-auth-page">
    <section className="trainer-auth-card">
      <Link href="/" className="trainer-brand"><Image src="/logo.png" alt="" width={36} height={36} />WEMRAY <small>RAYNOVATION</small></Link>
      <p className="trainer-kicker">TRAINER WORKSPACE</p>
      <h1>Welcome back.</h1>
      <p>Sign in to manage your track calendar, students and learning reviews.</p>
      {params?.invited === '1' ? <p className="trainer-notice is-success" role="status">Your trainer account is ready. Sign in with the password you created.</p> : null}
      <TrainerLoginForm />
      <Link className="trainer-auth-back" href="/">Return to Wemray</Link>
    </section>
  </main>;
}
