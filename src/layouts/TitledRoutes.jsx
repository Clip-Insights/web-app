import { Outlet } from 'react-router';
import { useRouteTitle } from '../hooks/useDocumentTitle';

export default function TitledRoutes() {
  useRouteTitle();
  return <Outlet />;
}
