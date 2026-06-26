import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { LoginForm } from "./login-form";

export default async function LoginPage({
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

    return <LoginForm returnUrl={returnUrl} />;
}
