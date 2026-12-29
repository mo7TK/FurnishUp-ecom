import { Navigate, Outlet } from "react-router-dom";
import { isUserAdmin, isUserConnected } from "../../isUserConnected";

// Protège les pages réservées aux utilisateurs connectés, ou aux admins
const RequireAuth = ({ admin = false }) => {
  if (!isUserConnected()) return <Navigate to="/login" replace />;
  if (admin && !isUserAdmin()) return <Navigate to="/" replace />;
  return <Outlet />;
};

export default RequireAuth;
