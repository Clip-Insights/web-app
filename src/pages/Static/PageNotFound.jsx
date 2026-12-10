import { useAuth } from '../../context/useAuth';
import RecoveryScreen from '../../components/Feedback/RecoveryScreen';

// Two clear exits: back to the dashboard and to the library, or to sign in.
export default function PageNotFound() {
  const { isAuthenticated } = useAuth();
  return (
    <RecoveryScreen
      code="404"
      title="Lost the thread?"
      description="This page doesn’t exist. The link may be incomplete or out of date."
      home={isAuthenticated ? '/' : '/login'}
      homeLabel={isAuthenticated ? 'Go to dashboard' : 'Go to sign in'}
      secondary={isAuthenticated ? { href: '/files', label: 'Open your files' } : undefined}
    />
  );
}
