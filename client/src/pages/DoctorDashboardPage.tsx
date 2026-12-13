import { useState } from "react";
import { DoctorPortal } from "../components/DoctorPortal";
import { Navbar } from "../components/Navbar";

function getTodayIso(): string {
  return new Date().toLocaleDateString("en-CA");
}

export function DoctorDashboardPage() {
  const [selectedDate, setSelectedDate] = useState<string>(getTodayIso());

  return (
    <div className="app-shell">
      <Navbar />
      <main className="main-content">
        <DoctorPortal
          selectedDate={selectedDate}
          onDateChange={setSelectedDate}
        />
      </main>
    </div>
  );
}
