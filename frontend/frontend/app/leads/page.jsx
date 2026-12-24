"use client";
import Shell from "@/components/Shell";
import Leads from "@/components/leads/Leads";
import { Header } from "@/components/ui";

export default function Page() {
  return <Shell><Header title="Leads" /><Leads /></Shell>;
}
