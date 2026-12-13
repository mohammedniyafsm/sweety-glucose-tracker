import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Toaster } from "sonner";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { useAuth } from "./context/AuthContext";
import { AuthProvider } from "./context/AuthProvider";
import { DoctorDashboardPage } from "./pages/DoctorDashboardPage";
import { LoginPage } from "./pages/LoginPage";
import { PatientDashboardPage } from "./pages/PatientDashboardPage";

function RootRedirect() {
  const { user, authChecked } = useAuth();
  if (!authChecked) {
    return <div className="loading-screen">Loading Sweety...</div>;
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  return (
    <Navigate to={user.role === "DOCTOR" ? "/doctor" : "/dashboard"} replace />
  );
}

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Toaster position="bottom-right" richColors />
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute allowedRole="PATIENT">
                <PatientDashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/doctor"
            element={
              <ProtectedRoute allowedRole="DOCTOR">
                <DoctorDashboardPage />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<RootRedirect />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
