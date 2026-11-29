import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode, Ref } from "react";

const classes = (primary?: boolean, small?: boolean) =>
  ["btn", primary && "primary", small && "small"].filter(Boolean).join(" ");

type Props = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className"> & {
  readonly primary?: boolean;
  readonly small?: boolean;
  /** Keyboard shortcut shown as a key cap after the label. */
  readonly kbd?: string;
  readonly ref?: Ref<HTMLButtonElement>;
};

export function Button({
  primary,
  small,
  kbd,
  children,
  type = "button",
  ...rest
}: Props) {
  return (
    <button type={type} className={classes(primary, small)} {...rest}>
      {children}
      {kbd && <kbd>{kbd}</kbd>}
    </button>
  );
}

/** A link that looks like a button. */
export function ButtonLink({
  href,
  primary,
  small,
  children,
}: {
  readonly href: string;
  readonly primary?: boolean;
  readonly small?: boolean;
  readonly children: ReactNode;
}) {
  return (
    <Link className={classes(primary, small)} href={href}>
      {children}
    </Link>
  );
}
