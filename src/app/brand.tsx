import Link from "next/link";
export default function Brand() {
  return (
    <Link aria-label="ClassRescue home" className="brand" href="/">
      <span aria-hidden="true" />
      ClassRescue
    </Link>
  );
}
