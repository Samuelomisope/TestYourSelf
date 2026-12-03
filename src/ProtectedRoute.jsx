import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "./useAuth";

function ProtectedRoute({ children }) {
  const { user } = useAuth();
  const location = useLocation();

  if (user === undefined) return null;
  if (!user) return <Navigate to="/" state={{ from: location }} replace />;

  // Pages behind login are for signed-in students, so keep them out of search results.
  return (
    <>
      <meta name="robots" content="noindex, nofollow" />
      {children}
    </>
  );
}

export default ProtectedRoute;