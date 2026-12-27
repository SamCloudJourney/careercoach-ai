import { auth0 } from "../lib/auth0";

export default async function Home() {
  const session = await auth0.getSession();
  if (!session) return <a id="login" href="/auth/login">Log in</a>;
  return <main><p id="sub">{session.user.sub}</p><a id="logout" href="/auth/logout">Log out</a></main>;
}
