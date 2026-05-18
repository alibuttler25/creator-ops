interface Props {
  selectedCount: number;
  maxCount: number;
  loading: boolean;
  onClick: () => void;
}

export default function RenderButton({
  selectedCount,
  maxCount,
  loading,
  onClick,
}: Props) {
  const disabled =
    selectedCount === 0 || selectedCount > maxCount || loading;
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="rounded-md bg-purple-600 px-5 py-3 font-medium text-white hover:bg-purple-500 disabled:cursor-not-allowed disabled:opacity-60"
    >
      {loading
        ? "Rendering…"
        : `Generate Selected Clips (${selectedCount}/${maxCount})`}
    </button>
  );
}
