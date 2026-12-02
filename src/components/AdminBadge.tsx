export default function AdminBadge({ role }: { role: "USER" | "ADMIN" }) {
  if (role !== "ADMIN") return null;

  //Visual indicator for administrator accounts in the application.
  return (
    <span
      aria-label="Administrator account"
      className="inline-flex items-center rounded-full border border-cyan-300/30 bg-cyan-300/10 px-2 py-0.5 text-xs font-semibold text-cyan-200"
    >
      Admin
    </span>
  );
}
