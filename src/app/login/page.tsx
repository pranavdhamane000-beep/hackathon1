import { redirect } from "next/navigation";
import { account } from "../../server/auth";
import Form from "./form";
export default async function Login() {
  const user = await account();
  if (user) redirect(user.role === "admin" ? "/dashboard" : "/student");
  return <Form showCode={process.env.DISABLE_PUBLIC_ADMIN_CODE !== "true"} />;
}
