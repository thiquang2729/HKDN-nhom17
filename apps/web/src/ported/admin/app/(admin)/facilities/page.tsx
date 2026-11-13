import { Navigate } from 'react-router-dom';

export default function FacilitiesRedirect() {
  return <Navigate to="/admin/staff" replace/>;
}
