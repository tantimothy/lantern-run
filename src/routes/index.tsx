import { createFileRoute } from "@tanstack/react-router";
import { LanternRun } from "@/components/LanternRun";

export const Route = createFileRoute("/")({ component: LanternRun });
