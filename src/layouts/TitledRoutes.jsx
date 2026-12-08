import { Outlet } from 'react-router';
import useDocumentTitle from '../hooks/useDocumentTitle';

// Wraps every route, inside and outside the workspace layout, so each one sets a title.
export default function TitledRoutes() {
  useDocumentTitle();
  return <Outlet />;
}
