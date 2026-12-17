import { Suspense } from "react";
import { MyReportsModule } from "@/modules/shared/reports/MyReportsModule";

export default function SchoolAdminReportsPage() {
  return (
    <Suspense>
      <MyReportsModule />
    </Suspense>
  );
}
