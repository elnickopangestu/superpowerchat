import { avatarColor, cn, initials } from "@/lib/utils";

export function Avatar({
  name,
  username,
  size = 40,
  className,
}: {
  name: string;
  username: string;
  size?: number;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full font-bold text-white",
        className
      )}
      style={{
        width: size,
        height: size,
        backgroundColor: avatarColor(username),
        fontSize: Math.max(11, size * 0.38),
      }}
    >
      {initials(name)}
    </div>
  );
}
