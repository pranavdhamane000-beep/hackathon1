import { authorize } from "../../server/auth";
export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  await authorize("student");
  return children;
}
