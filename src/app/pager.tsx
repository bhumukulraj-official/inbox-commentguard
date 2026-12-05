import Link from "next/link";

interface PagerProps {
  basePath: string;
  page: number;
  pageSize: number;
  total: number;
  label: string;
}

export function Pager({ basePath, page, pageSize, total, label }: PagerProps) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages <= 1) return null;
  const join = basePath.includes("?") ? "&" : "?";
  const href = (target: number) => `${basePath}${join}page=${target}&pageSize=${pageSize}`;
  return (
    <nav aria-label={label} className="pager">
      {page > 1 ? <Link href={href(page - 1)}>Previous page</Link> : <span />}
      <span>
        Page {page} of {pages}
      </span>
      {page < pages ? <Link href={href(page + 1)}>Next page</Link> : <span />}
    </nav>
  );
}
