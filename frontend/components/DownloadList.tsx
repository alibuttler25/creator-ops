import type { DownloadItem } from "@/types";

interface Props {
  items: DownloadItem[];
}

export default function DownloadList({ items }: Props) {
  if (items.length === 0) return null;
  return (
    <div className="space-y-2">
      <h3 className="text-sm font-medium text-gray-300">Downloads</h3>
      <ul className="space-y-2">
        {items.map((item, index) => (
          <li
            key={item.id ?? item.url ?? index}
            className="flex items-center justify-between rounded-md border border-neutral-800 bg-neutral-900 p-3"
          >
            <span className="mr-3 truncate text-sm text-gray-200">
              {item.title || item.filename || `Clip ${index + 1}`}
            </span>
            <a
              href={item.url}
              download={item.filename}
              className="rounded bg-purple-600 px-3 py-1.5 text-sm text-white hover:bg-purple-500"
            >
              Download
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
