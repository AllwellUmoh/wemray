import { UserRound } from 'lucide-react';
import Button from '../ui/Button';

export default function NavigationAction({ account }) {
  if (!account) {
    return (
      <Button to="https://www.wemray.com/contact" variant="pur">
        Start a Conversation
      </Button>
    );
  }

  return (
    <Button
      to={account.href}
      variant="pur"
      className="account-nav-btn"
      aria-label={account.label}
    >
      <UserRound aria-hidden="true" />
      <span>{account.label}</span>
    </Button>
  );
}
