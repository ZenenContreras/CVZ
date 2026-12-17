import { LoginForm } from "@/components/admin/LoginForm";
import { login } from "@/lib/admin";

export default function LoginPage() {
  return (
    <div className="mx-auto flex min-h-[calc(100dvh-4rem)] max-w-sm flex-col justify-center px-4 py-12">
      <p className="font-brand text-3xl font-bold tracking-tight">C.V.Z.</p>
      <h1 className="mt-6 text-2xl font-semibold tracking-tight">Administrador</h1>
      <p className="mt-2 text-sm text-ink/70">Catálogo, precios y disponibilidad de la tienda.</p>
      <div className="mt-8">
        <LoginForm action={login} />
      </div>
    </div>
  );
}
