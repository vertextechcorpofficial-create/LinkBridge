import { Suspense } from "react";
import { MyReportsModule } from "@/modules/shared/reports/MyReportsModule";

export default function FreelancerReportsPage() {
  return (
    <Suspense>
      <MyReportsModule />
    </Suspense>
  );
}
