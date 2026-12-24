"use client";
import Shell from "@/components/Shell";
import Planner from "@/components/channels/Planner";
import { Header } from "@/components/ui";

export default function Page() {
  return <Shell><Header title="Social Media" /><Planner channel="Social" /></Shell>;
}
