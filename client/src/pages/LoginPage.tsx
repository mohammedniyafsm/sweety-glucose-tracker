import { Navigate } from "react-router-dom";
import { AuthForm } from "../components/AuthForm";
import { useAuth } from "../context/AuthContext";

export function LoginPage() {
  const { user, authChecked, setAuthenticatedUser } = useAuth();

  if (!authChecked) {
    return <div className="loading-screen">Loading Sweety...</div>;
  }

  if (user) {
    return (
      <Navigate to={user.role === "DOCTOR" ? "/doctor" : "/dashboard"} replace />
    );
  }

  return <AuthForm onSuccess={setAuthenticatedUser} />;
}
