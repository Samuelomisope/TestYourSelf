import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "./useAuth";
import AppBanner from "./banner/AppBanner";

function ProtectedRoute({ children }) {
  const { user } = useAuth();
  const location = useLocation();

  if (user === undefined) return null;
  if (!user) return <Navigate to="/" state={{ from: location }} replace />;

  // With no internet only the Library (saved files) works, so send everything else there.
  if (user.offlineMode && !location.pathname.startsWith("/study-material")) {
    return <Navigate to="/study-material" replace />;
  }

  // Pages behind login are for signed-in students, so keep them out of search results.
  return (
    <>
      <meta name="robots" content="noindex, nofollow" />
      <AppBanner />
      {children}
    </>
  );
}

export default ProtectedRoute;