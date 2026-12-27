import { NextResponse } from "next/server";
import { auth0 } from "../../../lib/auth0";

export const GET = auth0.withApiAuthRequired(async function me(req) {
  const res = new NextResponse();
  const { user } = await auth0.getSession(req);
  return NextResponse.json({ sub: user.sub ?? null }, res);
});
