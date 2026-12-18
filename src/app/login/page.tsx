import { redirect } from "next/navigation";
import { PageHero, Section } from "@/components/page-shell";
import { getAdmin, getClient } from "@/lib/session";
import { LoginForm } from "./login-form";

export const dynamic = "force-dynamic";
export const metadata = { title: "Sign in" };

export default async function Page() {
  if (await getAdmin()) redirect("/admin");
  if (await getClient()) redirect("/portal");
  return (
    <>
      <PageHero
        crumbs={[{ label: "Sign in" }]}
        title="Sign in"
        lead="One sign-in for everyone — owners, staff and clients. Enter your email and we'll send a one-time code; where it takes you depends on who you are."
      />
      <Section><div className="mx-auto max-w-md"><LoginForm /></div></Section>
    </>
  );
}
