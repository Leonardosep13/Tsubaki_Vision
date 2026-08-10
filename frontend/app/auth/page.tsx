import { AuthPage } from "../pages/auth-page";

type AuthRouteProps = {
  searchParams: Promise<{ mode?: string }>;
};

export default async function AuthRoute({ searchParams }: AuthRouteProps) {
  const { mode } = await searchParams;

  return <AuthPage mode={mode === "register" ? "register" : "login"} />;
}
