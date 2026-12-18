"use server";

import { redirect } from "next/navigation";
import { endClientSession } from "@/lib/session";

export async function signOutClient() {
  await endClientSession();
  redirect("/login");
}
