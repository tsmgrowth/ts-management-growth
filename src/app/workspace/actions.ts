"use server";

import { redirect } from "next/navigation";
import { endWorkerSession } from "@/lib/session";

export async function signOutWorker() {
  await endWorkerSession();
  redirect("/login");
}
