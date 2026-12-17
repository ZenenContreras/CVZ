import { LoginForm } from "@/components/admin/LoginForm";
import { login } from "@/lib/admin";

export default function LoginPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:py-16">
      <div className="max-w-sm">
        <h1 className="mb-6 text-2xl font-semibold">Administrador</h1>
        <LoginForm action={login} />
      </div>
    </div>
  );
}
