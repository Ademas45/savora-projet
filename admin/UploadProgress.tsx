export function UploadProgress({
  fileName,
  percent,
  label,
  className,
}: {
  fileName: string;
  percent: number;
  label: string;
  className?: string;
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));
  return <div
    className={`admin-upload-progress${className ? ` ${className}` : ''}`}
    role="progressbar"
    aria-valuemin={0}
    aria-valuemax={100}
    aria-valuenow={clamped}
    aria-label={label}
  >
    <div className="admin-upload-progress-head">
      <span>{fileName}</span>
      <b>{clamped} %</b>
    </div>
    <span className="admin-upload-progress-track">
      <span style={{ width: `${clamped}%` }}/>
    </span>
  </div>;
}
