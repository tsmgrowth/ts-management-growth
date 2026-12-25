"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/session";
import { toCents } from "@/lib/money";
import { addExpense, deleteExpense, type ExpenseCategory, EXPENSE_CATEGORIES } from "@/lib/finances";
import { writeAudit } from "@/lib/audit";

const t = (v: FormDataEntryValue | null, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export type ActionState = { error: string };

export async function createExpense(_p: ActionState, fd: FormData): Promise<ActionState> {
  const { email: actor } = await requireRole(["owner"]);
  const description = t(fd.get("description"), 200);
  const category = t(fd.get("category"), 40) as ExpenseCategory;
  const amountCents = toCents(t(fd.get("amount"), 20) || "");
  const expenseDate = t(fd.get("expense_date"), 10);
  const notes = t(fd.get("notes"), 500);

  if (!description) return { error: "Enter a description." };
  if (amountCents === null) return { error: "Enter a valid amount." };
  if (!EXPENSE_CATEGORIES.some((c) => c.value === category)) return { error: "Choose a category." };

  const result = await addExpense(actor, { description, category, amountCents, expenseDate, notes });
  if ("error" in result) return { error: result.error };
  revalidatePath("/admin/finances");
  return { error: "" };
}

export async function removeExpense(id: string, _p: ActionState, _fd: FormData): Promise<ActionState> {
  const { email: actor } = await requireRole(["owner"]);
  await deleteExpense(id);
  await writeAudit(actor, "expense_deleted", "expense", id);
  revalidatePath("/admin/finances");
  return { error: "" };
}
