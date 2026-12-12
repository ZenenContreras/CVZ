import { LoginForm } from "@/components/admin/LoginForm";
import { login } from "@/lib/admin";

export default function LoginPage() {
  return (
    <div className="mx-auto max-w-sm px-4 py-16">
      <h1 className="text-2xl font-semibold">Administrador</h1>
      <LoginForm action={login} />
    </div>
  );
}
