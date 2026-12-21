import { Outlet } from 'react-router';
import { useRouteTitle } from '../hooks/useDocumentTitle';

// Wraps every route, inside and outside the workspace layout, so each one sets a title.
export default function TitledRoutes() {
  useRouteTitle();
  return <Outlet />;
}
