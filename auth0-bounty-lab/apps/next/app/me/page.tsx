import { auth0 } from "../../lib/auth0";

export default auth0.withPageAuthRequired(async function Me() {
  const session = await auth0.getSession();
  return <pre id="me">{JSON.stringify(session?.user)}</pre>;
}, { returnTo: "/me" });
