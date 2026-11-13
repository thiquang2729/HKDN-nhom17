import { Navigate } from 'react-router-dom';

export default function MembersRedirect() {
  return <Navigate to="/admin/residents" replace/>;
}
