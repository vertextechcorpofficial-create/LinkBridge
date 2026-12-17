import { Suspense } from "react";
import { MyReportsModule } from "@/modules/shared/reports/MyReportsModule";

export default function ClientReportsPage() {
  return (
    <Suspense>
      <MyReportsModule />
    </Suspense>
  );
}
