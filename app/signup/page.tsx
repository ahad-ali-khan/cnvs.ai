import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { SignupForm } from "./signup-form";

export default async function SignupPage({
    searchParams,
}: {
    searchParams?: { returnUrl?: string } | Promise<{ returnUrl?: string }>;
}) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    const params = await Promise.resolve(searchParams);
    const returnUrl = params?.returnUrl ?? "/";

    if (user) {
        redirect(returnUrl);
    }

    return <SignupForm returnUrl={returnUrl} />;
}
