"use client";

import { useState } from "react";
import LeadsPage from "@/app/(admin)/admin/leads/page";
import { StaffLeadTools } from "@/components/staff/lead-tools";

// The Lead CRM is shared with the admin workspace; the API admits staff accounts to it.
export default function StaffLeadsPage() {
  // Remounting reloads the list after a lead is added or a contact is logged.
  const [version, setVersion] = useState(0);
  return (
    <>
      <StaffLeadTools onChanged={() => setVersion((v) => v + 1)} />
      <LeadsPage key={version} />
    </>
  );
}
