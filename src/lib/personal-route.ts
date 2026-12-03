import { redirect } from "@tanstack/react-router";
import { getOwnAccess } from "./access.functions";

export async function personalToolsOnly() {
  const access = await getOwnAccess();
  if (!access.personalTools) throw redirect({ to: "/edit", replace: true });
}