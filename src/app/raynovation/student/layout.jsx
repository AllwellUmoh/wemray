import './student-portal.css';
import './calendar/calendar.css';
import './tasks/tasks.css';

export const metadata = {
  title: 'Raynovation Student Portal | Wemray Technology',
  robots: { index: false, follow: false },
};

export default function RaynovationStudentLayout({ children }) {
  return <main className="ryst-page">{children}</main>;
}
