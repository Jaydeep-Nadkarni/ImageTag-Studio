import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import EmptyState from '@/components/common/EmptyState.jsx';

export default function NotFoundPage() {
  return (
    <div className="flex h-full items-center justify-center">
      <EmptyState
        icon={Compass}
        title="Page not found"
        description="The page you are looking for does not exist."
        action={
          <Link className="text-sm font-medium text-accent hover:underline" to="/">
            Back to projects
          </Link>
        }
      />
    </div>
  );
}
