import type { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import type { UserRole } from "../types";

interface ProtectedRouteProps {
  allowedRole: UserRole;
  children: ReactNode;
}

export function ProtectedRoute({ allowedRole, children }: ProtectedRouteProps) {
  const { user, authChecked } = useAuth();

  if (!authChecked) {
    return <div className="loading-screen">Loading Sweety...</div>;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (user.role !== allowedRole) {
    const target = user.role === "DOCTOR" ? "/doctor" : "/dashboard";
    return <Navigate to={target} replace />;
  }

  return <>{children}</>;
}
